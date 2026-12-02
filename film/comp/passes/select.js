// o1 / o2: the selection tool. Draws the box the shot wrote to meta (meta.box: { quad, k, drag,
// out }, corners 0..1 on screen) and the cursor (meta.cur). With opt.hold the box is the word's
// (meta.koo) and stays on it in perspective until the paper breaks (meta.phase leaves rest/peek).
__comp.pass.select = {
  transition(A, B, p) {
    const m = A.meta, u = this.w / 960, px = ([x, y]) => [x * this.w, y * this.h];
    if (!m) return;
    if (this.opt.hold) { if (m.phase === "rest" || m.phase === "peek") __comp.selection(this.ctx, m.koo.map(px), 1, this.t + (this.opt.t0 ?? 0), u); return; }
    let q = null;
    if (m.box) q = __comp.selection(this.ctx, m.box.quad.map(px), m.box.k, this.t, u, m.box.drag, m.box.out ?? 0);
    // While a box is being dragged out the cursor rides its moving corner.
    const c = m.box && !m.box.out && q ? q[2] : px(m.cur);
    __comp.cursor(this.ctx, c[0], c[1], u);
  },
};
