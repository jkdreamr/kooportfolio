// k2 (reference: "Right Up Our Alley" 7.0-25.0, low over the tables). The move from k1 carries on inside: out of
// the dark, straight down the pong room over the pong table and its cups, then ONE arc to the left over the half
// wall and across the card table, and straight on down the common room, still moving at the out point (the
// split-flap pass is composited over the last half bar). Level horizon, constant speed. The room's props move on the beat.
// Film-only scene corrections (lib/ksig.mjs CLOSE_PARTY_ROOM): a ceiling and walls on the cut-away sides; the
// exposure ramps up from dark over the first 0.4 s to carry the join from the dark doorway.
import { frameFn, setupFn, stanfordNight, steadyTable, CLOSE_PARTY_ROOM } from "./lib/ksig.mjs";
const frames = 223;
const cam = steadyTable("k2", [[4.8, 2.2, 21.0], [6.9, 2.35, 5.2], [-1.5, 2.5, -3.7], [-8.5, 2.3, -12.6]], { frames, smooth: 0.5 });
export const lint = cam.lint;
const ramp = `{ const u = Math.max(0, Math.min(1, i / 24)); if (window.__ksig) window.__ksig.k = 0.015 + 0.985 * u * u * (3 - 2 * u); }`;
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
    pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM }),
  frame: frameFn(cam, beats + ramp),
};
