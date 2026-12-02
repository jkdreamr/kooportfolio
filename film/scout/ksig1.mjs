const dump = `(() => { const o=[]; __qa.scene.traverse(n=>{ if(n.name) o.push(n.name+':'+n.type+(n.visible?'':'(hidden)')); }); const l=[]; __qa.scene.traverse(n=>{ if(n.isLight) l.push(n.type+' '+n.intensity.toFixed(2)+' '+n.position.toArray().map(v=>v.toFixed(1)).join(',')); }); return {keys:Object.keys(__qa), names:[...new Set(o)].slice(0,150), lights:l, rt:[__qa.runtime.x,__qa.runtime.z], cam:__qa.camera.position.toArray(), G:Object.keys(__film.G())}; })()`;
export default [
  { eval: "__film.world('stanford'); __film.hour(22); __film.G().world", run: 90 },
  { eval: dump },
  { shot: "ext_wide", cam: { pos: [17, 14, 50], target: [17, 4, 17], fov: 40 } },
  { shot: "ext_front", cam: { pos: [17, 3, 34], target: [17, 4, 17], fov: 40 } },
  { shot: "ext_low", cam: { pos: [21, 1.2, 27], target: [17, 4.5, 17], fov: 35 } },
  { shot: "ext_door", cam: { pos: [17, 2.2, 23], target: [17, 2.2, 17], fov: 40 } },
  { shot: "ext_top", cam: { pos: [17, 60, 30], target: [17, 0, 20], fov: 40 } },
  { eval: "__film.go('kappa'); __film.G().scene", wait: 8000, run: 60 },
  { wait: 4000, run: 30, cam: null, shot: "int_default" },
  { eval: dump },
  { shot: "int_top", cam: { pos: [0, 70, 1], target: [0, 0, 0], fov: 40 } },
  { shot: "int_door", cam: { pos: [0, 2.4, 27], target: [0, 2, 0], fov: 50 } },
  { shot: "int_mid", cam: { pos: [0, 2.4, 10], target: [0, 2, -10], fov: 50 } },
  { shot: "int_pong", cam: { pos: [3.5, 2.4, 6], target: [10, 1, 10], fov: 50 } },
  { shot: "int_high", cam: { pos: [14, 12, 24], target: [0, 0, 0], fov: 45 } },
];
