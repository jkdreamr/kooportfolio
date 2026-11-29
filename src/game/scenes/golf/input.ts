/**
 * Golf controls (PLAN_GOLF §5). Golf has no walking: the left hand aims,
 * the right hand acts. One capture-phase handler takes the keys golf uses
 * so they never reach the world's handler (no double fire), and skips text
 * fields. A click or tap on the course never swings; only the Swing button,
 * the meter and the keys do. Dragging on the course aims.
 *
 * Seats (for a later hot-seat): keys resolve to intents through a per-seat
 * table; seat 0 is the table below.
 */
import { useEffect } from "react";
import { stageInputLive } from "../../core/input";
import { useGame } from "../../core/store";
import { aimBy, cancelSwing, clubBy, cycleType, press, setPaused, shapeBy, toggleMap, useGolf } from "./store";

export type GolfIntent = "aimLeft" | "aimRight" | "clubLonger" | "clubShorter" | "type" | "draw" | "fade" | "swing" | "map" | "pause";
export const GOLF_KEYS: Readonly<Record<0 | 1, Readonly<Record<string, GolfIntent>>>> = {
  0: {
    a: "aimLeft",
    arrowleft: "aimLeft",
    d: "aimRight",
    arrowright: "aimRight",
    j: "clubLonger",
    w: "clubLonger",
    arrowup: "clubLonger",
    l: "clubShorter",
    s: "clubShorter",
    arrowdown: "clubShorter",
    i: "type",
    "2": "type",
    u: "draw",
    "1": "draw",
    o: "fade",
    "3": "fade",
    " ": "swing",
    k: "swing",
    enter: "swing",
    v: "map",
    escape: "pause",
  },
  // Seat 1 (hot-seat, not live yet): the right-hand half.
  1: {
    arrowleft: "aimLeft",
    arrowright: "aimRight",
    arrowup: "clubLonger",
    arrowdown: "clubShorter",
    j: "clubLonger",
    l: "clubShorter",
    i: "type",
    u: "draw",
    o: "fade",
    enter: "swing",
    k: "swing",
  },
};

const DEG = Math.PI / 180;
/** Set by GolfApp each frame: ball-to-pin distance (m), and held aim keys. */
export const golfAim = { pinDistance: 10, held: 0, heldDir: 0, heldSince: 0 };
/** Aim step: 0.5° for full shots (Shift: 0.1°); a putt moves its aim point
 * 2 cm at the hole (Shift: 10 cm). */
function aimStep(shift: boolean) {
  if (useGolf.getState().club === "P") return (shift ? 0.1 : 0.02) / Math.max(0.5, golfAim.pinDistance);
  return (shift ? 0.1 : 0.5) * DEG;
}

const isText = (t: EventTarget | null) => t instanceof Element && !!t.closest("input, textarea, select, [contenteditable]");

export function useGolfKeys() {
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (!stageInputLive() || isText(e.target) || e.isComposing) return;
      const g = useGame.getState();
      if (g.scene !== "golf" || g.result) return;
      const s = useGolf.getState();
      const k = e.key.toLowerCase();
      const intent = GOLF_KEYS[0][k];
      if (!intent) return;
      // The tee sheet and golf's pause card are plain buttons: let Space and
      // Enter press them; Escape still toggles the pause card.
      if (s.view !== "play" && intent !== "pause") return;
      if (s.paused && intent !== "pause") return;
      if (g.paused || g.panel !== "none") return;
      const onButton = e.target instanceof Element && !!e.target.closest("button, a, [role=button]");
      if (intent === "swing" && onButton && !(e.target as Element).closest("[data-golf-swing]")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat && intent !== "aimLeft" && intent !== "aimRight") return;
      switch (intent) {
        case "aimLeft":
        case "aimRight": {
          const dir = intent === "aimLeft" ? -1 : 1;
          if (!e.repeat) aimBy(dir * aimStep(e.shiftKey));
          golfAim.held = 1;
          golfAim.heldDir = dir;
          if (!e.repeat) golfAim.heldSince = performance.now();
          return;
        }
        case "clubLonger":
          return clubBy(-1);
        case "clubShorter":
          return clubBy(1);
        case "type":
          return cycleType();
        case "draw":
          return shapeBy(-1);
        case "fade":
          return shapeBy(1);
        case "swing":
          return press(e.timeStamp);
        case "map":
          return toggleMap();
        case "pause":
          if (s.view !== "play") return;
          if (cancelSwing()) return;
          if (s.overview) return toggleMap(false);
          return setPaused(!s.paused);
      }
    };
    const up = (e: KeyboardEvent) => {
      const intent = GOLF_KEYS[0][e.key.toLowerCase()];
      if (intent === "aimLeft" || intent === "aimRight") golfAim.held = 0;
    };
    const blur = () => (golfAim.held = 0);
    // Drag on the course to aim (6 px before it counts); wheel does nothing
    // to clubs.
    let drag: { id: number; x: number; moved: boolean } | null = null;
    const pdown = (e: PointerEvent) => {
      if (!(e.target instanceof HTMLCanvasElement)) return;
      if (useGolf.getState().view !== "play") return;
      drag = { id: e.pointerId, x: e.clientX, moved: false };
    };
    const pmove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) < 6) return;
      drag.moved = true;
      drag.x = e.clientX;
      const s = useGolf.getState();
      const perPx = s.club === "P" ? 0.004 / Math.max(1, golfAim.pinDistance) : 0.12 * DEG;
      aimBy(dx * perPx);
    };
    const pup = (e: PointerEvent) => {
      if (drag && e.pointerId === drag.id) drag = null;
    };
    window.addEventListener("keydown", down, true);
    window.addEventListener("keyup", up, true);
    window.addEventListener("blur", blur);
    window.addEventListener("pointerdown", pdown, true);
    window.addEventListener("pointermove", pmove, true);
    window.addEventListener("pointerup", pup, true);
    window.addEventListener("pointercancel", pup, true);
    return () => {
      window.removeEventListener("keydown", down, true);
      window.removeEventListener("keyup", up, true);
      window.removeEventListener("blur", blur);
      window.removeEventListener("pointerdown", pdown, true);
      window.removeEventListener("pointermove", pmove, true);
      window.removeEventListener("pointerup", pup, true);
      window.removeEventListener("pointercancel", pup, true);
      golfAim.held = 0;
    };
  }, []);
}

/** Held A/D: after 0.25 s the aim turns continuously (20°/s; putts slower). */
export function heldAim(dt: number, fine: boolean) {
  if (!golfAim.held || performance.now() - golfAim.heldSince < 250) return;
  const s = useGolf.getState();
  const rate = s.club === "P" ? (fine ? 0.04 : 0.25) / Math.max(1, golfAim.pinDistance) : (fine ? 3 : 18) * DEG;
  aimBy(golfAim.heldDir * rate * dt);
}
