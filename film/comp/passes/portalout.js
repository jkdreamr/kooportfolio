// c2 portal-out (Boring Slide: portal-out, questions). A: the page plate (meta.koo = the word's quad),
// X[0..2]: the three world plates, still running. Beats: 0 to 1.5 the selection's corner handle is dragged
// in and the three worlds shrink to a thumbnail under the word, 2.5 the box deletes it (snap), 3 to 4 the
// page pushes in to the word (in the plate), 4 on: a caret after "Koo.", blinking on the beat. Hold.
__comp.pass.portalout = {
  transition(A, B, p) {
    const C = __comp, { ctx, w, h, X } = this, u = w / 960, b = this.t / C.BEAT + 1e-6, T = C.tiles(w, h), pad = 10 * u;
    const k = C.outBack(b / 1.5), sc = 1 - 0.78 * k, ox = T[0][0], oy = T[0][1], out = C.sat((b - 2.5) / 0.2);
    const map = ([x, y, tw, th]) => [ox + (x - ox) * sc, oy + (y - oy) * sc, tw * sc, th * sc];
    if (b < 2.7) {
      const g = (1 - out) ** 2, R = map([T[0][0], T[0][1], T[2][0] + T[2][2] - T[0][0], T[0][3]]), cx = R[0] + R[2] / 2, cy = R[1] + R[3] / 2;
      if (g > 0.02) T.forEach((t, i) => { const r = map(t); ctx.drawImage(X[i].img, cx + (r[0] - cx) * g, cy + (r[1] - cy) * g, r[2] * g, r[3] * g); });
      const q = C.selection(ctx, C.quadOf([R[0] - pad, R[1] - pad, R[2] + 2 * pad, R[3] + 2 * pad]), 1, this.t, u, 1, out);
      this.cur = [R[0] + R[2] + pad, R[1] + R[3] + pad];
    }
    const c0 = [ox + (T[2][0] + T[2][2] - ox) * sc + pad, oy + T[0][3] * sc + pad], e = C.smooth((b - 2.8) / 1.1);
    if (e < 1) C.cursor(ctx, c0[0] + (w * 1.05 - c0[0]) * e, c0[1] + (h * 1.1 - c0[1]) * e, u);
    if (b >= 4 && A.meta && Math.floor(b * 2) % 2 === 0) {
      const q = A.meta.koo.map(([x, y]) => [x * w, y * h]), hh = q[2][1] - q[1][1];
      ctx.fillStyle = "#1c1f2a"; ctx.fillRect(q[1][0] + hh * 0.02, q[1][1] + hh * 0.08, Math.max(2 * u, hh * 0.05), hh * 0.84);
    }
  },
};
