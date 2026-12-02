// c1 plates: a fast pull back from one island at night until the whole island floats in frame, still drifting.
// The three islands never share a frame in the real engine (each is its own world), so c1 is shot as three real
// plates (home is the shot itself; c1s and c1k are helper plates) and laid out by film/comp/passes/selectall.js.
// camAt is pure, so Node can project the island's bounds for the selection box (film/comp/c1-meta.mjs).
export const WORLDS = {
  home: { c: [-6, 4, -18], r: [40, 30], y: [-10, 16], az: 0.62, d: [52, 118], h: [12, 46] },
  stanford: { c: [0, 6, 22], r: [86, 81], y: [-14, 30], az: 0.5, d: [150, 300], h: [30, 110] },
  korea: { c: [0, 6, 22], r: [88, 83], y: [-14, 34], az: 0.74, d: [150, 305], h: [30, 112] },
};
export const camAt = (t, W) => {
  const u = 1 - Math.exp(-t / 0.55), d = W.d[0] + (W.d[1] - W.d[0]) * u + 5 * t, h = W.h[0] + (W.h[1] - W.h[0]) * u + 2 * t, a = W.az + 0.5 * (1 - u) + 0.03 * t;
  return { pos: [W.c[0] + Math.sin(a) * d, W.c[1] + h, W.c[2] + Math.cos(a) * d], target: [W.c[0], W.c[1] + 2 - 8 * u, W.c[2]], fov: 34, near: 0.5 };
};
export function plate(id, world, hour = 21.5) {
  const W = WORLDS[world];
  return {
    id, frames: 223, world,
    async setup(page) {
      if (world !== "home") {
        await page.evaluate((w) => __film.world(w), world);
        await page.waitForFunction((w) => __film.G().world === w && !__film.G().traveling, world, { timeout: 600000 });
      }
      await page.evaluate((h) => __film.hour(h), hour);
      await page.waitForTimeout(6000);
      await page.evaluate(`window.__c1 = { W: ${JSON.stringify(W)}, hour: ${hour}, camAt: ${camAt.toString()},
        hide() { for (const n of ["village-player", "player-location-arrow"]) { const o = __qa.scene.getObjectByName(n); if (o) o.visible = false; } if (__qa.player) __qa.player.visible = false; } }`);
    },
    pageSetup: function () {
      const k = window.__c1;
      __film.hour(k.hour); k.hide(); __film.cam = k.camAt(0, k.W);
      for (let i = 0; i < 45; i++) { k.hide(); __film.run(1, 1000 / 60); }
      __film.frame(0, 0, 0.01); __film.frame(0, 0, 0.01); // the first drawn frame after the UI is hidden can come back empty
    },
    frame: function (t) { const k = window.__c1; __film.hour(k.hour); k.hide(); __film.cam = k.camAt(t, k.W); },
  };
}
