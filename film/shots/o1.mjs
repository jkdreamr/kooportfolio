// o1 (v2): the site's page, flat and boring. A selection tool selects "Joshua" and deletes it,
// selects the nav and deletes it, selects "Koo." and drags a handle: the word scales up.
// [Boring Slide: office]. The deletions are made in the page itself (the text is hidden and the
// sheet re-rasterised); the box, handles and cursor are a film-layer pass
// (film/comp/passes/select.js) drawn from the per-frame projection in meta.json.
// Beats: 1 select Joshua, 2 delete, 3 select nav, 4 delete, 5 select Koo., 6 drag, 7 settle.
import { lib } from "./_paper.mjs";
export default {
  id: "o1", kind: "paper", frames: 223, hour: 5.8, lib, cam: { pos: [-6, 60, -18], target: [44, 60, 68], fov: 35 }, view0: { cx: 640, cy: 312, w: 1100 }, minView: 300,
  frame: (t) => {
    const P = __paper, b = t / P.BEAT + 1e-6;
    P.discs(false);
    if (b >= 2 && !P.e1) { P.e1 = true; P.erase("first"); }
    if (b >= 4 && !P.e2) { P.e2 = true; P.erase("nav"); }
    P.use(P.o1view(t));
    // The tool: which box is up, how far into its snap (k) or its delete (out), and where the cursor is.
    const R = P.R, br = (r) => [r[2], r[3]], tl = (r) => [r[0], r[1]], mix = (a, c, x) => { x = P.smooth(x); return [a[0] + (c[0] - a[0]) * x, a[1] + (c[1] - a[1]) * x]; };
    const sel = (r, b0) => ({ rect: r, k: (b - b0) / 0.45, drag: Math.min(1, (b - b0) / 0.3) });
    let box = null, cur;
    if (b < 1) cur = mix([1010, 640], tl(R.first), b / 0.95);
    else if (b < 2) { box = sel(R.first, 1); cur = mix(tl(R.first), br(R.first), (b - 1) / 0.3); }
    else if (b < 3) { if (b < 2.2) box = { rect: R.first, k: 1, drag: 1, out: (b - 2) / 0.2 }; cur = mix(br(R.first), tl(R.nav), (b - 2.1) / 0.85); }
    else if (b < 4) { box = sel(R.nav, 3); cur = mix(tl(R.nav), br(R.nav), (b - 3) / 0.3); }
    else if (b < 5) { if (b < 4.2) box = { rect: R.nav, k: 1, drag: 1, out: (b - 4) / 0.2 }; cur = mix(br(R.nav), tl(R.koo), (b - 4.1) / 0.85); }
    else { box = sel(R.koo, 5); cur = mix(tl(R.koo), br(R.koo), (b - 5) / 0.3); }
    P.m = { box, cur };
    return 1;
  },
  meta: () => {
    const P = __paper, m = P.m, q = (r) => P.project([[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]]);
    return { box: m.box && { ...m.box, quad: q(m.box.rect), rect: undefined }, cur: P.project([m.cur])[0], koo: q(P.R.koo) };
  },
};
