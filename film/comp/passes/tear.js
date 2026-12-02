// Paper tear hanging in the air as a portal (Ratchet & Clank rift run, R2/R3): a ragged
// white-edged tear at opt.at ([x, y] in 0..1, where the flight is heading) shows B inside; it is
// small and visible from the first frame, grows as the camera closes and fills the frame at p = 1.
// opt.from: its width as a fraction of the frame at p = 0 (default 0.05). opt.seed: shape.
__comp.pass.tear = {
  transition(A, B, p) {
    const C = __comp, { ctx, w, h } = this, u = w / 960, [ax, ay] = this.opt.at ?? [0.5, 0.48], seed = this.opt.seed ?? 1;
    // Grows like an approach at constant speed (size ~ 1 / distance); the last frame covers every corner.
    const r0 = (this.opt.from ?? 0.05) * w * 0.5, r1 = Math.hypot(w, h) * 1.25, d = 1 - p * (1 - r0 / r1), R = r0 / d;
    const cx = ax * w + (0.5 - ax) * w * C.smooth(p * p), cy = ay * h + (0.5 - ay) * h * C.smooth(p * p);
    // A diagonal rip like the film's first one: a long narrow lozenge with a torn outline, fixed shape.
    const N = 96, ang = -0.5, rag = (i, k) => C.hash(i * 3.1 + seed * 17 + k) - 0.5;
    const pts = (grow, jag) => { const o = [];
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2, e = 0.42 + 0.58 * Math.pow(Math.abs(Math.cos(a)), 0.7); // pointed ends
        const rr = (R * (1 + jag * (0.16 * rag(i, 0) + 0.1 * rag(Math.floor(i / 4), 9))) + grow) , x = Math.cos(a) * rr, y = Math.sin(a) * rr * 0.5 * e;
        o.push([cx + x * Math.cos(ang) - y * Math.sin(ang), cy + x * Math.sin(ang) + y * Math.cos(ang)]);
      } return o; };
    const path = (q) => { ctx.beginPath(); q.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); };
    const rim = Math.max(2 * u, R * 0.06);
    // Curled paper lip: soft shadow on the world, then the white torn edge, then B through the hole.
    ctx.save(); ctx.shadowColor = "rgba(20,24,40,0.45)"; ctx.shadowBlur = rim * 1.6; ctx.shadowOffsetY = rim * 0.5;
    path(pts(rim, 1.6)); ctx.fillStyle = "#f7f6f2"; ctx.fill(); ctx.restore();
    path(pts(rim * 0.45, 1.2)); ctx.fillStyle = "#e4e2dc"; ctx.fill();
    ctx.save(); path(pts(0, 1)); ctx.clip();
    if (B.img) ctx.drawImage(B.img, 0, 0, w, h); else { ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); }
    // The lip's shadow falling into the hole.
    ctx.lineWidth = rim * 1.2; ctx.strokeStyle = "rgba(20,24,40,0.22)"; ctx.shadowColor = "rgba(20,24,40,0.35)"; ctx.shadowBlur = rim; path(pts(0, 1)); ctx.stroke();
    ctx.restore();
  },
};
