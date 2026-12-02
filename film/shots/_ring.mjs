// Ring chain, rings 4 to 6 (film/TREATMENT.md "Ring chain"): shared pieces for the proof takes r4, r5, r6.
// Every take is one straight vertical line with the ring centre at the frame centre, the lens fixed along the line,
// no roll, ease-in only (constant acceleration from a moving start). Film-only props are plain unlit meshes.
export const DARK = "#0b0907"; // the dark that fills the lens at each join
export const FOV = 50;
export const N = 56; // 2 beats at 60 fps
// The lens axis: straight down (or up), tipped 0.06 degrees off vertical so "up" on screen is defined.
export function installRing() {
  window.__ring = {
    async three() { return (this.T ??= await import("/node_modules/.vite/deps/three.js").catch(() => import("/node_modules/three/build/three.module.js"))); },
    // Height of the lens above a ring of radius r at which the ring spans `frac` of the frame height.
    dist(r, frac, fov = 50) { return r / (frac * Math.tan((fov * Math.PI) / 360)); },
    // One ease-in: start at speed v0, constant acceleration a.
    fall(t, v0, a) { return v0 * t + 0.5 * a * t * t; },
    cam(c, h, sign = -1, fov = 50) {
      const pos = [c[0], c[1] - sign * h, c[2]];
      return { pos, target: [pos[0], pos[1] + sign * 10, pos[2] - 0.01], fov, near: 0.01 };
    },
    async cover(color) {
      const T = await this.three();
      const m = new T.Mesh(new T.PlaneGeometry(4, 4), new T.MeshBasicMaterial({ color, depthTest: false, fog: false, toneMapped: false }));
      m.renderOrder = 9999; m.frustumCulled = false; m.visible = false; __qa.scene.add(m);
      return (on) => { m.visible = on; if (on) { const c = __qa.camera; m.position.copy(c.position).add(c.getWorldDirection(new T.Vector3()).multiplyScalar(0.3)); m.quaternion.copy(c.quaternion); } };
    },
  };
}
