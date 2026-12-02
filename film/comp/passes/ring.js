// Ring 1 (TREATMENT "Ring chain"): the camera goes through the "o". A: the locked page (stills). B: the picture behind
// the page (--b, walked from --bfrom). The counter of the letter at opt.seed ([x, y] 0..1, a point inside the "o") is
// cut out of the page (found on the page itself: the light pixels connected to the seed) and the page is scaled about
// the counter's centre as a camera flying straight at it at constant speed would see it: S = 1 / (1 - u (1 - 1/max)),
// the counter's centre sliding to the frame centre as it grows, until the paper edge has left the frame.
// opt.zoom: page scale while locked (word size); opt.start, opt.n: first frame and length of the push;
// opt.open: frames the counter takes to tear open at opt.start; opt.out: true = the mirror (pull back out, then locked).
// The torn edge is ragged (the hole's outline is displaced by fixed noise) with a pale paper lip, and the paper throws a
// shadow on the picture behind it.
__comp.pass.ring = {
  transition(A, B) {
    const C = __comp, { ctx, w, h } = this, o = this.opt, n = o.n ?? 98, start = o.start ?? 14, zoom = o.zoom ?? 1, open = o.open ?? 3;
    if (!C.ring) {
      ctx.drawImage(A.img, 0, 0, w, h);
      const im = ctx.getImageData(0, 0, w, h), d = im.data, m = new Uint8Array(w * h), st = [Math.round(o.seed[0] * w) + Math.round(o.seed[1] * h) * w];
      let x0 = w, x1 = 0, y0 = h, y1 = 0, ink = 255;
      for (let i = 0; i < w * h; i++) ink = Math.min(ink, d[i * 4]);
      while (st.length) {
        const i = st.pop(); if (m[i] || d[i * 4] < ink + 90) continue; m[i] = 1;
        const x = i % w, y = (i / w) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        if (x > 0) st.push(i - 1); if (x < w - 1) st.push(i + 1); if (y > 0) st.push(i - w); if (y < h - 1) st.push(i + w);
      }
      if (x1 - x0 > w / 3) throw new Error("ring: the seed is not inside a closed letter");
      // the hole at 8x, its outline torn: the counter's edge displaced by fixed noise, so fibres of white stay on the ink
      const K = 8, bw = x1 - x0 + 5, bh = y1 - y0 + 5, hc = new OffscreenCanvas(bw * K, bh * K), g = hc.getContext("2d"), hi = g.createImageData(bw * K, bh * K), q = hi.data;
      const rnd = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
      const M = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x]);
      const soft = (fx, fy) => { const xi = Math.floor(fx), yi = Math.floor(fy), a = fx - xi, b = fy - yi; return M(xi, yi) * (1 - a) * (1 - b) + M(xi + 1, yi) * a * (1 - b) + M(xi, yi + 1) * (1 - a) * b + M(xi + 1, yi + 1) * a * b; };
      for (let y = 0; y < bh * K; y++) for (let x = 0; x < bw * K; x++) {
        const fx = x0 - 2 + x / K, fy = y0 - 2 + y / K, t = Math.atan2(fy - (y0 + y1) / 2, fx - (x0 + x1) / 2);
        const nz = 0.5 + 0.22 * Math.sin(t * 23) * rnd(Math.floor(t * 40), 1) + 0.16 * (rnd(Math.floor(t * 300), 2) - 0.5), v = soft(fx - 0.5, fy - 0.5);
        const i = (y * bw * K + x) * 4, a = v > nz ? 255 : 0, lip = v > nz - 0.14 && !a;
        q[i] = q[i + 1] = q[i + 2] = lip ? 236 : 0; q[i + 3] = a ? 255 : lip ? 255 : 0; q[i + 1] = a ? 255 : q[i + 1]; // green = hole, grey = lip
      }
      g.putImageData(hi, 0, 0);
      const page = new OffscreenCanvas(w, h); page.getContext("2d").drawImage(A.img, 0, 0, w, h);
      C.ring = { page, hole: hc, K, box: [x0 - 2, y0 - 2, bw, bh], c: [(x0 + x1 + 1) / 2, (y0 + y1 + 1) / 2], lay: new OffscreenCanvas(w, h) };
    }
    const R = C.ring, [ox, oy] = R.c, i = A.i;
    let u = Math.max(0, Math.min(1, (i - start) / n)), op = Math.max(0, Math.min(1, (i - start + 1) / open));
    if (o.out) { u = 1 - Math.max(0, Math.min(1, (i + 1) / n)); op = 1; }
    const max = o.max ?? 40, S = zoom / (1 - u * (1 - 1 / max)), sl = 1 - zoom / S; // sl: 0 locked .. 1 through
    // locked: the word's centre (opt.centre, page px) at the frame centre; through: the counter's centre there
    const wc = o.centre ?? [w / 2, h / 2], px = wc[0] + (ox - wc[0]) * sl, py = wc[1] + (oy - wc[1]) * sl;
    const X = (x) => w / 2 + (x - px) * S, Y = (y) => h / 2 + (y - py) * S;
    ctx.imageSmoothingQuality = "high";
    if (o.out) { // the mirror: the picture shrinks with the hole and ends just covering the counter
      const P = Math.min(1, Math.max((R.box[2] * S) / w, (R.box[3] * S) / h) * 1.05);
      ctx.drawImage(B.img, 0, 0, w, h);
      ctx.drawImage(B.img, X(ox) - (P * w) / 2, Y(oy) - (P * h) / 2, P * w, P * h);
    } else ctx.drawImage(B.img, 0, 0, w, h);
    if (op <= 0) { ctx.drawImage(R.page, X(0), Y(0), w * S, h * S); return; }
    // the page with the hole punched out, on its own layer, then laid over the picture with a shadow
    const L = R.lay.getContext("2d"), [bx, by, bw, bh] = R.box, hs = 0.25 + 0.75 * op;
    L.globalCompositeOperation = "source-over"; L.clearRect(0, 0, w, h); L.imageSmoothingQuality = "high";
    L.drawImage(R.page, X(0), Y(0), w * S, h * S);
    const hx = X(ox) - (ox - bx) * S * hs, hy = Y(oy) - (oy - by) * S * hs;
    L.drawImage(R.hole, hx, hy, bw * S * hs, bh * S * hs);
    const im = L.getImageData(0, 0, w, h), d = im.data;
    for (let k = 0; k < d.length; k += 4) if (d[k + 1] > d[k] + 60 && d[k + 1] > d[k + 2] + 60) d[k + 3] = Math.max(0, 255 - (d[k + 1] - Math.max(d[k], d[k + 2])) * 1.4);
    L.putImageData(im, 0, 0);
    ctx.shadowColor = "rgba(20,14,30,0.55)"; ctx.shadowBlur = Math.min(40, 3 + 2 * S); ctx.shadowOffsetY = Math.min(18, 1 + S);
    ctx.drawImage(R.lay, 0, 0);
    ctx.shadowColor = "transparent"; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  },
};
