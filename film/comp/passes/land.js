// The picture lands inside the "o" (launch-films device 12: Grok Imagine 4.87-5.40, Comet 8.23-8.60), as an iris.
// A: the locked page (shots c1, c2). B: the pull-back's frames (--b, walked from --bfrom and held on the last).
// The page is drawn over the picture with a hole the exact shape of the counter of the letter at opt.seed ([x, y] in
// 0..1, a point inside the first "o"). Page and picture are scaled together about the counter's centre: from the scale
// at which the picture fills the frame (the counter as tall as the frame, the rest of the word outside it) linearly, no
// ease, down to 1 over opt.n frames (14 at 60 fps), the page going from soft to sharp over the same frames. It is one
// construction from the first frame to the hold, so nothing changes on the landing frame; from then on the page is
// locked. opt.n = 0: already landed (c2).
// The counter is found on the page itself: the light pixels connected to the seed.
__comp.pass.land = {
  transition(A, B) {
    const C = __comp, { ctx, w, h } = this, n = this.opt.n ?? 7, k = n ? Math.min(1, (A.i + 1) / n) : 1;
    if (!C.land) {
      ctx.drawImage(A.img, 0, 0, w, h);
      const im = ctx.getImageData(0, 0, w, h), d = im.data, m = new Uint8Array(w * h), st = [Math.round(this.opt.seed[0] * w) + Math.round(this.opt.seed[1] * h) * w];
      let x0 = w, x1 = 0, y0 = h, y1 = 0, ink = [255, 255, 255];
      for (let i = 0; i < w * h; i++) if (d[i * 4] < ink[0]) ink = [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]];
      while (st.length) {
        const i = st.pop(); if (m[i] || d[i * 4] < ink[0] + 12) continue; m[i] = 1;
        const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y > 0) st.push(i - w); if (y < h - 1) st.push(i + w);
      }
      if (x1 - x0 > w / 3) throw new Error("land: the seed is not inside a closed letter");
      // the page with the counter cut out: inside it, only the letter's own soft edge is left, as ink over nothing
      for (let i = 0; i < w * h; i++) if (m[i]) { const a = 255 - Math.round(((d[i * 4] - ink[0]) / (255 - ink[0])) * 255); d[i * 4] = ink[0]; d[i * 4 + 1] = ink[1]; d[i * 4 + 2] = ink[2]; d[i * 4 + 3] = Math.max(0, Math.min(255, a)); }
      const c = new OffscreenCanvas(w, h); c.getContext("2d").putImageData(im, 0, 0);
      C.land = { page: c, box: [x0, y0, x1 + 1, y1 + 1] };
    }
    const [x0, y0, x1, y1] = C.land.box, ox = (x0 + x1) / 2, oy = (y0 + y1) / 2;
    const s1 = Math.max((x1 - x0) / w, (y1 - y0) / h) * (this.opt.fit ?? 1), S = 1 / s1 + (1 - 1 / s1) * k; // the picture covers the counter at S = 1
    // where the counter's centre sits: the frame centre while the picture is full, the letter at the end
    const cx = w / 2 + (ox - w / 2) * k, cy = h / 2 + (oy - h / 2) * k;
    ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(B.img, cx - (S * s1 * w) / 2, cy - (S * s1 * h) / 2, S * s1 * w, S * s1 * h);
    ctx.filter = k < 1 ? `blur(${(10 * (1 - k) * w) / 960}px)` : "none";
    ctx.drawImage(C.land.page, cx - ox * S, cy - oy * S, w * S, h * S);
    ctx.filter = "none";
  },
};
