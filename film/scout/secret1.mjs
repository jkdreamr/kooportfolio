const hide = "(()=>{const s=__qa.scene; s.traverse(o=>{ if(o.name==='village-player') o.visible=false; }); const c=__qa.camera; return {scene:__film.G().scene, pos:c.position.toArray().map(v=>+v.toFixed(2)), fov:c.fov, type:c.type, zoom:c.zoom, calls:__qa.gl.info.render.calls}})()";
const C = (pos, target, fov = 32) => ({ pos, target, fov });
const plan = [
  { run: 1 }, { run: 1 }, { shot: "s_default_avatar", cam: null },
  { eval: hide }, { run: 1 },
  { shot: "s_default", cam: null },
  { shot: "s_1", cam: C([6, 3, 6], [0, 1, -3], 40) },
  { shot: "s_2", cam: C([-5, 2, 3], [0, 1, -3], 40) },
  { shot: "s_3", cam: C([0, 2.2, 4], [0, 1.2, -3], 35) },
  { shot: "s_4", cam: C([3, 1.2, 1], [0, 1.2, -3], 45) },
  { shot: "s_5", cam: C([0, 9, 0], [0, 0, -3], 40) },
  { shot: "s_6", cam: C([4, 4, -1], [0, 1.2, -3], 40) },
  { shot: "s_7", cam: C([-3, 5, 2], [0, 1.2, -3], 40) },
];
plan.setup = async (page) => {
  await page.evaluate(() => { __film.world("stanford"); __film.hour(17.6); });
  await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 600000 });
  await page.waitForTimeout(4000);
  await page.evaluate(() => { __film.teleport(10, 40); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { __film.go("secret"); });
  await page.waitForFunction(() => __film.G().scene === "secret", null, { timeout: 600000 });
  await page.waitForTimeout(25000);
};
plan.settle = 5000;
export default plan;
