// rip: the site's real landing-page rip, untouched: the page as the site frames it, the peephole's own rip() on frame 0,
// its own tear and its own flight through the opening, on the virtual clock at 1x.
// FILM_KEY=0|1: the world is not drawn and shows flat black|white instead, the paper is the same frame for frame; the two
// takes give the paper's exact coverage (film/comp/rip.py) so a plate the engine cannot draw in one pass (three islands)
// can sit where the site's 3D canvas sits. FILM_N: take length in 60 fps frames. FILM_RATE: clock rate of the whole take (the
// closing rip is this take at 0.5, written backwards).
const KEY = process.env.FILM_KEY, N = +(process.env.FILM_N || 446), RATE = +(process.env.FILM_RATE || 1);
export default {
  id: "rip" + (RATE !== 1 ? "_r" + RATE : "") + (KEY != null ? "_k" + KEY : ""), kind: "paper", real: true, frames: N,
  frame: new Function("t", "f", `const p = __qa.peephole; ${KEY != null ? `__paper.key = [${KEY}, ${KEY}, ${KEY}];` : ""} if (f === 0) p.rip(); return ${RATE};`),
  meta: () => { const c = __qa.camera, p = __qa.peephole; return { phase: p.phase, tearT: +(+p.tearT).toFixed(3), pos: c.position.toArray().map((v) => +v.toFixed(3)), q: c.quaternion.toArray().map((v) => +v.toFixed(5)), fov: +c.fov.toFixed(2) }; },
};
