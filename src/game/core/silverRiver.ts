/**
 * The Silver River's set: everything the ferry sails past once it has left
 * the map (core/hanRiver.ts has the route). A night Seoul on cloud banks,
 * three bridges across the ribbon, a field of lanterns and the magpie bridge
 * of Chilseok (오작교). Pure, seeded layout (tests/silverRiver.test.ts);
 * world/korea/SilverRiver.tsx draws it.
 */
import { CRUISE_DRIFT, CRUISE_SECONDS, FERRY_WIDTH, MOUTH, RIBBON_HALF, RIBBON_SPAN, RIVER_Y, cruisePoint, type Placed } from "./hanRiver";

export type SetTier = "high" | "medium" | "low";
type V3 = [number, number, number];
/** An upright box or cylinder: centre, size, turn about y. */
export type SetBlock = { p: V3; s: V3; ry: number; c: string };
/** A square bar from `a` to `b`, `w` thick. */
export type SetBeam = { a: V3; b: V3; w: number; c: string };
/** A lit window wall on a tower face. */
export type SetPane = { p: V3; w: number; h: number; ry: number; c: string };
/** A soft light (additive dot): `blink` > 0 twinkles at that rate; `s` ties
 * it to the ribbon at that path fraction (shown while the ribbon is);
 * `h` stretches it tall (a light's streak on the water). */
export type SetGlow = { p: V3; size: number; c: string; blink: number; s?: number; h?: number };
export type SetCloud = { p: V3; size: number; c: string };
export type SetSpan = { s: number; x: number; z: number; heading: number; kind: "fountain" | "stayed" | "arch" };
export type SetLotus = { s: number; x: number; z: number; c: string };
export type SetSkyLantern = { x: number; z: number; rise: number; phase: number; size: number };
export type SetMagpie = { slot: V3; from: V3; delay: number; turn: number };
export type SetBurst = { p: V3; c: string; at: number };
export type SilverSet = {
  blocks: SetBlock[];
  beams: SetBeam[];
  columns: SetBlock[];
  panes: SetPane[];
  glows: SetGlow[];
  clouds: SetCloud[];
  spans: SetSpan[];
  lotus: SetLotus[];
  sky: SetSkyLantern[];
  magpies: SetMagpie[];
  /** The magpie bridge: its foot on the ribbon's centre line and the star lovers' banks. */
  arch: { x: number; z: number; heading: number; half: number; rise: number };
  bursts: SetBurst[];
};

/** Bridges cross at these path fractions; their decks clear the mast (1.8). */
export const SPAN_AT = [0.26, 0.36, 0.46] as const;
export const DECK_Y = 3;
/** Their piers stand in the ribbon's edges, just outside the water the
 * rider can steer over: centre line to pier centre. */
export const PIER_OUT = CRUISE_DRIFT + FERRY_WIDTH / 2 + 0.95;
/** The magpie bridge's crown: passing under it earns the stamp. */
export const ARCH_AT = 0.81;
export const LANTERN_SPAN = [0.535, 0.725] as const;

function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const place: Placed = { x: 0, z: 0, heading: 0 };
/** The route as points, for keep-clear tests. */
const ROUTE: [number, number][] = [];
for (let i = 0; i <= 240; i++) {
  cruisePoint(i / 240, place);
  ROUTE.push([place.x, place.z]);
}
/** Distance from (x, z) to the route's centre line. */
export function routeGap(x: number, z: number) {
  let best = Infinity;
  for (const [px, pz] of ROUTE) best = Math.min(best, Math.hypot(x - px, z - pz));
  return best;
}
/** A point `side` metres to starboard and `along` metres ahead of the route at `s`. */
function off(s: number, side: number, along = 0): { x: number; z: number; heading: number } {
  cruisePoint(s, place);
  const sin = Math.sin(place.heading),
    cos = Math.cos(place.heading);
  return { x: place.x - cos * side + sin * along, z: place.z + sin * side + cos * along, heading: place.heading };
}

/** Cloud-bank districts: centre, radii, towers (high tier), tallest tower.
 * Towers are at the ferry's scale (a 5.6 m boat passing a city), set back
 * from the water. */
const DISTRICTS = [
  // Yeouido, the island in the loop.
  { x: 142, z: 27, rx: 19, rz: 13, n: 52, tall: 24 },
  { x: 118, z: 31, rx: 6, rz: 7, n: 8, tall: 11 },
  // The far banks.
  { x: 199, z: 26, rx: 10, rz: 20, n: 36, tall: 26 },
  { x: 189, z: 60, rx: 10, rz: 9, n: 16, tall: 20 },
  { x: 191, z: -15, rx: 11, rz: 9, n: 10, tall: 13 },
  { x: 152, z: -29, rx: 21, rz: 8, n: 30, tall: 16 },
  { x: 115, z: -19, rx: 10, rz: 7, n: 12, tall: 12 },
] as const;
/** Height and plan of the district towers against the old diorama scale. */
const TOWER_PLAN = 1.6;
const BODIES = ["#2b3442", "#323d4c", "#3b4453", "#283040", "#46505e"];
// Warm, from the island's lamp palette, with a few cool offices.
const WINDOWS = ["#ffd58a", "#ffc46b", "#ffe2a8", "#ffb45c", "#ffd9a0", "#dfe9ff"];
const NIGHT_CLOUD = ["#5d6c92", "#6b7aa0", "#7a7f9c", "#525f84"];
const LOTUS = ["#ff9fb6", "#ffc75e", "#fff1d6", "#ff8c7a"];
const FIREWORK = ["#ffd36b", "#ff7a8a", "#8fd4ff", "#c9a3ff", "#9df0b4"];

export function silverRiverSet(tier: SetTier = "high"): SilverSet {
  const rand = random(20260707);
  const share = tier === "high" ? 1 : 0.5;
  const set: SilverSet = {
    blocks: [],
    beams: [],
    columns: [],
    panes: [],
    glows: [],
    clouds: [],
    spans: [],
    lotus: [],
    sky: [],
    magpies: [],
    arch: { x: 0, z: 0, heading: 0, half: 6.6, rise: 6.4 },
    bursts: [],
  };
  const { blocks, beams, columns, panes, glows, clouds } = set;
  const pick = <T>(list: readonly T[]) => list[Math.floor(rand() * list.length)];
  const tower = (x: number, z: number, w: number, d: number, h: number, c = pick(BODIES), lit = pick(WINDOWS), dark = false) => {
    const y = RIVER_Y + h / 2;
    blocks.push({ p: [x, y, z], s: [w, h, d], ry: 0, c });
    // A podium at the foot and a stepped crown, as the island builds.
    blocks.push({ p: [x, RIVER_Y + 0.6, z], s: [w * 1.22, 1.2, d * 1.22], ry: 0, c: "#1f2733" });
    blocks.push({ p: [x, RIVER_Y + h + 0.3, z], s: [w * 0.78, 0.6, d * 0.78], ry: 0, c });
    if (dark) return;
    // Lit window walls on all four faces (the camera circles the city).
    panes.push({ p: [x, y, z + d / 2 + 0.03], w: w * 0.84, h: h * 0.9, ry: 0, c: lit });
    panes.push({ p: [x, y, z - d / 2 - 0.03], w: w * 0.84, h: h * 0.9, ry: Math.PI, c: lit });
    panes.push({ p: [x + w / 2 + 0.03, y, z], w: d * 0.84, h: h * 0.9, ry: Math.PI / 2, c: lit });
    panes.push({ p: [x - w / 2 - 0.03, y, z], w: d * 0.84, h: h * 0.9, ry: -Math.PI / 2, c: lit });
  };
  const bank = (x: number, z: number, rx: number, rz: number) => {
    // A dark shelf under the streets, ringed with moonlit cloud.
    columns.push({ p: [x, RIVER_Y - 0.5, z], s: [rx * 1.04, 1.1, rz * 1.04], ry: 0, c: "#1c2531" });
    const puffs = Math.max(5, Math.round((rx + rz) * 0.42));
    for (let k = 0; k < puffs; k++) {
      const a = (k / puffs) * Math.PI * 2 + rand() * 0.5;
      clouds.push({
        p: [x + Math.cos(a) * rx * 1.02, RIVER_Y - 1.1 - rand() * 0.9, z + Math.sin(a) * rz * 1.02],
        size: 11 + rand() * 9 + (rx + rz) * 0.25,
        c: pick(NIGHT_CLOUD),
      });
    }
  };

  // --- Night Seoul on cloud banks -----------------------------------------
  for (const d of DISTRICTS) {
    bank(d.x, d.z, d.rx, d.rz);
    const placed: [number, number, number][] = [];
    const want = Math.round(d.n * (tier === "high" ? 1 : 0.36));
    for (let tries = 0; placed.length < want && tries < want * 60; tries++) {
      const a = rand() * Math.PI * 2,
        r = Math.sqrt(rand()) * 0.92;
      const x = d.x + Math.cos(a) * d.rx * r,
        z = d.z + Math.sin(a) * d.rz * r;
      const slab = rand() < 0.22;
      const w = (slab ? 2.8 + rand() * 1.3 : 1.1 + rand() * 1.2) * TOWER_PLAN,
        dep = (slab ? 1 + rand() * 0.3 : 1.1 + rand() * 1.2) * TOWER_PLAN;
      const reach = Math.max(w, dep) * 0.61 + 0.18;
      if (placed.some(([px, pz, pr]) => Math.hypot(px - x, pz - z) < pr + reach)) continue;
      if (routeGap(x, z) < RIBBON_HALF + 9 + reach) continue;
      placed.push([x, z, reach]);
      // Taller toward the middle of each district; one in ten dark.
      const h = (slab ? 0.45 : 0.3 + rand() * 0.7) * d.tall * (1.15 - r * 0.7) + 2;
      tower(x, z, w, dep, h, pick(BODIES), pick(WINDOWS), rand() < 0.1);
      if (h > d.tall * 0.72 && rand() < 0.6)
        glows.push({ p: [x, RIVER_Y + h + 0.35, z], size: 0.7, c: "#ff5a4f", blink: 0.6 + rand() * 0.5 });
    }
  }
  // 63 Building: the gold tower on Yeouido's river front.
  tower(152, 39, 3.6, 3, 30, "#8f6a2c", "#ffd98a");
  blocks.push({ p: [152, RIVER_Y + 31.2, 39], s: [2.6, 1.6, 2.2], ry: 0, c: "#a47a33" });
  // A needle tower on the far bank: tapering tiers and a spire.
  {
    const x = 201,
      z = 5;
    bank(x, z, 5, 5);
    let y = RIVER_Y;
    for (const [w, h] of [
      [5, 16],
      [4.3, 14],
      [3.5, 12],
      [2.5, 9],
      [1.5, 6],
    ]) {
      blocks.push({ p: [x, y + h / 2, z], s: [w, h, w], ry: Math.PI / 4, c: "#2a3646" });
      for (const k of [0, 1, 2, 3]) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        panes.push({
          p: [x + Math.sin(a) * (w / 2 + 0.03), y + h / 2, z + Math.cos(a) * (w / 2 + 0.03)],
          w: w * 0.82,
          h: h * 0.94,
          ry: a,
          c: "#cfe0ff",
        });
      }
      y += h;
    }
    columns.push({ p: [x, y + 2, z], s: [0.14, 4, 0.14], ry: 0, c: "#c9d2dc" });
    glows.push({ p: [x, y + 4.2, z], size: 1.6, c: "#ffffff", blink: 0.5 });
  }
  // Namsan and its tower: a wooded hill, a shaft, a deck and a mast.
  {
    const x = 187,
      z = -14,
      y = RIVER_Y;
    for (const [r, h, at] of [
      [8.5, 2.4, 1.2],
      [6.2, 2.2, 3.2],
      [3.8, 2, 5],
    ])
      columns.push({ p: [x, y + at, z], s: [r, h, r * 0.86], ry: 0, c: at > 4 ? "#2b4638" : "#24392f" });
    columns.push({ p: [x, y + 10.5, z], s: [0.42, 9, 0.42], ry: 0, c: "#c5ccd3" });
    columns.push({ p: [x, y + 15.4, z], s: [1.15, 1.1, 1.15], ry: 0, c: "#dfe4e8" });
    columns.push({ p: [x, y + 18.4, z], s: [0.1, 5, 0.1], ry: 0, c: "#d9584c" });
    glows.push({ p: [x, y + 15.4, z], size: 3.2, c: "#7fd1ff", blink: 0 });
    glows.push({ p: [x, y + 21, z], size: 0.9, c: "#ff5a4f", blink: 0.8 });
  }

  // --- Three bridges across the ribbon ------------------------------------
  const KINDS = ["fountain", "stayed", "arch"] as const;
  SPAN_AT.forEach((s, i) => {
    const mid = off(s, 0);
    const kind = KINDS[i];
    set.spans.push({ s, x: mid.x, z: mid.z, heading: mid.heading, kind });
    const half = 15;
    const at = (side: number, y: number, along = 0): V3 => {
      const q = off(s, side, along);
      return [q.x, y, q.z];
    };
    const steel = kind === "arch" ? "#4f8088" : kind === "stayed" ? "#c9d1d8" : "#9aa39a";
    // Deck, kerbs and a pier each side of the water.
    blocks.push({ p: [mid.x, DECK_Y + 0.15, mid.z], s: [half * 2, 0.3, 2.5], ry: mid.heading, c: steel });
    for (const along of [-1.1, 1.1]) {
      beams.push({ a: at(-half, DECK_Y + 0.25, along), b: at(half, DECK_Y + 0.25, along), w: 0.34, c: steel });
      beams.push({ a: at(-half, DECK_Y + 0.62, along * 1.12), b: at(half, DECK_Y + 0.62, along * 1.12), w: 0.07, c: "#d5dbd2" });
    }
    beams.push({ a: at(-half, DECK_Y + 0.42), b: at(half, DECK_Y + 0.42), w: 0.05, c: "#3c4650" });
    for (const side of [-1, 1]) {
      const [x, , z] = at(side * (PIER_OUT), 0);
      blocks.push({ p: [x, (RIVER_Y + DECK_Y) / 2 - 0.2, z], s: [1.1, DECK_Y - RIVER_Y + 0.4, 2.4], ry: mid.heading, c: "#7f8a86" });
      const [ex, , ez] = at(side * (half + 1), 0);
      clouds.push({ p: [ex, RIVER_Y - 0.6, ez], size: 15, c: pick(NIGHT_CLOUD) });
      clouds.push({ p: [x, RIVER_Y - 1.3, z], size: 7, c: pick(NIGHT_CLOUD) });
    }
    if (kind === "arch") {
      // Two steel arches over the deck, tied down by hangers.
      for (const along of [-1.1, 1.1]) {
        let last: V3 | null = null;
        for (let k = 0; k <= 12; k++) {
          const side = -11 + (22 * k) / 12;
          const point = at(side, DECK_Y + 0.3 + 4.6 * (1 - (side / 11) ** 2), along);
          if (last) beams.push({ a: last, b: point, w: 0.22, c: "#5d98a0" });
          if (k > 0 && k < 12) beams.push({ a: at(side, DECK_Y + 0.4, along), b: point, w: 0.06, c: "#8fb5ba" });
          last = point;
        }
      }
    } else if (kind === "stayed") {
      // A pylon each side of the water, cables fanning to the deck.
      for (const side of [-1, 1]) {
        const foot = side * (PIER_OUT);
        for (const along of [-1.25, 1.25]) {
          beams.push({ a: at(foot, DECK_Y, along), b: at(foot, DECK_Y + 9.5, along * 0.25), w: 0.34, c: "#e1e6ea" });
          for (let k = 1; k <= 5; k++)
            for (const dir of [-1, 1])
              beams.push({
                a: at(foot, DECK_Y + 9.2 - k * 0.5, along * 0.3),
                b: at(Math.max(-half, Math.min(half, foot + dir * k * 1.6)), DECK_Y + 0.5, along),
                w: 0.035,
                c: "#f1f3f5",
              });
        }
        glows.push({ p: at(foot, DECK_Y + 9.9), size: 0.8, c: "#ff5a4f", blink: 0.7 });
      }
    }
    // Lamps along the deck, the two over the water streaked on it.
    for (let k = -3; k <= 3; k++) {
      if (!k) continue;
      glows.push({ p: at(k * 4.4, DECK_Y + 1.5, 1.1), size: 0.75, c: "#ffe1a6", blink: 0 });
      if (Math.abs(k) === 1) glows.push({ p: at(k * 4.4, RIVER_Y + 0.05, 2.2), size: 0.5, h: 4, c: "#8a7350", blink: 0.4, s });
      beams.push({ a: at(k * 4.4, DECK_Y + 0.4, 1.1), b: at(k * 4.4, DECK_Y + 1.5, 1.1), w: 0.05, c: "#56616b" });
    }
  });

  // --- The water gate's lanterns and the river of stars -------------------
  for (const side of [-1, 1])
    for (let k = 0; k < 5; k++)
      glows.push({ p: [MOUTH.gate + side * 0.5, 3.2, 38.9 + k * 1.05], size: 0.85, c: k % 2 ? "#ff7a5c" : "#ffd27a", blink: 0 });
  // Moonlight down the middle: a glitter path of tall, twinkling streaks.
  const glitter = tier === "high" ? 60 : tier === "medium" ? 30 : 12;
  for (let k = 0; k < glitter; k++) {
    const s = RIBBON_SPAN[0] + 0.02 + ((k + rand()) / glitter) * (RIBBON_SPAN[1] - RIBBON_SPAN[0] - 0.04);
    const q = off(s, (rand() * 2 - 1) * 0.9);
    glows.push({ p: [q.x, RIVER_Y + 0.05, q.z], size: 0.42 + rand() * 0.3, h: 2.6, c: rand() < 0.5 ? "#c9dcff" : "#eef3ff", blink: 0.9 + rand() * 1.8, s });
  }
  const sparkles = Math.round(70 * share);
  for (let k = 0; k < sparkles; k++) {
    const s = RIBBON_SPAN[0] + 0.01 + rand() * (RIBBON_SPAN[1] - RIBBON_SPAN[0] - 0.02);
    const q = off(s, (rand() * 2 - 1) * (RIBBON_HALF - 0.4));
    glows.push({ p: [q.x, RIVER_Y + 0.06, q.z], size: 0.22 + rand() * 0.4, c: rand() < 0.3 ? "#bfe0ff" : "#ffffff", blink: 0.5 + rand() * 1.6, s });
  }
  // Bright stars low over the horizon, all round the loop.
  for (let k = 0; k < 70; k++) {
    const a = rand() * Math.PI * 2,
      r = 260 + rand() * 80;
    glows.push({
      p: [140 + Math.cos(a) * r, 6 + rand() * rand() * 120, 25 + Math.sin(a) * r],
      size: 2 + rand() * 3.2,
      c: pick(["#ffffff", "#dbe8ff", "#fff0cf"]),
      blink: 0.3 + rand() * 0.9,
    });
  }

  // --- Lanterns ------------------------------------------------------------
  const lotus = Math.round(140 * share);
  for (let k = 0; k < lotus; k++) {
    const s = LANTERN_SPAN[0] + ((k + rand()) / lotus) * (LANTERN_SPAN[1] - LANTERN_SPAN[0]);
    const q = off(s, (rand() * 2 - 1) * (RIBBON_HALF - 0.5));
    set.lotus.push({ s, x: q.x, z: q.z, c: pick(LOTUS) });
  }
  const sky = Math.round(60 * share);
  for (let k = 0; k < sky; k++) {
    const s = LANTERN_SPAN[0] - 0.03 + rand() * (LANTERN_SPAN[1] - LANTERN_SPAN[0] + 0.06);
    const side = (rand() < 0.5 ? -1 : 1) * (RIBBON_HALF + 1.5 + rand() * 20);
    const q = off(s, side);
    set.sky.push({ x: q.x, z: q.z, rise: 0.35 + rand() * 0.5, phase: rand(), size: 0.8 + rand() * 0.6 });
  }

  // --- The magpie bridge ---------------------------------------------------
  {
    const mid = off(ARCH_AT, 0);
    const { half, rise } = set.arch;
    Object.assign(set.arch, { x: mid.x, z: mid.z, heading: mid.heading });
    const count = Math.round(220 * share);
    const rows = 3,
      per = Math.ceil(count / rows);
    for (let k = 0; k < count; k++) {
      const row = k % rows,
        i = Math.floor(k / rows);
      const side = -half + ((i + 0.5 + (rand() - 0.5) * 0.4) / per) * half * 2;
      const q = off(ARCH_AT, side, (row - 1) * 0.42 + (rand() - 0.5) * 0.12);
      const a = rand() * Math.PI * 2,
        r = 16 + rand() * 26;
      set.magpies.push({
        slot: [q.x, RIVER_Y + 0.5 + rise * (1 - (side / half) ** 2) + (rand() - 0.5) * 0.14, q.z],
        from: [mid.x + Math.cos(a) * r, RIVER_Y + 4 + rand() * 14, mid.z + Math.sin(a) * r],
        // Birds reach the feet first, the crown last.
        delay: (1 - Math.abs(side) / half) * 0.55 + rand() * 0.2,
        turn: rand() * Math.PI * 2,
      });
    }
    for (const side of [-1, 1]) {
      const q = off(ARCH_AT, side * (half + 1.5));
      clouds.push({ p: [q.x, RIVER_Y - 0.9, q.z], size: 12, c: pick(NIGHT_CLOUD) });
    }
  }

  // --- Fireworks over the island on the way home ---------------------------
  const bursts: [number, number, number][] = [
    [58, 17, 30],
    [44, 21, 45],
    [64, 14, 50],
    [36, 18, 24],
    [52, 23, 38],
  ];
  bursts.slice(0, tier === "low" ? 2 : 5).forEach((p, i) =>
    set.bursts.push({ p, c: FIREWORK[i], at: CRUISE_SECONDS - 14.5 + i * 2.6 }),
  );
  return set;
}
