/**
 * 49ers football: the arcade mode (lazy chunk). One landscape 320×180 pixel
 * frame, integer-scaled and letterboxed on every screen (a phone held
 * upright gets the stage turned 90°), in a drei <Html fullscreen> overlay
 * over the live stadium: no WebGL draws or programs. Kicks happen in the
 * same frame (kick.ts). Team names are plain text and colours only.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  applyKick,
  backfillBests,
  bestsFor,
  botInput,
  botMemory,
  createGame,
  DIVISIONS,
  DT,
  EV_OVER,
  EV_CATCH,
  EV_THROW,
  EV_TD,
  fourthDownOptions,
  hashGame,
  HOME,
  kickSpec,
  leadPoint,
  neededPowerFor,
  newInput,
  OPPONENTS,
  PLAYS,
  QB,
  RIVALS,
  scheduleFor,
  starsFor,
  starsHeld,
  teamById,
  unlocked,
  dailyScore,
  step as stepGame,
  sweetS,
  BOT_NAMES,
  KICK_NOISE,
  VS_RIVAL,
  type BotName,
  type GameState,
  type GameOptions,
  type NflTeam,
} from "../../core/football";
import { perfectTimes } from "../../core/stadiumChallenge";
import { keyboardPlausible, loadVersus, LOCAL_LABEL, versus } from "../../core/localVersus";
import * as vsPlay from "./versusPlay";
import { useGame } from "../../core/store";
import { claimEscape } from "../../core/gameMode";
import { registerGameQa } from "../../core/gameQa";
import { dayNumber, reportRun } from "../../core/daily";
import { sound } from "../../core/sound";
import { screenOverlayNoOcclude } from "../../world/screenOverlay";
import { ResultCard } from "../../ui/ResultCard";
import { juice } from "../juice/Juice";
import { throwOpenness } from "../../core/football/throw";
import { buildAtlas, buildCrowd, buildField, type Atlas } from "./atlas";
import { boardData, boardRows, paintBoard } from "./board";
import { BOARD_H, camFor, follow, frameToClient, layoutFor, LOS_AT, PX_PER_YD, type Layout } from "./camera";
import { FootballInput, FULL_DRAG, type LastInput } from "./input";
import { BAR_SPEED, newKick, tickKick } from "./kick";
import { playEvent, reducedMotion } from "./sfx";
import { drawFrame, receiverAt, type ViewState } from "./view";
import { Hint, HOLD_PROMPT, TUTORIAL } from "./hud";
import "./football.css";

export type FootballProps = {
  onExit: () => void;
  /** Paused, or a panel is open. */
  hidden: boolean;
  /** Text for the stadium's 3D scoreboard. */
  setBoard?: (text: string) => void;
};

type Screen = "home" | "season" | "teams" | "game" | "result";
type Kind = "season" | "exhibition" | "daily" | "tutorial" | "versus";
type StartOptions = { kind: Kind; rival: number; team: string; seed?: number; first?: 0 | 1; debug?: GameOptions["debug"] };
type Ui = { phase: GameState["phase"]; pick: number; deal: [string, string, string]; fg: number | null; rows: string; plays: number };
type Result = { us: number; them: number; won: boolean; stars: number; rival: number; kind: Kind; team: string; score: number; best: boolean; unlockedNext: boolean };

const TUTORIAL_SEED = 4242;
const TUTORIAL_TEAM = "sea";
const fullName = (t: NflTeam) => `${t.city} ${t.name}`;
const readUpright = () => {
  try {
    return sessionStorage.getItem("fb-upright") === "1";
  } catch {
    return false;
  }
};
const measureLayout = (upright: boolean) => layoutFor(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, upright ? "upright" : "auto");

export default function FootballApp({ onExit, hidden, setBoard }: FootballProps) {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const bests = useGame((s) => s.save.bests);
  const [screen, setScreen] = useState<Screen>("home");
  const [paused, setPaused] = useState(false);
  const [last, setLast] = useState<LastInput>("keys");
  const [hintLoud, setHintLoud] = useState(true);
  const [ui, setUi] = useState<Ui | null>(null);
  const [upright, setUpright] = useState(readUpright);
  const [layout, setLayout] = useState<Layout>(() => measureLayout(readUpright()));
  const [rotHint, setRotHint] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [tutorialStep, setTutorialStep] = useState(-1);
  /** The one extra "hold" prompt (players who have never charged a throw). */
  const [holdPrompt, setHoldPrompt] = useState(false);

  const game = useRef<GameState | null>(null);
  const kind = useRef<Kind>("season");
  const options = useRef<StartOptions>({ kind: "season", rival: 0, team: "sea" });
  const input = useRef(newInput());
  const defInput = useRef(newInput());
  const vsFields = useRef<[HTMLCanvasElement, HTMLCanvasElement] | null>(null);
  const vsFirst = useRef<0 | 1>(0);
  const bot = useRef<{ name: BotName; mem: ReturnType<typeof botMemory> } | null>(null);
  const demo = useRef<{ s: GameState; mem: ReturnType<typeof botMemory>; view: ViewState } | null>(null);
  const art = useRef(new Map<string, { atlas: Atlas; field: HTMLCanvasElement }>());
  const crowd = useRef<HTMLCanvasElement | null>(null);
  const board = useMemo(() => document.createElement("canvas"), []);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const view = useRef<ViewState | null>(null);
  const camVel = useRef({ v: 0 });
  const acc = useRef(0);
  const boardKey = useRef(-1);
  const uiKey = useRef(-1);
  const frameMs = useRef(new Float32Array(120));
  const frameN = useRef(0);
  const shakeT = useRef(0);
  const tutorial = useRef(-1);
  /** Charged throws so far (save, capped at 3): coach words and a loud hint until 3. */
  const charged = bests?.["football.charged"] ?? 0;
  const chargedRef = useRef(charged);
  chargedRef.current = charged;
  /** Hold prompt: −1 not this game, 0 armed (waits for a first-down snap), > 0 showing (1 + seconds shown, frame clock capped like the view's); −2 done. */
  const holdAt = useRef(-1);
  /** Charge sound edges: the last fill third and aim state. */
  const chargeEdge = useRef({ third: 0, state: 0 });
  /** QA: kick presses at the perfect times ("good"), late ("miss"), or by hand (null). */
  const kickPlan = useRef<"good" | "miss" | null>(null);
  const kickLog = useRef<string[]>([]);
  /** QA only: game-time rate (slow swiftshader frames make scripted reads coarse). */
  const rate = useRef(1);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const stateRef = useRef({ screen, paused, hidden });
  stateRef.current = { screen, paused, hidden };

  const live = () => {
    const st = stateRef.current;
    return st.screen === "game" && !st.paused && !st.hidden && (kind.current !== "versus" || versus.live);
  };
  const ctl = useMemo(
    () =>
      new FootballInput(
        () => game.current,
        () => view.current,
        // Versus reads the two pads instead; the solo devices stay off.
        () => live() && kind.current !== "versus",
        () => layoutRef.current,
      ),
    [],
  );
  useEffect(() => {
    ctl.onLast = (l) => {
      setLast(l);
      setHintLoud(true);
    };
    ctl.onRelease = (grade) => {
      if (grade === 5) {
        // Pump fake: the arm comes through, the ball stays.
        sound("whoosh", { gain: 0.4 });
        if (view.current) view.current.throwT = 0.12;
      }
      const s = game.current;
      if (s && s.mode !== "versus" && chargedRef.current < 3) useGame.getState().recordBest("football.charged", Math.min(3, chargedRef.current + 1));
      if (holdAt.current > 0) {
        holdAt.current = -2;
        setHoldPrompt(false);
      }
    };
  }, [ctl]);
  // Hints return for 4 s whenever the device changes.
  useEffect(() => {
    if (!hintLoud) return;
    const t = setTimeout(() => setHintLoud(false), 4000);
    return () => clearTimeout(t);
  }, [hintLoud, last]);

  /* ------------------------------------------------------------ layout */
  useEffect(() => {
    const update = () => setLayout(measureLayout(upright));
    update();
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    mq.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      mq.removeEventListener?.("change", update);
    };
  }, [upright]);
  // The first time the stage turns: a short "turn your phone" card.
  const rotSeen = useRef(false);
  useEffect(() => {
    if (!layout.rotated || rotSeen.current) return;
    rotSeen.current = true;
    setRotHint(true);
    const t = setTimeout(() => setRotHint(false), 2500);
    return () => clearTimeout(t);
  }, [layout.rotated]);
  const goUpright = () => {
    try {
      sessionStorage.setItem("fb-upright", "1");
    } catch {
      /* private mode: the choice lasts this mount */
    }
    setRotHint(false);
    setUpright(true);
  };

  /* ------------------------------------------------------------ art */
  /** Atlas + field strip per opponent (built once, off the play frames; the menu's and the last game's are kept). */
  const artFor = useCallback((opp: NflTeam) => {
    const cache = art.current;
    let a = cache.get(opp.id);
    if (!a) {
      const teams = [HOME, opp] as const;
      a = { atlas: buildAtlas(teams), field: buildField(teams) };
      if (cache.size >= 3) cache.delete(cache.keys().next().value!);
      cache.set(opp.id, a);
    }
    crowd.current ??= buildCrowd(HOME);
    return a;
  }, []);
  const makeView = useCallback(
    (s: GameState, opp: NflTeam): ViewState => {
      const a = artFor(opp);
      return { camY: camFor(s.los, LOS_AT), atlas: a.atlas, field: a.field, crowd: crowd.current!, board, teams: [HOME, opp], poss: 0, aim: ctl.aim, hover: 0, keys: true, shakeX: 0, shakeY: 0, throwT: 9, catchT: 9, cheer: false, flash: 0, time: 0, kick: null, wipe: 0 };
    },
    [artFor, board, ctl],
  );

  /* ------------------------------------------------------------- start */
  const start = useCallback(
    (o: StartOptions) => {
      const opts: StartOptions = { ...o, seed: o.seed ?? Math.floor(Math.random() * 1e9) };
      options.current = opts;
      kind.current = o.kind;
      const s = createGame({ seed: opts.seed!, rival: o.rival, mode: o.kind === "exhibition" ? "season" : o.kind, first: o.first, debug: o.debug });
      game.current = s;
      view.current = makeView(s, teamById(o.team));
      if (o.kind === "versus") {
        // The strip with the end zones swapped, for P2's drives.
        const opp = teamById(o.team);
        vsFields.current = [view.current.field, buildField([opp, HOME])];
        vsPlay.resetHud();
      }
      if (demo.current) demo.current.view.kick = null;
      camVel.current.v = 0;
      acc.current = 0;
      boardKey.current = uiKey.current = -1;
      kickLog.current = [];
      setPaused(false);
      setResult(null);
      setScreen("game");
      tutorial.current = o.kind === "tutorial" ? 0 : -1;
      setTutorialStep(tutorial.current);
      holdAt.current = o.kind !== "tutorial" && o.kind !== "versus" && chargedRef.current === 0 ? 0 : -1;
      setHoldPrompt(false);
      ctl.cancel();
      sound("ui-confirm");
      requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
    },
    [ctl, makeView],
  );
  /** Local versus: the shared setup card, then three drives each. */
  const startVersus = useCallback(() => {
    if (!keyboardPlausible()) return;
    void loadVersus().then((api) =>
      api.start(
        vsPlay.card({
          onGo: () => {
            const first = vsFirst.current;
            // A rematch gives the other player the first drive.
            vsFirst.current = (first ^ 1) as 0 | 1;
            start({ kind: "versus", rival: VS_RIVAL, team: vsPick.id, first });
          },
          onBack: () => toMenu("home"),
          extra: TeamPick,
        }),
      ),
    );
  }, [start]);
  const takeVsKick = () => {
    const s = game.current;
    if (!s) return false;
    vsPlay.fill(s, input.current, defInput.current);
    return vsPlay.pressed.kick;
  };
  const startTutorial = useCallback(() => start({ kind: "tutorial", rival: 0, team: TUTORIAL_TEAM, seed: TUTORIAL_SEED }), [start]);
  const tutorialDone = (bests?.["football.tutorial"] ?? 0) >= 1;
  // First launch: straight into the three-prompt tutorial. Every launch: copy an old save's weeks over (max, idempotent).
  const firstRun = useRef(true);
  useEffect(() => {
    if (!firstRun.current) return;
    firstRun.current = false;
    const store = useGame.getState();
    for (const [k, v] of backfillBests(store.save.bests)) store.recordBest(k, v);
    if (!tutorialDone) startTutorial();
  }, [startTutorial, tutorialDone]);

  const toMenu = useCallback((to: Screen = "home") => {
    game.current = null;
    kind.current = "season";
    boardKey.current = -1;
    tutorial.current = -1;
    setTutorialStep(-1);
    holdAt.current = -1;
    setHoldPrompt(false);
    setPaused(false);
    setScreen(to);
  }, []);
  const finishTutorial = useCallback(() => {
    useGame.getState().recordBest("football.tutorial", 1);
    toMenu("home");
  }, [toMenu]);

  /* ------------------------------------------------------------ finish */
  const finish = useCallback(() => {
    const s = game.current;
    if (!s || stateRef.current.screen !== "game") return;
    const k = kind.current;
    if (k === "tutorial") return finishTutorial();
    if (k === "versus") {
      // No bests, stars, medals, stamps or run reports: just the result.
      const w = s.score[0] > s.score[1] ? 0 : s.score[1] > s.score[0] ? 1 : null;
      sound("win");
      versus.api?.result({ winner: w, score: `${s.score[0]}–${s.score[1]}`, detail: `49ers ${s.score[0]} · ${teamById(options.current.team).name} ${s.score[1]}${s.drive > 6 ? " · overtime" : ""}` });
      return;
    }
    const store = useGame.getState();
    const before = store.save.bests;
    const team = options.current.team;
    const mode = k === "daily" ? ("daily" as const) : k === "exhibition" ? ("exhibition" as const) : ("season" as const);
    const r = { mode, rival: s.rival, team, us: s.score[0], them: s.score[1], won: s.score[0] > s.score[1], td: s.stats.td, picks: s.stats.picks, turnovers: s.stats.turnovers, yards: s.stats.yards };
    const wasOpen = unlocked(before, Math.min(5, s.rival + 1));
    let best = false;
    for (const [key, v, rule] of bestsFor(r, before)) {
      const out = rule === "count" ? store.countBest(key) : store.recordBest(key, v);
      if ((key === "football.daily" || key === "football.points") && out?.improved) best = true;
    }
    const score = mode === "daily" ? dailyScore(r) : r.us;
    reportRun("football", { mode, score, daily: mode === "daily", won: r.won, stats: mode === "daily" ? { td: r.td, picks: r.picks } : { td: r.td, picks: r.picks, opponent: team } });
    const stars = starsFor(r.won, r.us - r.them, r.turnovers);
    setResult({ us: r.us, them: r.them, won: r.won, stars, rival: s.rival, kind: k, team, score, best, unlockedNext: mode === "season" && r.won && s.rival < 5 && !wasOpen });
    sound(r.won ? "win" : "lose");
    setScreen("result");
  }, [finishTutorial]);

  /* ----------------------------------------------------------- the loop */
  useFrame((_, delta) => {
    const c = canvas.current;
    const rawDt = Math.min(delta, 0.1);
    // Menus: a bot plays a quiet game behind the panel.
    if (screen !== "game") {
      // A game just started (its screen state lands next render): never paint the demo over it.
      if (!c || hidden || game.current) return;
      if (!demo.current) {
        const s = createGame({ seed: 99, rival: 2 });
        demo.current = { s, mem: botMemory(3), view: makeView(s, OPPONENTS[2]) };
        boardKey.current = -1;
      }
      const d = demo.current,
        v = d.view;
      view.current = v;
      acc.current += rawDt;
      for (let n = 0; acc.current >= DT && n < 8; n++) {
        acc.current -= DT;
        if (d.s.phase === "kick") applyKick(d.s, "Good");
        else if (d.s.phase === "over" || d.s.phase === "rival") {
          d.s = createGame({ seed: (d.s.seed + 1) | 0, rival: 2 });
          d.mem = botMemory(3);
          break;
        } else stepGame(d.s, botInput("openMan", d.s, d.mem, input.current));
      }
      camera(d.s, v, rawDt);
      v.time += rawDt;
      v.keys = false;
      repaintBoard(d.s, v, false);
      const g = c.getContext("2d");
      if (g) drawFrame(g, d.s, v);
      return;
    }
    const s = game.current,
      v = view.current;
    if (!s || !v || !c) return;
    const t0 = performance.now();
    if (live()) {
      let dt = juice.clock.scaled(Math.min(delta, 0.5)) * rate.current;
      if (v.kick) runKickFrame(s, v, dt, rawDt);
      else {
        // Tutorial prompt 2: time slows while the open man is open.
        if (tutorial.current === 1 && s.phase === "live" && s.firstOpen >= 0) dt *= 0.35;
        // The hold prompt: on the first first-down snap, slow time until a charge is released or 6 s pass.
        if (holdAt.current === 0 && s.phase === "live" && s.down === 1) {
          holdAt.current = 1;
          setHoldPrompt(true);
        }
        if (holdAt.current > 0) {
          holdAt.current += rawDt;
          if ((holdAt.current > 7 && ctl.chargeAt < 0) || s.phase !== "live") {
            holdAt.current = -2;
            setHoldPrompt(false);
          } else dt *= 0.35;
        }
        acc.current += dt;
        let n = 0;
        while (acc.current >= DT && n < 30) {
          acc.current -= DT;
          n++;
          const vs = s.mode === "versus";
          if (vs && !bot.current) vsPlay.fill(s, input.current, defInput.current);
          const inp = bot.current ? botInput(bot.current.name, s, bot.current.mem, input.current) : vs ? input.current : ctl.fill(input.current, s);
          const prev = s.phase;
          stepGame(s, inp, vs ? defInput.current : undefined);
          for (let e = 0; e < s.eventCount; e++) {
            const ev = s.events[e];
            const shake = playEvent(ev);
            if (shake && !reducedMotion()) shakeT.current = 0.15;
            if (ev === EV_THROW) v.throwT = 0;
            if (ev === EV_CATCH) v.catchT = 0;
            if (ev === EV_TD) {
              v.cheer = true;
              if (!reducedMotion()) v.flash = 1.2;
            }
            if (ev === EV_OVER) setTimeout(finish, 900);
          }
          if (prev !== s.phase && s.phase === "presnap") v.cheer = false;
          // Tutorial flow (prompts 1–3, cannot be lost).
          if (s.mode === "tutorial") {
            if (s.phase === "fourth") s.phase = "presnap";
            const st = s.phase === "presnap" ? 0 : s.phase === "live" ? 1 : s.phase === "air" || s.phase === "run" ? 2 : tutorial.current;
            if (st !== tutorial.current) {
              tutorial.current = st;
              setTutorialStep(st);
            }
          }
          if (s.phase === "kick") {
            v.kick = newKick(kickSpec(s));
            v.wipe = reducedMotion() ? 1 : 0;
            ctl.cancel();
            break;
          }
          if (s.phase === "over") break;
        }
        if (acc.current > DT * 30) acc.current = 0;
      }
      // The charge's aim every frame (smooth in slow motion), not just on ticks.
      if (!bot.current) ctl.track(s);
    }
    v.throwT += rawDt;
    v.catchT += rawDt;
    v.flash = Math.max(0, v.flash - rawDt);
    v.time += rawDt;
    camera(s, v, rawDt);
    shakeT.current = Math.max(0, shakeT.current - rawDt);
    v.shakeY = shakeT.current > 0 ? (Math.floor(shakeT.current * 60) % 2 ? 1 : -1) : 0;
    v.shakeX = 0;
    v.hover = ctl.hover;
    v.keys = ctl.last === "keys" && s.mode !== "versus";
    v.coach = chargedRef.current < 3;
    chargeSounds();
    if (s.mode === "versus") {
      const api = versus.api;
      if (api) v.vs = { keys: [0, 1, 2, 3].map((i) => api.key(s.poss, "pick", i)), colours: api.colours() };
      v.poss = s.poss;
      if (vsFields.current) v.field = vsFields.current[s.poss];
      vsPlay.hud(s);
    }
    repaintBoard(s, v, true);
    if (s.boardRev !== uiKey.current) {
      uiKey.current = s.boardRev;
      const rows = boardRows(s, v.teams);
      const f = s.phase === "fourth" ? fourthDownOptions(s).fieldGoal : null;
      setUi({ phase: s.phase, pick: s.pick, deal: [PLAYS[s.deal[0]].name, PLAYS[s.deal[1]].name, PLAYS[s.deal[2]].name], fg: f, rows: `${rows[0]}, ${rows[2]}. ${rows[1]}. ${rows[3]}.`, plays: s.stats.plays });
    }
    const g = c.getContext("2d");
    if (g) drawFrame(g, s, v);
    frameMs.current[frameN.current++ % frameMs.current.length] = performance.now() - t0;
  });

  /** Charge feedback by ear: ticks at 1/3 and 2/3, a chime (and a haptic) on green, a buzz on red. */
  function chargeSounds() {
    const a = ctl.aim,
      e = chargeEdge.current;
    const st = a.kind ? a.state : 0;
    const third = a.kind === 1 ? Math.min(3, Math.floor(a.fill * 3)) : 0;
    if (a.kind === 1 && third > e.third && third < 3) sound("tap", { gain: 0.2 });
    if (st === 2 && e.state !== 2) {
      sound("ui-confirm", { gain: 0.4 });
      juice.haptic("tap");
    }
    if (a.kind === 1 && st === 4 && e.state !== 4) sound("ui-error", { gain: 0.3 });
    e.third = third;
    e.state = st;
  }

  /** Pre-snap: the line at 22%; QB holding: the same; in the air: 60% of the way to the landing spot; a runner: 6 yd ahead. */
  function camera(s: GameState, v: ViewState, dt: number) {
    let focus = s.los,
      at = LOS_AT;
    if (s.phase === "air") {
      focus = s.y[QB] + (s.ball[6] - s.y[QB]) * 0.6;
      at = 0.45;
    } else if ((s.phase === "run" || s.phase === "dead") && s.carrier >= 0) {
      focus = s.y[s.carrier] + 6;
      at = 0.5;
    }
    const target = camFor(focus, at);
    // A new series far from the camera (after a kick, a punt or the rival's drive) is a cut, not a long pan.
    if (s.phase === "presnap" && Math.abs(target - v.camY) > 16) {
      v.camY = Math.round(target * PX_PER_YD) / PX_PER_YD;
      camVel.current.v = 0;
      return;
    }
    const cam = follow(v.camY, camVel.current, target, dt);
    v.camY = Math.round(cam * PX_PER_YD) / PX_PER_YD;
  }
  function repaintBoard(s: GameState, v: ViewState, toStadium: boolean) {
    const key = s.boardRev * 1000 + Math.ceil(s.clock) + (v.kick ? 500 : 0);
    if (key === boardKey.current) return;
    boardKey.current = key;
    paintBoard(board, boardData(s, v.teams), v.teams);
    if (toStadium) setBoard?.(`${v.teams[0].abbr} ${s.score[0]} · ${v.teams[1].abbr} ${s.score[1]}`);
  }
  function runKickFrame(s: GameState, v: ViewState, frameDt: number, rawDt: number) {
    let dt = frameDt;
    const k = v.kick!;
    if (v.wipe < 1) {
      v.wipe = Math.min(1, v.wipe + rawDt / 0.3);
      return;
    }
    let press = s.mode === "versus" ? takeVsKick() : ctl.takeKickPress();
    const plan = bot.current ? "bot" : kickPlan.current;
    if (plan && (k.stage === "power" || k.stage === "aim")) {
      const p = perfectTimes(k.attempt);
      const noise = plan === "bot" ? KICK_NOISE[bot.current!.name] / 1000 : 0;
      const target = (k.stage === "power" ? p.powerT : p.aimT) + (plan === "miss" ? 0.35 : noise * 0.5);
      press = k.t + dt * BAR_SPEED[k.kind] >= target;
      // A scripted press lands exactly on its time, however long the frame.
      if (press) {
        k.t = Math.max(k.t, target);
        dt = 0;
      }
    }
    const before = k.stage;
    const done = tickKick(k, dt, press);
    if (before !== k.stage) {
      if (k.stage === "aim") sound(k.power >= k.pStar && k.power <= k.pStar + k.zone ? "ui-confirm" : "ui-error");
      if (k.stage === "flight") {
        if (k.result === "Blocked") sound("whistle");
        else {
          sound("kick");
          if (!reducedMotion()) juice.hitStop(60);
        }
        setTimeout(() => {
          if (k.result === "Good") sound("cheer");
          else {
            if (k.result === "Doink") sound("rim");
            sound("groan", { delay: 0.1 });
          }
        }, 700);
      }
    }
    if (done) {
      kickLog.current.push(k.result ?? "Blocked");
      v.kick = null;
      v.wipe = 0;
      applyKick(s, k.result ?? "Blocked");
      if (s.phase === "over") setTimeout(finish, 900);
      requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
    }
  }

  /* ------------------------------------------------------------ escape */
  useEffect(
    () =>
      claimEscape("football", () => {
        if (ctl.dragging || ctl.chargeAt >= 0) {
          ctl.cancel();
          return;
        }
        const st = stateRef.current.screen;
        if (st === "season" || st === "teams") return setScreen("home");
        if (st !== "game") return false;
        setPaused((p) => !p);
      }),
    [ctl],
  );

  /* -------------------------------------------------------- key / pointer */
  useEffect(() => {
    window.addEventListener("keydown", ctl.keyDown);
    window.addEventListener("keyup", ctl.keyUp);
    const blur = () => ctl.cancel();
    window.addEventListener("blur", blur);
    return () => {
      window.removeEventListener("keydown", ctl.keyDown);
      window.removeEventListener("keyup", ctl.keyUp);
      window.removeEventListener("blur", blur);
    };
  }, [ctl]);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const wheel = (e: WheelEvent) => e.preventDefault();
    c.addEventListener("wheel", wheel, { passive: false });
    return () => c.removeEventListener("wheel", wheel);
  }, []);

  /* ---------------------------------------------------------------- QA */
  const qa = useRef({ start, finish, setPaused, toMenu, goUpright });
  qa.current = { start, finish, setPaused, toMenu, goUpright };
  useEffect(() => {
    // QA builds only: the whole handle tree-shakes out of production.
    if (!(import.meta.env.DEV || import.meta.env.VITE_QA === "1")) return;
    return registerGameQa("football", {
        state: () => {
          const s = game.current;
          const sorted = Array.from(frameMs.current.slice(0, Math.min(frameN.current, 120))).sort((a, b) => a - b);
          const vw = view.current;
          const l = layoutRef.current;
          const rx: number[][] = [];
          const open: number[] = [];
          const read: number[] = [];
          const dragTo: number[][] = [];
          let qb: number[] = [];
          if (s && vw) {
            const out = new Float64Array(2),
              c2 = new Float64Array(2);
            for (let i = 1; i <= 4; i++) {
              receiverAt(vw, s, i, out);
              frameToClient(out[0], out[1], l, c2);
              rx.push([c2[0], c2[1]]);
              let dd = 99;
              for (let k = 7; k < 14; k++) dd = Math.min(dd, Math.hypot(s.x[k] - s.x[i], s.y[k] - s.y[i]));
              open.push(s.y[i] >= s.los + 1 ? +dd.toFixed(2) : 0);
              read.push(leadPoint(s, i)[1] >= s.los + 1 ? +throwOpenness(s, i).toFixed(2) : 0);
              // A slingshot drag (client px) that lands on this receiver's lead point.
              const lp = leadPoint(s, i);
              const dx = lp[0] - s.x[QB],
                dy = lp[1] - s.y[QB];
              const d = Math.hypot(dx, dy) || 1;
              const len = (Math.min(46, d) / 46) * FULL_DRAG;
              const a = frameToClient(160, 100, l, new Float64Array(2));
              const b = frameToClient(160 - (dy / d) * len, 100 - (dx / d) * len, l, new Float64Array(2));
              dragTo.push([a[0], a[1], b[0], b[1]]);
            }
            receiverAt(vw, s, QB, out);
            frameToClient(out[0], out[1], l, c2);
            qb = [c2[0], c2[1]];
          }
          return {
            screen: stateRef.current.screen,
            paused: stateRef.current.paused,
            kind: kind.current,
            team: options.current.team,
            phase: s?.phase ?? null,
            mode: s?.mode ?? null,
            quarter: s?.quarter ?? 0,
            clock: s?.clock ?? 0,
            down: s?.down ?? 0,
            toGo: s?.toGo ?? 0,
            ballOn: s?.los ?? 0,
            score: s ? [s.score[0], s.score[1]] : [0, 0],
            poss: s?.poss ?? 0,
            drive: s?.drive ?? 0,
            rival: s ? RIVALS[s.rival].id : null,
            selected: s?.selected ?? 0,
            lastInput: ctl.last,
            layout: { k: l.k, cssW: l.cssW, cssH: l.cssH, left: l.left, top: l.top, bars: l.bars, upright: l.upright, rotated: l.rotated },
            rotated: l.rotated,
            camY: vw?.camY ?? 0,
            kick: vw?.kick ? { stage: vw.kick.stage, t: vw.kick.t, result: vw.kick.result, yards: vw.kick.attempt.yards } : null,
            kicks: kickLog.current.slice(),
            hash: s ? hashGame(s) : 0,
            frameMs: sorted.length ? sorted[sorted.length >> 1] : 0,
            receivers: rx,
            qb,
            open,
            read,
            t: s?.t ?? 0,
            dragTo,
            stats: s ? { ...s.stats } : null,
            tutorial: tutorial.current,
            end: s?.end ?? null,
            aim: { kind: ctl.aim.kind, state: ctl.aim.state, fill: +ctl.aim.fill.toFixed(3), to: ctl.aim.to },
            lastGrade: ctl.lastGrade,
            sweet: s && s.phase === "live" ? [1, 2, 3, 4].map((i) => +sweetS(neededPowerFor(s, i)).toFixed(3)) : [],
            perfect: s?.perfect ?? false,
            thrownTo: s?.thrownTo ?? 0,
            charged: chargedRef.current,
            holdPrompt: holdAt.current > 0,
          };
        },
        act: (name, value) => {
          const s = game.current;
          if (name === "start") {
            const o = (value ?? {}) as { mode?: "season" | "daily" | "tutorial" | "exhibition"; rival?: string | number; team?: string; seed?: number; debug?: GameOptions["debug"] };
            const k: Kind = o.mode ?? "season";
            const rival = typeof o.rival === "string" ? Math.max(0, RIVALS.findIndex((r) => r.id === o.rival)) : (o.rival ?? 0);
            const sched = scheduleFor(useGame.getState().save.bests?.["football.seasons"] ?? 0);
            const team = o.team ?? (k === "daily" ? OPPONENTS[dayNumber() % 31].id : k === "season" ? sched[rival].id : TUTORIAL_TEAM);
            bot.current = null;
            qa.current.start({ kind: k, rival: k === "daily" ? dayNumber() % 6 : k === "exhibition" ? teamById(team).tier : rival, team, seed: k === "daily" ? dayNumber() : (o.seed ?? 7), debug: o.debug });
          } else if (name === "pick") ctl.queuePick(Number(value));
          else if (name === "snap") ctl.queueSnap();
          else if (name === "throw") ctl.queueTarget(Number(value));
          else if (name === "action") ctl.queueAction(Number(value) === 2 ? 2 : 1);
          else if (name === "bot") bot.current = value && BOT_NAMES.includes(value as BotName) ? { name: value as BotName, mem: botMemory(7) } : null;
          else if (name === "skip" && s?.phase === "rival") ctl.queueSnap();
          else if (name === "kick") kickPlan.current = value === "miss" ? "miss" : value === "good" || value === undefined ? "good" : null;
          else if (name === "kickPress") ctl.queueKick();
          else if (name === "finish" && s) {
            if (value !== "loss" && s.score[0] <= s.score[1]) s.score[0] = s.score[1] + 14;
            s.phase = "over";
            qa.current.finish();
          } else if (name === "pause") qa.current.setPaused(!!value);
          else if (name === "menu") qa.current.toMenu((value as Screen) ?? "home");
          else if (name === "upright") qa.current.goUpright();
          else if (name === "hold") ctl.qaHold = value === null || value === undefined ? -1 : Number(value);
          else if (name === "rate") rate.current = Math.max(0.03, Math.min(1, Number(value) || 1));
        },
      });
  }, [ctl]);

  /* ---------------------------------------------------------------- UI */
  const phase = ui?.phase ?? "presnap";
  const kickOn = phase === "kick";
  const tutorialPrompt = tutorialStep >= 0 && screen === "game" ? TUTORIAL[Math.min(2, tutorialStep)] : null;
  const isVs = kind.current === "versus" && screen === "game";
  const showHud = screen === "game" && !paused && !isVs;
  const L = layout;
  const px = L.k / L.dpr;
  const frameBottom = L.top + L.cssH;
  const bar = L.stageH - frameBottom;
  const pillar = L.left;
  const inFrame = (top: number, h: number): CSSProperties => ({ left: L.left, width: L.cssW, top, height: h });
  // Where each group of controls sits: in the bars when there is room, else inside the frame's edge.
  const docks = (() => {
    const boardB = L.top + (BOARD_H + 3) * px;
    if (L.upright) {
      const y = frameBottom + 10;
      return {
        hint: { left: 8, right: 8, top: y + 112, height: 30 } as CSSProperties,
        chips: { left: 8, right: 8, top: y, height: 96, flexWrap: "wrap" } as CSSProperties,
        act: { left: 8, right: 8, top: y, height: 96 } as CSSProperties,
        pause: { right: 8, top: Math.max(4, L.top - 50) } as CSSProperties,
        dir: "row" as const,
      };
    }
    if (L.bars === "lr" && pillar >= 60) {
      return {
        hint: inFrame(frameBottom - 30, 26),
        chips: { left: 4, width: pillar - 8, top: L.top, height: L.cssH, flexDirection: "column" } as CSSProperties,
        act: { left: L.left + L.cssW + 4, width: pillar - 8, top: L.top + 56, height: L.cssH - 56, flexDirection: "column" } as CSSProperties,
        pause: { left: L.left + L.cssW + (pillar - 48) / 2, top: L.top + 4 } as CSSProperties,
        dir: "column" as const,
      };
    }
    const roomy = bar >= 56;
    return {
      hint: bar >= 30 ? inFrame(frameBottom + (roomy ? 58 : 4), 26) : inFrame(frameBottom - 30, 26),
      chips: roomy ? inFrame(frameBottom + 6, 48) : inFrame(frameBottom - 58, 48),
      act: roomy ? inFrame(frameBottom + 6, 48) : inFrame(frameBottom - 58, 48),
      pause: bar >= 52 ? { left: L.left + L.cssW - 48, top: L.top - 50 } : { left: L.left + L.cssW - 52, top: boardB },
      dir: "row" as const,
    };
  })();
  const stageStyle: CSSProperties = L.rotated ? { width: L.stageW, height: L.stageH, transform: `translateX(${L.vw}px) rotate(90deg)`, transformOrigin: "0 0" } : { width: L.stageW, height: L.stageH };
  // Menus fill the frame when it is big enough, else the stage.
  const panelBox: CSSProperties = L.cssH >= 300 ? { left: L.left, top: L.top, width: L.cssW, height: L.cssH } : { left: 0, top: 0, width: L.stageW, height: L.stageH };
  const sched = scheduleFor(bests?.["football.seasons"] ?? 0);
  const showRun = showHud && phase === "run" && last !== "keys";

  return (
    <Html onOcclude={screenOverlayNoOcclude} fullscreen portal={portal} zIndexRange={[38, 38]} calculatePosition={(_o, _c, size) => [size.width / 2, size.height / 2]}>
      <section
        className="fb-root"
        data-hidden={hidden ? "true" : undefined}
        data-away={hidden ? "true" : undefined}
        aria-label="49ers football"
        onPointerDown={(e) => {
          e.stopPropagation();
          ctl.notePointer(e.pointerType);
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="fb-scrim" />
        <div className="fb-sr" aria-live="polite">
          {screen === "game" ? ui?.rows : ""}
        </div>
        <div className="fb-stage" style={stageStyle}>
          <div className="fb-frame" style={{ left: L.left, top: L.top, width: L.cssW, height: L.cssH }}>
            <canvas
              ref={canvas}
              className="fb-canvas"
              width={320}
              height={180}
              tabIndex={0}
              role="application"
              aria-label="49ers football field. Keys: W A S D or arrows move, 1 to 4 pass to that receiver (hold and let go on green for a perfect pass), J and L pick a receiver for Space, K quick throw, Space jukes and K dives when running, Shift sprints, Escape pauses."
              style={{ width: L.cssW, height: L.cssH }}
              onPointerDown={(e) => {
                try {
                  e.currentTarget.setPointerCapture(e.pointerId);
                } catch {
                  /* synthetic pointers cannot be captured */
                }
                ctl.pointerDown(e.nativeEvent);
              }}
              onPointerMove={(e) => ctl.pointerMove(e.nativeEvent)}
              onPointerUp={(e) => ctl.pointerUp(e.nativeEvent)}
              onPointerCancel={() => ctl.pointerCancel()}
              onLostPointerCapture={(e) => ctl.lostCapture(e.nativeEvent)}
              onContextMenu={(e) => e.preventDefault()}
            />
            {showHud && phase === "fourth" && ui && <Fourth fg={ui.fg} onPick={(n) => ctl.queuePick(n)} />}
            {showHud && holdPrompt && !tutorialPrompt && (
              <div className="fb-tutorial" role="status">
                <strong>{last === "keys" ? HOLD_PROMPT : "Hold a receiver. Let go on green."}</strong>
                <button
                  type="button"
                  className="fb-link"
                  onClick={() => {
                    holdAt.current = -2;
                    setHoldPrompt(false);
                    useGame.getState().recordBest("football.charged", 3);
                    requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
                  }}
                >
                  Skip
                </button>
              </div>
            )}
            {showHud && tutorialPrompt && (
              <div className="fb-tutorial" role="status">
                <strong>{tutorialPrompt.text}</strong>
                <Hint last={last} phase={tutorialStep === 0 ? "presnap" : tutorialStep === 1 ? "live" : "run"} short />
                <button type="button" className="fb-link" onClick={finishTutorial}>
                  Skip tutorial
                </button>
              </div>
            )}
          </div>
          {showHud && !tutorialPrompt && (
            <div className="fb-dock fb-hint" style={docks.hint} data-quiet={!hintLoud && (ui?.plays ?? 0) >= 3 && charged >= 3 ? "true" : undefined}>
              <Hint last={last} phase={phase} />
            </div>
          )}
          {showHud && phase === "presnap" && ui && last !== "keys" && (
            <div className="fb-dock fb-cards" role="group" aria-label="Play call" style={docks.chips}>
              {ui.deal.map((name, i) => (
                <button
                  key={i}
                  type="button"
                  className="fb-card"
                  aria-pressed={ui.pick === i}
                  onClick={() => {
                    ctl.queuePick(i);
                    sound("ui-select");
                  }}
                >
                  <small>{["Short", "Medium", "Deep"][i]}</small>
                  {name}
                </button>
              ))}
              <button type="button" className="fb-snap" onClick={() => ctl.queueSnap()}>
                Snap
              </button>
            </div>
          )}
          {showRun && (
            <div className="fb-dock fb-acts" style={docks.act}>
              <button type="button" className="fb-snap" onClick={() => ctl.queueAction(1)}>
                Juke
              </button>
              <button type="button" className="fb-snap" onClick={() => ctl.queueAction(2)}>
                Dive
              </button>
            </div>
          )}
          {showHud && kickOn && last !== "keys" && (
            <div className="fb-dock fb-acts" style={docks.act}>
              <button type="button" className="fb-snap" onClick={() => ctl.queueKick()}>
                Kick
              </button>
            </div>
          )}
          {showHud && phase === "rival" && (
            <div className="fb-dock" style={docks.act}>
              <button type="button" className="fb-skip" onClick={() => ctl.queueSnap()}>
                Skip <kbd>Space</kbd>
              </button>
            </div>
          )}
          {showHud && (
            <button type="button" className="fb-pause-btn" style={docks.pause} aria-label="Pause" onClick={() => setPaused(true)}>
              <span aria-hidden="true">II</span>
            </button>
          )}
          {screen === "game" && paused && (
            <Panel box={panelBox} label="Paused">
              <h2>Paused</h2>
              <Menu
                items={[
                  [
                    "Resume",
                    () => {
                      setPaused(false);
                      requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
                    },
                  ],
                  ["Restart", () => start({ ...options.current, seed: options.current.kind === "daily" ? options.current.seed : undefined })],
                  ["Tutorial", startTutorial],
                  ["Main menu", () => toMenu("home")],
                  ["Leave the field", onExit],
                ]}
              />
            </Panel>
          )}
          {screen === "home" && (
            <Panel box={panelBox} label="49ers football">
              <p className="fb-eyebrow">San Francisco 49ers</p>
              <h2>Football</h2>
              <Menu
                items={[
                  [<>Season · {weekLabel(bests)}</>, () => setScreen("season")],
                  ["Play any team", () => setScreen("teams")],
                  [keyboardPlausible() ? LOCAL_LABEL : "2 players · needs a keyboard", startVersus],
                  [<>Daily · Two-Minute Drill{bests?.["football.daily"] ? ` · best ${bests["football.daily"]}` : ""}</>, () => start({ kind: "daily", rival: dayNumber() % 6, team: OPPONENTS[dayNumber() % 31].id, seed: dayNumber() })],
                  ["Tutorial", startTutorial],
                  ["Leave the field", onExit],
                ]}
              />
            </Panel>
          )}
          {screen === "season" && (
            <Panel box={panelBox} label="Season">
              <p className="fb-eyebrow">Season {(bests?.["football.seasons"] ?? 0) + 1}</p>
              <h2>Six weeks to The Championship</h2>
              <ol className="fb-list">
                {RIVALS.map((r, i) => {
                  const t = sched[i];
                  const open = unlocked(bests, i);
                  const stars = starsHeld(bests, i);
                  return (
                    <li key={r.id} data-locked={open ? undefined : "true"}>
                      <Swatch t={t} />
                      <span className="fb-team">
                        <small>{r.name}</small>
                        {fullName(t)}
                        <small>{open ? (stars ? `${"★".repeat(stars)}${"☆".repeat(3 - stars)}` : "☆☆☆") : `Win ${RIVALS[i - 1].name} to unlock`}</small>
                      </span>
                      <button type="button" autoFocus={i === 0} disabled={!open} onClick={() => start({ kind: "season", rival: i, team: t.id })} aria-label={`Play ${r.name}: ${fullName(t)}`}>
                        Play
                      </button>
                    </li>
                  );
                })}
              </ol>
              <button type="button" className="fb-link" onClick={() => setScreen("home")}>
                Back
              </button>
            </Panel>
          )}
          {screen === "teams" && (
            <Panel box={panelBox} label="Play any team">
              <p className="fb-eyebrow">
                Exhibition ·{" "}
                <button type="button" className="fb-link fb-back" onClick={() => setScreen("home")}>
                  Back
                </button>
              </p>
              <h2>Play any team</h2>
              {DIVISIONS.map((div) => (
                <section key={div} className="fb-div">
                  <h3>{div}</h3>
                  <ul className="fb-list fb-grid">
                    {OPPONENTS.filter((o) => o.division === div).map((t) => (
                      <li key={t.id}>
                        <button type="button" className="fb-pick" onClick={() => start({ kind: "exhibition", rival: t.tier, team: t.id })}>
                          <Swatch t={t} />
                          <span className="fb-team">
                            {fullName(t)}
                            <small>{"●".repeat(t.tier + 1)}{bests?.[`football.beat.${t.id}`] ? " · beaten ✓" : ""}</small>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <button type="button" className="fb-link" onClick={() => setScreen("home")}>
                Back
              </button>
            </Panel>
          )}
          {screen === "result" && result && (
            <Panel box={panelBox} label="Final">
              <p className="fb-eyebrow">{result.kind === "daily" ? "Two-Minute Drill" : result.won ? "Final · win" : "Final"}</p>
              <ResultCard
                score={result.score}
                unit="points"
                best={result.best}
                game="football"
                detail={`49ers ${result.us} · ${teamById(result.team).name} ${result.them}${result.kind === "season" ? ` · ${"★".repeat(result.stars) || "no stars"}` : ""}`}
                onReplay={() => start({ kind: result.kind, rival: result.rival, team: result.team, seed: result.kind === "daily" ? dayNumber() : undefined })}
                onBack={() => setScreen(result.kind === "exhibition" ? "teams" : result.kind === "season" ? "season" : "home")}
                backLabel={result.kind === "exhibition" ? "Teams" : result.kind === "season" ? "Season" : "Menu"}
              />
              {result.unlockedNext && (
                <button type="button" className="fb-next" onClick={() => start({ kind: "season", rival: result.rival + 1, team: sched[result.rival + 1].id })}>
                  Next: {RIVALS[result.rival + 1].name} vs the {sched[result.rival + 1].name}
                </button>
              )}
            </Panel>
          )}
          {rotHint && (
            <div className="fb-rot" role="status">
              <strong>Turn your phone sideways</strong>
              <span className="fb-rot-icon" aria-hidden="true" />
              <button type="button" className="fb-link" onClick={goUpright}>
                Play upright instead
              </button>
            </div>
          )}
        </div>
      </section>
    </Html>
  );
}

/** P2's team on the versus card (mouse; the arrow keys belong to P2's key test there). */
const vsPick = { id: "sea" };
function TeamPick({ player }: { player: 0 | 1 }) {
  const [id, setId] = useState(vsPick.id);
  if (player === 0) return <p className="vs-note">Plays the San Francisco 49ers</p>;
  return (
    <label className="vs-note">
      Plays the{" "}
      <select
        value={id}
        onChange={(e) => {
          vsPick.id = e.target.value;
          setId(e.target.value);
        }}
      >
        {OPPONENTS.map((t) => (
          <option key={t.id} value={t.id}>
            {fullName(t)}
          </option>
        ))}
      </select>
    </label>
  );
}

function weekLabel(bests: Readonly<Record<string, number>> | undefined) {
  let w = 0;
  while (w < 5 && unlocked(bests, w + 1)) w++;
  return RIVALS[w].name;
}

function Swatch({ t }: { t: NflTeam }) {
  return <span className="fb-swatch" aria-hidden="true" style={{ background: t.primary, borderColor: t.secondary, color: t.trim }} />;
}

function Panel({ box, label, children }: { box: CSSProperties; label: string; children: ReactNode }) {
  return (
    <div className={Number(box.height) < 420 ? "fb-panel-box fb-compact" : "fb-panel-box"} style={box}>
      <div className="fb-panel" role="dialog" aria-label={label}>
        {children}
      </div>
    </div>
  );
}

function Menu({ items }: { items: [ReactNode, () => void][] }) {
  const first = useCallback((b: HTMLButtonElement | null) => b?.focus({ preventScroll: true }), []);
  return (
    <div className="fb-menu">
      {items.map(([label, go], i) => (
        <button key={i} type="button" ref={i === 0 ? first : undefined} onClick={go}>
          {label}
        </button>
      ))}
    </div>
  );
}

function Fourth({ fg, onPick }: { fg: number | null; onPick: (n: number) => void }) {
  const first = useCallback((b: HTMLButtonElement | null) => b?.focus({ preventScroll: true }), []);
  return (
    <div
      className="fb-fourth"
      role="group"
      aria-label="Fourth down"
      onKeyDown={(e) => {
        if (!e.key.startsWith("Arrow")) return;
        const list = Array.from(e.currentTarget.querySelectorAll("button"));
        const i = list.indexOf(document.activeElement as HTMLButtonElement);
        const n = list[(i + (e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : list.length - 1)) % list.length];
        n?.focus();
        e.preventDefault();
      }}
    >
      <p>4th down</p>
      <button type="button" ref={first} onClick={() => onPick(1)}>
        Go for it
      </button>
      {fg !== null && (
        <button type="button" onClick={() => onPick(2)}>
          Field goal · {fg} yd
        </button>
      )}
      <button type="button" onClick={() => onPick(3)}>
        Punt
      </button>
    </div>
  );
}
