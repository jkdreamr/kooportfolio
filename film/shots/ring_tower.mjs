// Ring join, reverse: pull straight back out of N Seoul Tower's observation deck (its glass band fills the
// lens on the first frames), on the line that
// runs from the moon through the deck, so the deck stays at the frame centre in front of the moon. One ease-in.
import { koreaFlight } from "./_korea_night.mjs";
import { ringTable, MOON, moonTick } from "./_rings.mjs";

const DECK = [-35, 18.3, -30.6], away = DECK.map((v, i) => v - MOON.centre[i]), n = Math.hypot(...away);
const LEN = Number(process.env.RT_LEN ?? 37), at = (m) => DECK.map((v, i) => v + (away[i] / n) * m);
export default koreaFlight({
  id: "ring_tower",
  frames: 56,
  table: ringTable("ring_tower", at(Number(process.env.RT_START ?? 2.0)), at(LEN), DECK, { along: (u) => Math.pow(u, 1.6) }),
  tick: moonTick,
});
