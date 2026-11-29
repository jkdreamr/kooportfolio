/**
 * Devices → the rules' tick input, in the landscape frame: downfield is
 * screen-right, across is screen-down (every conversion goes through
 * camera.ts). Trackpad/mouse (click a receiver, or click-drag back and let
 * go: a slingshot), a complete keyboard scheme (FB_KEYS, PLAN_KEYS'
 * bindings) and touch. Records `last` ("keys" | "pointer" | "touch") from
 * keydown and pointerdown only; pointer moves never switch it.
 */
import { keys } from "../../core/input";
import { KEYMAP } from "../../core/keymap";
import { chargeFill, chargePower, gradeCharge, G_OVER, G_PERFECT, G_PUMP, leadPoint, MAGNET, MAGNET_HARD, MAX_RANGE, neededPowerFor, PERFECT_BAND, QB, T1, TARGET_BAND, TARGETS, type GameState, type TickInput } from "../../core/football";
import { fieldXAt, fieldYAt, LW, moveFromKeys, toFrame, type Layout } from "./camera";
import { receiverAt, type Aim, type ViewState } from "./view";

export type LastInput = "keys" | "pointer" | "touch";

/**
 * Every football key, in one table, built from core/keymap (PLAN_KEYS: the
 * right hand rests on J K L; Space stays the main key). Keys are
 * `event.key.toLowerCase()`.
 */
export const FB_KEYS = {
  up: KEYMAP.up,
  down: KEYMAP.down,
  left: KEYMAP.left,
  right: KEYMAP.right,
  sprint: KEYMAP.sprint,
  /** Snap, hold to throw, juke, kick. */
  act: KEYMAP.act,
  /** Quick throw, snap, kick: the keymap's interact (K, E) and Enter as before. */
  confirm: [...KEYMAP.interact, "enter"],
  /** Runner: dive (K, E). */
  dive: KEYMAP.interact,
  /** Previous / next receiver (J / L, Q / E; Shift+Tab / Tab too). */
  prev: KEYMAP.optionPrev,
  next: KEYMAP.optionNext,
} as const;
type FbAction = keyof typeof FB_KEYS;
const is = (a: FbAction, k: string) => (FB_KEYS[a] as readonly string[]).includes(k);
const held = (a: FbAction) => FB_KEYS[a].some((k) => keys.has(k));

/** CSS px: receiver hit radius, drag dead zone, tap limits, swipe. */
export const HIT_CSS = 24;
const DRAG_CSS = 12;
const TAP_MS = 250;
const TAP_CSS = 10;
const SWIPE_CSS = 28;
/** Logical px of slingshot pull for full range. */
export const FULL_DRAG = 90;

/** When the event happened (its timeStamp, same clock as performance.now), so a slow frame does not stretch a hold. */
const when = (e: Event) => (e.timeStamp > 0 && e.timeStamp <= performance.now() ? e.timeStamp : performance.now());
const IGNORE = "button, input, select, textarea, a, [contenteditable]";
const scratch = new Float64Array(2);
const rxOut = new Float64Array(2);
const mv = { moveX: 0, moveY: 0 };
/** Receiver 1–4 from `e.code` (Digit or Numpad), so Shift (sprint) does not turn 1 into "!"; else 0. */
const digitOf = (code: string) => {
  const m = /^(?:Digit|Numpad)([1-4])$/.exec(code);
  return m ? Number(m[1]) : 0;
};

export class FootballInput {
  last: LastInput = "keys";
  onLast: ((l: LastInput) => void) | null = null;
  /** One-shot actions queued for the next tick. */
  private snap = false;
  private pick = -1;
  private select = 0;
  private action = 0;
  private throwT = -2;
  private throwX = 0;
  private throwY = 0;
  private throwP = -1;
  private kickPress = false;
  /** The charge (PLAN_FB_THROW): start (performance.now ms, −1 = none), receiver, and the key code that started it ("ptr" = pointer). */
  chargeAt = -1;
  chargeTo = 0;
  private chargeBy = "";
  /** The hold the running charge shows (s): it advances at most 0.1 s a frame, so a hitch cannot pump-fake a key already let go. */
  private shown = 0;
  /** Charged releases (grade ≥ 1) and pump fakes, for the save and the sounds. */
  onRelease: ((grade: number) => void) | null = null;
  /** QA only: a fixed hold (s) for still captures; −1 = the clock. */
  qaHold = -1;
  /** The last charged release's grade (−1 none), for QA. */
  lastGrade = -1;
  /** Pointer gesture (client px for distances, frame px for aims). */
  private down = false;
  private pid = -1;
  private sx = 0;
  private sy = 0;
  private fx0 = 0;
  private fy0 = 0;
  private fx = 0;
  private fy = 0;
  private t0 = 0;
  private onRx = 0;
  private onQb = false;
  dragging = false;
  private touches = 0;
  /** Click-to-move target (field yd). */
  private moveOn = false;
  private mx = 0;
  private my = 0;
  /** Runner steering: pointer field x (NaN = none) and touch relative steer. */
  private steerX = NaN;
  private touchSteer = 0;
  private swiped = false;
  private lastTap = 0;
  readonly aim: Aim = { kind: 0, state: 0, fill: 0, to: 0, x: 0, y: 0, landX: 0, landY: 0, power: 0, pStar: 0, mx: 0, my: 0, magnet: false, pop: -1, popAt: 0, popX: 0, popY: 0 };
  hover = 0;

  constructor(
    private readonly state: () => GameState | null,
    private readonly view: () => ViewState | null,
    /** True while the game takes input (not paused, not hidden, not a menu). */
    private readonly enabled: () => boolean,
    private readonly layout: () => Layout,
  ) {}

  private setLast(l: LastInput) {
    if (this.last === l) return;
    this.last = l;
    this.onLast?.(l);
  }
  private sel(s: GameState) {
    return this.select || s.selected;
  }
  private cycle(s: GameState, back: boolean) {
    const cur = this.sel(s);
    this.select = ((cur - T1 + (back ? TARGETS - 1 : 1)) % TARGETS) + T1;
  }

  /* ------------------------------------------------------------ keyboard */
  /** Any pointer press inside the mode (canvas or its buttons) sets the device. */
  notePointer(type: string) {
    this.setLast(type === "mouse" ? "pointer" : "touch");
  }
  keyDown = (e: KeyboardEvent) => {
    const k = e.key.toLowerCase();
    if (k === "escape" || e.metaKey || e.ctrlKey || e.altKey) return;
    this.setLast("keys");
    if (!this.enabled()) return;
    if (e.target instanceof Element && e.target.closest(IGNORE)) return;
    const s = this.state();
    if (!s) return;
    const ph = s.phase;
    const act = is("act", k) || e.code === "Space";
    if (ph === "kick") {
      if ((act || is("confirm", k)) && !e.repeat) this.kickPress = true;
      if (act) e.preventDefault();
      return;
    }
    const n = digitOf(e.code);
    if (n) {
      this.select = n;
      // Live: the number throws. A press starts the charge; a second number while charging moves it.
      if (ph === "live" && !e.repeat) {
        if (this.chargeAt < 0) {
          this.chargeAt = when(e);
          this.shown = 0;
        }
        this.chargeTo = n;
        this.chargeBy = e.code;
      }
      return;
    }
    if ((k === "tab" || is("prev", k) || is("next", k)) && (ph === "live" || ph === "presnap")) {
      e.preventDefault();
      this.cycle(s, is("prev", k) || (k === "tab" && e.shiftKey));
      if (this.chargeAt >= 0 && this.chargeBy !== "ptr") this.chargeTo = this.select;
      return;
    }
    if (ph === "presnap") {
      if (is("left", k)) this.pick = Math.max(0, s.pick - 1);
      else if (is("right", k)) this.pick = Math.min(2, s.pick + 1);
      else if ((act || is("confirm", k)) && !e.repeat) this.snap = true;
      if (act || k.startsWith("arrow")) e.preventDefault();
      return;
    }
    if (ph === "live") {
      if (act) {
        e.preventDefault();
        if (!e.repeat && this.chargeAt < 0) {
          this.chargeAt = when(e);
          this.shown = 0;
          this.chargeTo = this.sel(s);
          this.chargeBy = e.code || "Space";
        }
      } else if (is("confirm", k) && !e.repeat) this.queueThrow(this.sel(s), 0, 0, -1);
      if (k.startsWith("arrow")) e.preventDefault();
      return;
    }
    if (ph === "run" && !e.repeat) {
      if (act) {
        e.preventDefault();
        this.action = 1;
      } else if (is("dive", k)) this.action = 2;
      return;
    }
    if (ph === "rival" && (act || is("confirm", k)) && !e.repeat) {
      e.preventDefault();
      this.snap = true;
    }
  };
  keyUp = (e: KeyboardEvent) => {
    if (this.chargeAt < 0 || this.chargeBy === "ptr" || (e.code || "Space") !== this.chargeBy) return;
    if (e.code === "Space") e.preventDefault();
    this.release(when(e));
  };
  /** Ends the charge; fill() grades it on the next tick. */
  private release(at: number) {
    const s = this.state();
    const hold = this.qaHold >= 0 ? this.qaHold : (at - this.chargeAt) / 1000;
    this.chargeAt = -1;
    if (!s || s.phase !== "live" || !this.enabled()) return;
    // Graded against the state the next tick steps from, so a perfect power is exactly its p*.
    const to = this.chargeTo;
    const a = this.aim;
    a.kind = 0;
    const pStar = neededPowerFor(s, to);
    const g = gradeCharge(hold, pStar);
    const power = chargePower(g, hold, pStar);
    const l = leadPoint(s, to);
    const lx = l[0],
      ly = l[1];
    if (g === G_PUMP) this.pop(G_PUMP, s.x[QB], s.y[QB]);
    else {
      this.queueThrow(to, 0, 0, power);
      if (g === G_OVER) {
        this.landAt(s, lx, ly, power);
        this.pop(g, a.landX, a.landY);
      } else if (g === G_PERFECT) this.pop(g, lx, ly);
    }
    this.lastGrade = g;
    if (g >= 1) this.onRelease?.(g);
  }

  private queueThrow(target: number, x: number, y: number, power: number) {
    this.throwT = target;
    this.throwX = x;
    this.throwY = y;
    this.throwP = power;
  }
  /** HUD / QA entry points. */
  queueSnap() {
    this.snap = true;
  }
  queuePick(n: number) {
    this.pick = n;
  }
  queueTarget(i: number) {
    this.queueThrow(i, 0, 0, -1);
  }
  queueAction(n: 1 | 2) {
    this.action = n;
  }
  queueKick() {
    this.kickPress = true;
  }
  /** The kick screen reads (and clears) one press per frame. */
  takeKickPress() {
    const p = this.kickPress;
    this.kickPress = false;
    return p;
  }
  cancel() {
    this.down = this.dragging = false;
    this.chargeAt = -1;
    this.aim.kind = 0;
    this.kickPress = false;
  }

  /* ------------------------------------------------------------- pointer */
  private frame(clientX: number, clientY: number) {
    return toFrame(clientX, clientY, this.layout(), scratch);
  }
  /** CSS px → frame px. */
  private css(n: number) {
    return (n * LW) / this.layout().cssW;
  }
  private near(s: GameState, v: ViewState, fx: number, fy: number, from: number, to: number): number {
    let best = this.css(HIT_CSS),
      who = -1;
    for (let i = from; i < to; i++) {
      receiverAt(v, s, i, rxOut);
      const d = Math.hypot(rxOut[0] - fx, rxOut[1] - fy);
      if (d < best) {
        best = d;
        who = i;
      }
    }
    return who;
  }
  /** Receiver (1–4) under a client point, or 0. */
  receiverNear(clientX: number, clientY: number): number {
    const s = this.state(),
      v = this.view();
    if (!s || !v) return 0;
    const p = this.frame(clientX, clientY);
    return Math.max(0, this.near(s, v, p[0], p[1], T1, T1 + TARGETS));
  }

  pointerDown = (e: PointerEvent) => {
    if (!this.enabled()) return;
    const s = this.state(),
      v = this.view();
    if (!s || !v) return;
    this.setLast(e.pointerType === "mouse" ? "pointer" : "touch");
    if (e.pointerType === "touch") this.touches++;
    if (s.phase === "kick") {
      this.kickPress = true;
      e.preventDefault();
      return;
    }
    if (this.down) {
      // A second finger while one is down: dive (runner).
      if (s.phase === "run" && this.touches >= 2) this.action = 2;
      return;
    }
    this.down = true;
    this.pid = e.pointerId;
    this.sx = e.clientX;
    this.sy = e.clientY;
    const p = this.frame(e.clientX, e.clientY);
    this.fx0 = this.fx = p[0];
    this.fy0 = this.fy = p[1];
    this.t0 = when(e);
    this.dragging = false;
    this.swiped = false;
    this.onRx = s.phase === "live" ? Math.max(0, this.near(s, v, p[0], p[1], T1, T1 + TARGETS)) : 0;
    this.onQb = s.phase === "live" && !this.onRx && this.near(s, v, p[0], p[1], QB, QB + 1) === QB;
    // Press and hold on a receiver: the same charge as a held number.
    if (this.onRx) {
      this.chargeAt = this.t0;
      this.shown = 0;
      this.chargeTo = this.onRx;
      this.chargeBy = "ptr";
    }
    this.touchSteer = 0;
    e.preventDefault();
  };
  pointerMove = (e: PointerEvent) => {
    const s = this.state(),
      v = this.view();
    if (!s || !v) return;
    const p = this.frame(e.clientX, e.clientY);
    if (e.pointerType === "mouse" && !this.down) {
      this.hover = s.phase === "live" ? Math.max(0, this.near(s, v, p[0], p[1], T1, T1 + TARGETS)) : 0;
      this.steerX = fieldXAt(p[1]);
      return;
    }
    if (!this.down || e.pointerId !== this.pid) return;
    this.fx = p[0];
    this.fy = p[1];
    const moved = Math.hypot(e.clientX - this.sx, e.clientY - this.sy);
    if (s.phase === "run") {
      if (e.pointerType === "mouse") this.steerX = fieldXAt(p[1]);
      else {
        // Drag up/down steers; a fast flick up/down jukes, a flick right dives.
        const dy = (p[1] - this.fy0) / this.css(40),
          dx = p[0] - this.fx0;
        this.touchSteer = Math.max(-1, Math.min(1, dy));
        const quick = performance.now() - this.t0 < TAP_MS;
        if (!this.swiped && quick && moved > SWIPE_CSS) {
          this.swiped = true;
          if (dx > Math.abs(p[1] - this.fy0) * 1.5) this.action = 2;
          else {
            this.touchSteer = dy > 0 ? 1 : -1;
            this.action = 1;
          }
        }
      }
      return;
    }
    if (s.phase === "live" && this.onQb) {
      this.moveOn = true;
      this.mx = fieldXAt(p[1]);
      this.my = fieldYAt(p[0], v.camY);
      return;
    }
    if (s.phase === "live" && moved > DRAG_CSS) {
      this.dragging = true;
      // A drag is the slingshot, not a charge.
      if (this.chargeBy === "ptr") this.chargeAt = -1;
    }
  };
  pointerUp = (e: PointerEvent) => {
    if (e.pointerType === "touch") this.touches = Math.max(0, this.touches - 1);
    if (!this.down || e.pointerId !== this.pid) return;
    this.down = false;
    const s = this.state(),
      v = this.view();
    const wasDrag = this.dragging;
    this.dragging = false;
    this.aim.kind = 0;
    if (!s || !v || !this.enabled()) {
      if (this.chargeBy === "ptr") this.chargeAt = -1;
      return;
    }
    const moved = Math.hypot(e.clientX - this.sx, e.clientY - this.sy);
    const quick = performance.now() - this.t0 < TAP_MS && moved < TAP_CSS;
    if (s.phase === "presnap" && quick) {
      this.snap = true;
      return;
    }
    if (s.phase === "rival") {
      this.snap = true;
      return;
    }
    if (s.phase === "run") {
      this.touchSteer = 0;
      if (moved < TAP_CSS && !this.swiped) {
        const now = performance.now();
        // Double-click / double-tap dives; one click jukes (toward the pointer's side).
        this.action = now - this.lastTap < 320 ? 2 : 1;
        this.lastTap = now;
      }
      return;
    }
    if (s.phase !== "live") return;
    if (this.onQb && !quick) return;
    if (wasDrag) {
      if (moved < DRAG_CSS) return; // dragged back inside the dead zone: cancelled
      this.aimPoint(s);
      // The pull sets direction and power; the rules magnetise the target and judge the power.
      this.queueThrow(-1, this.aim.x, this.aim.y, this.aim.power);
      const st = this.aim.state;
      if (this.aim.magnet && (st === 2 || st === 4 || st === 6)) this.pop(st, st === 2 ? this.aim.mx : this.aim.landX, st === 2 ? this.aim.my : this.aim.landY);
      return;
    }
    if (this.onRx) {
      if (this.chargeAt >= 0 && this.chargeBy === "ptr") this.release(when(e));
      return;
    }
    if (quick) {
      const p = this.frame(e.clientX, e.clientY);
      this.moveOn = true;
      this.mx = fieldXAt(p[1]);
      this.my = fieldYAt(p[0], v.camY);
    }
  };
  /** A capture lost without a pointerup (e.g. the window lost focus) ends the gesture. */
  lostCapture = (e: PointerEvent) => {
    if (this.down && e.pointerId === this.pid) this.pointerCancel();
  };
  pointerCancel = () => {
    if (this.chargeBy === "ptr") this.chargeAt = -1;
    this.down = this.dragging = false;
    this.aim.kind = 0;
    this.touches = 0;
  };

  /** The slingshot: opposite the pull, full range at FULL_DRAG logical px; shows the receiver the magnet will take and whether the power is perfect. */
  private aimPoint(s: GameState) {
    // Screen pull reversed: screen right is downfield (field y), screen down is across (field x).
    const dxs = this.fx0 - this.fx,
      dys = this.fy0 - this.fy;
    const len = Math.hypot(dxs, dys) || 1;
    const yards = Math.min(MAX_RANGE, (len / FULL_DRAG) * MAX_RANGE);
    const x = s.x[QB] + (dys / len) * yards,
      y = s.y[QB] + (dxs / len) * yards;
    const magnet = s.rival >= 4 ? MAGNET_HARD : MAGNET;
    let best = magnet,
      who = 0;
    for (let i = T1; i < T1 + TARGETS; i++) {
      const l = leadPoint(s, i);
      const d = Math.hypot(l[0] - x, l[1] - y);
      if (d < best) {
        best = d;
        who = i;
      }
    }
    const a = this.aim;
    a.x = x;
    a.y = y;
    a.power = Math.min(1, yards / MAX_RANGE);
    a.magnet = who > 0;
    a.to = who;
    a.state = 1;
    a.landX = x;
    a.landY = y;
    if (who) {
      this.hover = who;
      const l = leadPoint(s, who);
      a.mx = l[0];
      a.my = l[1];
      a.pStar = Math.min(1, l[3] / MAX_RANGE);
      const off = a.power - a.pStar;
      a.state = Math.abs(off) <= PERFECT_BAND ? 2 : Math.abs(off) <= TARGET_BAND ? 3 : off > 0 ? 4 : 6;
      this.landAt(s, a.mx, a.my, a.power);
    }
  }
  /** Where an off-band ball lands: along the QB → lead line at power × range (throwBall's rule). */
  private landAt(s: GameState, lx: number, ly: number, power: number) {
    const qx = s.x[QB],
      qy = s.y[QB];
    const d = Math.hypot(lx - qx, ly - qy) || 1;
    const land = Math.min(1, power) * MAX_RANGE;
    this.aim.landX = qx + ((lx - qx) / d) * land;
    this.aim.landY = qy + ((ly - qy) / d) * land;
  }
  /** The pop text after a release (grade, field point). */
  private pop(grade: number, x: number, y: number) {
    const a = this.aim;
    a.pop = grade;
    a.popAt = -1; // the view stamps it with its clock on the first frame drawn
    a.popX = x;
    a.popY = y;
  }

  /** The running charge: its aim (also called every frame, so the fill moves smoothly in slow motion) and the pump fake. */
  track(s: GameState) {
    const a = this.aim;
    if (this.chargeAt < 0 || s.phase !== "live" || !this.enabled()) {
      if (a.kind === 1) a.kind = 0;
      return;
    }
    const to = this.chargeTo;
    const raw = this.qaHold >= 0 ? this.qaHold : (performance.now() - this.chargeAt) / 1000;
    const hold = this.qaHold >= 0 ? raw : Math.min(raw, this.shown + 0.1);
    this.shown = hold;
    const pStar = neededPowerFor(s, to);
    const g = gradeCharge(hold, pStar);
    if (g === G_PUMP) {
      // Held far too long: the QB pump-fakes and nothing is thrown (press again to throw).
      this.chargeAt = -1;
      if (this.chargeBy === "ptr") this.onRx = 0;
      this.pop(G_PUMP, s.x[QB], s.y[QB]);
      this.lastGrade = G_PUMP;
      this.onRelease?.(G_PUMP);
    } else {
      const l = leadPoint(s, to);
      a.kind = 1;
      a.to = to;
      a.x = a.mx = l[0];
      a.y = a.my = l[1];
      a.pStar = pStar;
      a.fill = chargeFill(hold, pStar);
      a.state = g === G_PERFECT ? 2 : g === 3 ? 3 : g === G_OVER ? 4 : 1;
      a.power = g === G_OVER ? chargePower(g, hold, pStar) : pStar;
      if (g === G_OVER) this.landAt(s, a.x, a.y, a.power);
    }
  }

  /** Fills this tick's input. */
  fill(out: TickInput, s: GameState) {
    const on = this.enabled();
    const a = this.aim;
    a.kind = 0;
    if (on && s.phase === "live") this.track(s);
    else if (s.phase !== "live") this.chargeAt = -1;
    moveFromKeys(held("up"), held("down"), held("left"), held("right"), mv);
    const kx = mv.moveX,
      ky = mv.moveY;
    out.moveX = out.moveY = 0;
    out.sprint = on && held("sprint");
    if (on && s.phase === "live") {
      if (kx || ky) {
        this.moveOn = false;
        out.moveX = kx;
        out.moveY = ky;
      } else if (this.moveOn) {
        const dx = this.mx - s.x[QB],
          dy = this.my - s.y[QB];
        const d = Math.hypot(dx, dy);
        if (d < 0.35) this.moveOn = this.down && this.onQb;
        else {
          out.moveX = dx / d;
          out.moveY = dy / d;
        }
      }
    } else this.moveOn = false;
    if (on && s.phase === "run") {
      if (kx || ky) {
        out.moveX = kx;
        out.moveY = ky;
      } else if (this.last === "touch") out.moveX = this.touchSteer;
      else if (this.last === "pointer" && Number.isFinite(this.steerX) && s.carrier >= 0) out.moveX = Math.max(-1, Math.min(1, (this.steerX - s.x[s.carrier]) / 2.5));
    }
    out.snap = this.snap;
    out.pick = this.pick;
    out.select = this.select;
    out.action = this.action;
    out.throwTarget = this.throwT;
    out.throwX = this.throwX;
    out.throwY = this.throwY;
    out.throwPower = this.throwP;
    this.snap = false;
    this.pick = -1;
    this.select = 0;
    this.action = 0;
    this.throwT = -2;
    // The slingshot the view draws (the charge was set above).
    if (s.phase === "live" && this.dragging) {
      a.kind = 2;
      this.aimPoint(s);
    }
    if (s.phase !== "live") this.hover = 0;
    return out;
  }
}
