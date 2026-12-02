// k2: inside the house. One low flight on the kick from the front arch, over the pong table and its cups,
// over the half wall, past the card table and sofas, arriving on the house banner and the fire.
// The room's own props move on the beat: the wall switch drives the lamps, the balls bounce.
import { beatTable, frameFn, setupFn, stanfordNight } from "./lib/ksig.mjs";
const frames = 223;
const cam = beatTable({
  frames,
  near: 0.1,
  keys: [
    { u: 0, pos: [-1.0, 5.2, 17.4], target: [2.6, 0.2, 8.0], fov: 48 },
    { u: 0.3, pos: [4.2, 2.9, 11.5], target: [6.4, 1.5, 4.0], fov: 47 },
    { u: 0.5, pos: [6.0, 2.6, 5.2], target: [3.0, 1.7, -6.0], fov: 46 },
    { u: 0.7, pos: [3.2, 2.7, -1.0], target: [0.2, 2.2, -14.0], fov: 44 },
    { u: 0.86, pos: [0.9, 2.55, -6.5], target: [0.2, 2.5, -19.0], fov: 42 },
    { u: 1, pos: [0.3, 2.5, -10.6], target: [0.2, 2.5, -19.5], fov: 40 },
  ],
  base: (x) => (x < 0.78 ? 1 : Math.max(0.06, 1 - 0.94 * Math.min(1, (x - 0.78) / 0.22) ** 0.7)),
  kick: 1.2,
});
const beats = `
  const K = (window.__ksig ??= { beat: -1, half: -1 });
  const life = __qa.roomLife, lamps = (on) => { for (const p of __qa.interactables()) if (p.kind === "lamp" && p.on !== on) life.use(p.id); };
  const b = Math.floor((i + 0.5) / beat), h = Math.floor((i + 0.5) / (beat / 2));
  if (h !== K.half) { K.half = h; lamps(h % 2 === 0); }
  if (b !== K.beat) { K.beat = b; life.use(b % 2 ? "football" : "basketball"); if (b % 4 === 2) life.use("skateboard"); }
`;
export default {
  id: "k2",
  frames,
  setup: async (page) => {
    await stanfordNight(page);
    await page.evaluate(() => __film.go("kappa"));
    await page.waitForFunction(() => window.__qa?.roomLife?.roomId && window.__qa.interactables?.().length > 5, null, { timeout: 600000 });
    await page.waitForTimeout(10000);
    // The white "not found yet" hint sparkles over every prop are site UI: mark the room's props as found.
    await page.evaluate(async () => {
      const m = await import("/src/game/core/discoveries.ts");
      const found = { ...m.useDiscoveries.getState().found };
      for (const p of __qa.interactables()) found[`${__qa.roomLife.roomId}:${p.id}`] = true;
      m.useDiscoveries.setState({ found });
    });
    await page.evaluate(() => __qa.roomLife.use("bean-bag")); // the avatar takes the bean bag by the TV
    await page.waitForTimeout(3000);
  },
  // Frame 0 is the poster: lamps lit, nothing mid-bounce.
  pageSetup: setupFn(cam),
  frame: frameFn(cam, beats),
};
