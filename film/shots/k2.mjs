// k2 (launch-films device 10 "whip or nothing"; camera numbers from Evil Genius 2 0:19.1-0:33.0, one pass through
// a crowded room). The move from k1 carries on inside: out of the dark, ONE straight level line at constant speed
// down the pong room over the pong table and its cups, over the half wall, across the corner of the card table
// and on down the common room. Yaw is 0 for the whole shot; the last quarter beat is a whip to the right (90 deg
// in 7 frames, 771 deg/s) and the cut sits at its midpoint. The room's own props move on the beat.
// Film-only scene corrections (lib/ksig.mjs): CLOSE_PARTY_ROOM adds a ceiling and walls on the cut-away sides;
// PARTY adds the crowd (the engine's own villager models), the pong ball and the party light. The first frames
// clear from the warm door light k1 ends in.
import { BEAT, frameFn, setupFn, stanfordNight, steadyTable, CLOSE_PARTY_ROOM, PARTY } from "./lib/ksig.mjs";
const frames = 223;
// head height of the party crowd (people stand 2.35 tall beside this room's furniture: the pong table top is at 1.6)
const LINE = [13.6, 20.0, -4.47, -13.0], EYE = 2.05;
const cam = steadyTable("k2", [[LINE[0], EYE, LINE[1]], [LINE[2], EYE, LINE[3]]], { frames, smooth: 0.3 });
const LAND = Math.round(3 * BEAT), RELEASE = LAND - 30; // the pong ball drops into the cup on the fourth kick
export const lint = cam.lint; // checked before the whip is added: the straight part must pass the steady rule
// the whip: 90 deg of yaw to the right over 7 frames centred on the out point
export const whip = { from: frames - 3.5, to: frames + 3.5, deg: 90 };
for (let f = 0; f < cam.table.length; f++) {
  const u = Math.max(0, Math.min(1, (f - whip.from) / (whip.to - whip.from))); if (!u) continue;
  const c = cam.table[f], dx = c[3] - c[0], dz = c[5] - c[2], a = Math.atan2(dx, -dz) + (u * whip.deg * Math.PI) / 180, r = Math.hypot(dx, dz);
  c[3] = +(c[0] + Math.sin(a) * r).toFixed(5); c[5] = +(c[2] - Math.cos(a) * r).toFixed(5);
}
const ramp = `{ const u = Math.max(0, Math.min(1, (i + 1) / 10)); if (window.__ksig) window.__ksig.k = u * u * (3 - 2 * u); window.__party?.step(i, beat); }`;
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
    pageSetup: setupFn(cam, { before: CLOSE_PARTY_ROOM + PARTY({ line: LINE, release: RELEASE, land: LAND }), hidden: ["player-location-arrow", "village-player"] }),
  frame: frameFn(cam, beats + ramp),
};
