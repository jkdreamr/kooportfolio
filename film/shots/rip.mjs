// rip: the site's real landing-page rip, untouched: the page as the site frames it, the peephole's own rip() on frame 0,
// its own tear and its own flight through the opening, on the virtual clock at 1x.
// FILM_KEY=0|1: the world is not drawn and shows flat black|white instead, the paper is the same frame for frame; the two
// takes give the paper's exact coverage (film/comp/rip.py) so a plate the engine cannot draw in one pass (three islands)
// can sit where the site's 3D canvas sits. FILM_N: take length in 60 fps frames. FILM_RATE: clock rate of the whole take (the
// closing rip is this take at 0.5, written backwards).
const KEY = process.env.FILM_KEY, N = +(process.env.FILM_N || 446), RATE = +(process.env.FILM_RATE || 1), OPEN = !!process.env.FILM_OPEN, TELL = !!process.env.FILM_TELL; // TELL: no rip, only the site's own "loose letter" stir (controller.ts tell impulse) on frame 0
// FILM_OPEN (paper_open, pop-up cut): the site's speed until the slit has crossed the page (30 fps frame 22), then the same
// tear on a slower clock so the pop behind it is seen through a wide opening by frame 100 and the paper is gone near frame 180.
const rate = OPEN ? "(f < 22 ? 1 : f < 150 ? 14 / 128 : 1 / 3)" : String(RATE);
// FILM_CARD (paper_close end card): the nav is hidden and a film-only typewriter line plus the site's domain (from
// src/content/profile.ts) are added to the real page under the nav, in the page's own font; the nav and the heading's full stop are hidden
// (the golf ball becomes the full stop). "hide" keeps the added lines invisible (the page the rip heals to), "show" draws
// them, "dot" is "hide" with the typeset full stop (reference for the ball's place). Boxes in meta.card.
const CARD = process.env.FILM_CARD;
const cardSetup = `async () => { const root = __qa.peephole.root, nav = root.querySelector("nav"), h = root.querySelector("h1"), r = h.getBoundingClientRect(), cs = getComputedStyle(nav), hs = getComputedStyle(h);
  const dot = h.querySelector(".name-period"), box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
  const d = document.createElement("div"); d.style.cssText = "position:fixed;margin:0;white-space:pre;text-align:center;left:0;width:100vw;top:" + (r.bottom + 34) + "px;font-family:" + hs.fontFamily + ";color:" + hs.color + ";font-size:34px;line-height:1.2;letter-spacing:0";
  const l1 = document.createElement("div"); for (const ch of "This whole world is my portfolio.") { const sp = document.createElement("span"); sp.textContent = ch; l1.appendChild(sp); }
  const l2 = document.createElement("div"); l2.textContent = "joshuakoo.xyz"; l2.style.cssText = "margin-top:12px;font-size:24px;font-family:" + cs.fontFamily + ";color:" + cs.color + ";letter-spacing:" + cs.letterSpacing;
  d.appendChild(l1); d.appendChild(l2); nav.parentElement.appendChild(d);
  window.__card = { h1: box(h), dot: box(dot), chars: [...l1.children].map(box), line: box(l1), domain: box(l2), vw: innerWidth, vh: innerHeight };
  nav.style.visibility = "hidden"; dot.style.visibility = "hidden"; if (${JSON.stringify(CARD)} !== "show") d.style.visibility = "hidden"; if (${JSON.stringify(CARD)} === "dot") dot.style.visibility = "visible";
  __paper.wait = __paper.sharpen(__paper.rdpr); await __paper.wait; __paper.wait = null; }`;
export default {
  ...(CARD ? { pageSetup: { toString: () => cardSetup } } : {}),
  id: "rip" + (OPEN ? "_open" : RATE !== 1 ? "_r" + RATE : "") + (KEY != null ? "_k" + KEY : ""), kind: "paper", real: true, frames: N,
  frame: new Function("t", "f", `const p = __qa.peephole; ${KEY != null ? `__paper.key = [${KEY}, ${KEY}, ${KEY}];` : ""} if (f === 0 && ${TELL}) p.sim.impulse(18, -12); if (f === 0 && !${TELL}) { p.rip(); if (!window.__cams) { const g = __qa.gl, d = g.render; g.render = (sc, c) => { if (c.isPerspectiveCamera) (window.__cams ||= {})[c.uuid + (g.getRenderTarget() ? "T" : "S")] = { pos: c.getWorldPosition(c.position.clone()).toArray(), m: c.matrixWorld.toArray(), fov: c.fov, view: c.view && c.view.enabled ? c.view : null, n: sc.children.length }; return d.call(g, sc, c); }; window.__cams = {}; } } return ${rate};`),
  meta: () => { const c = __qa.camera, p = __qa.peephole; return { card: window.__card, cams: (() => { const x = window.__cams; window.__cams = {}; return x; })(), phase: p.phase, tearT: +(+p.tearT).toFixed(3), pos: c.position.toArray().map((v) => +v.toFixed(3)), q: c.quaternion.toArray().map((v) => +v.toFixed(5)), fov: +c.fov.toFixed(2) }; },
};
