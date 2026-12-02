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
  // Treatment v2 (see film/TREATMENT.md). Every shot names the reference sequence it is lifted from.
  ["o1", "open", "paper", 0, 2, "A flat, boring white page with the word Koo. A blue selection box (handles, marching ants) grabs the word; the page tilts back in perspective and is a sheet of paper standing in the sky. [Boring Slide: office, tower portal-in]"],
  ["o2", "open", "paper", 2, 4, "Rip on the bar 3 hit, outward from the word; page white becomes cloud white; camera inside cloud, no horizon. [Mario Odyssey 0:18, Zelda 0:04-0:11]"],
  ["h1", "home", "home", 4, 6, "Burst out of the cloud: three islands at three haze depths, train on the viaduct, jet contrail; already diving at Home. [Zelda 0:12-0:23]"],
  ["h2", "home", "home", 6, 8, "ONE TAKE part 1: whole island down to roof height, past a waterfall and the water wheel, over the rim. [Evil Genius 2 0:00.8-0:47]"],
  ["h3", "home", "home", 8, 10, "ONE TAKE part 2: canopy wipe, then head height down the village street behind a villager, lamps and doors passing close. [Right Up Our Alley]"],
  ["h4", "home", "home", 10, 12, "ONE TAKE part 3: the theater door fills the frame, through it, down the aisle to the screen. [Evil Genius 2, Alley thresholds]"],
  ["h5", "home", "home", 12, 14, "The frame squashes to a one pixel line; the line is the rail. Ride just above the carriage roofs on the trestle; poles and piers pass on the beat. [Boring Slide: line; Star Guitar]"],
  ["h6", "home", "home", 14, 16, "Train toward bright haze; the last carriage body wipes the lens on the final beat. [Forza 0:34, Mario airship]"],
  ["s1", "stanford", "stanford", 16, 18, "DROP. Rolling vertical fall down past Hoover Tower, flaring out low over the water. [Zelda 0:28-0:51]"],
  ["s2", "stanford", "stanford", 18, 19, "Continue the flare: skim the Oval's red S and through the Quad arcades. [Zelda, Alley]"],
  ["s3", "stanford", "sports", 19, 20, "Rowing: water level alongside the eight, same screen direction as s2. [Riders Republic oner]"],
  ["s4", "stanford", "sports", 20, 21, "Basketball: camera rides the ball through the rim; whip wipe out. [Bomb Rush whip-fills]"],
  ["s5", "stanford", "sports", 21, 22, "Skate park: chase the skater, whip wipe out."],
  ["s6", "stanford", "sports", 22, 23, "Badminton: along the net with the shuttle, whip wipe out."],
  ["s7", "stanford", "sports", 23, 24, "Golf: camera takes the ball's arc. [Alley 75-85]"],
  ["s8", "stanford", "sports", 24, 25, "Gym or boathouse crossed at speed, body wipe."],
  ["s9", "stanford", "sports", 25, 26, "Football: ride the ball through the uprights."],
  ["s10", "stanford", "stanford", 26, 27, "Into Hoover Tower in motion, sweep across the gold."],
  ["s11", "stanford", "stanford", 27, 28, "Street-level run through campus while sunset turns to night and lamps come on as they pass."],
  ["k1", "ksig", "ksig", 28, 30, "Race up the street to the Kappa Sigma house at night and through the front door."],
  ["k2", "ksig", "ksig", 30, 32, "One fast pass through the party, skimming the pong and pool tables, turning on the kick; the last half bar starts flipping tile by tile like a departure board. [Boring Slide: flaps]"],
  ["j1", "korea", "korea-day", 32, 34, "DROP. The flaps land on the jet: ride the wing, runway rushing under, island edge dropping away."],
  ["j2", "korea", "korea-day", 34, 36, "In fast over the water and the rim, peaks ahead. [Flight Simulator inside/outside pair]"],
  ["j3", "korea", "korea-day", 36, 37, "Roof-skimming run over hanok and palace eaves."],
  ["j4", "korea", "korea-night", 37, 38, "Slam into neon night: head-height run across the plaza, pigeons burst. [Zelda 2:47]"],
  ["j5", "korea", "korea-night", 38, 40, "Down onto the platform alongside the arriving Line 5 train, squeeze through the doors. [Giga Berlin 43-45]"],
  ["j6", "korea", "korea-night", 40, 42, "Skim the Han between the lanterns, under the bridge and up past N Seoul Tower. [Cities: Skylines Parklife 0:22]"],
  ["x1", "korea", "korea-night", 42, 42.5, "THE RUN, one screen direction: Korea night street toward a paper tear hanging in the air. [Ratchet & Clank 0:56-1:36]"],
  ["x2", "korea", "sports", 42.5, 43, "THE RUN: out of the tear into Stanford at golden hour, same direction and speed, next tear ahead."],
  ["x3", "korea", "home", 43, 43.5, "THE RUN: out of the tear into Home at dawn, same direction and speed, next tear ahead."],
  ["x4", "korea", "reveal", 43.5, 44, "THE RUN: through the tear into the Cognition office doorway."],
  ["r1", "reveal", "reveal", 44, 45, "One flight through the rooms, part 1: Cognition, skimming the desks."],
  ["r2", "reveal", "reveal", 45, 46, "Part 2: over the writing desk and the typewriter keys."],
  ["r3", "reveal", "reveal", 46, 47, "Part 3: across the Beat Lab pads while they trigger on the beat."],
  ["r4", "reveal", "reveal", 47, 48, "Part 4: low over a Go game in progress, ending macro on one doorknob."],
  ["r5", "reveal", "reveal", 48, 51, "Thirty steps back from the doorknob: each step widens the view 1.5x on a fixed rhythm (door, house, street, village, island, three islands). [Boring Slide: dominoes]"],
  ["c1", "close", "paper", 51, 53, "The selection box from the opening returns in 3D, snaps round an island, a plain panel types what it really is from the site's own content; the box widens to all three. [Boring Slide: select all]"],
  ["c2", "close", "paper", 53, 56, "The whole world recedes into a rectangle on the boring white page. Koo, with a caret. Hold. [Boring Slide: portal-out, questions]"],
];
export const shots = S.map(([id, seq, session, a, b, what]) => ({ id, seq, session, inBar: a, outBar: b, in: frameAt(a), out: frameAt(b), frames: frameAt(b) - frameAt(a), seconds: +((b - a) * BAR).toFixed(3), what }));
export const total = { frames: frameAt(56), seconds: +(56 * BAR).toFixed(3) };

if (import.meta.url === `file://${process.argv[1]}`) {
  for (const s of shots) console.log(`${s.id.padEnd(4)} ${s.session.padEnd(12)} f${String(s.in).padStart(4)}-${String(s.out).padStart(4)} (${String(s.frames).padStart(3)}f ${s.seconds}s)  ${s.what}`);
  console.log("total", total);
}
