// Shared by the passes.
(() => {
  const C = window.__comp;
  C.sat = (x) => Math.min(1, Math.max(0, x));
  C.smooth = (x) => { x = C.sat(x); return x * x * (3 - 2 * x); };
  C.outBack = (x) => { x = C.sat(x); const s = 1.70158; return 1 + (s + 1) * (x - 1) ** 3 + s * (x - 1) ** 2; };
  C.hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  C.BLUE = "#2b5cff";
  // The selection box (Boring Slide 2.1): outline, 8 handles, marching ants, drawn round a
  // quad given as 4 corners in px (tl, tr, br, bl), so it can sit in perspective.
  // k: 0..1 snap progress (out-back from 1.35x); t drives the ants.
  C.selection = (ctx, quad, k, t, u) => {
    const cx = quad.reduce((s, p) => s + p[0], 0) / 4, cy = quad.reduce((s, p) => s + p[1], 0) / 4;
    const g = 1 + 0.35 * (1 - C.outBack(k)), q = quad.map(([x, y]) => [cx + (x - cx) * g, cy + (y - cy) * g]);
    const path = () => { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    ctx.save();
    ctx.globalAlpha = C.sat(k * 4);
    path(); ctx.fillStyle = "rgba(43,92,255,0.10)"; ctx.fill();
    ctx.lineJoin = "miter"; ctx.lineWidth = 2 * u; ctx.strokeStyle = C.BLUE; ctx.setLineDash([]); path(); ctx.stroke();
    ctx.lineWidth = 1 * u; ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.setLineDash([5 * u, 5 * u]); ctx.lineDashOffset = -t * 24 * u; path(); ctx.stroke();
    ctx.setLineDash([]);
    const hs = 3.6 * u, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const [x, y] of [q[0], mid(q[0], q[1]), q[1], mid(q[1], q[2]), q[2], mid(q[2], q[3]), q[3], mid(q[3], q[0])]) {
      ctx.fillStyle = "#fff"; ctx.fillRect(x - hs, y - hs, hs * 2, hs * 2);
      ctx.lineWidth = 1.5 * u; ctx.strokeStyle = C.BLUE; ctx.strokeRect(x - hs, y - hs, hs * 2, hs * 2);
    }
    ctx.restore();
  };
})();
