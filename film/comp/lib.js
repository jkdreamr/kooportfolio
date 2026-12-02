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
  // k: snap progress (out-back overshoot); drag: 0..1 the box being dragged out from its top
  // left corner; out: 0..1 the delete snap (collapses onto its centre); t drives the ants.
  C.selection = (ctx, quad, k, t, u, drag = 1, out = 0) => {
    const cx = quad.reduce((s, p) => s + p[0], 0) / 4, cy = quad.reduce((s, p) => s + p[1], 0) / 4;
    const d = C.sat(drag), g = (1 + 0.12 * (1 - C.outBack(k))) * (1 - C.sat(out)) ** 2;
    const q = quad.map(([x, y]) => { const X = quad[0][0] + (x - quad[0][0]) * d, Y = quad[0][1] + (y - quad[0][1]) * d; return d < 1 ? [X, Y] : [cx + (x - cx) * g, cy + (y - cy) * g]; });
    const path = () => { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    ctx.save();
    path(); ctx.fillStyle = "rgba(43,92,255,0.13)"; ctx.fill();
    ctx.lineJoin = "miter"; ctx.lineWidth = 3.2 * u; ctx.strokeStyle = C.BLUE; ctx.setLineDash([]); path(); ctx.stroke();
    ctx.lineWidth = 1.6 * u; ctx.strokeStyle = "#fff"; ctx.setLineDash([9 * u, 9 * u]); ctx.lineDashOffset = -t * 40 * u; path(); ctx.stroke();
    ctx.setLineDash([]);
    const hs = 6 * u * (out > 0 ? (1 - C.sat(out)) : 1), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    for (const [x, y] of [q[0], mid(q[0], q[1]), q[1], mid(q[1], q[2]), q[2], mid(q[2], q[3]), q[3], mid(q[3], q[0])]) {
      ctx.fillStyle = "#fff"; ctx.fillRect(x - hs, y - hs, hs * 2, hs * 2);
      ctx.lineWidth = 2.4 * u; ctx.strokeStyle = C.BLUE; ctx.strokeRect(x - hs, y - hs, hs * 2, hs * 2);
    }
    ctx.restore();
    return q;
  };
  // The tool's cursor: a plain arrow, tip at (x, y).
  C.cursor = (ctx, x, y, u) => {
    const s = 1.5 * u, P = [[0, 0], [0, 17], [4, 13.2], [6.8, 19.6], [9.4, 18.5], [6.6, 12.2], [12, 12]];
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    ctx.shadowColor = "rgba(0,0,0,0.3)"; ctx.shadowBlur = 3; ctx.shadowOffsetY = 1;
    ctx.beginPath(); P.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath();
    ctx.fillStyle = "#111"; ctx.fill(); ctx.shadowColor = "transparent"; ctx.lineWidth = 1.3; ctx.strokeStyle = "#fff"; ctx.lineJoin = "round"; ctx.stroke();
    ctx.restore();
  };
})();
// c1/c2 shared layout and panel.
(() => {
  const C = window.__comp;
  C.BEAT = 223 / 8 / 60;
  // The three world tiles on the page (px rects [x, y, w, h]), under the word.
  C.tiles = (w, h) => { const tw = w * 0.292, th = (tw * 9) / 16, g = w * 0.021, x0 = (w - 3 * tw - 2 * g) / 2, y = h * 0.545; return [0, 1, 2].map((i) => [x0 + i * (tw + g), y, tw, th]); };
  C.mixRect = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  C.quadOf = ([x, y, w, h]) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
  // A plain mono panel that types `lines` (k: 0..1 over all characters), caret a function of t.
  C.panel = (ctx, x, y, lines, k, t, u, dark) => {
    const fs = 15 * u, lh = fs * 1.5, pad = 12 * u, total = lines.reduce((s, l) => s + l.length, 0), n = Math.floor(C.sat(k) * total);
    ctx.save(); ctx.font = `${fs}px "DejaVu Sans Mono", "Liberation Mono", monospace`; ctx.textBaseline = "top";
    const wmax = Math.max(...lines.map((l) => ctx.measureText(l).width));
    ctx.fillStyle = dark ? "rgba(12,14,20,0.82)" : "#fff"; ctx.fillRect(x, y, wmax + pad * 2 + fs, lines.length * lh + pad * 2 - fs * 0.3);
    ctx.lineWidth = 1.5 * u; ctx.strokeStyle = C.BLUE; ctx.strokeRect(x, y, wmax + pad * 2 + fs, lines.length * lh + pad * 2 - fs * 0.3);
    ctx.fillStyle = dark ? "#f2f4f8" : "#1c1f2a";
    let left = n, cx = x + pad, cy = y + pad;
    lines.forEach((l, i) => { const s = l.slice(0, Math.max(0, left)); if (left > 0 || i === 0) { ctx.fillText(s, x + pad, y + pad + i * lh); cx = x + pad + ctx.measureText(s).width; cy = y + pad + i * lh; } left -= l.length; });
    if (Math.floor(t / (C.BEAT / 2)) % 2 === 0 || k < 1) ctx.fillRect(cx + 1.5 * u, cy - u, fs * 0.55, fs * 1.1);
    ctx.restore();
  };
})();
