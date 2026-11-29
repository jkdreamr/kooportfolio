/**
 * The swing meter, drawn on a 2D canvas (PLAN_GOLF §4.2): the bar, ticks
 * at 25/50/75/100% labelled with the club's carry in the course's units,
 * the red overswing zone, the contact line with its window, and the power
 * mark. Putts show the putt scale with a ghost tick at the flat distance.
 * Its own rAF runs only while a swing is live.
 */
import { useEffect, useRef } from "react";
import { meterValue, OVERSWING, PAST } from "../../core/golf/shot";
import { useGolf } from "./store";

export type MeterInfo = {
  /** Labels for 25/50/75/100% (course units). */
  ticks: readonly string[];
  /** Putts: the scale (m) and the flat distance's share of it. */
  putt: { scale: number; ghost: number } | null;
};

const LEFT = 0.13; // contact line position, share of the width
function draw(canvas: HTMLCanvasElement, info: MeterInfo, t: number) {
  const s = useGolf.getState();
  const m = s.meter;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  const putt = !!info.putt;
  const top = putt ? 1 : OVERSWING;
  const x0 = putt ? 10 : w * LEFT,
    x1 = w - 10;
  const X = (v: number) => x0 + (v / top) * (x1 - x0);
  const barY = 8,
    barH = Math.max(14, h - 34);
  // Track.
  ctx.fillStyle = "rgba(10,20,28,0.62)";
  roundRect(ctx, 4, barY - 3, w - 8, barH + 6, 9);
  ctx.fill();
  // Overswing zone.
  if (!putt) {
    ctx.fillStyle = "rgba(226,72,58,0.85)";
    ctx.fillRect(X(1), barY, X(OVERSWING) - X(1), barH);
    // Past the line.
    ctx.fillStyle = "rgba(255,255,255,0.08)";
    ctx.fillRect(X(-PAST), barY, X(0) - X(-PAST), barH);
  }
  // Fill up to the live value (or the set power).
  const v = m.phase === "idle" ? 0 : meterValue(m, t);
  const power = m.phase === "down" || m.phase === "done" ? m.power : v;
  const grad = ctx.createLinearGradient(x0, 0, x1, 0);
  grad.addColorStop(0, "#7fd0ff");
  grad.addColorStop(0.8, "#ffe27a");
  grad.addColorStop(1, "#ffb84a");
  ctx.fillStyle = grad;
  if (m.phase === "up") ctx.fillRect(X(0), barY + 2, Math.max(0, X(Math.max(0, v)) - X(0)), barH - 4);
  else if (m.phase !== "idle") {
    ctx.globalAlpha = 0.45;
    ctx.fillRect(X(0), barY + 2, Math.max(0, X(power) - X(0)), barH - 4);
    ctx.globalAlpha = 1;
  }
  // Ticks and labels.
  ctx.font = "600 11px system-ui, -apple-system, Segoe UI, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  const marks = putt ? [0.25, 0.5, 0.75, 1] : [0.25, 0.5, 0.75, 1];
  marks.forEach((k, i) => {
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fillRect(X(k) - 0.75, barY, 1.5, barH);
    ctx.fillStyle = "#f4f7fa";
    ctx.fillText(info.ticks[i] ?? "", X(k), barY + barH + 5);
  });
  if (info.putt) {
    ctx.fillStyle = "rgba(180,230,255,0.9)";
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "#bfe8ff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(X(info.putt.ghost), barY - 2);
    ctx.lineTo(X(info.putt.ghost), barY + barH + 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  // Contact line and its window.
  if (!putt) {
    const win = (m.window * m.period * (m.power > 1.0001 ? 0.6 : 1)) / (m.period * 1000);
    ctx.fillStyle = "rgba(120,255,170,0.35)";
    ctx.fillRect(X(-win), barY, X(win) - X(-win), barH);
    ctx.fillStyle = "#7dffb0";
    ctx.fillRect(X(0) - 1.5, barY - 3, 3, barH + 6);
  }
  // The power mark and the moving needle.
  if (m.phase === "down" || m.phase === "done") {
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(X(m.power) - 1.5, barY - 4, 3, barH + 8);
  }
  if (m.phase === "up" || m.phase === "down") {
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,0.5)";
    ctx.shadowBlur = 4;
    ctx.fillRect(X(v) - 2.5, barY - 5, 5, barH + 10);
    ctx.shadowBlur = 0;
  }
}
function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function GolfMeter({ info, onPress }: { info: MeterInfo; onPress: (t: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const phase = useGolf((s) => s.meter.phase);
  const power = useGolf((s) => s.meter.power);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    draw(c, info, performance.now());
    if (phase !== "up" && phase !== "down") return;
    let frame = 0;
    const loop = () => {
      draw(c, info, performance.now());
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [info, phase, power]);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ro = new ResizeObserver(() => draw(c, info, performance.now()));
    ro.observe(c);
    return () => ro.disconnect();
  }, [info]);
  return (
    <canvas
      ref={ref}
      className="golf-meter"
      role="img"
      aria-label={phase === "idle" ? "Swing meter, ready" : phase === "done" ? `Power ${Math.round(power * 100)} percent` : "Swing meter running"}
      onPointerDown={(e) => {
        e.preventDefault();
        onPress(e.timeStamp);
      }}
    />
  );
}
