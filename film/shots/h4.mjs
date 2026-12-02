// h4: the real theater interior, entered already moving: one straight line down the aisle, low, no roll, ending with
// the screen filling the frame. The visitor is seated first (the app's own state) because that is when the app builds
// the ceiling and side walls; the film camera replaces the seat camera. FILM-ONLY FIX (owner's permission, capture time only):
// the app's screen is a blank panel in 3D (it plays films as a YouTube player laid over the page, which the engine
// render cannot capture), so a plane the exact size of the app's screen is added 2 cm in front of it, playing this
// film's own h2 preview frames (the real engine's flight over Home) in real time.
import { homeShot } from "./_home.mjs";
import { flightFrames } from "./_flight.mjs";
import { steady, check } from "../harness/steady.mjs";
const frames = 223;
const SCREEN = `{ const T = await import("/node_modules/three/build/three.module.js"); const L = new T.TextureLoader(); const tex = [];
  for (let i = 0; i < 112; i++) { const x = await L.loadAsync("/film/out/pv/h2/f" + String(i).padStart(6, "0") + ".png"); x.colorSpace = T.SRGBColorSpace; tex.push(x); }
  const m = new T.Mesh(new T.PlaneGeometry(10.4, 5.85), new T.MeshBasicMaterial({ map: tex[0], toneMapped: false })); m.name = "film-screen"; m.position.set(0, 3.65, -10.225);
  window.__qa.scene.add(m); window.__h4 = { m, tex }; }`;
export const TAB = steady([[0, 1.6, 10.2], [0, 3.65, -6.7]], { frames, fov: 55, ahead: 6, smooth: 0.3 });
export const LINT = check(TAB, 60, undefined, "h4");
// Device 10 (whip or nothing): yaw is 0 all shot, then the last 4 frames whip 45 degrees (the first half of a 90 degree,
// 7 frame whip); the cut sits at its midpoint and h5 opens on the second half, turning the same way.
const WHIP = 4, whip = (f) => { const c = TAB[Math.min(TAB.length - 1, f)], k = Math.max(0, f - (frames - WHIP)) / WHIP; if (!k) return c;
  const a = Math.PI - (Math.min(k, 1) * 45 * Math.PI) / 180; return { ...c, target: [c.pos[0] + Math.sin(a) * 6, c.target[1], c.pos[2] + Math.cos(a) * 6] }; };
export default homeShot({
  id: "h4", frames, hours: [6.7, 6.7], warm: 2, near: 0.1,
  extraSetup: "window.__film.go('theater'); await new Promise((r) => setTimeout(r, 9000)); window.__film.run(30); await new Promise((r) => setTimeout(r, 3000)); window.__film.run(30); (await import('/src/game/scenes/MovieTheater.tsx')).useTheater.getState().sit(); await new Promise((r) => setTimeout(r, 3000)); window.__film.run(30); " + SCREEN,
  extraFrame: "{ const s = window.__h4; s.m.material.map = s.tex[Math.min(111, Math.floor(t * 30))]; } " + flightFrames(whip, 0, frames, 10),
});
