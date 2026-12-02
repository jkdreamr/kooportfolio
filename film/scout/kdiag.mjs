// Diagnostic: character scale against the Kappa interior furniture.
import k2 from "../shots/k2.mjs";
import { FILM_THREE } from "../shots/lib/ksig.mjs";
const AsyncFunction = (async () => {}).constructor;
export default {
  id: "kdiag", frames: 8,
  setup: k2.setup,
  pageSetup: new AsyncFunction(`
    ${FILM_THREE}
    const rt = await import("/src/game/world/character/sculpt/runtime.ts"), us = await import("/src/game/world/character/sculpt/useSculpt.ts"), npcs = await import("/src/game/core/npcs.ts"), loco = await import("/src/game/world/character/locomotion.ts");
    const pick = ["student", "classmate", "teammate"].map((id) => npcs.villagers.find((v) => v.id === id));
    const batch = new rt.SculptBatch(rt.castNow(), pick.map(us.sculptCharFor), "hero"); __qa.scene.add(batch.mesh);
    const info = { err: null };
    try {
      [0.67, 1.2, 1.8].forEach((s, k) => { const pose = loco.stepGait(loco.createGait(k + 1), 1 / 60, 0, 0, 0, { still: true });
        batch.write(k, pose, new THREE.Matrix4().compose(new THREE.Vector3(8.2, 0, 3 + k * 1.6), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2), new THREE.Vector3(s, s, s))); });
      info.pose = loco.stepGait(loco.createGait(1), 1 / 60, 0, 0, 0, { still: true });
    } catch (e) { info.err = String(e.stack || e); }
    const ray = new THREE.Raycaster(); info.floor = [];
    for (const [x, z] of [[8.2, 3], [10, 12], [0, -5], [6, 6], [6, 4.5]]) { ray.set(new THREE.Vector3(x, 30, z), new THREE.Vector3(0, -1, 0)); const hs = ray.intersectObjects(__qa.scene.children, true).filter((h) => h.object.visible && h.point.y < 6).slice(0, 3); info.floor.push([x, z, hs.map((h) => +h.point.y.toFixed(2) + ":" + (h.object.name || h.object.parent?.name))]); }
    info.playerScale = __qa.player.parent.scale.toArray(); info.playerAt = __qa.player.parent.position.toArray();
    console.log("DIAG " + JSON.stringify(info));
    window.__film.cam = { pos: [12.5, 2.4, 9], target: [7, 1.4, 4], fov: 50, near: 0.1, far: 3000 };
    for (let n = 0; n < 40; n++) window.__film.frame(0, 0, 1000 / 60);
    await window.__film.grab();
  `),
  frame: new Function("t", "f", "fps", `const V = [[[12.5, 2.4, 9], [7, 1.4, 4]], [[11, 1.65, 2], [6, 1.5, 4.6]], [[6, 12, 4.61], [6, 0, 4.6]], [[-3, 2.4, -6], [-3.5, 0.8, -14]]][Math.min(3, f >> 1)];
    window.__film.cam = { pos: V[0], target: V[1], fov: 50, near: 0.1, far: 3000 };`),
};
