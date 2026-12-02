const hide = "(()=>{const p=__qa.scene.getObjectByName('village-player'); if(p) p.visible=false; return 1})()";
const C = (pos, target, fov = 32) => ({ pos, target, fov });
const L = (a, b, u) => a.map((v, i) => +(v + (b[i] - v) * u).toFixed(2));
const plan = [{ eval: hide }, { run: 1 }, { run: 1 }];
// s1 path A: rise from the falls to the rim
const A0 = [-80, -17, 128], A1 = [-64, 8, 94], T0 = [0, 2, 62], T1 = [5, 11, 56];
[0, 0.33, 0.66, 1].forEach((u, i) => plan.push({ shot: `f_a${i}`, cam: C(L(A0, A1, u), L(T0, T1, u), 44) }));
// s1 path B: west, low under the viaduct rising
const B0 = [-112, -16, 78], B1 = [-98, 5, 58], U0 = [0, 3, 56], U1 = [5, 11, 56];
[0, 0.33, 0.66, 1].forEach((u, i) => plan.push({ shot: `f_b${i}`, cam: C(L(B0, B1, u), L(U0, U1, u), 34) }));
// s11 time-lapse on two cameras
for (const h of [18.4, 19.2, 19.8, 20.4, 21, 21.5]) {
  plan.push({ eval: `__film.hour(${h})` }, { run: 1 }, { run: 1 }, { run: 1 }, { run: 1 });
  plan.push({ shot: `g_${h}_a`, cam: C([48, 20, 68], [18, 8, 24], 34) });
  plan.push({ shot: `g_${h}_b`, cam: C([20, 9, 16], [20, 5, 55], 38) });
}
plan.setup = async (page) => { await page.evaluate(() => { __film.world("stanford"); __film.hour(17.6); }); await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 600000 }); };
plan.settle = 8000;
export default plan;
