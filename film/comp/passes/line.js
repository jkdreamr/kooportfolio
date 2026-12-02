// Line collapse (Boring Slide 2.10): A is squashed to a one pixel line, the line vibrates
// like a plucked string and swings onto a line of B (opt.line: [x0, y0, x1, y1] in 0..1 of
// B's first frame, e.g. the rail), then B opens out of it.
// p: 0..0.36 squash, 0.36..0.64 string, 0.64..1 open. opt.bg: colour behind the line.
__comp.pass.line = {
  transition(A, B, p) {
    const C = __comp, { ctx, w, h } = this, u = w / 960, L = this.opt.line ?? [0, 0.5, 1, 0.5];
    const bx = ((L[0] + L[2]) / 2) * w, by = ((L[1] + L[3]) / 2) * h, ba = Math.atan2((L[3] - L[1]) * h, (L[2] - L[0]) * w);
    ctx.fillStyle = this.opt.bg ?? "#0c0e14"; ctx.fillRect(0, 0, w, h);
    // An image scaled by s along the normal of the line through (x, y) at angle a.
    const squash = (img, x, y, a, s) => {
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(1, s); ctx.rotate(-a); ctx.translate(-x, -y);
      ctx.imageSmoothingQuality = "high"; ctx.drawImage(img, 0, 0, w, h); ctx.restore();
    };
    if (p < 0.36) {
      const k = p / 0.36, s = Math.max(u / h, Math.pow(1 - k, 3)); // fast at first, lands on one pixel
      squash(A.img, w / 2, h / 2, 0, s);
    } else if (p < 0.64) {
      // The string: A's colours averaged to a 2 px strip (through 160 and 20 px, as the reference does),
      // drawn in columns displaced by a decaying standing wave, while it swings onto B's line.
      const k = (p - 0.36) / 0.28, m = C.smooth(k), x = w / 2 + (bx - w / 2) * m, y = h / 2 + (by - h / 2) * m, a = ba * m;
      C.strip ??= document.createElement("canvas");
      const sc = C.strip, sx = sc.getContext("2d"); sc.width = w; sc.height = 160;
      sx.drawImage(A.img, 0, 0, w, 160); sx.drawImage(sc, 0, 0, w, 160, 0, 0, w, 20); sx.drawImage(sc, 0, 0, w, 20, 0, 0, w, 2);
      const len = Math.hypot(w, h) * 1.2, amp = 26 * u * Math.exp(-4.5 * k), ph = k * 0.28 * 2 * Math.PI * 9;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      for (let i = 0; i < w; i += 2) {
        const q = i / w, d = amp * (Math.sin(Math.PI * q) * Math.cos(ph) + 0.4 * Math.sin(3 * Math.PI * q) * Math.cos(ph * 3));
        ctx.drawImage(sc, i, 0, 2, 1, (q - 0.5) * len, d - u, (2 * len) / w + 0.5, 2 * u);
      }
      ctx.restore();
    } else {
      const k = (p - 0.64) / 0.36, s = Math.max(u / h, Math.pow(k, 3));
      squash(B.img, bx, by, ba, s);
    }
  },
};
