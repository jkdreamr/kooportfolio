const hide = "(()=>{const p=__qa.scene.getObjectByName('village-player'); if(p) p.visible=false; return 1})()";
const C = (pos, target, fov = 32) => ({ pos, target, fov });
const H = (h) => ({ eval: `__film.hour(${h})` });
const plan = [
  { eval: hide }, { run: 1 }, { run: 1 },
  // s1 candidates: low from west / southwest
  { shot: "c01", cam: C([-120, -22, 95], [0, 6, 45], 38) },
  { shot: "c02", cam: C([-105, -14, 110], [0, 8, 50], 42) },
  { shot: "c03", cam: C([-90, -30, 150], [5, 4, 50], 45) },
  { shot: "c04", cam: C([-60, -34, 165], [5, 6, 55], 50) },
  { shot: "c05", cam: C([-130, -8, 20], [5, 8, 55], 36) },
  { shot: "c06", cam: C([-100, -40, 60], [5, 10, 55], 50) },
  { shot: "c07", cam: C([-95, 2, 75], [5, 10, 55], 40) },
  { shot: "c08", cam: C([-140, -45, 130], [0, -5, 40], 32) },
  { shot: "c09", cam: C([-70, -12, 130], [5, 10, 55], 45) },
  { shot: "c10", cam: C([-110, 6, 50], [5, 10, 56], 28) },
  { shot: "c11", cam: C([60, -30, 175], [5, 6, 55], 50) },
  { shot: "c12", cam: C([-160, -30, -20], [0, 0, 40], 32) },
  // s2 candidates from north pushing south
  { shot: "d01", cam: C([20, 12, 14], [20, 5, 50], 40) },
  { shot: "d02", cam: C([20, 7, 24], [20, 5, 55], 40) },
  { shot: "d03", cam: C([20, 4.5, 34], [20, 5, 60], 40) },
  { shot: "d04", cam: C([20, 3.2, 40], [20, 5, 61], 40) },
  { shot: "d05", cam: C([14, 5, 22], [20, 3, 45], 45) },
  { shot: "d06", cam: C([20, 16, 10], [20, 3, 40], 35) },
  // s11 candidates
  { shot: "e01", cam: C([20, 9, 16], [20, 5, 55], 38) },
  H(21.5), { run: 1 }, { run: 1 }, { run: 1 },
  { shot: "e02", cam: C([20, 9, 16], [20, 5, 55], 38) },
  { shot: "e03", cam: C([48, 20, 68], [18, 8, 24], 34) },
  { shot: "e04", cam: C([20, 14, 90], [20, 4, 40], 40) },
  { shot: "e05", cam: C([20, 80, 41], [20, 0, 40.5], 45) },
  { shot: "e06", cam: C([-120, -22, 95], [0, 6, 45], 38) },
  { shot: "e07", cam: C([20, 3.2, 38], [20, 5, 61], 45) },
  { shot: "e08", cam: C([40, 6, 30], [10, 6, 56], 40) },
  { shot: "e09", cam: C([-10, 5, 36], [22, 5, 52], 45) },
];
plan.setup = async (page) => { await page.evaluate(() => { __film.world("stanford"); __film.hour(17.7); }); await page.waitForFunction(() => __qa.gl.info.render.calls > 260, null, { timeout: 600000 }); };
plan.settle = 8000;
export default plan;
