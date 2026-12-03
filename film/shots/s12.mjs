// s12 (224f, 2 bars): opens (behind the train-wall wipe added in comp_stanford.py) already falling down Hoover Tower's door face;
// one pull-out into the alley and out over the Oval. On the bar line (frame 112) the paper title STANFORD stands up
// across the flight line, one letter per sixteenth; the camera flies through the counter of the O (frame 222).
// Join to s13: the counter of the O is filled with a film-only key-green sheet from frame 152; ring_stanford.sh shows
// the Main Quad push (s13) through it, so the O is a doorway to the Quad. FILM_KEY=0 leaves the O open.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
import { alleyFix, both, carSetup, carFx, lampSetup, lampFx } from "./_stanford_fix.mjs";
import { LETTERS } from "../harness/letters.mjs";
export const BEAT = 27.905, KEY_FROM = 152, H = 3.2;
const c = tables.s12[223], d = [c.target[0] - c.pos[0], c.target[2] - c.pos[2]], l = Math.hypot(...d);
const at = [c.pos[0] + (d[0] / l) * 0.1, c.pos[1] - 0.48 * H, c.pos[2] + (d[1] / l) * 0.1], heading = Math.atan2(-d[0], -d[1]);
const title = `const T = await import("/node_modules/three/build/three.module.js");
  __letters.add({ id: "s", text: "STANFORD", at: ${JSON.stringify(at)}, heading: ${heading}, height: ${H} }); const L = __letters.all.s; L.root.translateX(-L.hinges[5].position.x);
  const g = new T.Mesh(new T.CircleGeometry(1, 64), new T.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false, fog: false, side: T.DoubleSide }));
  g.scale.set(${0.36 * H}, ${0.47 * H}, 1); g.position.set(0, ${0.48 * H}, ${process.env.KEY_Z || -0.06}); g.userData.noPop = true; g.frustumCulled = false; g.visible = false; L.hinges[5].add(g); window.__key = g;`;
const fx = `(f, x = f) => { __letters.pop("s", (x - 112) / ${BEAT / 4}); for (const h of __letters.all.s.hinges) h.visible = true; __key.visible = ${process.env.FILM_KEY === "0" ? "false" : `f >= ${KEY_FROM}`}; }`;
const setup = async (page) => { await enterStanford(17.6)(page); console.log('car bbox', JSON.stringify(await page.evaluate(`(async () => { ${LETTERS}; ${title}; { ${carSetup} } ${lampSetup(true)} return [window.__carLog, window.__lampLog]; })()`))); };
export default { id: "s12", frames: 224, pageSetup, setup, frame: tableFrame(tables.s12, { fx: both(alleyFix, fx, carFx, lampFx(0)) }) };
