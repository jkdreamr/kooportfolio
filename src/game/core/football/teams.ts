/**
 * The 32 teams, as plain text and colours only (PLAN_FOOTBALL2 §0.1): city,
 * name, a 2–3 letter abbreviation and three hexes picked by eye. No logos,
 * wordmarks, league marks or player names live anywhere in the game; if the
 * owner tightens this, this file is the one place to change.
 *
 * `tier` is which of the six difficulty rows (`RIVALS[tier]`) a team plays
 * at. It is a game ladder spread so every division has easy and hard teams,
 * not a claim about any real team. Pure data, football chunk only.
 */
export type NflTeam = {
  id: string;
  city: string;
  name: string;
  abbr: string;
  tier: 0 | 1 | 2 | 3 | 4 | 5;
  division: string;
  /** Jersey. */
  primary: string;
  /** Helmet and pants. */
  secondary: string;
  /** Stripe and numbers. */
  trim: string;
};

const t = (id: string, city: string, name: string, abbr: string, tier: NflTeam["tier"], division: string, primary: string, secondary: string, trim: string): NflTeam => ({ id, city, name, abbr, tier, division, primary, secondary, trim });

export const HOME: NflTeam = t("sf", "San Francisco", "49ers", "SF", 0, "NFC West", "#aa0000", "#b3995d", "#ffffff");

export const DIVISIONS = ["NFC West", "NFC East", "NFC North", "NFC South", "AFC East", "AFC North", "AFC South", "AFC West"] as const;

export const OPPONENTS: readonly NflTeam[] = [
  t("ari", "Arizona", "Cardinals", "ARI", 0, "NFC West", "#97233f", "#f2f2f2", "#ffb612"),
  t("lar", "Los Angeles", "Rams", "LAR", 1, "NFC West", "#003594", "#0d2a6e", "#ffd100"),
  t("sea", "Seattle", "Seahawks", "SEA", 2, "NFC West", "#002244", "#a5acaf", "#69be28"),
  t("dal", "Dallas", "Cowboys", "DAL", 3, "NFC East", "#041e42", "#b0b7bc", "#ffffff"),
  t("nyg", "New York", "Giants", "NYG", 0, "NFC East", "#0b2265", "#0b2265", "#a71930"),
  t("phi", "Philadelphia", "Eagles", "PHI", 5, "NFC East", "#004c54", "#004c54", "#a5acaf"),
  t("was", "Washington", "Commanders", "WAS", 2, "NFC East", "#5a1414", "#5a1414", "#ffb612"),
  t("chi", "Chicago", "Bears", "CHI", 1, "NFC North", "#0b162a", "#0b162a", "#c83803"),
  t("det", "Detroit", "Lions", "DET", 5, "NFC North", "#0076b6", "#b0b7bc", "#ffffff"),
  t("gb", "Green Bay", "Packers", "GB", 3, "NFC North", "#203731", "#ffb612", "#ffffff"),
  t("min", "Minnesota", "Vikings", "MIN", 4, "NFC North", "#4f2683", "#4f2683", "#ffc62f"),
  t("atl", "Atlanta", "Falcons", "ATL", 2, "NFC South", "#a71930", "#101820", "#ffffff"),
  t("car", "Carolina", "Panthers", "CAR", 0, "NFC South", "#0085ca", "#a5acaf", "#101820"),
  t("no", "New Orleans", "Saints", "NO", 1, "NFC South", "#101820", "#d3bc8d", "#d3bc8d"),
  t("tb", "Tampa Bay", "Buccaneers", "TB", 4, "NFC South", "#d50a0a", "#34302b", "#ff7900"),
  t("buf", "Buffalo", "Bills", "BUF", 5, "AFC East", "#00338d", "#f2f2f2", "#c60c30"),
  t("mia", "Miami", "Dolphins", "MIA", 3, "AFC East", "#008e97", "#f2f2f2", "#fc4c02"),
  t("ne", "New England", "Patriots", "NE", 3, "AFC East", "#002244", "#b0b7bc", "#c60c30"),
  t("nyj", "New York", "Jets", "NYJ", 0, "AFC East", "#125740", "#125740", "#ffffff"),
  t("bal", "Baltimore", "Ravens", "BAL", 5, "AFC North", "#241773", "#101820", "#9e7c0c"),
  t("cin", "Cincinnati", "Bengals", "CIN", 3, "AFC North", "#fb4f14", "#101820", "#ffffff"),
  t("cle", "Cleveland", "Browns", "CLE", 0, "AFC North", "#311d00", "#ff3c00", "#ffffff"),
  t("pit", "Pittsburgh", "Steelers", "PIT", 4, "AFC North", "#101820", "#101820", "#ffb612"),
  t("hou", "Houston", "Texans", "HOU", 4, "AFC South", "#03202f", "#03202f", "#a71930"),
  t("ind", "Indianapolis", "Colts", "IND", 2, "AFC South", "#002c5f", "#f2f2f2", "#ffffff"),
  t("jax", "Jacksonville", "Jaguars", "JAX", 1, "AFC South", "#006778", "#101820", "#d7a22a"),
  t("ten", "Tennessee", "Titans", "TEN", 0, "AFC South", "#4b92db", "#0c2340", "#c8102e"),
  t("den", "Denver", "Broncos", "DEN", 1, "AFC West", "#fb4f14", "#002244", "#ffffff"),
  t("kc", "Kansas City", "Chiefs", "KC", 5, "AFC West", "#e31837", "#e31837", "#ffb81c"),
  t("lv", "Las Vegas", "Raiders", "LV", 4, "AFC West", "#101820", "#a5acaf", "#ffffff"),
  t("lac", "Los Angeles", "Chargers", "LAC", 2, "AFC West", "#0080c6", "#f2f2f2", "#ffc20e"),
];

export const teamById = (id: string | undefined): NflTeam => OPPONENTS.find((o) => o.id === id) ?? (id === HOME.id ? HOME : OPPONENTS[2]);
/** The three division rivals in base-tier order (Arizona, LA Rams, Seattle). */
export const DIVISION_RIVALS = OPPONENTS.filter((o) => o.division === HOME.division);

/* ------------------------------------------------------------- colour */
const hex = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const toHex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
/** `h` scaled toward black by `f` (0..1). */
export const shade = (h: string, f: number) => {
  const [r, g, b] = hex(h);
  return toHex(r * (1 - f), g * (1 - f), b * (1 - f));
};
/** sRGB hex → CIE Lab (D65). */
export function lab(h: string): [number, number, number] {
  const lin = (c: number) => {
    c /= 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = hex(h).map(lin);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047,
    y = 0.2126 * r + 0.7152 * g + 0.0722 * b,
    z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
}
/** CIE76 colour difference. */
export function deltaE(a: string, b: string): number {
  const p = lab(a),
    q = lab(b);
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}
/** Mid turf green: a jersey too close to it reads poorly on the field. */
export const TURF = "#4a8842";
export const CLASH_DE = 40;
const AWAY_WHITE = "#f4f1e8";

export type Kit = { jersey: string; jerseyShade: string; helmet: string; helmetShade: string; stripe: string; pants: string; pantsShade: string; number: string; white: boolean };

const light = (h: string) => lab(h)[0] > 62;
/**
 * What a team wears. The 49ers are always in red. An opponent wears its
 * primary unless it is within CLASH_DE (CIE76) of the 49ers' red, which catches
 * the cardinal, scarlet and orange teams, or within 20 of the turf:
 * then it wears white with its own helmet and trim.
 */
export function kitFor(team: NflTeam): Kit {
  const home = team.id === HOME.id;
  const white = !home && (deltaE(team.primary, HOME.primary) < CLASH_DE || deltaE(team.primary, TURF) < 20);
  const jersey = white ? AWAY_WHITE : team.primary;
  const helmet = team.secondary;
  const pants = home ? team.secondary : white ? team.primary : light(team.secondary) ? team.secondary : "#dcdcd6";
  let number = white ? team.primary : team.trim;
  if (deltaE(number, jersey) < 30) number = light(jersey) ? "#10283e" : "#ffffff";
  let stripe = team.trim;
  if (deltaE(stripe, helmet) < 25) stripe = light(helmet) ? team.primary : "#ffffff";
  return { jersey, jerseyShade: shade(jersey, white ? 0.18 : 0.3), helmet, helmetShade: shade(helmet, 0.3), stripe, pants, pantsShade: shade(pants, 0.22), number, white };
}

/* ------------------------------------------------------------ schedule */
/** One opponent per tier for season `seasonNo` (0-based): weeks 1–2 are two
 * of the three division rivals (rotating each season), weeks 3–6 are drawn
 * from the rest of the league at tiers 2–5 with a seeded draw. */
export function scheduleFor(seasonNo: number): NflTeam[] {
  const n = Math.max(0, Math.floor(seasonNo));
  const div = [0, 1, 2].map((i) => DIVISION_RIVALS[(i + n) % 3]);
  let seed = (0x49e75 ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0;
  const next = () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let x = seed;
    x = Math.imul(x ^ (x >>> 15), x | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const out = [div[0], div[1]];
  for (let tier = 2; tier <= 5; tier++) {
    const pool = OPPONENTS.filter((o) => o.tier === tier && o.division !== HOME.division);
    out.push(pool[Math.floor(next() * pool.length)]);
  }
  return out;
}
