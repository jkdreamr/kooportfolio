/**
 * The peephole conductor: input → spring → paper frame → tear → flight →
 * game. Three-free (it lives in the portfolio entry chunk); the WebGL sheet
 * is a `PaperSink` plugged in once the engine chunk has loaded.
 *
 * Phases: rest (DOM page; the "o" is loose, and a tap dents and creases the
 * paper there: three taps crack it) → peek (a pull: the page is a WebGL
 * sheet, deforming) → tearing → flying → game. Everything below the commit
 * is reversible, except that the paper keeps its tap marks until the visitor
 * comes back from the world.
 */
import { create } from "zustand";
import { useWorldView, type WorldViewMode } from "../../game/core/worldView";
import { HERO_SPOTS } from "../../game/core/heroSpots";
import { cameraRig, flightObstacles, revealHud, useCameraRig, useStage, type CameraPose } from "../contract";
import { exposeQa, qaEnabled } from "../qa";
import { clearFlightPath, flightPoses, peekPose, TIMELINE, type PeekScene } from "./flight";
import { markEntered, readEnvironment, visitPolicy, type VisitEnvironment, type VisitPolicy } from "./policy";
import type { PaperMark } from "./mark";
import { letterField, rasterizePage, type LetterField, type PageRaster } from "./raster";
import {
  CRACK_TAP,
  PeepholeSim,
  clamp,
  loadingProgress,
  rampTension,
  LOADING_MAX_T,
  handDistanceForTension,
  pullLength,
  smoothstep,
} from "./spring";
import {
  buildSeam,
  crackFronts,
  curlClearAxis,
  easeOutCubic,
  tapMark,
  tearFronts,
  toSeamFrame,
  widerFronts,
  type Seam,
  type TapMark,
} from "./tear";

export type PaperFrameOut = {
  mode: "off" | "counter" | "sheet";
  letterX: number;
  letterY: number;
  angle: number;
  scale: number;
  pullX: number;
  pullY: number;
  tension: number;
  relax: number;
  holeOpen: number;
  gap: number;
  fronts: { back: number; front: number };
  creaseFronts: { back: number; front: number };
  crease: number;
  axisPlus: number;
  axisMinus: number;
  curlR: number;
};

export interface PaperSink {
  setRaster(raster: PageRaster): void;
  setSeam(seam: Seam | null): void;
  update(frame: PaperFrameOut): void;
}

export type Phase = "rest" | "peek" | "tearing" | "flying" | "game";

type UiState = {
  phase: Phase;
  /** World warm, sheet ready: the hole is live and the tear can happen. */
  armed: boolean;
  playLabel: "Play" | "Continue";
  announce: string;
  /** Skip affordance visible (tear/flight). */
  skippable: boolean;
};
export const usePeephole = create<UiState>(() => ({
  phase: "rest",
  armed: false,
  playLabel: "Play",
  announce: "",
  skippable: false,
}));

const FALLBACK_SCENE: PeekScene = { subject: [-6, 0, -18], approach: [70, 85, 95] };
const AUTO_DIR = 0.42;
/** The sheet shows less travel than the spring's hand: paper resists. */
const VISUAL = 0.62; // radians: the natural down-right tug
const AUTO_SECONDS = 1.2;
/** World zoom the flight settles into: close behind the player (the game's
 * own default, 1, is the whole-island overview). */
const ENTRY_ZOOM = 4.5;
const ENTER_ANNOUNCE = "You are in the village. Use the arrow keys or W A S D to walk, E to interact.";
const LOADING_ANNOUNCE = "Opening… the world is loading.";
/** Pointer this close to the heading (CSS px) counts as intent. */
const NEAR_HEADING = 160;
/** Seconds after load for the one-time "loose letter" tell. */
const TELL_DELAY_MS = 2500;
/** A press let go within this long, having moved less than TAP_TRAVEL, is a
 * tap; anything else is a pull. Keys decide sooner (there is no travel). */
const TAP_MS = 400;
const KEY_TAP_MS = 220;
const TAP_TRAVEL = 6;
/** Reduced motion: the pause on the third click's crack before the dissolve. */
const STILL_OPEN_MS = 650;
const CREASE_ANNOUNCE = "The paper creases at the letter.";
const CRACK_ANNOUNCE = "The paper has cracked at the letter. Hold or drag it to tear the page open.";

/** Ask the game's audio for a cue without importing it (core/audio/cues.ts
 * listens for this event). */
function dispatchCue(name: "tear" | "flight" | "land") {
  window.dispatchEvent(new CustomEvent("stage-cue", { detail: { name } }));
}

function setThemeColor(color: string) {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);
}

function now() {
  return performance.now() / 1000;
}

export class PeepholeController {
  env: VisitEnvironment | null = null;
  policy: VisitPolicy | null = null;
  sim = new PeepholeSim(200);
  private button: HTMLButtonElement | null = null;
  private root: HTMLElement | null = null;
  private sink: PaperSink | null = null;
  private raster: PageRaster | null = null;
  private rasterScroll = 0;
  private seam: Seam | null = null;
  private phase: Phase = "rest";
  private ready = false;
  private armedFlag = false;
  private counterOpen = 0;
  private sheetFrames = 0;
  private restSince = -1;
  private pointerId: number | null = null;
  private auto: { start: number; held: boolean; key: string | null } | null = null;
  private tearT = 0;
  private timeScale = 1;
  private flightStarted = false;
  private paperDone = false;
  private peek: CameraPose | null = null;
  private scene: PeekScene = FALLBACK_SCENE;
  private raf = 0;
  private lastTick = 0;
  private lastExternal = -1;
  private resizeTimer = 0;
  private interest = new Set<() => void>();
  private originPath = "/";
  private unsub: (() => void)[] = [];
  /** Engine requested at (s), and whether its module has arrived. */
  private loadStartedAt = -1;
  private engineIn = false;
  /** The "o" fills with sky as the world loads (0..1, monotonic). */
  private loadShown = 0;
  private fillReady = false;
  private tellTimer = 0;
  private heading: HTMLElement | null = null;
  private headingRect: DOMRect | null = null;
  /** A press that may still be a tap (pointer: where it began; or its key). */
  private press: { x: number; y: number; key: string | null; timer: number } | null = null;
  /** The tap mark's painter (its own chunk, fetched when the page is idle),
   * and where the counter sits in the heading. */
  private marker: PaperMark | null = null;
  private glyph: { x: number; y: number; rim: number; field: LetterField } | null = null;
  private markDirty = false;
  private markDent = 0;
  private markMemo: { seam: Seam | null; taps: number; mark: TapMark | null } = { seam: null, taps: 0, mark: null };
  private openTimer = 0;

  /* ------------------------------------------------------------ lifecycle */

  init() {
    if (this.env) return;
    this.env = readEnvironment();
    this.policy = visitPolicy(this.env);
    usePeephole.setState({ playLabel: this.policy.playLabel });
    this.resetSim();
    this.unsub.push(
      useStage.subscribe((s, prev) => {
        if (s.ready && !prev.ready) this.onStageReady();
      }),
    );
    if (useStage.getState().ready) this.onStageReady();
    window.addEventListener("resize", this.onResize);
    window.addEventListener("keydown", this.onWindowKey, true);
    window.addEventListener("popstate", this.onPopState);
    window.addEventListener("scroll", this.onScroll, { passive: true });
    this.loop();
  }

  attach(root: HTMLElement, button: HTMLButtonElement) {
    this.init();
    this.root = root;
    this.button = button;
    this.originPath = location.pathname;
    button.addEventListener("pointerdown", this.onPointerDown);
    button.addEventListener("pointermove", this.onPointerMove);
    button.addEventListener("pointerup", this.onPointerUp);
    button.addEventListener("pointercancel", this.onPointerUp);
    button.addEventListener("lostpointercapture", this.onPointerUp);
    button.addEventListener("keydown", this.onKeyDown);
    button.addEventListener("keyup", this.onKeyUp);
    button.addEventListener("click", this.onClick);
    button.addEventListener("pointerenter", this.onHover);
    button.addEventListener("focus", this.wantEngine);
    // Wider intent: the pointer near the heading, a touch on it.
    this.heading = button.closest("h1");
    this.heading?.addEventListener("touchstart", this.wantEngine, { passive: true });
    this.forgetLayout();
    if (this.Mark) this.mountMark(this.Mark);
    if (!this.armedFlag && this.loadStartedAt < 0) {
      document.addEventListener("pointermove", this.onNearHeading, { passive: true });
      window.addEventListener("scroll", this.forgetHeadingRect, { passive: true });
    }
    // Once per page view: the letter settles a little, so a first-time
    // visitor (on touch too) sees that it is loose.
    window.clearTimeout(this.tellTimer);
    this.tellTimer = window.setTimeout(() => {
      if (!this.policy?.physical || this.armedFlag || this.phase !== "rest" || this.sim.held || document.hidden) return;
      this.sim.impulse(Math.random() < 0.5 ? -18 : 18, -12);
    }, TELL_DELAY_MS);
    if (this.ready) this.prepareSheet();
  }

  detach() {
    const b = this.button;
    if (b) {
      b.removeEventListener("pointerdown", this.onPointerDown);
      b.removeEventListener("pointermove", this.onPointerMove);
      b.removeEventListener("pointerup", this.onPointerUp);
      b.removeEventListener("pointercancel", this.onPointerUp);
      b.removeEventListener("lostpointercapture", this.onPointerUp);
      b.removeEventListener("keydown", this.onKeyDown);
      b.removeEventListener("keyup", this.onKeyUp);
      b.removeEventListener("click", this.onClick);
      b.removeEventListener("pointerenter", this.onHover);
      b.removeEventListener("focus", this.wantEngine);
    }
    this.heading?.removeEventListener("touchstart", this.wantEngine);
    this.stopNearHeading();
    window.clearTimeout(this.tellTimer);
    window.clearTimeout(this.openTimer);
    this.dropPress();
    this.marker?.cut(null, null, null);
    this.marker = null;
    this.heading = null;
    this.button = null;
    this.root = null;
  }

  /** The tap mark's painter arrives with the page's paper effects, on the
   * visitor's first input (src/site/paperTouch.ts): the entry stays small
   * and an untouched page makes no extra request. */
  private Mark: typeof PaperMark | null = null;
  mountMark(Mark: typeof PaperMark) {
    this.Mark = Mark;
    const canvas = this.heading?.querySelector<HTMLCanvasElement>("canvas.paper-mark");
    if (!canvas || !this.heading || !this.root || this.marker) return;
    this.marker = new Mark(canvas, this.heading, this.root);
    this.markDirty = true;
    this.syncCrack();
  }
  /** Where the "o" is on screen (the page's paper effects point at it). */
  letterPoint() {
    const r = this.button?.getBoundingClientRect();
    return r ? { x: r.left + r.width / 2, y: r.top + r.height * 0.62 } : null;
  }
  /** The letter stirs: something elsewhere on the paper drew the eye to it. */
  beckon() {
    if (this.policy?.physical && this.phase === "rest" && !this.sim.held) this.sim.impulse(Math.random() < 0.5 ? -26 : 26, -16);
  }

  /** Called when the visitor shows intent (Save-Data: load only then). */
  onInterest(fn: () => void) {
    this.interest.add(fn);
    return () => void this.interest.delete(fn);
  }
  private wantEngine = () => {
    if (this.loadStartedAt < 0) this.loadStartedAt = now();
    this.stopNearHeading();
    for (const fn of this.interest) fn();
    this.interest.clear();
  };
  /** Intent from outside the letter (the Play link's hover or focus). */
  intent() {
    this.wantEngine();
  }
  /** The engine could not be loaded on a portfolio page: the letter goes
   * back to being a toy (no gauge), and Play / activation navigate to /play,
   * a fresh document that tries again. */
  engineFailed() {
    this.loadStartedAt = -1;
    this.loadShown = 0;
    if (this.button) {
      delete this.button.dataset.loading;
      this.button.style.setProperty("--pp-load", "0");
    }
    if (usePeephole.getState().announce === LOADING_ANNOUNCE) usePeephole.setState({ announce: "" });
  }
  /** The engine module has arrived (Stage); warm-up progress follows. */
  engineLoaded() {
    this.engineIn = true;
  }
  private onNearHeading = (e: PointerEvent) => {
    if (!this.heading) return;
    this.headingRect ??= this.heading.getBoundingClientRect();
    const r = this.headingRect;
    const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
    const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
    if (dx * dx + dy * dy <= NEAR_HEADING * NEAR_HEADING) this.wantEngine();
  };
  private forgetHeadingRect = () => {
    this.headingRect = null;
  };
  private stopNearHeading() {
    document.removeEventListener("pointermove", this.onNearHeading);
    window.removeEventListener("scroll", this.forgetHeadingRect);
  }

  private invalidate: (() => void) | null = null;
  private pumpAt = 0;
  /** Engine hook: one frame on demand (the resting counter is pumped). */
  setInvalidate(fn: () => void) {
    this.invalidate = fn;
  }
  /** While resting, the counter needs only a gentle frame rate, and none
   * at all when the "o" is off-screen or the tab is hidden. */
  private pump() {
    if (!this.invalidate || this.phase !== "rest" || !this.armedFlag) return;
    const t = now();
    const rect = this.glyphRect();
    const onScreen = !!rect && rect.y + rect.height > 0 && rect.y < innerHeight && !document.hidden;
    const rate = this.counterOpen < 1 || this.sheetFrames > 0 ? 60 : 30;
    if (onScreen && t - this.pumpAt >= 1 / rate - 0.002) {
      this.pumpAt = t;
      this.invalidate();
    }
  }

  attachSink(sink: PaperSink) {
    this.sink = sink;
    if (this.raster) sink.setRaster(this.raster);
    if (this.ready) this.prepareSheet();
  }

  private resetSim() {
    const L = pullLength(innerWidth, innerHeight, this.env?.returning) ;
    this.sim = new PeepholeSim(L, {
      commitT: this.armedFlag ? 1 : Infinity,
      flickT: this.armedFlag ? 0.85 : Infinity,
      maxT: this.armedFlag ? Infinity : LOADING_MAX_T,
    });
    this.sim.on((e) => {
      if (e === "commit") this.onCommit();
    });
  }

  /* ---------------------------------------------------------- warm & arm */

  private onStageReady() {
    this.ready = true;
    this.prepareSheet();
  }

  /** Rasterise the page and arm once the fonts and the sheet exist. */
  private prepareSheet() {
    if (!this.root || !this.button || !this.sink || this.armedFlag) return;
    const go = () => {
      if (!this.root || !this.button || !this.sink || this.armedFlag) return;
      // A pull may be under way (the visitor grabbed the letter while the
      // world loaded): measure at rest, then put the pulled letter back in
      // the same task, so no frame shows it jump.
      const held = this.sim.held;
      const pulled = this.button.style.transform;
      if (!this.rebuildRaster()) return;
      this.button.style.transform = held ? pulled : "";
      this.armedFlag = true;
      this.sim.tune.commitT = 1;
      this.sim.tune.flickT = 0.85;
      // The counter was already full of sky: open it at once under a held pull.
      this.counterOpen = held ? 1 : 0;
      this.loadShown = 1;
      delete this.button.dataset.loading;
      this.button.style.setProperty("--pp-load", "1");
      usePeephole.setState({ armed: true, ...(held ? { announce: "" } : {}) });
      // No resting window onto the world: the "o" stays paper until taps or
      // a pull crack it (owner, 2026-11-28).
      this.syncCrack();
      this.aimPeek(0);
      if (this.phase === "rest") {
        // Hand the same drag to the sheet: the spring, hand and tension
        // carry straight on; only the ceiling lifts, gradually (tick). A
        // press that may still be a tap stays on the page.
        if (held && !this.press) this.enterPeek();
        else this.restStage();
      }
    };
    void document.fonts.ready.then(() => whenIdle(go, 600));
  }

  private rebuildRaster() {
    if (!this.root || !this.button) return false;
    // Lay the letter out at rest before measuring.
    this.button.style.transform = "";
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const raster = rasterizePage(this.root, this.button, dpr);
    if (!raster.letter) return false;
    this.raster = raster;
    this.rasterScroll = scrollY;
    this.sink?.setRaster(raster);
    this.forgetLayout();
    this.measureGlyph(raster.letter);
    if (this.seam) {
      this.seam = this.makeSeam(Math.atan2(this.seam.dir.y, this.seam.dir.x), this.seam.seed);
      this.sink?.setSeam(this.seam);
    }
    return true;
  }

  /* ------------------------------------------------------- the tap mark */

  /** What the taps have done to the paper along the current seam. */
  private get mark() {
    const m = this.markMemo;
    if (m.seam !== this.seam || m.taps !== this.sim.taps) {
      m.seam = this.seam;
      m.taps = this.sim.taps;
      m.mark = this.seam ? tapMark(this.seam, this.sim.taps, CRACK_TAP) : null;
    }
    return m.mark;
  }

  private forgetLayout() {
    this.glyph = null;
    this.marker?.forget();
    this.markDirty = true;
  }

  /** Where the counter of the "o" sits in the heading (cached per layout). */
  private measureGlyph(field?: LetterField | null) {
    if (this.glyph && !field) return this.glyph;
    const b = this.button;
    const h = this.heading;
    if (!b || !h) return null;
    const L = field ?? letterField(b);
    if (!L) return null;
    const r = h.getBoundingClientRect();
    this.glyph = { x: L.center.x - r.left, y: L.center.y - r.top, rim: (L.radius.x + L.radius.y) / 2, field: L };
    return this.glyph;
  }

  private paintMark() {
    const g = this.marker && this.measureGlyph();
    if (!g) return;
    this.markDirty = false;
    this.markDent = this.sim.dent;
    this.marker!.paint(g, this.seam, this.mark, this.sim.dent);
  }

  /** Cut the tapped crack out of the page (or close it), and show the world
   * behind it. */
  private syncCrack() {
    const mark = this.mark;
    const open = this.marker?.cut(mark?.crack ? this.measureGlyph() : null, this.seam, mark);
    if (open && this.armedFlag && this.phase === "rest" && !this.returning && this.sheetFrames === 0) this.restStage();
  }

  /** A tap landed: the paper keeps it. */
  private tapped() {
    const n = this.sim.tap();
    if (!this.seam) {
      // The seam the tear will later follow: the natural down-right tug,
      // give or take.
      this.seam = this.makeSeam(AUTO_DIR + (Math.random() - 0.5) * 0.5);
      this.sink?.setSeam(this.seam);
    }
    navigator.vibrate?.(n >= CRACK_TAP ? 12 : 6);
    this.markDirty = true;
    this.syncCrack();
    usePeephole.setState({ announce: n >= CRACK_TAP ? CRACK_ANNOUNCE : CREASE_ANNOUNCE });
    return n;
  }

  /** Reduced motion: a click marks the paper with no spring, wobble or pop;
   * the third click's crack then dissolves into the world. */
  private tappedStill() {
    const n = this.tapped();
    this.sim.angVel = 0;
    this.sim.dent = this.sim.dentRest;
    if (n < CRACK_TAP) return;
    window.clearTimeout(this.openTimer);
    this.openTimer = window.setTimeout(() => this.activate(), STILL_OPEN_MS);
  }

  private beginPress(x: number, y: number, key: string | null) {
    this.dropPress();
    this.sim.press();
    // Until the mark's painter is here, CSS shades the dimple (style.css).
    if (!this.marker && this.button) this.button.dataset.press = "";
    this.press = { x, y, key, timer: window.setTimeout(this.beginPull, key === null ? TAP_MS : KEY_TAP_MS) };
  }
  /** The press was not a tap after all (it moved, or it is being held). */
  private beginPull = () => {
    const p = this.press;
    if (!p) return;
    this.dropPress();
    if (p.key !== null) this.startAutoPull(true, p.key);
    else {
      if (!this.armedFlag) this.showLoadingFill();
      this.enterPeek();
    }
  };
  private dropPress() {
    if (this.press) window.clearTimeout(this.press.timer);
    this.press = null;
    this.sim.lift();
    if (this.button) delete this.button.dataset.press;
  }

  /** The look-down pose that frames the village in the hole. */
  private aimPeek(blend: number) {
    const L = this.raster?.letter;
    if (!L) return;
    const live = cameraRig.livePose();
    if (live) {
      const approach = [
        live.position[0] - live.target[0],
        live.position[1] - live.target[1],
        live.position[2] - live.target[2],
      ] as const;
      this.scene = { subject: live.target, approach };
    }
    const scroll = scrollY - this.rasterScroll;
    this.peek = peekPose(this.scene, { x: L.center.x, y: L.center.y - scroll }, { width: innerWidth, height: innerHeight });
    cameraRig.pose(this.peek, blend);
  }

  private glyphRect() {
    const L = this.raster?.letter;
    if (!L) return null;
    const scroll = scrollY - this.rasterScroll;
    return { x: L.box.x, y: L.box.y - scroll, width: L.box.width, height: L.box.height };
  }

  /** The part of the screen the world can show in at rest: the letter, and
   * a tapped crack where it runs past it. */
  private restScissor() {
    const g = this.glyphRect();
    const L = this.raster?.letter;
    const crack = this.mark?.crack;
    if (!g || !L || !crack || !this.seam) return g;
    const cx = L.center.x;
    const cy = L.center.y - (scrollY - this.rasterScroll);
    const d = this.seam.dir;
    const pad = 10;
    const x0 = Math.floor(Math.min(g.x, cx + d.x * crack.back - pad, cx + d.x * crack.front - pad));
    const y0 = Math.floor(Math.min(g.y, cy + d.y * crack.back - pad, cy + d.y * crack.front - pad));
    const x1 = Math.ceil(Math.max(g.x + g.width, cx + d.x * crack.back + pad, cx + d.x * crack.front + pad));
    const y1 = Math.ceil(Math.max(g.y + g.height, cy + d.y * crack.back + pad, cy + d.y * crack.front + pad));
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }

  private restStage() {
    const st = useStage.getState();
    st.setMode("site");
    // With an engine hook the counter is pumped on demand (see pump());
    // without one the engine renders continuously while the world shows.
    st.setWorldVisible(!this.invalidate);
    st.setWorldScissor(this.restScissor());
  }

  /** A tapped crack shows the world: keep its window on the crack. */
  private onScroll = () => {
    if (this.armedFlag && this.phase === "rest" && this.mark?.crack && !this.returning)
      useStage.getState().setWorldScissor(this.restScissor());
  };

  /* ------------------------------------------------------------- input */

  private onPointerDown = (e: PointerEvent) => {
    this.wantEngine();
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (this.phase !== "rest" && this.phase !== "peek") return;
    e.preventDefault();
    if (this.policy && !this.policy.physical) return; // reduced motion: see onClick
    try {
      this.button?.setPointerCapture(e.pointerId);
    } catch {
      /* already captured elsewhere */
    }
    this.pointerId = e.pointerId;
    this.auto = null;
    this.sim.grab(e.clientX, e.clientY);
    // The paper gives under the finger at once. Whether this is a tap (the
    // page keeps a mark) or a pull (the sheet takes over) is decided by what
    // the pointer does next.
    this.beginPress(e.clientX, e.clientY, null);
  };
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    // Coalesced events give the spring the real hand path on fast drags.
    const events = e.getCoalescedEvents?.() ?? [];
    const last = events.length ? events[events.length - 1] : e;
    this.sim.drag(last.clientX, last.clientY);
    const p = this.press;
    if (p && Math.hypot(last.clientX - p.x, last.clientY - p.y) > TAP_TRAVEL) this.beginPull();
  };
  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    try {
      this.button?.releasePointerCapture(e.pointerId);
    } catch {
      /* not captured */
    }
    this.sim.release();
    // Let go before the world is ready: the loading shade leaves the letter.
    if (!this.armedFlag && this.button) delete this.button.dataset.loading;
    const tap = !!this.press && e.type === "pointerup";
    this.dropPress();
    if (tap) this.tapped();
  };
  private onHover = () => {
    this.wantEngine();
    // Before the world is warm the letter is just a little loose.
    if (!this.armedFlag && this.phase === "rest" && this.policy?.physical) {
      this.sim.impulse((Math.random() - 0.5) * 60, -40);
    }
  };
  private onClick = (e: MouseEvent) => {
    // Pointer drags are handled by pointer events; keyboard by keydown. A
    // detail-0 click without a key is assistive tech "activate": open it.
    // Reduced motion: a key or assistive tech dissolves straight into the
    // world; a pointer click marks the paper, and the third one opens it.
    if (this.policy && !this.policy.physical) {
      e.preventDefault();
      const direct = e.detail === 0 || now() - this.lastKey < 0.5 || this.sim.taps >= CRACK_TAP;
      if (direct) this.activate();
      else this.tappedStill();
      return;
    }
    if (e.detail !== 0 || this.auto || now() - this.lastKey < 0.5) return;
    e.preventDefault();
    this.activate();
  };
  /** Keyboard activation also fires a detail-0 click; remember the key. */
  private lastKey = -1;
  private onKeyDown = (e: KeyboardEvent) => {
    this.lastKey = now();
    this.wantEngine();
    if (this.phase !== "rest" && this.phase !== "peek") return;
    const k = e.key;
    const L = this.sim.L;
    const kick = 1.15 * L * 4;
    const arrows: Record<string, [number, number]> = {
      ArrowLeft: [-1, 0],
      ArrowRight: [1, 0],
      ArrowUp: [0, -1],
      ArrowDown: [0, 1],
    };
    if (arrows[k]) {
      e.preventDefault();
      if (this.policy && !this.policy.physical) return;
      this.sim.impulse(arrows[k][0] * kick * 0.25, arrows[k][1] * kick * 0.25);
      this.enterPeek();
      return;
    }
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      if (e.repeat) return;
      if (this.policy && !this.policy.physical) {
        this.activate();
        return;
      }
      // A short press is a tap; held, it pulls.
      if (!this.auto) this.beginPress(0, 0, k);
      return;
    }
    if (k === "Escape") {
      e.preventDefault();
      this.auto = null;
      this.dropPress();
      this.sim.reseal();
    }
  };
  private onKeyUp = (e: KeyboardEvent) => {
    this.lastKey = now();
    if (this.press && this.press.key === e.key) {
      e.preventDefault();
      this.dropPress();
      this.tapped();
      return;
    }
    if (this.auto?.held && this.auto.key === e.key) {
      e.preventDefault();
      this.auto = null;
      this.sim.release();
      if (!this.armedFlag && this.button) delete this.button.dataset.loading;
    }
  };
  private onWindowKey = (e: KeyboardEvent) => {
    if (this.phase !== "tearing" && this.phase !== "flying") return;
    if (["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.skip();
  };

  /** First pull before the world is ready: the counter becomes a progress
   * gauge (exact counter shape, filled with sky from the bottom). */
  private showLoadingFill() {
    const b = this.button;
    if (!b) return;
    if (!this.fillReady) {
      const field = this.measureGlyph()?.field;
      if (field) {
        const prev = b.style.transform;
        b.style.transform = "none";
        const r = b.getBoundingClientRect();
        b.style.transform = prev;
        b.style.setProperty("--pp-fill-mask", `url("${field.counterMask}")`);
        b.style.setProperty("--pp-fx", `${field.box.x - r.left}px`);
        b.style.setProperty("--pp-fy", `${field.box.y - r.top}px`);
        b.style.setProperty("--pp-fw", `${field.box.width}px`);
        b.style.setProperty("--pp-fh", `${field.box.height}px`);
        this.fillReady = true;
      }
    }
    b.dataset.loading = "true";
    usePeephole.setState({ announce: LOADING_ANNOUNCE });
  }

  private startAutoPull(held: boolean, key: string | null) {
    this.auto = { start: now(), held, key };
    this.sim.grab(0, 0);
    this.sim.setHand(0, 0);
    this.enterPeek();
  }

  /**
   * A link into the world (Work's JOSHUA.EXE). Returns true when it handled the navigation
   * (an auto-tear), false to let the browser follow the link.
   */
  playLink(): boolean {
    this.wantEngine();
    if (!this.armedFlag || this.phase !== "rest") return false;
    if (this.policy && !this.policy.physical) {
      this.dissolveToGame();
      return true;
    }
    this.startAutoPull(false, null);
    return true;
  }

  /** Non-physical activation: AT click, reduced motion. */
  activate() {
    if (!this.armedFlag) {
      location.assign("/play");
      return;
    }
    if (this.policy && !this.policy.physical) this.dissolveToGame();
    else if (this.phase === "rest") this.startAutoPull(false, null);
  }

  /* -------------------------------------------------------------- phases */

  private savedZoom: number | null = null;
  private savedView: WorldViewMode | null = null;
  /** Move the (hidden) gameplay camera to its entry framing while the peek
   * pose owns the screen, so the live pose has settled behind the player by
   * the time the flight hands over to it. First-time visitors land in the
   * explore view (the hero frame behind the character); returning visitors
   * land in the view their save holds (the diorama at ENTRY_ZOOM). */
  private stageEntryZoom() {
    if (this.savedZoom !== null) return;
    const view = useWorldView.getState();
    this.savedZoom = view.zoom;
    this.savedView = view.view;
    const landing = view.savedView ?? "explore";
    // A first visit (no saved view) lands on the composed hero framing; the
    // spot's position and heading are the game's (heroSpots.ts, read only).
    if (view.savedView === null) useWorldView.setState({ exploreDistance: HERO_SPOTS.home.exploreDistance });
    if (landing === "explore") useWorldView.setState({ view: "explore" });
    else {
      useWorldView.setState({ view: "diorama" });
      if (this.savedZoom < ENTRY_ZOOM) useWorldView.setState({ zoom: ENTRY_ZOOM });
    }
  }
  private restoreZoom() {
    if (this.savedZoom === null) return;
    useWorldView.setState({
      zoom: this.savedZoom,
      view: this.savedView ?? useWorldView.getState().view,
    });
    this.savedZoom = null;
    this.savedView = null;
  }

  private enterPeek() {
    if (!this.armedFlag || this.phase !== "rest") return;
    this.returning = false;
    this.stageEntryZoom();
    this.phase = "peek";
    this.sheetFrames = 0;
    this.restSince = -1;
    useStage.getState().setMode("peek");
    usePeephole.setState({ phase: "peek" });
  }

  private leavePeek() {
    this.phase = "rest";
    this.restoreZoom();
    this.root?.classList.remove("pp-paper");
    usePeephole.setState({ phase: "rest" });
    // Let the DOM fade back in over the sheet before the sheet stops drawing.
    window.setTimeout(() => {
      if (this.phase !== "rest") return;
      this.sheetFrames = 0;
      if (this.button) this.button.style.transform = "";
      if (this.sim.crease < 0.02 && this.sim.taps === 0) {
        this.seam = null;
        this.sink?.setSeam(null);
      }
      this.restStage();
    }, 180);
  }

  private onCommit() {
    if (!this.armedFlag) return;
    this.phase = "tearing";
    this.tearT = 0;
    this.timeScale = 1;
    this.flightStarted = false;
    this.paperDone = false;
    this.auto = null;
    navigator.vibrate?.(8);
    if (!this.seam) {
      this.seam = this.makeSeam(Math.atan2(this.sim.commitDirY, this.sim.commitDirX));
      this.sink?.setSeam(this.seam);
    }
    const st = useStage.getState();
    st.setMode("tearing");
    st.setWorldScissor(null);
    dispatchCue("tear");
    usePeephole.setState({ phase: "tearing", skippable: true, announce: "The page tears open." });
  }

  private startFlight() {
    this.flightStarted = true;
    useStage.getState().setMode("flying");
    this.phase = "flying";
    usePeephole.setState({ phase: "flying" });
    const peek = this.peek ?? cameraRig.renderedPose();
    const live = cameraRig.livePose();
    if (!peek || !live) {
      this.finishEntry();
      cameraRig.live(0.6);
      return;
    }
    const poses = flightPoses(peek, live, this.scene);
    const duration = this.policy?.flightSeconds ?? 4.6;
    // Resampled and lifted over tall props (pergolas, roofs): the camera
    // never flies through anything on its way down.
    const points = clearFlightPath(duration < 3 ? [poses[0], poses[1], poses[3], poses[4]] : poses, flightObstacles());
    dispatchCue("flight");
    cameraRig.path({
      // The last control point is replaced by the moving live pose.
      points,
      duration,
      // One curve for the whole flight: no velocity step at either end.
      ease: "smootherstep",
      blendToLive: 0.6,
      onBlendStart: () => this.finishEntry(),
      onDone: () => {
        cameraRig.setTimeScale(1);
        useStage.getState().setWorldScissor(null);
        usePeephole.setState({ skippable: false });
      },
    });
    if (this.timeScale > 1) cameraRig.setTimeScale(this.timeScale);
  }

  /** First playable frame: input, HUD, URL. */
  private finishEntry() {
    if (this.phase === "game") return;
    this.phase = "game";
    this.savedZoom = null;
    this.savedView = null;
    const st = useStage.getState();
    st.setMode("game");
    revealHud();
    dispatchCue("land");
    markEntered();
    if (location.pathname !== "/play") history.pushState({ stage: "play", from: this.originPath }, "", "/play");
    document.documentElement.classList.add("in-game");
    setThemeColor(document.documentElement.style.getPropertyValue("--sky").trim() || "#dce5c7");
    usePeephole.setState({ phase: "game", announce: ENTER_ANNOUNCE, skippable: false });
  }

  skip() {
    if (this.phase !== "tearing" && this.phase !== "flying") return;
    this.timeScale = 6;
    cameraRig.setTimeScale(6);
  }

  /** Reduced motion (or forward navigation): a 400 ms dissolve, never a cut. */
  dissolveToGame() {
    if (this.phase === "game") return;
    // No zoom change here: a camera glide after the dissolve is motion. The
    // landing view still applies (a first visit lands in explore); its
    // reduced-motion blend is 150 ms, inside the dissolve.
    if (this.savedZoom === null && useWorldView.getState().savedView === null)
      useWorldView.setState({ view: "explore" });
    this.phase = "flying";
    cameraRig.live(0);
    const st = useStage.getState();
    st.setMode("game");
    st.setWorldScissor(null);
    this.root?.classList.add("pp-dissolve");
    this.finishEntry();
    window.setTimeout(() => this.root?.classList.add("pp-gone"), 420);
  }

  /** Back to the portfolio (popstate). */
  returnToSite() {
    if (this.phase !== "game" && this.phase !== "flying") return;
    this.phase = "rest";
    this.seam = null;
    this.sink?.setSeam(null);
    this.paperDone = false;
    this.flightStarted = false;
    // While the page fades back in over the world, no WebGL paper at all: a
    // sheet or counter patch drawn under a half-transparent DOM showed as a
    // doubled heading or a white box round the "o". Paper resumes after.
    this.sheetFrames = 0;
    this.returning = true;
    // The sheet comes back whole: no dent, crease or crack.
    this.resetSim();
    this.markDirty = true;
    this.syncCrack();
    this.sim.tune.commitT = this.armedFlag ? 1 : Infinity;
    this.sim.tune.flickT = this.armedFlag ? 0.85 : Infinity;
    document.documentElement.classList.remove("in-game");
    setThemeColor("#ffffff");
    const st = useStage.getState();
    st.setMode("site");
    st.setWorldVisible(true);
    st.setWorldScissor(null);
    this.counterOpen = 1;
    if (this.button) this.button.style.transform = "";
    this.aimPeek(0.8);
    const root = this.root;
    usePeephole.setState({ phase: "rest", skippable: false, announce: "" });
    if (!root) {
      this.returning = false;
      return;
    }
    root.classList.remove("pp-gone", "pp-paper", "pp-dissolve", "pp-returning");
    // The HUD leaves first (120 ms, style.css: it is hidden whenever the
    // stage is not in the game), then the page fades in over the world
    // (160 ms): the dock never sits on the page, nothing shows through the "o".
    const reduce = !this.policy?.physical;
    const fade = root.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: reduce ? 150 : 160,
      delay: reduce ? 0 : 120,
      fill: "backwards",
      easing: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    });
    fade.onfinish = () => {
      this.returning = false;
      if (this.phase === "rest") this.restStage();
    };
  }

  private onPopState = () => {
    const play = /^\/play(\/|$)/.test(location.pathname);
    if (!play && (this.phase === "game" || this.phase === "flying")) this.returnToSite();
    else if (play && this.phase === "rest" && this.armedFlag) this.dissolveToGame();
  };

  private onResize = () => {
    window.clearTimeout(this.resizeTimer);
    const apply = () => {
      const L = pullLength(innerWidth, innerHeight, this.env?.returning);
      this.sim.resize(L);
      if (this.armedFlag && this.phase !== "game") {
        this.rebuildRaster();
        if (this.phase === "rest" || this.phase === "peek") this.aimPeek(0);
        if (this.phase === "rest") useStage.getState().setWorldScissor(this.restScissor());
      } else if (!this.armedFlag) {
        this.forgetLayout();
        this.fillReady = false;
        if (this.seam) this.seam = this.makeSeam(Math.atan2(this.seam.dir.y, this.seam.dir.x), this.seam.seed);
      }
      this.syncCrack();
    };
    // Mid-drag the sheet must follow the new layout immediately.
    if (this.phase === "peek") apply();
    else this.resizeTimer = window.setTimeout(apply, 120);
  };

  /* ---------------------------------------------------------------- seam */

  /** A seam through the "o". Before the sheet exists (a tap while the world
   * loads) it is measured from the live page; arming rebuilds it, same seed. */
  private makeSeam(angle: number, seed = (Math.random() * 1e9) | 0) {
    const L = this.raster?.letter;
    const g = L ? null : this.measureGlyph();
    const hr = g ? this.heading?.getBoundingClientRect() : null;
    if (!L && !(g && hr)) return null;
    return buildSeam({
      origin: L ? L.center : { x: hr!.left + g!.x, y: hr!.top + g!.y },
      dir: { x: Math.cos(angle), y: Math.sin(angle) },
      width: this.raster?.width ?? innerWidth,
      height: this.raster?.height ?? innerHeight,
      rim: L ? (L.radius.x + L.radius.y) / 2 : g!.rim,
      seed,
      amplitude: clamp(Math.min(innerWidth, innerHeight) * 0.016, 7, 16),
    });
  }

  /* ---------------------------------------------------------------- tick */

  private loop = () => {
    this.raf = requestAnimationFrame(this.loop);
    const t = now();
    const dt = this.lastTick ? t - this.lastTick : 0;
    this.lastTick = t;
    this.pump();
    // The engine's paper pass drives ticks while it renders (zero latency).
    // Outside rest it is the only clock: long frames must not double-tick.
    if (this.lastExternal > 0 && (this.phase !== "rest" || t - this.lastExternal < 0.1)) return;
    this.tick(dt);
  };

  /** Advance and publish one frame. Called by the paper pass each render. */
  externalTick(dt: number) {
    this.lastExternal = now();
    this.tick(dt);
  }

  private tick(dt: number) {
    const sim = this.sim;
    if (this.auto) {
      const u = clamp((now() - this.auto.start) / AUTO_SECONDS, 0, 1);
      const e = u * u * (3 - 2 * u);
      const d = handDistanceForTension(1.22, sim.L) * e;
      sim.setHand(Math.cos(AUTO_DIR) * d, Math.sin(AUTO_DIR) * d);
    }
    if (this.phase === "rest" || this.phase === "peek") sim.advance(dt);
    if (this.armedFlag && this.policy) {
      const fade = Math.max(0.05, this.policy.counterFade);
      this.counterOpen = Math.min(1, this.counterOpen + dt / fade);
    }
    // While the world loads the DOM letter itself is pulled, drawn exactly
    // as the sheet will draw it (same travel, angle and scale), and it keeps
    // following through a hand-off into the peek until the sheet covers it.
    // At rest (armed or not) the DOM letter is the letter: it sinks under a
    // press and twists after a tap. The mark canvas follows the dent.
    if (this.button && (this.phase === "rest" || this.phase === "peek")) {
      const press = 1 - 0.05 * (sim.dent - sim.dentRest);
      this.button.style.transform = sim.atRest
        ? ""
        : `translate(${(sim.x * VISUAL).toFixed(2)}px, ${(sim.y * VISUAL).toFixed(2)}px) rotate(${sim.angle.toFixed(4)}rad) scale(${(this.letterScale() * press).toFixed(4)})`;
    }
    if (this.marker && (this.markDirty || Math.abs(sim.dent - this.markDent) > 0.002)) this.paintMark();
    if (!this.armedFlag) this.loadTick();
    // After a hand-off the tension ceiling lifts over ~0.8 s, never at once.
    else if (Number.isFinite(sim.tune.maxT)) sim.setMaxTension(rampTension(sim.tune.maxT, Math.min(dt, 1 / 12)));
    if (this.phase === "peek") this.peekTick();
    if (this.phase === "tearing" || this.phase === "flying") this.tearTick(dt);
    this.publish();
  }

  /** The loading gauge in the counter: engine download, then warm-up. */
  private loadTick() {
    if (this.loadStartedAt < 0 || !this.button) return;
    const p = loadingProgress(now() - this.loadStartedAt, this.engineIn, useStage.getState().warmProgress);
    if (p > this.loadShown + 0.002) {
      this.loadShown = p;
      this.button.style.setProperty("--pp-load", p.toFixed(3));
    }
  }

  private peekTick() {
    const sim = this.sim;
    this.sheetFrames++;
    // One frame of sheet drawn under the DOM, then the DOM steps aside.
    if (this.sheetFrames === 2) this.root?.classList.add("pp-paper");
    // Crack preview: build its seam the moment the page starts to give.
    if (sim.crack > 0.012 && this.raster?.letter) {
      const angle = Math.atan2(sim.y, sim.x);
      const stale =
        this.seam && sim.taps === 0 && sim.crack < 0.06 && Math.abs(angleDelta(angle, Math.atan2(this.seam.dir.y, this.seam.dir.x))) > 0.9;
      if (!this.seam || stale) {
        this.seam = this.makeSeam(angle);
        this.sink?.setSeam(this.seam);
      }
    }
    const rect = this.peekScissor();
    if (rect) useStage.getState().setWorldScissor(rect);
    if (!sim.held && !this.auto && sim.atRest) {
      if (this.restSince < 0) this.restSince = now();
      else if (now() - this.restSince > 0.25) this.leavePeek();
    } else this.restSince = -1;
  }

  /** Bounding box of everything that can show the world while peeking. */
  private peekScissor() {
    const L = this.raster?.letter;
    if (!L) return null;
    const sim = this.sim;
    const scale = this.letterScale();
    const half = (Math.max(L.box.width, L.box.height) / 2) * scale * 1.25 + 10;
    const cx = L.center.x + sim.x * VISUAL;
    const cy = L.center.y + sim.y * VISUAL;
    let x0 = cx - half;
    let y0 = cy - half;
    let x1 = cx + half;
    let y1 = cy + half;
    if (this.seam && (sim.crack > 0.005 || this.mark?.crack)) {
      const f = widerFronts(crackFronts(this.seam, sim.crack, sim.L), this.mark?.crack);
      for (const s of [f.back, f.front]) {
        // The slit rides on the stretched sheet: pad generously.
        const px = this.seam.origin.x + this.seam.dir.x * s;
        const py = this.seam.origin.y + this.seam.dir.y * s;
        x0 = Math.min(x0, px - 40 + Math.min(0, sim.x));
        y0 = Math.min(y0, py - 40 + Math.min(0, sim.y));
        x1 = Math.max(x1, px + 40 + Math.max(0, sim.x));
        y1 = Math.max(y1, py + 40 + Math.max(0, sim.y));
      }
    }
    x0 = clamp(x0, 0, innerWidth);
    y0 = clamp(y0, 0, innerHeight);
    x1 = clamp(x1, 0, innerWidth);
    y1 = clamp(y1, 0, innerHeight);
    return { x: Math.floor(x0), y: Math.floor(y0), width: Math.ceil(x1 - x0), height: Math.ceil(y1 - y0) };
  }

  private letterScale() {
    const T = this.sim.tension;
    return 1 + 0.42 * T + 0.2 * T * T;
  }

  private curl() {
    const R = clamp(Math.min(innerWidth, innerHeight) * 0.075, 38, 78);
    return R;
  }

  private flapReach(side: 1 | -1) {
    const seam = this.seam!;
    let m = 0;
    for (const p of [
      { x: 0, y: 0 },
      { x: innerWidth, y: 0 },
      { x: 0, y: innerHeight },
      { x: innerWidth, y: innerHeight },
    ]) {
      m = Math.max(m, side * toSeamFrame(seam, p).t);
    }
    return m + 30;
  }

  private tearTick(dt: number) {
    // Hitches slow the tear down rather than skip frames of it (as the rig).
    this.tearT += Math.min(dt, 1 / 24) * this.timeScale;
    if (!this.flightStarted && this.tearT >= TIMELINE.cameraStart) this.startFlight();
    const t = this.tearT;
    const uPlus = clamp((t - TIMELINE.curlStart) / TIMELINE.curl, 0, 1);
    const uMinus = clamp((t - TIMELINE.curlStart - 0.07) / TIMELINE.curl, 0, 1);
    if (!this.paperDone && uPlus >= 1 && uMinus >= 1) {
      this.paperDone = true;
      this.root?.classList.add("pp-gone");
    }
  }

  private frameOut(): PaperFrameOut {
    const sim = this.sim;
    const base: PaperFrameOut = {
      mode: "off",
      letterX: sim.x * VISUAL,
      letterY: sim.y * VISUAL,
      angle: sim.angle,
      scale: this.letterScale(),
      pullX: sim.px * VISUAL,
      pullY: sim.py * VISUAL,
      tension: sim.tension,
      relax: 1,
      // The counter opens only through the crack: a tap, a wobble or a weak
      // pull shows paper, never a clean window onto the world.
      holeOpen:
        this.phase === "rest"
          ? 0
          : this.phase === "peek"
            ? this.counterOpen * smoothstep(0.004, 0.06, sim.crack)
            : this.counterOpen,
      gap: 0,
      fronts: { back: 0, front: 0 },
      creaseFronts: { back: 0, front: 0 },
      crease: 0,
      // No peel before the commit: the fold sits far outside the paper.
      axisPlus: -1e5,
      axisMinus: -1e5,
      curlR: this.curl(),
    };
    if (!this.armedFlag || !this.raster) return base;
    const mark = this.mark;
    if (this.phase === "rest") {
      if (this.returning) return base;
      // A tapped crack is cut out of the DOM page: only the world is drawn
      // under it. Otherwise the counter patch keeps the sheet's texture warm.
      base.mode = this.sheetFrames > 0 ? "sheet" : mark?.crack ? "off" : "counter";
      if (base.mode !== "sheet") return base;
    } else if (this.phase === "game" || this.paperDone) return base;
    base.mode = "sheet";
    const seam = this.seam;
    if (seam) {
      // Taps and the pull share the seam: whichever has opened it further.
      const crack = widerFronts(crackFronts(seam, sim.crack, sim.L), mark?.crack);
      const gap = Math.max(sim.crack * (1.5 + 5 * sim.crack), mark?.open ?? 0);
      base.creaseFronts = widerFronts(crackFronts(seam, sim.crease, sim.L), mark?.crease);
      base.crease = Math.max(smoothstep(0, 0.25, sim.crease), mark?.depth ?? 0) * (1 - sim.crack);
      if (this.phase === "rest" || this.phase === "peek") {
        base.fronts = sim.crack > 0.004 || mark?.crack ? crack : { back: 0, front: 0 };
        base.gap = gap;
      } else {
        const t = this.tearT;
        base.tension = sim.tension * (1 - smoothstep(0.1, 0.8, t));
        const full = tearFronts(seam, clamp(t / TIMELINE.seam, 0, 1));
        base.fronts = { back: Math.min(full.back, crack.back), front: Math.max(full.front, crack.front) };
        base.gap = gap + 12 * easeOutCubic(clamp(t / 0.55, 0, 1));
        const R = base.curlR;
        const endPlus = curlClearAxis(this.flapReach(1), R) * 1.18;
        const endMinus = curlClearAxis(this.flapReach(-1), R) * 1.18;
        const uPlus = clamp((t - TIMELINE.curlStart) / TIMELINE.curl, 0, 1);
        const uMinus = clamp((t - TIMELINE.curlStart - 0.07) / TIMELINE.curl, 0, 1);
        // Peel: slow lift, then the sheet rolls away and accelerates off.
        const ease = (u: number) => (u < 0.35 ? 0.5 * (u / 0.35) ** 2 * 0.35 : 0.175 + (u - 0.35) * (0.825 / 0.65));
        base.axisPlus = -R * 0.6 + (endPlus + R * 0.6) * ease(uPlus);
        base.axisMinus = -R * 0.6 + (endMinus + R * 0.6) * ease(uMinus);
      }
    }
    return base;
  }

  /** In the game the sheet is off and stays off: publish that once, not a
   * fresh frame object every animation frame for the whole session. */
  private publishedOff = false;
  /** Back to the portfolio: the page's fade-in is under way. */
  private returning = false;
  private publish() {
    if (!this.sink) return;
    if (this.phase === "game") {
      if (this.publishedOff) return;
      this.publishedOff = true;
    } else this.publishedOff = false;
    this.sink.update(this.frameOut());
  }

  dispose() {
    cancelAnimationFrame(this.raf);
    this.detach();
    window.removeEventListener("resize", this.onResize);
    window.removeEventListener("keydown", this.onWindowKey, true);
    window.removeEventListener("popstate", this.onPopState);
    window.removeEventListener("scroll", this.onScroll);
    this.unsub.forEach((u) => u());
  }
}

function whenIdle(cb: () => void, timeout: number) {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout });
  else setTimeout(cb, 60);
}

function angleDelta(a: number, b: number) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** The one controller for the page. */
export const peephole = new PeepholeController();

if (typeof window !== "undefined" && qaEnabled()) {
  (window as unknown as Record<string, unknown>).__peephole = { peephole, useStage, cameraRig };
  exposeQa({ peephole, useStage, cameraRig, useCameraRig, useWorldView });
}
