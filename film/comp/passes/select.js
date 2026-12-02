// o1: the blue selection box grabs the word Koo and stays on it as the page tilts away.
// Needs meta.koo (the word's 4 corners on screen, 0..1) per frame. opt.at: seconds the box snaps on.
__comp.pass.select = {
  transition(A, B, p) {
    const at = this.opt.at ?? 0.93, k = (this.t - at) / 0.4;
    if (k <= 0 || !A.meta?.koo) return;
    __comp.selection(this.ctx, A.meta.koo.map(([x, y]) => [x * this.w, y * this.h]), k, this.t, this.w / 960);
  },
};
