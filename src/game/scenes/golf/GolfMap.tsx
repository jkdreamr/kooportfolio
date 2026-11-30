/**
 * The overhead hole map (PLAN_GOLF §4.6), drawn on a 2D canvas from
 * `surfaceAt`: distances to the front, middle and back of the green, the
 * ball, the pin, the aim line and the carry; tap or click it to aim there
 * (the caddie then suggests the club).
 */
import { useEffect, useMemo, useRef } from "react";
import { holeBounds, surfaceAt } from "../../core/golf/terrain";
import { hintFor } from "../../core/golf/preview";
import { courseOf } from "../../core/golf/courses";
import { holeOf, pinOf, strokeContext } from "../../core/golf/round";
import type { Hole, CourseId } from "../../core/golf/types";
import { PALETTES } from "./GolfHole";
import { aimAt, distText, toggleMap, useGolf } from "./store";

const RES = 2.5; // metres per map pixel

function holeImage(hole: Hole, course: CourseId) {
  const b = holeBounds(hole, 6);
  const w = Math.ceil((b.maxX - b.minX) / RES),
    h = Math.ceil((b.maxZ - b.minZ) / RES);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(w, h);
  const P = PALETTES[course];
  const rgb = new Map<string, [number, number, number]>();
  const parse = (hex: string) => {
    let v = rgb.get(hex);
    if (!v) {
      const n = parseInt(hex.slice(1), 16);
      v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
      rgb.set(hex, v);
    }
    return v;
  };
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const x = b.minX + (i + 0.5) * RES,
        z = b.minZ + (j + 0.5) * RES;
      const s = surfaceAt(hole, x, z);
      const [r, g, bb] = parse(s === "water" ? "#4b8fb0" : s === "ob" ? "#7c8a6a" : P[s]);
      const k = (j * w + i) * 4;
      img.data[k] = r;
      img.data[k + 1] = g;
      img.data[k + 2] = bb;
      img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  return { canvas: c, b };
}

/** The full map (V), or `mini`: a small always-on map in the corner (tap
 * opens the full one). */
export function GolfMap({ mini = false }: { mini?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const round = useGolf((s) => s.round);
  const aim = useGolf((s) => s.aim);
  const club = useGolf((s) => s.club);
  const type = useGolf((s) => s.type);
  const hole = round ? holeOf(round) : null;
  const image = useMemo(() => (hole && round ? holeImage(hole, round.course) : null), [hole, round?.course]);
  const layout = useRef({ scale: 1, ox: 0, oy: 0, minX: 0, minZ: 0 });
  useEffect(() => {
    const c = ref.current;
    if (!c || !image || !round || !hole) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const W = c.clientWidth,
      H = c.clientHeight;
    c.width = Math.round(W * dpr);
    c.height = Math.round(H * dpr);
    const ctx = c.getContext("2d")!;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const { b } = image;
    const scale = Math.min((W - 24) / (b.maxX - b.minX), (H - 24) / (b.maxZ - b.minZ));
    const ox = (W - (b.maxX - b.minX) * scale) / 2,
      oy = (H - (b.maxZ - b.minZ) * scale) / 2;
    layout.current = { scale, ox, oy, minX: b.minX, minZ: b.minZ };
    const X = (x: number) => ox + (x - b.minX) * scale,
      Y = (z: number) => oy + (z - b.minZ) * scale;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(image.canvas, ox, oy, (b.maxX - b.minX) * scale, (b.maxZ - b.minZ) * scale);
    const p = round.players[round.turn];
    const pin = pinOf(round);
    // Aim line and carry.
    const ctxS = strokeContext(round, { aim });
    if (club !== "P") {
      const hint = hintFor(courseOf(round.course).tuning, club, type, 0, ctxS.launch.lie, ctxS.launch.greenside);
      const ex = p.ball.x + Math.sin(aim) * hint.carry,
        ez = p.ball.z - Math.cos(aim) * hint.carry;
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(X(p.ball.x), Y(p.ball.z));
      ctx.lineTo(X(ex), Y(ez));
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.arc(X(ex), Y(ez), 6, 0, Math.PI * 2);
      ctx.stroke();
    }
    // Pin and ball.
    ctx.fillStyle = "#f0c43c";
    ctx.fillRect(X(pin[0]), Y(pin[1]) - 14, 9, 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(X(pin[0]) - 1, Y(pin[1]) - 14, 2, 14);
    ctx.beginPath();
    ctx.arc(X(p.ball.x), Y(p.ball.z), 4.5, 0, Math.PI * 2);
    ctx.fillStyle = "#ffffff";
    ctx.fill();
    ctx.strokeStyle = "#1b2a33";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }, [image, round, hole, aim, club, type]);
  if (!round || !hole) return null;
  const p = round.players[round.turn];
  const g = hole.green;
  // Front, middle and back of the green along the line from the ball.
  const dx = g.x - p.ball.x,
    dz = g.z - p.ball.z;
  const d = Math.hypot(dx, dz);
  const depth = Math.max(g.rx, g.rz) * 0.85;
  const fmt = (m: number) => distText(round.course, Math.max(0, m));
  if (mini)
    return (
      <button
        aria-label="Hole map"
        onClick={() => toggleMap(true)}
        style={{ position: "absolute", right: 16, top: 150, width: 92, height: 132, padding: 3, borderRadius: 12, background: "var(--glass-fill, rgb(19 33 44 / .88))", border: "var(--glass-edge, 1px solid #e6f0ff45)", pointerEvents: "auto", cursor: "pointer" }}
      >
        <canvas ref={ref} style={{ width: "100%", height: "100%", display: "block" }} />
      </button>
    );
  return (
    <div className="golf-map" role="dialog" aria-label="Hole map">
      <canvas
        ref={ref}
        onPointerDown={(e) => {
          const c = e.currentTarget.getBoundingClientRect();
          const L = layout.current;
          aimAt(L.minX + (e.clientX - c.left - L.ox) / L.scale, L.minZ + (e.clientY - c.top - L.oy) / L.scale);
        }}
      />
      <dl className="golf-map-dist">
        <div>
          <dt>Front</dt>
          <dd>{fmt(d - depth)}</dd>
        </div>
        <div>
          <dt>Middle</dt>
          <dd>{fmt(d)}</dd>
        </div>
        <div>
          <dt>Back</dt>
          <dd>{fmt(d + depth)}</dd>
        </div>
      </dl>
      <p className="golf-map-hint">Tap the map to aim there.</p>
    </div>
  );
}
