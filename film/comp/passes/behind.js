// Pictures behind the tear (launch-films device 5, Grok Bot 0.00-6.37: one thing held while the picture under it
// cuts). A is a paper take rendered with the world keyed out (film/harness paper.key = pure green); the plates are the
// extra directories (--x, each started at its own cut with --xfrom -cut,...). At every frame the plate whose cut was
// last passed shows wherever the paper is not, under the paper's own shadow.
// opt.cuts: first frame of each plate; opt.at[k]: where plate k's centre (its vanishing point) sits, 0..1.
// Key: the paper and its ink are neutral, so green above max(red, blue) is the share of the pixel that is not paper.
__comp.pass.behind = {
  transition(A) {
    const { ctx, w, h } = this, cuts = this.opt.cuts, at = this.opt.at ?? [];
    let k = 0; while (k < cuts.length - 1 && A.i >= cuts[k + 1]) k++;
    const [ax, ay] = at[k] ?? [0.5, 0.5], s = 1 + 2 * Math.max(Math.abs(ax - 0.5), Math.abs(ay - 0.5));
    const page = ctx.getImageData(0, 0, w, h), d = page.data;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.X[k].img, ax * w - (s * w) / 2, ay * h - (s * h) / 2, s * w, s * h);
    const out = ctx.getImageData(0, 0, w, h), o = out.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i], g = d[i + 1], b = d[i + 2], m = Math.max(r, b), a = Math.max(0, g - m) / 255;
      o[i] = r + a * o[i]; o[i + 1] = Math.min(g, m) - (m - (r + b) / 2) * (g > m) + a * o[i + 1]; o[i + 2] = b + a * o[i + 2];
    }
    ctx.putImageData(out, 0, 0);
  },
};
