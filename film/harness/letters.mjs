// Giant paper cut-out letters standing in the world as location titles (film/POPUP.md). FILM-ONLY.
// LETTERS is page code (a string): eval it once, it defines window.__letters.
//   __letters.add({ id, text, at: [x, y, z], heading, height = 7, gap = 0, gapAfter = -1, colour })
//       the word is centred on `at` (y = ground), its face is turned toward `heading` (radians, the direction the letters
//       look at, atan2(x, z) like the camera heading reversed), each letter is its own sheet hinged on the ground.
//       gap / gapAfter: an extra opening of `gap` units after letter index gapAfter, for the camera to fly through.
//   __letters.pop(id, s)   s = time since the title's bar line in SIXTEENTHS (may be fractional, negative = all flat).
//       Letter i starts to stand at sixteenth i and takes RISE sixteenths, with the pop-up bounce (same backOut).
//   __letters.remove(id)
// Each letter is the page's serif (Georgia, falling back to the machine's serif), bold, drawn on a canvas, cut out by
// alpha test: white paper with a thin grey shadow sheet just behind it. Not patched by popup.mjs (userData.noPop).
import { PAPER_LIN } from "./popup.mjs";
export const RISE = 3;
export const LETTERS = `{ const T = await import("/node_modules/three/build/three.module.js"); const qa = window.__qa, all = {};
  const back = (t) => { const u = Math.min(1, Math.max(0, t)) - 1; return 1 + 2.5 * u * u * u + 1.5 * u * u; };
  const sheet = (ch, colour) => { const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.font = "700 420px Georgia, 'Times New Roman', serif"; g.textAlign = "center"; g.textBaseline = "alphabetic";
    const w = Math.min(500, g.measureText(ch).width); const grad = g.createLinearGradient(0, 60, 0, 420); grad.addColorStop(0, "#ffffff"); grad.addColorStop(1, "#d8d8d8"); g.fillStyle = grad; g.fillText(ch, 256, 410, 500);
    const tex = new T.CanvasTexture(c); tex.anisotropy = 8; return { tex, w: w / 300 }; };
  const letters = (window.__letters = { all });
  letters.add = ({ id, text, at, heading = 0, height = 7, gap = 0, gapAfter = -1, colour = [${PAPER_LIN.join(", ")}] }) => { letters.remove(id); const root = new T.Group(); root.name = "film-letters-" + id; root.position.set(at[0], at[1], at[2]); root.rotation.y = heading;
    const parts = [...text].map((ch) => sheet(ch, colour)), sp = 0.06 * height; let W = gap - sp; for (const p of parts) W += p.w * height + sp; let x = -W / 2; const hinges = [];
    parts.forEach((p, i) => { const w = p.w * height, hinge = new T.Group(); hinge.position.set(x + w / 2, 0, 0);
      const geo = new T.PlaneGeometry(height * 512 / 300, height * 512 / 300); geo.translate(0, height * (256 - 102) / 300, 0);
      const face = new T.Mesh(geo, new T.MeshBasicMaterial({ map: p.tex, color: new T.Color(colour[0], colour[1], colour[2]), alphaTest: 0.5, side: T.DoubleSide }));
      const shade = new T.Mesh(geo, new T.MeshBasicMaterial({ map: p.tex, color: new T.Color(colour[0] * 0.42, colour[1] * 0.42, colour[2] * 0.45), alphaTest: 0.5, side: T.DoubleSide })); shade.position.set(0.02 * height, -0.012 * height, -0.03 * height);
      for (const m of [face, shade]) { m.userData.noPop = true; m.frustumCulled = false; hinge.add(m); } face.castShadow = true; face.customDepthMaterial = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: p.tex, alphaTest: 0.5 });
      root.add(hinge); hinges.push(hinge); x += w + sp + (i === gapAfter ? gap : 0); });
    qa.scene.add(root); all[id] = { root, hinges }; letters.pop(id, -1); return W; };
  letters.pop = (id, s) => { const L = all[id]; if (!L) return; L.hinges.forEach((h, i) => { const k = back((s - i) / ${RISE}); h.rotation.x = -(Math.PI / 2) * (1 - k); h.visible = s > i - 0.01; }); };
  letters.remove = (id) => { const L = all[id]; if (L) { qa.scene.remove(L.root); delete all[id]; } }; }`;
// Per-frame page code: the title stands up from table frame `from` (60 fps table); one sixteenth = beat / 4.
export const letterFrames = (id, from, beat = 27.905) => `window.__letters.pop(${JSON.stringify(id)}, (t * 60 - ${from}) / ${beat / 4});`;
