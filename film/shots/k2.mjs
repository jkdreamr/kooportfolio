// k2 (reference: "Right Up Our Alley" 7.0-25.0, low over the tables). One level pass at constant speed: a straight
// run from the back of the pong room across the pong table and its cups, over the half wall and across the card
// table, then one gentle arc to the right down the common room toward the house banner, still moving at the out
// point (the split-flap pass is composited over the last half bar). The room's own props move on the beat.
import { frameFn, setupFn, stanfordNight, steadyTable } from "./lib/ksig.mjs";
const frames = 223;
const cam = steadyTable("k2", [
  [10.2, 2.4, 11.4], [6, 2.3, 6], [2.4, 2.6, 1.4], [-1.2, 2.45, -3.2], [-2.6, 2.35, -6.5],
  [-3.0, 2.3, -9.6], [-2.5, 2.3, -12.6], [-1.4, 2.3, -15.3],
], { frames, smooth: 0.3 });
export const lint = cam.lint;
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
