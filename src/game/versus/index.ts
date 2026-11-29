/**
 * Local versus chunk (PLAN_LOCAL_VS): two friends on one laptop keyboard.
 * Loaded through core/localVersus `loadVersus()` when someone picks
 * "2 players · same keyboard". Owns the key capture (only while a versus
 * card or match is up), the setup card with its live key test, the score
 * bar and legends, the pause "Ready" hold and the result. Never saves:
 * the sitting's tally lives in memory.
 */
import { createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import type { PadButton } from "../core/keymap";
import { versus, type Pad } from "../core/localVersus";
import { claimEscape, useGameMode } from "../core/gameMode";
import { keys } from "../core/input";
import { useGame } from "../core/store";
import { createLocalInput, type LocalInput } from "./localInput";
import { keyLabel, loadLayout, p2Colour } from "./glyphs";
import { useVs, type Item, type ResultInfo, type Start } from "./store";
import { Overlay } from "./ui";
import * as badminton from "./badminton";
import { exposeQa } from "../../stage/qa";
import "./versus.css";

export const READY_HOLD_MS = 1500;
export const RESULT_LOCK_MS = 1200;
export const COUNT_MS = 600;

let input: LocalInput | null = null;
let root: Root | null = null;
let host: HTMLElement | null = null;
let unEscape: (() => void) | null = null;
let unPause: (() => void) | null = null;
let unMode: (() => void) | null = null;
const timers = new Set<number>();
const later = (ms: number, fn: () => void) => {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
};
const clearTimers = () => {
  timers.forEach((id) => window.clearTimeout(id));
  timers.clear();
};
const guard = (e: BeforeUnloadEvent) => {
  e.preventDefault();
  e.returnValue = "";
};

/** Keys belong to the versus players on the card and while the ball is live. */
function capturing(e: KeyboardEvent) {
  const s = useVs.getState();
  if (s.phase === "card" || s.phase === "count") return true;
  if (s.phase === "play") return !s.blocked || s.readyHold;
  if (s.phase === "result") {
    // After the lockout, Enter / Space may press a focused result button.
    const t = e.target as Element | null;
    return s.locked || !(t instanceof Element && t.closest(".vs-result button"));
  }
  return false;
}

function mount() {
  if (root) return;
  host = document.createElement("div");
  host.className = "vs-host";
  (document.querySelector(".game-shell") ?? document.body).append(host);
  root = createRoot(host);
  root.render(createElement(Overlay));
}

function setLive() {
  const s = useVs.getState();
  versus.live = s.phase === "play" && !s.blocked && !s.readyHold;
}

function watchPause() {
  let was = false;
  unPause = useGame.subscribe((g) => {
    const blocked = g.paused || g.panel !== "none";
    if (blocked === was) return;
    was = blocked;
    input?.clear();
    if (blocked) useVs.setState({ blocked: true });
    else {
      // Both players need their hands back: hold the sim a beat.
      useVs.setState({ blocked: false, readyHold: true });
      later(READY_HOLD_MS, () => {
        useVs.setState({ readyHold: false });
        input?.flush();
        setLive();
      });
    }
    setLive();
  });
}

function countIn() {
  useVs.setState((s) => ({ phase: "count", count: 3, cardCount: s.phase === "card", result: null, locked: false }));
  setLive();
  for (let k = 1; k <= 3; k++)
    later(COUNT_MS * k, () => {
      if (k < 3) return useVs.setState({ count: 3 - k });
      const s = useVs.getState();
      if (s.phase !== "count" || !s.start) return;
      keys.clear();
      input?.flush();
      (document.activeElement as HTMLElement | null)?.blur?.();
      useVs.setState({ phase: "play", count: 0, score: [0, 0], line: "", legends: [[], []] });
      window.addEventListener("beforeunload", guard);
      s.start.onGo();
      setLive();
    });
}

/** QA builds: each game's driver puts its snapshot and acts here. */
export const qa: { state: () => unknown; act: (name: string, value?: unknown) => void } = { state: () => null, act: () => {} };

export const api = {
  badminton,
  /** Opens the setup card for a game; the countdown then calls `onGo`. */
  start(opts: Start) {
    if (useVs.getState().phase !== "idle") api.end(false);
    const p1 = useGame.getState().save.color || "#2f8f83";
    input = createLocalInput(window, { capturing, onChange: () => useVs.setState((s) => ({ keys: s.keys + 1 })) });
    keys.clear();
    versus.on = true;
    versus.game = opts.game;
    useVs.setState({ phase: "card", start: opts, colours: [p1, p2Colour(p1)], hold: [0, 0], ready: [false, false], count: 0, result: null, blocked: false, readyHold: false });
    setLive();
    const mode = opts.mode;
    if (mode) {
      if (opts.escape)
        unEscape = claimEscape(mode, () => {
          if (useVs.getState().phase !== "play") return false;
          useGame.setState({ paused: true });
        });
      // The game mode ended under us (pause "Leave game", a scene change): leave too.
      let seen = false;
      unMode = useGameMode.subscribe((m) => {
        if (m.active?.id === mode) seen = true;
        else if (seen) api.end();
      });
    }
    watchPause();
    void loadLayout().then(() => useVs.setState((s) => ({ keys: s.keys + 1 })));
    (document.activeElement as HTMLElement | null)?.blur?.();
    mount();
  },
  /** Both players are ready (the card calls this). */
  go: countIn,
  read(player: 0 | 1, out: Pad): Pad {
    return input ? input.read(player, out) : out;
  },
  held(player: 0 | 1, button: PadButton) {
    return !!input?.isHeld(player, button);
  },
  heldCode(code: string) {
    return !!input?.held.has(code);
  },
  /** The shown key for a button ("Space", "K", "WASD", "Arrows"). */
  key: keyLabel,
  colours: () => useVs.getState().colours,
  /** Score bar, status line and legends (call when they change, not per frame). */
  hud(patch: { score?: [number, number]; line?: string; legends?: [readonly Item[], readonly Item[]] }) {
    useVs.setState(patch);
  },
  /** The match is over: winner line, tally, Rematch (after a lockout) and Back. */
  result(r: ResultInfo) {
    const s = useVs.getState();
    if (s.phase !== "play" || !s.start) return;
    const game = s.start.game;
    const t = [...(s.tally[game] ?? [0, 0])] as [number, number];
    if (r.winner !== null) t[r.winner]++;
    window.removeEventListener("beforeunload", guard);
    useVs.setState({ phase: "result", result: r, locked: true, tally: { ...s.tally, [game]: t } });
    setLive();
    later(RESULT_LOCK_MS, () => {
      useVs.setState({ locked: false });
      document.querySelector<HTMLButtonElement>(".vs-result .vs-primary")?.focus();
    });
  },
  /** A game's own pause (Banner Rush): keys go back to its dialog; it counts back in itself. */
  block(on: boolean) {
    input?.clear();
    useVs.setState({ blocked: on });
    setLive();
  },
  qa,
  rematch() {
    if (useVs.getState().phase === "result" && !useVs.getState().locked) countIn();
  },
  /** Leave versus: drops the key capture and the overlay. */
  end(callBack = true) {
    const s = useVs.getState();
    clearTimers();
    window.removeEventListener("beforeunload", guard);
    unEscape?.();
    unPause?.();
    unMode?.();
    unEscape = unPause = unMode = null;
    input?.dispose();
    input = null;
    keys.clear();
    versus.on = versus.live = false;
    versus.game = "";
    useVs.setState({ phase: "idle", start: null, result: null, blocked: false, readyHold: false });
    if (callBack) s.start?.onBack();
  },
};
export type VersusApi = typeof api;

exposeQa({
  versus: {
    state: () => {
      const s = useVs.getState();
      return { phase: s.phase, game: s.start?.game ?? "", live: versus.live, ready: s.ready, score: s.score, line: s.line, result: s.result, locked: s.locked, tally: s.tally, legends: s.legends, game2: qa.state() };
    },
    act: (name: string, value?: unknown) => qa.act(name, value),
  },
});
