// Ring 5 (proof): the net's bottom opening becomes the golf hole seen from the ball dropping in: the dark cup fills
// the lens for the last 2 frames. The cup is a film-only prop on the turf by hole 1's tee.
import { enterScene } from "./_sports.mjs";
import { installRing, N, DARK } from "./_ring.mjs";
export default {
  id: "r5",
  frames: N,
  preroll: 0,
  setup: async (page) => { await enterScene(page, { scene: "golf", gameId: "golf" }); await page.evaluate(installRing); await page.evaluate((d) => { window.__dark = d; }, DARK); },
  pageSetup: async () => {
    const q = __qa.games.golf, tick = (ms = 30) => new Promise((r) => setTimeout(r, ms));
    q.act("start", { course: "stanford", mode: "practice", hole: 0 });
    await tick(300);
    __qa.daylightClock.heldBy = "golf"; __qa.daylightClock.hour = 17.6;
    __film.run(60, 1000 / 60); await tick(300);
    const T = await __ring.three();
    let trail = null;
    __qa.scene.traverse((o) => { if (o.isInstancedMesh && o.material.color?.getHexString() === "fff6d8") trail = o; });
    const ball = trail.parent.children.find((o) => o.isMesh && !o.isInstancedMesh && o.material.color?.getHexString() === "f8f8f4");
    trail.parent.children.forEach((o) => { if (o.isInstancedMesh) o.visible = false; });
    const b = ball.getWorldPosition(new T.Vector3());
    // Ground under a point 3 m down the fairway from the tee.
    __qa.scene.updateMatrixWorld(true);
    const at = new T.Vector3(b.x - 0.4, b.y + 6, b.z - 3), ray = new T.Raycaster(at, new T.Vector3(0, -1, 0), 0, 30);
    const hit = ray.intersectObjects(__qa.scene.children, true).find((h) => h.object !== ball && h.object.visible && h.object.isMesh && !h.object.isInstancedMesh);
    const y = hit ? hit.point.y : b.y - 0.05;
    console.log("[film] r5 ball " + JSON.stringify(b.toArray().map((v) => +v.toFixed(2))) + " ground " + y.toFixed(2) + " " + (hit?.object.name || hit?.object.geometry?.type));
    const R = 0.36, g = new T.Group(), mat = (c) => new T.MeshBasicMaterial({ color: c, side: T.DoubleSide, fog: false, toneMapped: false });
    const disc = new T.Mesh(new T.CircleGeometry(R, 48), mat(__dark)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.03;
    const lip = new T.Mesh(new T.RingGeometry(R, R * 1.12, 48), mat("#e8e4d6")); lip.rotation.x = -Math.PI / 2; lip.position.y = 0.032;
    g.add(disc, lip); g.position.set(at.x, y, at.z); __qa.scene.add(g);
    ball.visible = false;
    window.__r5 = { c: [at.x, y + 0.03, at.z], R };
  },
  frame: (t, f) => {
    const { c, R } = __r5, T = 56 / 60;
    // Arrives 4 cm above the cup on the last frame; same ease-in as the drop through the rim (ring 4 exit speed in).
    const v0 = +(window.__v0 ?? 5.9), a = 4.2, total = __ring.fall(T - 1 / 30, v0, a);
    const h = 0.04 + total - __ring.fall(Math.min(t, T - 1 / 30), v0, a);
    __fx.set(__ring.cam(c, h));
    if (f % 4 === 0) console.log("[film] r5 " + f + " h " + h.toFixed(2) + " ring " + (R / (h * Math.tan((50 * Math.PI) / 360))).toFixed(2));
  },
};
