const c = (pos, target, fov = 40) => ({ pos, target, fov, near: 0.15, far: 3000 });
const dump = `(async () => { const m = await import("/src/game/core/room.ts"); const lights = []; const tall = []; __qa.scene.traverse((o) => { if (o.isLight) lights.push([o.type, o.name, +o.intensity.toFixed(2), o.parent?.name]); }); const box = new (await import("/node_modules/.vite/deps/three.js").catch(() => ({}))).Box3?.() ; return { room: m.roomFor("kappa"), lights, tm: __qa.gl.toneMapping, exp: __qa.gl.toneMappingExposure, three: !!box, bg: __qa.scene.background?.getHexString?.(), fog: !!__qa.scene.fog }; })()`;
export default [
  { eval: "__film.world('stanford'); __film.hour(22)", run: 60 },
  { eval: "__film.go('kappa'); 1", run: 120 },
  { wait: 8000 },
  { run: 60 },
  { shot: "0_dummy", cam: c([0, 50, 0.01], [0, 0, 0], 50) },
  { shot: "imap", cam: c([0, 50, 2.01], [0, 0, 2], 50) },
  { shot: "iside", cam: c([0, 6, 34], [0, 2, 0], 50) },
  { eval: dump },
];
