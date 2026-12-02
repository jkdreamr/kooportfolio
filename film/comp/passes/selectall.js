// c1 "Select all" (Boring Slide S8). A: the home island plate (meta.box = the island's projected bounds),
// B: the page plate (held), X[0], X[1]: the Stanford and Korea plates.
// Beats: 1 cursor arrives, 1.5 the box snaps round the island, 2 to 4 the panel types real entries from
// src/content/work.ts, 4.5 the frame shrinks into a tile on the page and the other two worlds land beside it
// (5, 5.5), 6 the box is dragged wide round all three and the panel reads selected: 3.
__comp.pass.selectall = {
  transition(A, B, p) {
    const C = __comp, { ctx, w, h, X } = this, u = w / 960, b = this.t / C.BEAT + 1e-6, T = C.tiles(w, h), full = [0, 0, w, h];
    const s = C.smooth((b - 4.5) / 0.9), r0 = C.mixRect(full, T[0], s);
    if (s > 0) {
      ctx.drawImage(B.img, 0, 0, w, h);
      [X[0], X[1]].forEach((x, i) => {
        const k = C.outBack((b - 5 - i * 0.5) / 0.45); if (b < 5 + i * 0.5) return;
        const t = T[i + 1], cx = t[0] + t[2] / 2, cy = t[1] + t[3] / 2;
        ctx.drawImage(x.img, cx - (t[2] / 2) * k, cy - (t[3] / 2) * k, t[2] * k, t[3] * k);
      });
      ctx.drawImage(A.img, r0[0], r0[1], r0[2], r0[3]);
    }
    const m = A.meta, map = ([x, y]) => [r0[0] + x * r0[2], r0[1] + y * r0[3]];
    let q = null, cur;
    if (b < 1.5) { const k = C.smooth((b - 0.5) / 0.95), q0 = map(m.box[0]); cur = [w * 0.9 + (q0[0] - w * 0.9) * k, h * 1.05 + (q0[1] - h * 1.05) * k]; }
    else if (b < 6) { q = C.selection(ctx, s >= 1 ? C.quadOf(T[0]) : m.box.map(map).map((c, i) => { const t = C.quadOf(T[0])[i]; return [c[0] + (t[0] - c[0]) * s * s, c[1] + (t[1] - c[1]) * s * s]; }), (b - 1.5) / 0.45, this.t, u, (b - 1.5) / 0.3); cur = q[2]; }
    else {
      const k = C.outBack((b - 6) / 0.6), a = T[0], z = T[2], pad = 10 * u;
      const r = [a[0] - pad * k, a[1] - pad * k, a[2] + (z[0] + z[2] - a[0] - a[2]) * k + 2 * pad * k, a[3] + 2 * pad * k];
      q = C.selection(ctx, C.quadOf(r), 1, this.t, u); cur = q[2];
    }
    if (b >= 2 && b < 4.5) C.panel(ctx, 36 * u, h - 138 * u, ["org:   Cognition", "title: Chief of Staff, APAC", "dates: Sep 2026 – Present"], (b - 2) / 1.9, this.t, u, true);
    if (b >= 6.5) C.panel(ctx, T[0][0], h * 0.3, ["selected: 3", "name: joshua koo"], (b - 6.5) / 0.9, this.t, u, false);
    C.cursor(ctx, cur[0], cur[1], u);
  },
};
