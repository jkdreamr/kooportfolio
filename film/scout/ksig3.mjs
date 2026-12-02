const c = (pos, target, fov = 45) => ({ pos, target, fov, near: 0.1, far: 3000 });
const tree = `(() => { const o=[]; const walk=(n,d)=>{ if(d>3) return; o.push('  '.repeat(d)+(n.name||n.type)+(n.visible?'':'(hidden)')+(n.isMesh?' M':'')); n.children.forEach(c=>walk(c,d+1)); }; walk(__qa.scene.getObjectByName('village-player'),0); return o.slice(0,60); })()`;
export default [
  { eval: "__film.world('stanford'); __film.hour(22)", run: 60 },
  { eval: "__film.go('kappa'); __film.G().scene", wait: 8000, run: 60 },
  { wait: 4000, run: 30 },
  { eval: tree },
  { eval: "JSON.stringify(__qa.interactables())" },
  { eval: "[__qa.runtime.x, __qa.runtime.z, __qa.camera.near, __qa.camera.far, __qa.camera.fov, Object.keys(__qa.runtime)]" },
  { shot: "a_enter", cam: c([0, 5.5, 19], [1, 0.5, 4]) },
  { shot: "b_pong", cam: c([4.5, 2.6, 12], [7, 1.2, 4]) },
  { shot: "c_pongside", cam: c([10.5, 2.2, 9.5], [0, 1.2, -4]) },
  { shot: "d_common", cam: c([1, 3.2, 2], [0, 2.2, -18]) },
  { shot: "e_bj", cam: c([2, 2.2, 0], [-2, 1.4, -6]) },
  { shot: "f_end", cam: c([0.5, 2.6, -9], [0.5, 3.2, -19], 50) },
  { shot: "g_lounge", cam: c([-2, 1.4, 16], [-8, 1.2, 4]) },
  { shot: "h_fire", cam: c([2, 1.6, -8], [7.1, 1.6, -18]) },
  { eval: "__qa.roomLife.use('switch')", run: 20, shot: "i_enter_off", cam: c([0, 5.5, 19], [1, 0.5, 4]) },
];
