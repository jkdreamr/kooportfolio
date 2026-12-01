/**
 * The peephole conductor: input → spring → paper frame → tear → flight →
 * game. Three-free (it lives in the portfolio entry chunk); the WebGL sheet
 * is a `PaperSink` plugged in once the engine chunk has loaded.
 *
 * One press on the "o" rips the page: the letter is plucked along the seam
 * (toward the drag, if the visitor drags), the sheet splits through it, the
 * flaps peel away and the camera drops into the world. There is nothing to
 * learn and nothing to repeat.
 *
 * Phases: rest (DOM page) → peek (the page is a WebGL sheet, the letter
 * being pulled) → tearing → flying → game. A press before the world is warm
 * holds the letter taut while its counter shades in, then rips on its own.
 */
import { create } from "zustand";
import { useWorldView, type WorldViewMode } from "../../game/core/worldView";
import { HERO_SPOTS } from "../../game/core/heroSpots";
import { cameraRig, flightObstacles, revealHud, useCameraRig, useStage, type CameraPose } from "../contract";
import { exposeQa, qaEnabled } from "../qa";
import { clearFlightPath, flightPoses, peekPose, TIMELINE, type PeekScene } from "./flight";
import { markEntered, readEnvironment, visitPolicy, type VisitEnvironment, type VisitPolicy } from "./policy";
import { letterField, rasterizePage, type PageRaster } from "./raster";
import {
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
  tearFronts,
  type Seam,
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
/** The pluck: how long the letter takes to be pulled to the tearing point. */
const AUTO_SECONDS = 0.24;
/** Tension the letter is held at while a rip waits for the world to load. */
const PINCH_T = 0.1;
/** The pinch lifts the letter up and a touch left, clear of its neighbour. */
const PINCH_DIR = -1.9;
/** A drag this far (CSS px) from the press aims the rip. */
const AIM_TRAVEL = 14;
/** World zoom the flight settles into: close behind the player (the game's
 * own default, 1, is the whole-island overview). */
const ENTRY_ZOOM = 4.5;
const ENTER_ANNOUNCE = "You are in the village. Use the arrow keys or W A S D to walk, E to interact.";
const LOADING_ANNOUNCE = "Opening… the world is loading.";
/** Pointer this close to the heading (CSS px) counts as intent. */
const NEAR_HEADING = 160;
/** Seconds after load for the one-time "loose letter" tell. */
const TELL_DELAY_MS = 2500;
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
  private pointerId: number | null = null;
  /** The pluck under way, and how far into it (seconds on the frame clock:
   * a hitch slows it down, it never skips). */
  private auto: { t: number } | null = null;
  /** Where the press that started the rip landed (a drag from here aims it). */
  private aimFrom: { x: number; y: number } | null = null;
  /** Pressed before the world was warm: the letter is held, pinched, while
   * its counter shades in, and the page opens the moment the world is. */
  private pending = false;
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
  /** Where the counter of the "o" sits, for the loading shade. */
  private glyph: ReturnType<typeof letterField> = null;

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
    button.addEventListener("click", this.onClick);
    button.addEventListener("pointerenter", this.onHover);
    button.addEventListener("focus", this.wantEngine);
    // Wider intent: the pointer near the heading, a touch on it.
    this.heading = button.closest("h1");
    this.heading?.addEventListener("touchstart", this.wantEngine, { passive: true });
    this.glyph = null;
    if (!this.armedFlag && this.loadStartedAt < 0) {
      document.addEventListener("pointermove", this.onNearHeading, { passive: true });
      window.addEventListener("scroll", this.forgetHeadingRect, { passive: true });
    }
    // Once per page view: the letter settles a little, so a first-time
    // visitor (on touch too) sees that it is loose.
    window.clearTimeout(this.tellTimer);
    this.tellTimer = window.setTimeout(() => {
      if (!this.policy?.physical || this.phase !== "rest" || this.sim.held || document.hidden) return;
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
      b.removeEventListener("click", this.onClick);
      b.removeEventListener("pointerenter", this.onHover);
      b.removeEventListener("focus", this.wantEngine);
    }
    this.heading?.removeEventListener("touchstart", this.wantEngine);
    this.stopNearHeading();
    window.clearTimeout(this.tellTimer);
    this.heading = null;
    this.button = null;
    this.root = null;
  }

  /** The page under the name changed (a sheet was turned): the WebGL sheet
   * must tear the page that is showing now. */
  pageChanged() {
    this.originPath = location.pathname;
    if (!this.armedFlag || this.phase !== "rest" || !this.rebuildRaster()) return;
    useStage.getState().setWorldScissor(this.glyphRect());
  }

  /** Called when the visitor shows intent (Save-Data: load only then). */
  onInterest(fn: () => void) {
    this.interest.add(fn);
    return () => void this.interest.delete(fn);
  }
  /** Fetch and warm the world without being asked (Stage: idle, after load). */
  preload() {
    this.wantEngine();
  }
  private wantEngine = () => {
    if (this.loadStartedAt < 0) this.loadStartedAt = now();
    this.stopNearHeading();
    for (const fn of this.interest) fn();
    this.interest.clear();
  };
  /** The engine could not be loaded on a portfolio page. A rip that was
   * waiting on it goes to /play, a fresh document that tries again (and
   * says so if it fails too); otherwise the letter just goes back to rest. */
  engineFailed() {
    if (this.pending) {
      location.assign("/play");
      return;
    }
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
      this.aimPeek(0);
      if (this.phase === "rest") {
        this.restStage();
        // A rip that was waiting on the world goes from the pinch the letter
        // is already held in, as soon as the stage is fully up (tick).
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
    this.glyph = raster.letter;
    if (this.seam) {
      this.seam = this.makeSeam(Math.atan2(this.seam.dir.y, this.seam.dir.x), this.seam.seed);
      this.sink?.setSeam(this.seam);
    }
    return true;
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

  private restStage() {
    const st = useStage.getState();
    st.setMode("site");
    // With an engine hook the counter is pumped on demand (see pump());
    // without one the engine renders continuously while the world shows.
    st.setWorldVisible(!this.invalidate);
    st.setWorldScissor(this.glyphRect());
  }

  /* ------------------------------------------------------------- input */

  private onPointerDown = (e: PointerEvent) => {
    this.wantEngine();
    if (e.button !== 0 && e.pointerType === "mouse") return;
    if (this.policy && !this.policy.physical) return; // reduced motion: see onClick
    e.preventDefault();
    if (this.phase !== "rest" || this.auto) return;
    try {
      this.button?.setPointerCapture(e.pointerId);
    } catch {
      /* already captured elsewhere */
    }
    this.pointerId = e.pointerId;
    this.aimFrom = { x: e.clientX, y: e.clientY };
    this.aim = AUTO_DIR;
    this.rip();
  };
  /** A drag aims the rip: the page tears the way it is pulled. */
  private onPointerMove = (e: PointerEvent) => {
    const from = this.aimFrom;
    if (e.pointerId !== this.pointerId || !from || this.sim.committed) return;
    const dx = e.clientX - from.x;
    const dy = e.clientY - from.y;
    if (dx * dx + dy * dy >= AIM_TRAVEL * AIM_TRAVEL) this.aim = Math.atan2(dy, dx);
  };
  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this.aimFrom = null;
  };
  /** Direction the tear will run in (radians): the drag's, or the natural
   * down-right tug. */
  private aim = AUTO_DIR;
  private onHover = () => {
    this.wantEngine();
    // The letter is a little loose: it stirs under the pointer.
    if (this.phase === "rest" && !this.auto && !this.pending && this.policy?.physical) this.sim.impulse((Math.random() - 0.5) * 60, -40);
  };
  /** Assistive tech "activate", and every click under reduced motion. A
   * pointer press or a key has already started the rip by the time its
   * click arrives, and rip() does nothing twice. */
  private onClick = (e: MouseEvent) => {
    e.preventDefault();
    this.rip();
  };
  private onKeyDown = (e: KeyboardEvent) => {
    this.wantEngine();
    const k = e.key;
    if (k === "Enter" || k === " ") {
      e.preventDefault();
      if (!e.repeat) this.rip();
    } else if (k === "Escape" && this.pending && !this.flat) {
      // Let go of a rip that is still waiting on the world.
      e.preventDefault();
      this.pending = false;
      this.sim.reseal();
      this.hideLoadingFill();
    }
  };
  private onWindowKey = (e: KeyboardEvent) => {
    if (this.phase !== "tearing" && this.phase !== "flying") return;
    if (["Shift", "Control", "Alt", "Meta", "Tab"].includes(e.key)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.skip();
  };

  /** A rip before the world is ready: the counter becomes a progress gauge
   * (its exact shape, shaded in from the bottom). */
  private showLoadingFill() {
    const b = this.button;
    if (!b) return;
    if (!this.fillReady) {
      const field = (this.glyph ??= letterField(b));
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

  private hideLoadingFill() {
    if (this.button) delete this.button.dataset.loading;
    if (usePeephole.getState().announce === LOADING_ANNOUNCE) usePeephole.setState({ announce: "" });
  }

  /**
   * The one interaction: rip the page open and go through. Safe to call from
   * every input (press, key, click): once a rip is under way it does nothing.
   * Before the world is warm the letter is pinched and held while its
   * counter shades in; arming opens the page from there.
   */
  rip() {
    performance.mark?.("rip-press");
    this.wantEngine();
    if (this.phase !== "rest" || this.auto || this.pending) return;
    navigator.vibrate?.(6);
    if (this.armedFlag && this.stageUp()) return this.open();
    this.pending = true;
    // The world is not up: the page tears now all the same (flat, drawn by
    // the paper chunk), onto the sky, and the world comes in behind it.
    if (this.startFlat()) return;
    if (!this.armedFlag) this.showLoadingFill();
    if (this.policy?.physical) {
      this.sim.grab(0, 0);
      const d = handDistanceForTension(PINCH_T, this.sim.L);
      this.sim.setHand(Math.cos(PINCH_DIR) * d, Math.sin(PINCH_DIR) * d);
    }
  }

  /* ---------------------------------------------- the tear without a world */

  /** The paper chunk's own tear (src/site/paperFeel.ts `flatTear`): it cuts
   * a picture of the page in two along `angle` through `at`. The crack runs
   * at once; the halves then part slowly over the sky until `ready()`, call
   * `enter()` (the world comes up in the gap) and leave. False if it cannot. */
  private flatTear: ((at: { x: number; y: number }, angle: number, hooks: { ready: () => boolean; enter: () => void }) => boolean) | null = null;
  /** A flat tear is under way (the world not yet entered). */
  private flat = false;
  setFlatTear(fn: PeepholeController["flatTear"]) {
    this.flatTear = fn;
    // A press that beat the chunk here is still waiting: tear for it now.
    if (fn && this.pending && !this.flat && !this.auto && this.phase === "rest" && !(this.armedFlag && this.stageUp())) {
      this.sim.reseal();
      this.startFlat();
    }
  }
  private startFlat() {
    const b = this.button;
    if (!this.flatTear || !b || !this.policy?.physical || this.flat) return false;
    const r = b.getBoundingClientRect();
    const hooks = {
      ready: () => this.armedFlag,
      // The world is warm: go in behind the parting halves (it fades up
      // from the sky by itself: Game.tsx CanvasFade). No loading screen.
      enter: () => {
        this.flat = false;
        this.dissolveToGame();
      },
    };
    if (!this.flatTear({ x: r.left + r.width / 2, y: r.top + r.height * 0.62 }, this.aim, hooks)) return false;
    this.flat = true;
    this.hideLoadingFill();
    this.root?.classList.add("pp-gone");
    dispatchCue("tear");
    usePeephole.setState({ phase: "tearing", announce: "The page tears open." });
    return true;
  }

  /** The world is warm: pluck the letter and tear (or, reduced motion, dissolve). */
  private open() {
    this.pending = false;
    if (this.policy && !this.policy.physical) return this.dissolveToGame();
    this.auto = { t: 0 };
    if (!this.sim.held) {
      this.sim.grab(0, 0);
      this.sim.setHand(0, 0);
    }
    this.enterPeek();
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
    useStage.getState().setMode("peek");
    usePeephole.setState({ phase: "peek" });
    // The first frame of the pluck is asked for now: at rest the stage only
    // draws on demand, and its switch to drawing every frame is a render away.
    this.invalidate?.();
  }

  private onCommit() {
    if (!this.armedFlag) return;
    this.phase = "tearing";
    this.tearT = 0;
    this.timeScale = 1;
    this.flightStarted = false;
    this.paperDone = false;
    this.auto = null;
    this.aimFrom = null;
    navigator.vibrate?.(12);
    if (!this.seam) {
      this.seam = this.makeSeam(Math.atan2(this.sim.commitDirY, this.sim.commitDirX));
      this.sink?.setSeam(this.seam);
    }
    const st = useStage.getState();
    st.setMode("tearing");
    st.setWorldScissor(null);
    dispatchCue("tear");
    // Loose fibres fly from the seam (drawn by the paper chunk, if it is here).
    if (this.seam) window.dispatchEvent(new CustomEvent("paper-tear", { detail: this.seam }));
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
    this.pending = false;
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
    // The sheet comes back whole.
    this.resetSim();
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
        if (this.phase === "rest") useStage.getState().setWorldScissor(this.glyphRect());
      } else if (!this.armedFlag) {
        this.glyph = null;
        this.fillReady = false;
      }
    };
    // Mid-drag the sheet must follow the new layout immediately.
    if (this.phase === "peek") apply();
    else this.resizeTimer = window.setTimeout(apply, 120);
  };

  /* ---------------------------------------------------------------- seam */

  /** A seam through the "o", along `angle`. */
  private makeSeam(angle: number, seed = (Math.random() * 1e9) | 0) {
    const L = this.raster?.letter;
    if (!L) return null;
    return buildSeam({
      origin: L.center,
      dir: { x: Math.cos(angle), y: Math.sin(angle) },
      width: this.raster!.width,
      height: this.raster!.height,
      rim: (L.radius.x + L.radius.y) / 2,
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
    this.drawing = true;
    this.tick(dt);
    this.drawing = false;
  }
  /** This tick comes from the paper pass: the sheet is being drawn. */
  private drawing = false;
  /** The engine's canvas has finished fading in from the boot sky (Game.tsx
   * CanvasFade, half a second of rendered frames). Until then the sheet
   * would be drawn at part strength, so a rip waits for it. */
  private canvasWrap: HTMLElement | null = null;
  private stageUp() {
    const el = (this.canvasWrap ??= document.querySelector<HTMLElement>(".stage-canvas"));
    return !el || Number(el.style.opacity) >= 0.999;
  }
  /** Whether the stage is drawing frames at rest (see pump()): not when the
   * "o" has been scrolled off screen or the tab is hidden. */
  private framesComing() {
    if (!this.invalidate) return true;
    const r = this.glyphRect();
    return !!r && r.y + r.height > 0 && r.y < innerHeight && !document.hidden;
  }

  private tick(dt: number) {
    const sim = this.sim;
    if (this.auto) {
      // The pluck: the paper resists, then gives (ease-in), toward the drag.
      this.auto.t += Math.min(dt, 1 / 24);
      const u = clamp(this.auto.t / AUTO_SECONDS, 0, 1);
      const d = handDistanceForTension(PINCH_T + (1.22 - PINCH_T) * u * u, sim.L);
      sim.setHand(Math.cos(this.aim) * d, Math.sin(this.aim) * d);
    }
    if (this.phase === "rest" || this.phase === "peek") sim.advance(dt);
    if (this.armedFlag && this.policy) {
      const fade = Math.max(0.05, this.policy.counterFade);
      this.counterOpen = Math.min(1, this.counterOpen + dt / fade);
    }
    // While the world loads the DOM letter itself is pulled, drawn exactly
    // as the sheet will draw it (same travel, angle and scale), and it keeps
    // following through a hand-off into the peek until the sheet covers it.
    if (this.button && (this.phase === "rest" || this.phase === "peek")) {
      this.button.style.transform = sim.atRest
        ? ""
        : `translate(${(sim.x * VISUAL).toFixed(2)}px, ${(sim.y * VISUAL).toFixed(2)}px) rotate(${sim.angle.toFixed(4)}rad) scale(${this.letterScale().toFixed(4)})`;
    }
    // A waiting rip opens on the first drawn frame with the stage fully up
    // (or at once, if no frames are coming to wait for).
    if (this.pending && !this.flat && this.armedFlag && this.phase === "rest" && (this.drawing ? this.stageUp() : !this.framesComing())) this.open();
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
    // Count the frames the sheet has really been drawn in: a rip that starts
    // the instant the world arms must not uncover the stage before it.
    if (this.drawing) this.sheetFrames++;
    // One frame of sheet drawn under the DOM, then the DOM steps aside.
    if (this.sheetFrames === 2) this.root?.classList.add("pp-paper");
    // Crack preview: build its seam the moment the page starts to give.
    if (sim.crack > 0.012 && this.raster?.letter) {
      const angle = Math.atan2(sim.y, sim.x);
      const stale =
        this.seam && sim.crack < 0.06 && Math.abs(angleDelta(angle, Math.atan2(this.seam.dir.y, this.seam.dir.x))) > 0.9;
      if (!this.seam || stale) {
        this.seam = this.makeSeam(angle);
        this.sink?.setSeam(this.seam);
      }
    }
    const rect = this.peekScissor();
    if (rect) useStage.getState().setWorldScissor(rect);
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
    if (this.seam && sim.crack > 0.005) {
      const f = crackFronts(this.seam, sim.crack, sim.L);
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

  /** How far each flap reaches from the seam (for the peel's end), worked
   * out once per seam and window size, not every frame of the tear. */
  private reach = { seam: null as Seam | null, w: 0, h: 0, plus: 0, minus: 0 };
  private flapReach(side: 1 | -1) {
    const seam = this.seam!;
    const r = this.reach;
    if (r.seam !== seam || r.w !== innerWidth || r.h !== innerHeight) {
      r.seam = seam;
      r.w = innerWidth;
      r.h = innerHeight;
      r.plus = 0;
      r.minus = 0;
      for (let i = 0; i < 4; i++) {
        const dx = (i & 1 ? r.w : 0) - seam.origin.x;
        const dy = (i & 2 ? r.h : 0) - seam.origin.y;
        const t = dx * seam.normal.x + dy * seam.normal.y;
        r.plus = Math.max(r.plus, t);
        r.minus = Math.max(r.minus, -t);
      }
    }
    return (side === 1 ? r.plus : r.minus) + 30;
  }

  private tearTick(dt: number) {
    // Hitches slow the tear down rather than skip frames of it (as the rig).
    // A tear that began before the sheet had been drawn twice (a slow frame).
    if (this.drawing && this.sheetFrames < 2 && ++this.sheetFrames === 2) this.root?.classList.add("pp-paper");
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

  /** The one frame handed to the sink, rewritten each tick (the sink reads
   * it within the tick; nothing is allocated per frame of the rip). */
  private out: PaperFrameOut = {
    mode: "off",
    letterX: 0,
    letterY: 0,
    angle: 0,
    scale: 1,
    pullX: 0,
    pullY: 0,
    tension: 0,
    relax: 1,
    holeOpen: 0,
    gap: 0,
    fronts: { back: 0, front: 0 },
    creaseFronts: { back: 0, front: 0 },
    crease: 0,
    axisPlus: -1e5,
    axisMinus: -1e5,
    curlR: 60,
  };
  private frameOut(): PaperFrameOut {
    const sim = this.sim;
    const base = this.out;
    base.mode = "off";
    base.letterX = sim.x * VISUAL;
    base.letterY = sim.y * VISUAL;
    base.angle = sim.angle;
    base.scale = this.letterScale();
    base.pullX = sim.px * VISUAL;
    base.pullY = sim.py * VISUAL;
    base.tension = sim.tension;
    base.relax = 1;
    // The counter opens only through the crack: a wobble shows paper,
    // never a clean window onto the world.
    base.holeOpen =
      this.phase === "rest"
        ? 0
        : this.phase === "peek"
          ? this.counterOpen * smoothstep(0.004, 0.06, sim.crack)
          : this.counterOpen;
    base.gap = 0;
    base.fronts.back = 0;
    base.fronts.front = 0;
    base.creaseFronts.back = 0;
    base.creaseFronts.front = 0;
    base.crease = 0;
    // No peel before the commit: the fold sits far outside the paper.
    base.axisPlus = -1e5;
    base.axisMinus = -1e5;
    base.curlR = this.curl();
    if (!this.armedFlag || !this.raster) return base;
    if (this.phase === "rest") {
      if (this.returning) return base;
      // The counter patch keeps the sheet's texture warm.
      base.mode = this.sheetFrames > 0 ? "sheet" : "counter";
      if (base.mode !== "sheet") return base;
    } else if (this.phase === "game" || this.paperDone) return base;
    base.mode = "sheet";
    const seam = this.seam;
    if (seam) {
      const crack = crackFronts(seam, sim.crack, sim.L);
      const gap = sim.crack * (1.5 + 5 * sim.crack);
      const crease = crackFronts(seam, sim.crease, sim.L);
      base.creaseFronts.back = crease.back;
      base.creaseFronts.front = crease.front;
      base.crease = smoothstep(0, 0.25, sim.crease) * (1 - sim.crack);
      if (this.phase === "rest" || this.phase === "peek") {
        if (sim.crack > 0.004) {
          base.fronts.back = crack.back;
          base.fronts.front = crack.front;
        }
        base.gap = gap;
      } else {
        const t = this.tearT;
        base.tension = sim.tension * (1 - smoothstep(0.1, 0.8, t));
        const full = tearFronts(seam, clamp(t / TIMELINE.seam, 0, 1));
        base.fronts.back = Math.min(full.back, crack.back);
        base.fronts.front = Math.max(full.front, crack.front);
        base.gap = gap + 12 * easeOutCubic(clamp(t / 0.55, 0, 1));
        const R = base.curlR;
        const endPlus = curlClearAxis(this.flapReach(1), R) * 1.18;
        const endMinus = curlClearAxis(this.flapReach(-1), R) * 1.18;
        const uPlus = clamp((t - TIMELINE.curlStart) / TIMELINE.curl, 0, 1);
        const uMinus = clamp((t - TIMELINE.curlStart - 0.07) / TIMELINE.curl, 0, 1);
        base.axisPlus = -R * 0.6 + (endPlus + R * 0.6) * peelEase(uPlus);
        base.axisMinus = -R * 0.6 + (endMinus + R * 0.6) * peelEase(uMinus);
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
    this.unsub.forEach((u) => u());
  }
}

function whenIdle(cb: () => void, timeout: number) {
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(cb, { timeout });
  else setTimeout(cb, 60);
}

/** Peel: slow lift, then the sheet rolls away and accelerates off. */
function peelEase(u: number) {
  return u < 0.35 ? 0.5 * (u / 0.35) ** 2 * 0.35 : 0.175 + (u - 0.35) * (0.825 / 0.65);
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
