// Departure board (Boring Slide flaps, sequence S6): the frame is a 32 x 18 split-flap board;
// each tile flips through 2 to 4 faces and lands on its piece of B. Rows start from the top,
// landings settle left to right. Intermediate faces are black flaps; the middle rows carry the
// three place names of the world (opt.words). One fullscreen pass, no geometry.
__comp.pass.flaps = {
  transition(A, B, p) {
    const C = __comp, { ctx, w, h } = this, cols = 32, rows = 18, tw = w / cols, th = h / rows, u = w / 960;
    const words = this.opt.words ?? ["HOME", "STANFORD", "SEOUL"], text = {};
    words.forEach((s, k) => { const r = 7 + k * 2, c0 = Math.floor((cols - s.length) / 2); [...s].forEach((ch, i) => (text[r * cols + c0 + i] = ch)); });
    const face = (img, c, r, glyph) => (half) => {
      // half: 0 top, 1 bottom. Draws that half of the tile's face into the unit tile at the origin.
      const sy = half * th * 0.5;
      if (img) ctx.drawImage(img, (c * tw * img.width) / w, ((r * th + sy) * img.height) / h, (tw * img.width) / w, (th * 0.5 * img.height) / h, 0, sy, tw, th / 2);
      else {
        ctx.fillStyle = "#111318"; ctx.fillRect(0, sy, tw, th / 2);
        if (glyph) { ctx.save(); ctx.beginPath(); ctx.rect(0, sy, tw, th / 2); ctx.clip(); ctx.fillStyle = "#f2f0ea"; ctx.font = `600 ${th * 0.72}px ui-monospace, "DejaVu Sans Mono", monospace`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(glyph, tw / 2, th / 2 + th * 0.04); ctx.restore(); }
      }
    };
    ctx.fillStyle = "#07080b"; ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const id = r * cols + c, n = 2 + Math.floor(3 * C.hash(id * 1.37 + 5)), t0 = 0.25 * (r / rows) + 0.2 * C.hash(id) + 0.12 * (c / cols);
      const f = C.sat((p - t0) / 0.42) * n, k = Math.min(n - 1, Math.floor(f)), ang = f >= n ? 0 : (f - k) * Math.PI;
      const at = (j) => (j <= 0 ? face(A.img, c, r) : j >= n ? face(B.img, c, r) : face(null, c, r, text[id]));
      const cur = at(f >= n ? n : k), nxt = at(k + 1);
      ctx.save(); ctx.translate(c * tw, r * th);
      ctx.beginPath(); ctx.rect(0, 0, tw, th); ctx.clip();
      if (ang === 0) { cur(0); cur(1); }
      else if (ang < Math.PI / 2) {
        nxt(0); cur(1);
        const s = Math.cos(ang); // current top half falling forward, hinged on the middle
        ctx.save(); ctx.translate(0, th / 2); ctx.scale(1, s); ctx.translate(0, -th / 2); cur(0); ctx.fillStyle = `rgba(0,0,0,${0.55 * (1 - s)})`; ctx.fillRect(0, 0, tw, th / 2); ctx.restore();
        ctx.fillStyle = `rgba(0,0,0,${0.35 * (1 - s)})`; ctx.fillRect(0, th / 2, tw, th / 2); // its shadow on the lower half
      } else {
        nxt(0); cur(1);
        const s = -Math.cos(ang);
        ctx.save(); ctx.translate(0, th / 2); ctx.scale(1, s); ctx.translate(0, -th / 2); nxt(1); ctx.fillStyle = `rgba(0,0,0,${0.45 * (1 - s)})`; ctx.fillRect(0, th / 2, tw, th / 2); ctx.restore();
      }
      ctx.restore();
    }
    // Hairlines: the board's grid and each tile's hinge; they fade in first and are gone when the last flap lands.
    const g = C.sat(p / 0.12) * (1 - C.sat((p - 0.9) / 0.1));
    if (g > 0) {
      ctx.fillStyle = `rgba(7,8,11,${0.85 * g})`;
      for (let c = 1; c < cols; c++) ctx.fillRect(Math.round(c * tw) - u * 0.5, 0, u, h);
      for (let r = 1; r < rows; r++) ctx.fillRect(0, Math.round(r * th) - u * 0.5, w, u);
      ctx.fillStyle = `rgba(7,8,11,${0.4 * g})`;
      for (let r = 0; r < rows; r++) ctx.fillRect(0, (r + 0.5) * th - u * 0.35, w, u * 0.7);
    }
  },
};
