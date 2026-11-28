/**
 * Lantern League: the arcade football mode (lazy chunk). A DOM canvas in a
 * drei <Html fullscreen> overlay over the live stadium, so it costs no
 * WebGL draws or programs. Field goals and PATs hand off to the stadium's
 * 3D kick (`requestKick`), then the pixel field comes back.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import {
  applyKick,
  bestsFor,
  botInput,
  botMemory,
  createGame,
  DT,
  EV_OVER,
  EV_CATCH,
  EV_THROW,
  EV_TD,
  fourthDownOptions,
  hashGame,
  kickSpec,
  leadPoint,
  newInput,
  PLAYS,
  RIVALS,
  starsFor,
  starsHeld,
  unlocked,
  dailyScore,
  step as stepGame,
  BOT_NAMES,
  type BotName,
  type GameState,
  type KickResult,
  type Mode,
  type GameOptions,
} from "../../core/football";
import { useGame } from "../../core/store";
import { claimEscape } from "../../core/gameMode";
import { registerGameQa, gameQa } from "../../core/gameQa";
import { dayNumber, reportRun } from "../../core/daily";
import { sound } from "../../core/sound";
import { screenOverlayNoOcclude } from "../../world/screenOverlay";
import { ResultCard } from "../../ui/ResultCard";
import { juice } from "../juice/Juice";
import { throwOpenness } from "../../core/football/throw";
import { buildAtlas, buildField, TEAMS, type Atlas } from "./atlas";
import { boardRows, BOARD_H, paintBoard } from "./board";
import { camFor, follow, layoutFor, PX_PER_YD, type Layout } from "./camera";
import { FootballInput, type LastInput } from "./input";
import { playEvent, reducedMotion } from "./sfx";
import { drawFrame, receiverAt, type ViewState } from "./view";
import { Hint, TUTORIAL } from "./hud";
import "./football.css";

export type KickSpec = ReturnType<typeof kickSpec>;
export type FootballProps = {
  onExit: () => void;
  /** Runs one 3D kick for this attempt; resolves with its result. */
  requestKick: (spec: KickSpec, label: string) => Promise<string>;
  /** Paused, or a panel is open. */
  hidden: boolean;
  /** Text for the stadium's 3D scoreboard. */
  setBoard?: (text: string) => void;
};

type Screen = "table" | "game" | "result";
type StartOptions = Omit<GameOptions, "seed"> & { seed?: number };
type Ui = {
  phase: GameState["phase"];
  pick: number;
  deal: [string, string, string];
  fg: number | null;
  rows: string;
  plays: number;
  mode: Mode;
};
type Result = { us: number; them: number; won: boolean; stars: number; rival: number; mode: Mode; score: number; best: boolean; unlockedNext: boolean };

const TUTORIAL_SEED = 4242;
const rivalTeam = (i: number) => TEAMS[RIVALS[i].id];

export default function FootballApp({ onExit, requestKick, hidden, setBoard }: FootballProps) {
  const gl = useThree((s) => s.gl);
  const portal = useMemo(() => ({ current: gl.domElement.parentElement! }), [gl]);
  const bests = useGame((s) => s.save.bests);
  const [screen, setScreen] = useState<Screen>("table");
  const [paused, setPaused] = useState(false);
  const [kicking, setKicking] = useState(false);
  const [last, setLast] = useState<LastInput>("keys");
  const [hintLoud, setHintLoud] = useState(true);
  const [ui, setUi] = useState<Ui | null>(null);
  const [layout, setLayout] = useState<Layout>(() => layoutFor(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1));
  const [result, setResult] = useState<Result | null>(null);
  const [tutorialStep, setTutorialStep] = useState(-1);

  const game = useRef<GameState | null>(null);
  const options = useRef<GameOptions>({ seed: 1 });
  const input = useRef(newInput());
  const bot = useRef<{ name: BotName; mem: ReturnType<typeof botMemory> } | null>(null);
  const atlas = useRef<{ id: string; atlas: Atlas; field: HTMLCanvasElement } | null>(null);
  const board = useMemo(() => document.createElement("canvas"), []);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  const wrap = useRef<HTMLDivElement | null>(null);
  const view = useRef<ViewState | null>(null);
  const camVel = useRef({ v: 0 });
  const acc = useRef(0);
  const boardKey = useRef(-1);
  const uiKey = useRef(-1);
  const kickPending = useRef(false);
  const frameMs = useRef(new Float32Array(120));
  const frameN = useRef(0);
  const shakeT = useRef(0);
  const tutorial = useRef(-1);
  /** QA only: game-time rate (slow swiftshader frames make scripted reads coarse). */
  const rate = useRef(1);
  const stateRef = useRef({ screen, paused, hidden, kicking });
  stateRef.current = { screen, paused, hidden, kicking };

  const live = () => {
    const st = stateRef.current;
    return st.screen === "game" && !st.paused && !st.hidden && !st.kicking;
  };
  const ctl = useMemo(
    () =>
      new FootballInput(
        () => game.current,
        () => view.current,
        () => live(),
      ),
    [],
  );
  useEffect(() => {
    ctl.onLast = (l) => {
      setLast(l);
      setHintLoud(true);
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
    const update = () => setLayout(layoutFor(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1));
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    const mq = matchMedia(`(resolution: ${window.devicePixelRatio || 1}dppx)`);
    mq.addEventListener?.("change", update);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
      mq.removeEventListener?.("change", update);
    };
  }, []);
  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    c.width = layout.LW;
    c.height = layout.LH;
    boardKey.current = -1;
    if (view.current) {
      view.current.LW = layout.LW;
      view.current.LH = layout.LH;
    }
  }, [layout, screen]);

  /* ------------------------------------------------------------- start */
  const start = useCallback(
    (o: StartOptions) => {
      const opts: GameOptions = { ...o, seed: o.seed ?? Math.floor(Math.random() * 1e9) };
      options.current = opts;
      const s = createGame(opts);
      game.current = s;
      const id = RIVALS[s.rival].id;
      // Atlas + field strip: once per game (and per rival), off the first play frame.
      if (!atlas.current || atlas.current.id !== id) atlas.current = { id, atlas: buildAtlas(id), field: buildField(id) };
      view.current = {
        LW: layout.LW,
        LH: layout.LH,
        camY: camFor(s.los, 0.3, layout.LH),
        atlas: atlas.current.atlas,
        field: atlas.current.field,
        board,
        aim: ctl.aim,
        hover: 0,
        keys: true,
        shakeX: 0,
        shakeY: 0,
        throwT: 9,
        catchT: 9,
        cheer: false,
        time: 0,
      };
      camVel.current.v = 0;
      acc.current = 0;
      boardKey.current = uiKey.current = -1;
      kickPending.current = false;
      setKicking(false);
      setPaused(false);
      setResult(null);
      setScreen("game");
      tutorial.current = opts.mode === "tutorial" ? 0 : -1;
      setTutorialStep(tutorial.current);
      ctl.cancel();
      sound("ui-confirm");
      requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
    },
    [board, ctl, layout.LH, layout.LW],
  );
  const tutorialDone = (bests?.["football.tutorial"] ?? 0) >= 1;
  // First launch: straight into the three-prompt tutorial.
  const firstRun = useRef(true);
  useEffect(() => {
    if (!firstRun.current) return;
    firstRun.current = false;
    if (!tutorialDone) start({ seed: TUTORIAL_SEED, rival: 0, mode: "tutorial" });
  }, [start, tutorialDone]);

  const finishTutorial = useCallback(() => {
    useGame.getState().recordBest("football.tutorial", 1);
    tutorial.current = -1;
    setTutorialStep(-1);
    game.current = null;
    setScreen("table");
  }, []);

  /* ------------------------------------------------------------ finish */
  const finish = useCallback(() => {
    const s = game.current;
    if (!s) return;
    if (s.mode === "tutorial") return finishTutorial();
    const store = useGame.getState();
    const before = store.save.bests;
    const r = { mode: s.mode === "daily" ? ("daily" as const) : ("season" as const), rival: s.rival, us: s.score[0], them: s.score[1], won: s.score[0] > s.score[1], td: s.stats.td, picks: s.stats.picks, turnovers: s.stats.turnovers, yards: s.stats.yards };
    const wasOpen = unlocked(before, Math.min(5, s.rival + 1));
    let best = false;
    for (const [k, v, rule] of bestsFor(r, before)) {
      const out = rule === "count" ? store.countBest(k) : store.recordBest(k, v);
      if ((k === "football.daily" || k === "football.points") && out?.improved) best = true;
    }
    const score = r.mode === "daily" ? dailyScore(r) : r.us;
    reportRun("football", {
      mode: r.mode,
      score,
      daily: r.mode === "daily",
      won: r.won,
      stats: r.mode === "daily" ? { td: r.td, picks: r.picks } : { td: r.td, picks: r.picks, opponent: RIVALS[s.rival].id },
    });
    const stars = starsFor(r.won, r.us - r.them, r.turnovers);
    setResult({ us: r.us, them: r.them, won: r.won, stars, rival: s.rival, mode: s.mode, score, best, unlockedNext: r.mode === "season" && r.won && s.rival < 5 && !wasOpen });
    sound(r.won ? "win" : "lose");
    setScreen("result");
  }, [finishTutorial]);

  /* ---------------------------------------------------------- the kick */
  const kick = useCallback(() => {
    const s = game.current;
    if (!s || kickPending.current) return;
    kickPending.current = true;
    const spec = kickSpec(s);
    const label = spec.kind === "pat" ? "EXTRA POINT" : spec.kind === "tie" ? "KICK TO WIN" : `${spec.yards}-YARD FIELD GOAL`;
    setKicking(true);
    // The column dissolve runs 200 ms (instant with reduced motion) before the 3D kick.
    setTimeout(
      () => {
        requestKick(spec, label).then((res) => {
          if (game.current !== s) return;
          applyKick(s, res as KickResult);
          kickPending.current = false;
          setKicking(false);
          requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
        });
      },
      reducedMotion() ? 0 : 200,
    );
  }, [requestKick]);

  /* ----------------------------------------------------------- the loop */
  useFrame((_, delta) => {
    const s = game.current,
      v = view.current,
      c = canvas.current;
    if (!s || !v || !c || screen !== "game") return;
    const t0 = performance.now();
    if (live()) {
      // Up to 0.5 s per frame so a slow frame does not slow the game down.
      let dt = juice.clock.scaled(Math.min(delta, 0.5)) * rate.current;
      // Tutorial prompt 2: time slows while the open man is open.
      if (tutorial.current === 1 && s.phase === "live" && s.firstOpen >= 0) dt *= 0.35;
      acc.current += dt;
      let n = 0;
      while (acc.current >= DT && n < 30) {
        acc.current -= DT;
        n++;
        const inp = bot.current ? botInput(bot.current.name, s, bot.current.mem, input.current) : ctl.fill(input.current, s);
        const prev = s.phase;
        stepGame(s, inp);
        for (let e = 0; e < s.eventCount; e++) {
          const ev = s.events[e];
          const shake = playEvent(ev);
          if (shake && !reducedMotion()) shakeT.current = 0.15;
          if (ev === EV_THROW) v.throwT = 0;
          if (ev === EV_CATCH) v.catchT = 0;
          if (ev === EV_TD) v.cheer = true;
          if (ev === EV_OVER) setTimeout(finish, 900);
        }
        if (prev !== s.phase && s.phase === "presnap") v.cheer = false;
        // Tutorial flow (prompts 1–3, cannot be lost).
        if (s.mode === "tutorial") {
          if (s.phase === "fourth") s.phase = "presnap";
          const step = s.phase === "presnap" ? 0 : s.phase === "live" ? 1 : s.phase === "air" || s.phase === "run" ? 2 : tutorial.current;
          if (step !== tutorial.current) {
            tutorial.current = step;
            setTutorialStep(step);
          }
        }
        if (s.phase === "kick" && !kickPending.current) kick();
        if (s.phase === "kick" || s.phase === "over") break;
      }
      if (acc.current > DT * 30) acc.current = 0;
    }
    // Camera: pre-snap LOS at 30%; live, the carrier with 4 yd look-ahead; in the air 60% to the landing spot.
    const rawDt = Math.min(delta, 0.1);
    v.throwT += rawDt;
    v.catchT += rawDt;
    let focus = s.los,
      at = 0.3;
    if (s.phase === "air") {
      focus = s.y[0] + (s.ball[6] - s.y[0]) * 0.6;
      at = 0.45;
    } else if (s.phase === "run" || s.phase === "dead") {
      const cy = s.carrier >= 0 ? s.y[s.carrier] : s.los;
      focus = cy + 4;
      at = 0.4;
    }
    const target = camFor(focus, at, v.LH);
    const cam = follow(v.camY, camVel.current, target, rawDt);
    v.camY = Math.round(cam * PX_PER_YD) / PX_PER_YD;
    shakeT.current = Math.max(0, shakeT.current - rawDt);
    v.shakeX = shakeT.current > 0 ? (Math.floor(shakeT.current * 60) % 2 ? 1 : -1) : 0;
    v.shakeY = 0;
    v.hover = ctl.hover;
    v.keys = ctl.last === "keys";
    // Board: repaint only when its text changes.
    const key = s.boardRev * 1000 + Math.ceil(s.clock);
    if (key !== boardKey.current) {
      boardKey.current = key;
      const rows = boardRows(s);
      paintBoard(board, Math.max(60, v.LW - 4), rows);
      setBoard?.(`LANTERNS ${s.score[0]} · ${rivalTeam(s.rival).board} ${s.score[1]}`);
    }
    if (s.boardRev !== uiKey.current) {
      uiKey.current = s.boardRev;
      const rows = boardRows(s);
      const f = s.phase === "fourth" ? fourthDownOptions(s).fieldGoal : null;
      setUi({ phase: s.phase, pick: s.pick, deal: [PLAYS[s.deal[0]].name, PLAYS[s.deal[1]].name, PLAYS[s.deal[2]].name], fg: f, rows: `${rows[0]}, ${rows[2]}. ${rows[1]}. ${rows[3]}.`, plays: s.stats.plays, mode: s.mode });
    }
    const g = c.getContext("2d");
    if (g) drawFrame(g, s, v);
    const ms = performance.now() - t0;
    frameMs.current[frameN.current++ % frameMs.current.length] = ms;
  });

  /* ------------------------------------------------------------ escape */
  useEffect(
    () =>
      claimEscape("football", () => {
        if (ctl.dragging) {
          ctl.cancel();
          return;
        }
        if (stateRef.current.screen !== "game") return false;
        if (stateRef.current.kicking) return;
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
  }, [screen]);
  const measure = useCallback(() => {
    const r = canvas.current?.getBoundingClientRect();
    if (r) ctl.rect = { left: r.left, top: r.top, width: r.width, height: r.height };
  }, [ctl]);
  useEffect(() => {
    measure();
  });

  /* ---------------------------------------------------------------- QA */
  const qa = useRef({ start, finish, setPaused });
  qa.current = { start, finish, setPaused };
  useEffect(
    () =>
      registerGameQa("football", {
        state: () => {
          const s = game.current;
          const sorted = Array.from(frameMs.current.slice(0, Math.min(frameN.current, 120))).sort((a, b) => a - b);
          const vw = view.current;
          const rx: number[][] = [];
          const open: number[] = [];
          const read: number[] = [];
          const dragTo: number[][] = [];
          if (s && vw) {
            const out = new Float64Array(2);
            const r = ctl.rect;
            for (let i = 1; i <= 4; i++) {
              receiverAt(vw, s, i, out);
              rx.push([r.left + (out[0] * r.width) / vw.LW, r.top + (out[1] * r.height) / vw.LH]);
              let dd = 99;
              for (let k = 7; k < 14; k++) dd = Math.min(dd, Math.hypot(s.x[k] - s.x[i], s.y[k] - s.y[i]));
              open.push(s.y[i] >= s.los + 1 ? +dd.toFixed(2) : 0);
              read.push(leadPoint(s, i)[1] >= s.los + 1 ? +throwOpenness(s, i).toFixed(2) : 0);
              // A slingshot drag (client px) that lands on this receiver's lead point.
              const l = leadPoint(s, i);
              const dx = l[0] - s.x[0],
                dy = l[1] - s.y[0];
              const d = Math.hypot(dx, dy) || 1;
              const len = (Math.min(46, d) / 46) * 0.38 * r.height;
              const sx = r.left + r.width / 2,
                sy = r.top + r.height * 0.45;
              dragTo.push([sx, sy, sx - (dx / d) * len, sy + (dy / d) * len]);
            }
          }
          return {
            screen: stateRef.current.screen,
            paused: stateRef.current.paused,
            kicking: stateRef.current.kicking,
            phase: s?.phase ?? null,
            mode: s?.mode ?? null,
            quarter: s?.quarter ?? 0,
            clock: s?.clock ?? 0,
            down: s?.down ?? 0,
            toGo: s?.toGo ?? 0,
            ballOn: s?.los ?? 0,
            score: s ? [s.score[0], s.score[1]] : [0, 0],
            rival: s ? RIVALS[s.rival].id : null,
            selected: s?.selected ?? 0,
            lastInput: ctl.last,
            scale: { k: layout.k, LW: layout.LW, LH: layout.LH },
            hash: s ? hashGame(s) : 0,
            frameMs: sorted.length ? sorted[sorted.length >> 1] : 0,
            receivers: rx,
            open,
            read,
            t: s?.t ?? 0,
            dragTo,
            stats: s ? { ...s.stats } : null,
            tutorial: tutorial.current,
            end: s?.end ?? null,
          };
        },
        act: (name, value) => {
          const s = game.current;
          if (name === "start") {
            const o = (value ?? {}) as { mode?: Mode; rival?: string | number; seed?: number; debug?: GameOptions["debug"] };
            const rival = typeof o.rival === "string" ? Math.max(0, RIVALS.findIndex((r) => r.id === o.rival)) : (o.rival ?? 0);
            bot.current = null;
            qa.current.start({ mode: o.mode ?? "season", rival: o.mode === "daily" ? dayNumber() % 6 : rival, seed: o.mode === "daily" ? dayNumber() : (o.seed ?? 7), debug: o.debug });
          } else if (name === "pick") ctl.queuePick(Number(value));
          else if (name === "snap") ctl.queueSnap();
          else if (name === "throw") ctl.queueTarget(Number(value));
          else if (name === "bot") bot.current = value && BOT_NAMES.includes(value as BotName) ? { name: value as BotName, mem: botMemory(7) } : null;
          else if (name === "skip" && s?.phase === "rival") ctl.queueSnap();
          else if (name === "kick") {
            const st = gameQa("stadium");
            if (value === "miss") {
              st?.act?.("lock", 0.05);
              st?.act?.("lock", 0.05);
            } else {
              st?.act?.("perfect");
              st?.act?.("perfect");
            }
          } else if (name === "finish" && s) {
            if (value !== "loss" && s.score[0] <= s.score[1]) s.score[0] = s.score[1] + 14;
            s.phase = "over";
            qa.current.finish();
          } else if (name === "pause") qa.current.setPaused(!!value);
          else if (name === "rate") rate.current = Math.max(0.05, Math.min(1, Number(value) || 1));
        },
      }),
    [ctl, layout],
  );

  /* ---------------------------------------------------------------- UI */
  const phase = ui?.phase ?? "presnap";
  const k = layout.k / layout.dpr;
  const boardBottom = (2 + BOARD_H + 3) * k;
  const tutorialPrompt = tutorialStep >= 0 && screen === "game" ? TUTORIAL[Math.min(2, tutorialStep)] : null;
  const showHud = screen === "game" && !paused && !kicking;
  const hidden2 = hidden;

  return (
    <Html onOcclude={screenOverlayNoOcclude} fullscreen portal={portal} zIndexRange={[38, 38]} calculatePosition={(_o, _c, size) => [size.width / 2, size.height / 2]}>
      <section
        className="fb-root"
        data-hidden={hidden2 || kicking ? "true" : undefined}
        data-away={hidden2 ? "true" : undefined}
        aria-label="Lantern League football"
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
        {screen === "game" && (
          <div className="fb-frame" ref={wrap} data-kicking={kicking ? "true" : undefined} style={{ left: layout.left, top: layout.top, width: layout.cssW, height: layout.cssH }}>
            <canvas
              ref={canvas}
              className="fb-canvas"
              width={layout.LW}
              height={layout.LH}
              tabIndex={0}
              role="application"
              aria-label="Football field. Keys: arrows or WASD move, 1 to 4 pick a receiver, hold Space to throw, Shift sprints, Escape pauses."
              style={{ width: layout.cssW, height: layout.cssH }}
              onPointerDown={(e) => {
                measure();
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
            {showHud && (
              <div className="fb-hint" data-quiet={!hintLoud && (ui?.plays ?? 0) >= 3 ? "true" : undefined} style={{ top: boardBottom }}>
                <Hint last={last} phase={phase} />
              </div>
            )}
            {showHud && tutorialPrompt && (
              <div className="fb-tutorial" role="status" style={{ top: boardBottom + 34 }}>
                <strong>{tutorialPrompt.text}</strong>
                <Hint last={last} phase={tutorialStep === 0 ? "presnap" : tutorialStep === 1 ? "live" : "run"} short />
                <button type="button" className="fb-link" onClick={finishTutorial}>
                  Skip tutorial
                </button>
              </div>
            )}
            {showHud && phase === "presnap" && ui && (
              <div className="fb-cards" role="group" aria-label="Play call">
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
            {showHud && (
              <button type="button" className="fb-pause-btn" style={{ top: boardBottom + 30 }} aria-label="Pause" onClick={() => setPaused(true)}>
                <span aria-hidden="true">II</span>
              </button>
            )}
            {showHud && phase === "fourth" && ui && <Fourth fg={ui.fg} onPick={(n) => ctl.queuePick(n)} />}
            {showHud && phase === "rival" && (
              <button type="button" className="fb-skip" onClick={() => ctl.queueSnap()}>
                Skip <kbd>Space</kbd>
              </button>
            )}
          </div>
        )}
        {screen === "game" && paused && (
          <div className="fb-panel fb-pause" role="dialog" aria-label="Paused">
            <h2>Paused</h2>
            <PauseMenu
              onResume={() => {
                setPaused(false);
                requestAnimationFrame(() => canvas.current?.focus({ preventScroll: true }));
              }}
              onRestart={() => start({ ...options.current, seed: options.current.mode === "daily" ? options.current.seed : undefined })}
              onTutorial={() => start({ seed: TUTORIAL_SEED, rival: 0, mode: "tutorial" })}
              onTable={() => {
                game.current = null;
                setPaused(false);
                setScreen("table");
              }}
              onLeave={onExit}
            />
          </div>
        )}
        {screen === "table" && <LeagueTable bests={bests} onPlay={(rival) => start({ rival, mode: "season" })} onDaily={() => start({ rival: dayNumber() % 6, mode: "daily", seed: dayNumber() })} onTutorial={() => start({ seed: TUTORIAL_SEED, rival: 0, mode: "tutorial" })} onLeave={onExit} />}
        {screen === "result" && result && (
          <div className="fb-panel fb-result">
            <p className="fb-eyebrow">{result.mode === "daily" ? "Two-Minute Drill" : result.won ? "Final · win" : "Final"}</p>
            <ResultCard
              score={result.score}
              unit="points"
              best={result.best}
              game="football"
              detail={`Lanterns ${result.us} · ${RIVALS[result.rival].name} ${result.them}${result.mode === "season" ? ` · ${"★".repeat(result.stars) || "no stars"}` : ""}`}
              onReplay={() => start({ rival: result.rival, mode: result.mode, seed: result.mode === "daily" ? dayNumber() : undefined })}
              onBack={() => setScreen("table")}
              backLabel="League table"
            />
            {result.unlockedNext && (
              <button type="button" className="fb-next" onClick={() => start({ rival: result.rival + 1, mode: "season" })}>
                Next rival: {RIVALS[result.rival + 1].name}
              </button>
            )}
          </div>
        )}
        {screen !== "game" && (
          <button type="button" className="fb-close" onClick={onExit} aria-label="Leave football">
            Leave
          </button>
        )}
      </section>
    </Html>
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

function PauseMenu({ onResume, onRestart, onTutorial, onTable, onLeave }: { onResume: () => void; onRestart: () => void; onTutorial: () => void; onTable: () => void; onLeave: () => void }) {
  const first = useCallback((b: HTMLButtonElement | null) => b?.focus({ preventScroll: true }), []);
  return (
    <div className="fb-menu" role="dialog" aria-label="Paused">
      <button type="button" ref={first} onClick={onResume}>
        Resume
      </button>
      <button type="button" onClick={onRestart}>
        Restart
      </button>
      <button type="button" onClick={onTutorial}>
        Tutorial
      </button>
      <button type="button" onClick={onTable}>
        League table
      </button>
      <button type="button" onClick={onLeave}>
        Leave the field
      </button>
    </div>
  );
}

function LeagueTable({ bests, onPlay, onDaily, onTutorial, onLeave }: { bests: Readonly<Record<string, number>> | undefined; onPlay: (i: number) => void; onDaily: () => void; onTutorial: () => void; onLeave: () => void }) {
  const first = useCallback((b: HTMLButtonElement | null) => b?.focus({ preventScroll: true }), []);
  const daily = bests?.["football.daily"] ?? 0;
  return (
    <div className="fb-panel fb-table" role="dialog" aria-label="Lantern League">
      <p className="fb-eyebrow">Lantern League</p>
      <h2>Pick a rival</h2>
      <ol className="fb-rivals">
        {RIVALS.map((r, i) => {
          const open = unlocked(bests, i);
          const stars = starsHeld(bests, i);
          const t = TEAMS[r.id];
          return (
            <li key={r.id} data-locked={open ? undefined : "true"}>
              <span className="fb-pennant" aria-hidden="true" style={{ background: t.jersey, borderColor: t.helmet }} />
              <span className="fb-team">
                {r.name}
                <small>{open ? (stars ? `${"★".repeat(stars)}${"☆".repeat(3 - stars)}` : "☆☆☆") : `Beat the ${RIVALS[i - 1].name} to unlock`}</small>
              </span>
              <button type="button" ref={i === 0 ? first : undefined} disabled={!open} onClick={() => onPlay(i)} aria-label={`Play the ${r.name}`}>
                Play
              </button>
            </li>
          );
        })}
      </ol>
      <div className="fb-row">
        <button type="button" onClick={onDaily}>
          Daily · Two-Minute Drill{daily ? ` · best ${daily}` : ""}
        </button>
        <button type="button" onClick={onTutorial}>
          Tutorial
        </button>
        <button type="button" className="fb-link" onClick={onLeave}>
          Leave the field
        </button>
      </div>
    </div>
  );
}
