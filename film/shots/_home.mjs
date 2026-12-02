// Shared page-side helpers for the `home` sequence (h1 to h6). Film-only.
// A shot calls `await install(page)` in setup(); pageSetup/frame then use window.__home.
const lib = () => {
  const qa = window.__qa, film = window.__film;
  const home = (window.__home = { near: 0.3, discs: true, skip: false });
  film.install();
  const prev = qa.gl.render;
  let sky = null;
  const findSky = () => { qa.scene.traverse((o) => { if (!sky && o.material && o.material.uniforms && o.material.uniforms.sunShown) sky = o; }); return sky; };
  qa.gl.render = (scene, camera) => {
    if (home.skip) return;
    if (camera === qa.camera) {
      // Site UI that lives in the 3D scene: the blue "you are here" arrow.
      const arrow = qa.scene.getObjectByName("player-location-arrow");
      if (arrow) arrow.visible = false;
      if (home.hidePlayer && qa.player) qa.player.visible = false;
      if (film.cam) film.cam.near = home.near;
      // The sun and moon discs are pinned to the screen, not the world: hide them when the camera turns.
      if (!home.discs && (sky || findSky())) sky.material.uniforms.sunShown.value = 0;
    }
    return prev(scene, camera);
  };
  // Advance the world by `seconds` without drawing (villagers start walking, the loop train moves on).
  home.warm = (seconds, dt = 1000 / 30) => { home.skip = true; for (let i = 0; i < seconds * 1000 / dt; i++) film.step(dt); home.skip = false; film.run(3); };
  // Hold the daylight clock even against writers such as the journey's own hour arc.
  home.hour = (h) => {
    const c = qa.daylightClock;
    if (!home.locked) { home.locked = true; let v = h; Object.defineProperty(c, "hour", { get: () => v, set: () => {}, configurable: true }); home.setHour = (x) => { v = x; }; }
    c.heldBy = "film"; home.setHour(h);
  };
  // World positions of the journey train's cars (engine first), or null when no journey is running.
  home.cars = () => {
    const root = qa.scene.getObjectByName("in-world-journey");
    let best = null;
    if (root) root.traverse((o) => { if (o.name === "journey-train-cars" || (!best && o.type === "Group" && o.children.length >= 3 && o.children.every((c) => c.type === "Group"))) best = o; });
    if (!best) return null;
    const V = qa.camera.position.constructor;
    return best.children.map((c) => { const v = new V(); c.getWorldPosition(v); return v.toArray(); });
  };
  // Book the real train journey and run the world (undrawn) until the ride phase starts, then hold it at progress p.
  home.ride = async (p) => {
    film.teleport(-33, -18); film.run(5);
    film.journey("stanford", "train");
    home.skip = true;
    for (let i = 0; i < 300 && qa.journey.phase !== "ride"; i++) { for (let k = 0; k < 5; k++) film.step(1000 / 30); await new Promise((r) => setTimeout(r, 100)); }
    home.skip = false;
    if (qa.journey.phase !== "ride") throw new Error("journey did not reach the ride phase: " + qa.journey.phase);
    home.seek(p);
  };
  // Put the ride at progress p now, without advancing or drawing the world, so the cars can be read this frame.
  home.seek = (p) => { qa.journey.seek = Math.min(0.485, p); home.skip = true; film.step(0.01); home.skip = false; qa.journey.seek = Math.min(0.485, p); };
  home.smooth = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  return true;
};
export const LIB = `(${lib.toString()})()`;
export const install = (page) => page.evaluate(LIB);

import { cameraPath } from "../harness/camera.mjs";
// Shot length in seconds including the 8 handle frames, for camera keys that keep moving through the handles.
export const HANDLE = 8;
export const secs = (frames) => (frames + HANDLE) / 60;
// Common shot parts: dismiss the welcome panel, install the helpers, pre-run the world,
// show the first camera to the world for a few zero-length frames (the site's haze follows the camera), and move the hour linearly from hours[0] at frame 0 to hours[1] at the out point (and on through the handles).
export function homeShot({ id, frames, hours, warm = 20, discs = false, near = 0.3, extraSetup = "", extraFrame = "", ...rest }) {
  const T = frames / 60;
  const first = rest.path ? JSON.stringify(cameraPath(rest.path)(0)) : null;
  const frameFn = `(t, f, fps) => { const home = window.__home; home.hour(${hours[0]} + (${hours[1] - hours[0]}) * t / ${T}); ${extraFrame} }`;
  return {
    id, frames, preroll: 0,
    pageSetup: { toString: () => `async () => { ${LIB}; const home = window.__home; window.__qa.game.setState({ panel: "none" }); await new Promise((r) => setTimeout(r, 1500)); window.__film.run(3); home.discs = ${discs}; home.near = ${near}; home.hidePlayer = true; home.hour(${hours[0]}); home.warm(${warm}); ${extraSetup}; ${first ? `window.__film.cam = ${first};` : ""} (${frameFn})(0, 0, 60); window.__film.run(4, 0.001); return window.__film.grab().then(() => { window.__film.run(1, 0.001); return window.__film.grab(); }).then(() => true); }` },
    frame: { toString: () => frameFn },
    ...rest,
  };
}
