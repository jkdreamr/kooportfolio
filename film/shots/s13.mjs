// s13 (228f): the Main Quad. One straight push south from the Oval at 7.5 m/s, lens 8 deg up: the red S, THE OVAL sign,
// the entry arch, the Quad fountain, Memorial Church's front. It is first seen through the O of the paper title (s12).
// Join to s11: from frame 204 a film-only key-green disc grows out of the centre of the church's round emblem until it
// fills the lens at frame 226; ring_stanford.sh shows the run (s11) in it, so the emblem opens like a porthole.
import { enterStanford, pageSetup } from "./_stanford.mjs";
import { tables, tableFrame } from "./_stanford_steady.mjs";
export const KEY_FROM = 204, EMBLEM = [20, 4.7, 57.9];
const key = `const T = await import("/node_modules/three/build/three.module.js");
  const g = new T.Mesh(new T.CircleGeometry(1, 96), new T.MeshBasicMaterial({ color: 0x00ff00, toneMapped: false, fog: false, side: T.DoubleSide, depthTest: false }));
  g.position.set(${EMBLEM[0]}, ${EMBLEM[1]}, ${EMBLEM[2] - 0.2}); g.renderOrder = 9999; g.frustumCulled = false; g.visible = false; __qa.scene.add(g); window.__key = g;`;
const fx = `(f) => { const k = (f - ${KEY_FROM}) / 22; __key.visible = k > 0; __key.scale.setScalar(0.05 + 16 * Math.pow(Math.max(0, k), 2.4)); }`;
const setup = async (page) => { await enterStanford(17.6)(page); await page.evaluate(`(async () => { ${key}; return 1; })()`); };
export default { id: "s13", frames: 228, pageSetup, setup, frame: tableFrame(tables.quad, { fx }) };
