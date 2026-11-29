/**
 * Devices → the rules' tick input. Mac first: trackpad/mouse (click a
 * receiver, or click-drag back and release), a complete keyboard scheme,
 * and touch. Records `last` ("keys" | "pointer" | "touch") from keydown and
 * pointerdown only; pointer moves never switch it.
 */
import { keys } from "../../core/input";
import { KEYMAP as RIGHT } from "../../core/keymap";
import { AUTO_TAP_MS, leadPoint, MAGNET, MAGNET_HARD, MAX_RANGE, neededPowerFor, POWER_FILL_S, QB, T1, TARGETS, type GameState, type TickInput } from "../../core/football";
import { fieldAtX, fieldAtY, receiverAt, type Aim, type ViewState } from "./view";

export type LastInput = "keys" | "pointer" | "touch";
const HIT_CSS = 22;
const DRAG_CSS = 12;
const TAP_MS = 250;
const TAP_CSS = 10;
const FULL_DRAG = 0.38;

const IGNORE = "button, input, select, textarea, a, [contenteditable]";
const scratch = new Float64Array(2);
const rxOut = new Float64Array(2);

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
  /** Keyboard power hold (performance.now ms), −1 when not held. */
  spaceAt = -1;
  /** Pointer gesture. */
  private down = false;
  private pid = -1;
  private sx = 0;
  private sy = 0;
  private cx = 0;
  private cy = 0;
  private t0 = 0;
  private onRx = 0;
  dragging = false;
  private touches = 0;
  /** Click-to-move target (field yd). */
  private moveOn = false;
  private mx = 0;
  private my = 0;
  /** Runner steering: mouse field x (NaN = none) and touch relative steer. */
  private steerX = NaN;
  private touchSteer = 0;
  private lastTap = 0;
  readonly aim: Aim = { kind: 0, x: 0, y: 0, power: 0, pStar: 0 };
  hover = 0;
  /** Rect of the canvas in CSS px, and the frame size, for pointer mapping. */
  rect = { left: 0, top: 0, width: 1, height: 1 };

  constructor(
    private readonly state: () => GameState | null,
    private readonly view: () => ViewState | null,
    /** True while the game takes input (not paused, not hidden, not a menu). */
    private readonly enabled: () => boolean,
  ) {}

  private setLast(l: LastInput) {
    if (this.last === l) return;
    this.last = l;
    this.onLast?.(l);
  }
  private sel(s: GameState) {
    return this.select || s.selected;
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
    if (k >= "1" && k <= "4") {
      this.select = Number(k);
      return;
    }
    // Tab / Shift+Tab, or the right hand's L / J, cycle the receiver.
    const step = k === "tab" ? (e.shiftKey ? -1 : 1) : k === RIGHT.optionPrev[0] ? -1 : k === RIGHT.optionNext[0] ? 1 : 0;
    if (step && (ph === "live" || ph === "presnap")) {
      e.preventDefault();
      const cur = this.sel(s);
      this.select = ((cur - T1 + TARGETS + step) % TARGETS) + T1;
      return;
    }
    const space = k === " " || e.code === "Space";
    if (ph === "presnap") {
      if (k === "arrowleft" || k === "a") this.pick = Math.max(0, s.pick - 1);
      else if (k === "arrowright" || k === "d") this.pick = Math.min(2, s.pick + 1);
      else if ((space || k === "enter") && !e.repeat) this.snap = true;
      if (space || k.startsWith("arrow")) e.preventDefault();
      return;
    }
    if (ph === "live") {
      if (space) {
        e.preventDefault();
        if (!e.repeat && this.spaceAt < 0) this.spaceAt = performance.now();
      } else if ((k === "enter" || k === RIGHT.interact[0]) && !e.repeat) this.queueThrow(this.sel(s), 0, 0, -1);
      return;
    }
    if (ph === "run" && space && !e.repeat) {
      e.preventDefault();
      this.action = keys.has("s") || keys.has("arrowdown") ? 2 : 1;
      return;
    }
    if (ph === "rival" && (space || k === "enter") && !e.repeat) {
      e.preventDefault();
      this.snap = true;
    }
  };
  keyUp = (e: KeyboardEvent) => {
    const space = e.key === " " || e.code === "Space";
    if (!space || this.spaceAt < 0) return;
    const s = this.state();
    const held = performance.now() - this.spaceAt;
    this.spaceAt = -1;
    if (!s || s.phase !== "live" || !this.enabled()) return;
    e.preventDefault();
    this.queueThrow(this.sel(s), 0, 0, held < AUTO_TAP_MS ? -1 : Math.min(1, held / 1000 / POWER_FILL_S));
  };

  private queueThrow(target: number, x: number, y: number, power: number) {
    this.throwT = target;
    this.throwX = x;
    this.throwY = y;
    this.throwP = power;
  }
  /** QA / HUD entry points. */
  queueSnap() {
    this.snap = true;
  }
  queuePick(n: number) {
    this.pick = n;
  }
  queueTarget(i: number) {
    this.queueThrow(i, 0, 0, -1);
  }
  cancel() {
    this.down = this.dragging = false;
    this.spaceAt = -1;
    this.aim.kind = 0;
  }

  /* ------------------------------------------------------------- pointer */
  private toFrame(clientX: number, clientY: number, out: Float64Array) {
    const v = this.view();
    const r = this.rect;
    out[0] = ((clientX - r.left) * (v?.LW ?? 1)) / r.width;
    out[1] = ((clientY - r.top) * (v?.LH ?? 1)) / r.height;
    return out;
  }
  /** CSS px → frame px. */
  private css(n: number) {
    const v = this.view();
    return (n * (v?.LW ?? 1)) / this.rect.width;
  }
  private receiverNear(clientX: number, clientY: number): number {
    const s = this.state(),
      v = this.view();
    if (!s || !v) return 0;
    const p = this.toFrame(clientX, clientY, scratch);
    const px = p[0],
      py = p[1];
    let best = this.css(HIT_CSS),
      who = 0;
    const out = rxOut;
    for (let i = T1; i < T1 + TARGETS; i++) {
      receiverAt(v, s, i, out);
      const d = Math.hypot(out[0] - px, out[1] - py);
      if (d < best) {
        best = d;
        who = i;
      }
    }
    return who;
  }

  pointerDown = (e: PointerEvent) => {
    if (!this.enabled()) return;
    const s = this.state();
    if (!s) return;
    this.setLast(e.pointerType === "mouse" ? "pointer" : "touch");
    if (e.pointerType === "touch") this.touches++;
    if (this.down) {
      // A second finger while one is down: dive (runner).
      if (s.phase === "run" && this.touches >= 2) this.action = 2;
      return;
    }
    this.down = true;
    this.pid = e.pointerId;
    this.sx = this.cx = e.clientX;
    this.sy = this.cy = e.clientY;
    this.t0 = performance.now();
    this.dragging = false;
    this.onRx = s.phase === "live" ? this.receiverNear(e.clientX, e.clientY) : 0;
    this.touchSteer = 0;
    e.preventDefault();
  };
  pointerMove = (e: PointerEvent) => {
    const s = this.state(),
      v = this.view();
    if (!s || !v) return;
    if (e.pointerType === "mouse" && !this.down) {
      this.hover = s.phase === "live" ? this.receiverNear(e.clientX, e.clientY) : 0;
      this.steerX = fieldAtX(v, this.toFrame(e.clientX, e.clientY, scratch)[0]);
      return;
    }
    if (!this.down || e.pointerId !== this.pid) return;
    this.cx = e.clientX;
    this.cy = e.clientY;
    const moved = Math.hypot(this.cx - this.sx, this.cy - this.sy);
    if (s.phase === "run") {
      if (e.pointerType === "mouse") this.steerX = fieldAtX(v, this.toFrame(e.clientX, e.clientY, scratch)[0]);
      else this.touchSteer = Math.max(-1, Math.min(1, (this.cx - this.sx) / 40));
      return;
    }
    if (s.phase === "live" && moved > DRAG_CSS) this.dragging = true;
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
    if (!s || !v || !this.enabled()) return;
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
      if (moved < TAP_CSS) {
        const now = performance.now();
        // Double-click / double-tap dives; one click jukes.
        this.action = now - this.lastTap < 320 ? 2 : 1;
        this.lastTap = now;
      }
      return;
    }
    if (s.phase !== "live") return;
    if (wasDrag) {
      if (moved < DRAG_CSS) return; // dragged back inside the dead zone: cancelled
      this.aimPoint(s, v);
      this.queueThrow(-1, this.aim.x, this.aim.y, Math.min(1, Math.hypot(this.aim.x - s.x[QB], this.aim.y - s.y[QB]) / MAX_RANGE));
      return;
    }
    if (this.onRx) {
      this.queueThrow(this.onRx, 0, 0, -1);
      return;
    }
    if (quick) {
      const p = this.toFrame(e.clientX, e.clientY, scratch);
      this.moveOn = true;
      this.mx = fieldAtX(v, p[0]);
      this.my = fieldAtY(v, p[1]);
    }
  };
  /** A capture lost without a pointerup (e.g. the window lost focus) ends the gesture. */
  lostCapture = (e: PointerEvent) => {
    if (this.down && e.pointerId === this.pid) this.pointerCancel();
  };
  pointerCancel = () => {
    this.down = this.dragging = false;
    this.aim.kind = 0;
    this.touches = 0;
  };

  /** The slingshot's landing point: opposite the drag, full range at FULL_DRAG of the canvas height. */
  private aimPoint(s: GameState, v: ViewState) {
    const dx = this.sx - this.cx,
      dy = this.sy - this.cy;
    const len = Math.hypot(dx, dy) || 1;
    const yards = Math.min(MAX_RANGE, (len / (FULL_DRAG * this.rect.height)) * MAX_RANGE);
    let x = s.x[QB] + (dx / len) * yards,
      y = s.y[QB] - (dy / len) * yards;
    // Show where the magnet will take it.
    const magnet = s.rival >= 4 ? MAGNET_HARD : MAGNET;
    let best = magnet;
    for (let i = T1; i < T1 + TARGETS; i++) {
      const l = leadPoint(s, i);
      const d = Math.hypot(l[0] - x, l[1] - y);
      if (d < best) {
        best = d;
        this.hover = i;
      }
    }
    if (best < magnet) {
      const l = leadPoint(s, this.hover);
      x = l[0];
      y = l[1];
    }
    void v;
    this.aim.x = x;
    this.aim.y = y;
  }

  /** Fills this tick's input. */
  fill(out: TickInput, s: GameState) {
    const v = this.view();
    const on = this.enabled();
    const kx = (keys.has("d") || keys.has("arrowright") ? 1 : 0) - (keys.has("a") || keys.has("arrowleft") ? 1 : 0);
    const ky = (keys.has("w") || keys.has("arrowup") ? 1 : 0) - (keys.has("s") || keys.has("arrowdown") ? 1 : 0);
    out.moveX = out.moveY = 0;
    out.sprint = on && keys.has("shift");
    if (on && s.phase === "live") {
      if (kx || ky) {
        this.moveOn = false;
        out.moveX = kx;
        out.moveY = ky;
      } else if (this.moveOn) {
        const dx = this.mx - s.x[QB],
          dy = this.my - s.y[QB];
        const d = Math.hypot(dx, dy);
        if (d < 0.35) this.moveOn = false;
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
      else if (this.last === "pointer" && Number.isFinite(this.steerX)) out.moveX = Math.max(-1, Math.min(1, (this.steerX - s.x[s.carrier]) / 2.5));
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
    // The aim the view draws.
    if (s.phase === "live" && this.spaceAt >= 0) {
      const l = leadPoint(s, s.selected);
      this.aim.kind = 1;
      this.aim.x = l[0];
      this.aim.y = l[1];
      this.aim.pStar = neededPowerFor(s, s.selected);
      this.aim.power = Math.min(1, (performance.now() - this.spaceAt) / 1000 / POWER_FILL_S);
    } else if (s.phase === "live" && this.dragging && v) {
      this.aim.kind = 2;
      this.aimPoint(s, v);
    } else this.aim.kind = 0;
    if (s.phase !== "live") this.hover = 0;
    return out;
  }
}
