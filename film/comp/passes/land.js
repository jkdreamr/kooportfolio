// The picture lands inside the "o" (launch-films device 12: Grok Imagine 4.87-5.40, Comet 8.23-8.60).
// A: the locked page (shots c1, c2). B: the pull-back's frames (--b, walked from --bfrom and held on the last). Over opt.n frames
// (14 at 60 fps) A's frame shrinks linearly, no ease, from the full frame to the box of the counter of the letter at
// opt.seed ([x, y] in 0..1, a point inside the first "o"), while the page goes from soft to sharp. From then on the
// page is locked and the picture shows only through the counter, under the letter's own edge.
// The counter is found on the page itself: the light pixels connected to the seed.
__comp.pass.land = {
  transition(B, A) {
    const C = __comp, { ctx, w, h } = this, n = this.opt.n ?? 7, k = Math.min(1, (B.i + 1) / n); // opt.n = 0: already landed (c2)
    if (!C.landMask) {
      ctx.drawImage(B.img, 0, 0, w, h);
      const d = ctx.getImageData(0, 0, w, h).data, m = new Uint8Array(w * h), st = [Math.round(this.opt.seed[0] * w) + Math.round(this.opt.seed[1] * h) * w];
      let x0 = w, x1 = 0, y0 = h, y1 = 0;
      while (st.length) {
        const i = st.pop(); if (m[i] || d[i * 4] < 40) continue; m[i] = 1;
        const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y > 0) st.push(i - w); if (y < h - 1) st.push(i + w);
      }
      if (x1 - x0 > w / 3) throw new Error("land: the seed is not inside a closed letter");
      C.landMask = m; C.landBox = [x0, y0, x1 + 1, y1 + 1];
    }
    const [x0, y0, x1, y1] = C.landBox, bw = x1 - x0, bh = y1 - y0;
    // the picture covers the counter's box at the end (cover fit: same aspect as the frame, centred on the box)
    const s1 = Math.max(bw / w, bh / h), s = 1 + (s1 - 1) * k, cx = w / 2 + ((x0 + x1) / 2 - w / 2) * k, cy = h / 2 + ((y0 + y1) / 2 - h / 2) * k;
    ctx.filter = k < 1 ? `blur(${(14 * (1 - k) * w) / 960}px)` : "none";
    ctx.drawImage(B.img, 0, 0, w, h); ctx.filter = "none";
    if (k < 1) { ctx.drawImage(A.img, cx - (s * w) / 2, cy - (s * h) / 2, s * w, s * h); return; }
    const page = ctx.getImageData(0, 0, w, h), p = page.data;
    ctx.drawImage(A.img, cx - (s * w) / 2, cy - (s * h) / 2, s * w, s * h);
    const pic = ctx.getImageData(0, 0, w, h).data, m = C.landMask;
    for (let i = 0; i < w * h; i++) if (m[i]) { const a = p[i * 4] / 255; p[i * 4] = pic[i * 4] * a; p[i * 4 + 1] = pic[i * 4 + 1] * a; p[i * 4 + 2] = pic[i * 4 + 2] * a; }
    ctx.putImageData(page, 0, 0);
  },
};
