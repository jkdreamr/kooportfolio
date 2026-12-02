// Single source of truth for the cut. `node film/timeline.mjs` prints every shot with its frame range.
// Music: "Night Owl" by Broke For Free (CC BY 3.0), 129.008 BPM. Source bar b (1-indexed) starts at SRC_BAR1 + (b-1)*BAR seconds.
export const FPS = 60;
export const BEAT = 0.4650881229900736;
export const BAR = 4 * BEAT; // 1.86035 s = 111.62 frames
export const SRC_BAR1 = 0.0395889;
export const frameAt = (bar) => Math.round(bar * BAR * FPS); // film bar (0-indexed, fractional ok: 0.25 = one beat) -> frame
export const HANDLE = 8; // extra frames rendered after each shot's out point

// Measured source structure (per-bar band energy): 1-8 sub bass only; 9-16 pad enters; 17-32 build with hats;
// 33-62 full; 63-64 top fades; 65-80 kick+bass only; 81-90 full; 91-92 top fades; 93-100 kick+bass only; 101-104 quiet tail.
export const sequences = [
  { id: "open", bars: [0, 4], music: "src 5-8", hour: null, look: "paper" },
  { id: "home", bars: [4, 16], music: "src 21-32", hour: "5.6 to 8", look: "dawn" },
  { id: "stanford", bars: [16, 28], music: "src 33-44 (drop)", hour: "17.2 to 21", look: "golden hour, then lamps on" },
  { id: "ksig", bars: [28, 32], music: "house track (source music at the house), Night Owl out", hour: "22", look: "night" },
  { id: "korea", bars: [32, 44], music: "src 81-92 (drop)", hour: "18.6 then 23", look: "dusk, then night" },
  { id: "reveal", bars: [44, 52], music: "src 93-100 (kick and bass only)", hour: "23", look: "night interiors" },
  { id: "close", bars: [52, 56], music: "src 101-104 (tail)", hour: null, look: "paper" },
];

// [id, sequence, session label, in bar, out bar, what]
const S = [
  ["o1", "open", "paper", 0, 2, "Poster frame: paper page, macro on the word Koo. The loose first o trembles."],
  ["o2", "open", "paper", 2, 4, "The o is plucked on bar 2; the page tears diagonally through the word on bar 3; sky in the gap; camera goes through the tear."],
  ["h1", "home", "home", 4, 6, "Out of peach haze: Home island at dawn, three waterfalls off the rim. Slow push."],
  ["h2", "home", "home", 6, 8, "Rise from under the island past a waterfall and the turning water wheel, crest the rim."],
  ["h3", "home", "home", 8, 10, "Street height glide through the village: lit cottage windows, villagers, the cat."],
  ["h4", "home", "home", 10, 12, "Town Hall tower and gardens, quarter orbit."],
  ["h5", "home", "home", 12, 14, "Steam train pulls out of Home station, chase over the red carriage roofs on the trestle."],
  ["h6", "home", "home", 14, 16, "Train runs off toward open sky; last beat goes to bright haze (cut point for the drop)."],
  ["s1", "stanford", "stanford", 16, 18, "DROP. Stanford from low in the west at golden hour: strata, viaduct piers, falls, Hoover Tower."],
  ["s2", "stanford", "stanford", 18, 19, "Push over the Oval's red S to the Quad arcades and Memorial Church."],
  ["s3", "stanford", "sports", 19, 20, "Rowing: eights on the water."],
  ["s4", "stanford", "sports", 20, 21, "Basketball: a shot drops on the downbeat of the next bar or mid-bar; cut on the swish."],
  ["s5", "stanford", "sports", 21, 22, "Skate park: grind or bowl run."],
  ["s6", "stanford", "sports", 22, 23, "Badminton rally."],
  ["s7", "stanford", "sports", 23, 24, "Golf: swing and ball flight off the islet."],
  ["s8", "stanford", "sports", 24, 25, "Gym or boathouse, whichever reads best in one second."],
  ["s9", "stanford", "sports", 25, 26, "Home stadium field goal through the uprights (a different island is fine: this is the sports burst)."],
  ["s10", "stanford", "stanford", 26, 27, "Hoover Tower secret: the vault of gold coins."],
  ["s11", "stanford", "stanford", 27, 28, "Locked camera, sunset to night in one bar: campus lamps come on."],
  ["k1", "ksig", "ksig", 28, 30, "Night. Approach the Kappa Sigma house from outside, windows lit; pass through the door on bar 29."],
  ["k2", "ksig", "ksig", 30, 32, "Inside the house: pong table, pool table, couches. Camera moves with the kick."],
  ["j1", "korea", "korea-day", 32, 34, "DROP. Jet takes off from the airport spit, island edge falls away under the wing."],
  ["j2", "korea", "korea-day", 34, 36, "Korea revealed at dusk: white peaks, N Seoul Tower, palace roofs, river basins."],
  ["j3", "korea", "korea-day", 36, 37, "Low pass over hanok and palace roofs."],
  ["j4", "korea", "korea-night", 37, 38, "Night plaza at King Sejong: lamps, pigeons burst."],
  ["j5", "korea", "korea-night", 38, 40, "Subway Line 5: train arrives, doors open."],
  ["j6", "korea", "korea-night", 40, 42, "Han River night cruise: lanterns on the water, river running off the island edge."],
  ["j7a", "korea", "korea-night", 42, 42.5, "N Seoul Tower, night."],
  ["j7b", "korea", "korea-night", 42.5, 43, "Hangul food signs, street level."],
  ["j7c", "korea", "korea-night", 43, 43.5, "Photo booth."],
  ["j7d", "korea", "korea-night", 43.5, 44, "Han River bridge."],
  ["r1", "reveal", "reveal", 44, 45, "Cognition office."],
  ["r2", "reveal", "reveal", 45, 46, "Writing desk."],
  ["r3", "reveal", "reveal", 46, 47, "Beat Lab pads."],
  ["r4", "reveal", "reveal", 47, 48, "Go board."],
  ["r5", "reveal", "reveal", 48, 49, "Kitchen."],
  ["r6", "reveal", "reveal", 49, 50, "Bulletin board or stargazing telescope."],
  ["r7", "reveal", "reveal", 50, 52, "Home island at night, pull straight back until the whole island is small in the sky."],
  ["c1", "close", "paper", 52, 54, "The night sky is seen through the tear; the torn page closes over the world."],
  ["c2", "close", "paper", 54, 56, "The whole page for one beat, then push in to the word Koo. Hold."],
];
export const shots = S.map(([id, seq, session, a, b, what]) => ({ id, seq, session, inBar: a, outBar: b, in: frameAt(a), out: frameAt(b), frames: frameAt(b) - frameAt(a), seconds: +((b - a) * BAR).toFixed(3), what }));
export const total = { frames: frameAt(56), seconds: +(56 * BAR).toFixed(3) };

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const s of shots) console.log(`${s.id.padEnd(4)} ${s.session.padEnd(12)} f${String(s.in).padStart(4)}-${String(s.out).padStart(4)} (${String(s.frames).padStart(3)}f ${s.seconds}s)  ${s.what}`);
  console.log("total", total);
}
