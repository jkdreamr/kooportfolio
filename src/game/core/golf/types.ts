/**
 * Golf core types (PLAN_GOLF §3.3). Everything under core/golf is pure:
 * no React, three, store or DOM. Units are SI, 1 unit = 1 m. Each hole has
 * its own frame: tee at the origin, play runs toward −Z, +X is the right of
 * a golfer facing the hole. Bearings are radians from −Z toward +X.
 */
export type Vec2 = readonly [number, number];
export type CourseId = "stanford" | "korea";
export type Units = "yd" | "m";

/** Surfaces in `surfaceAt` priority order. */
export type Surface =
  | "cup"
  | "green"
  | "fringe"
  | "bunker"
  | "water"
  | "penalty"
  | "rock"
  | "path"
  | "tee"
  | "fairway"
  | "firstCut"
  | "rough"
  | "deep"
  | "ob";

export type SideKind = "ob" | "deep" | "water" | "cliff";

export type Ellipse = {
  readonly x: number;
  readonly z: number;
  readonly rx: number;
  readonly rz: number;
  /** Radians, counter-clockwise seen from above. */
  readonly rot?: number;
  /** Bunker bowl depth in metres. */
  readonly depth?: number;
  /** Raised face height on the green side (bunkers). */
  readonly lip?: number;
};
export type Polygon = {
  readonly pts: readonly Vec2[];
  /** Water surface height; defaults to the terrain around it minus 0.5. */
  readonly level?: number;
};
export type Polyline = { readonly pts: readonly Vec2[]; readonly w?: number };
export type Circle = { readonly x: number; readonly z: number; readonly r: number; readonly h?: number };

export type Shape =
  /** A round bump (h > 0) or hollow (h < 0), cosine profile. */
  | { readonly k: "mound"; readonly x: number; readonly z: number; readonly r: number; readonly h: number }
  /** A level change along the line: +h for stations past `s`, over width w. */
  | { readonly k: "step"; readonly s: number; readonly h: number; readonly w: number }
  /** A level change across the line between stations s0..s1: +h beyond the
   * lateral offset `d` (positive = right side), over width w. A terrace. */
  | {
      readonly k: "side";
      readonly s0: number;
      readonly s1: number;
      readonly d: number;
      readonly h: number;
      readonly w: number;
    };

/** A stone retaining wall: a vertical face along pts, `h` tall above the
 * lower ground. Physics bounces off it; the scene draws stones along it. */
export type Wall = { readonly pts: readonly Vec2[]; readonly h: number };

export type Species = "oak" | "eucalyptus" | "pine" | "maple";
export type TreeZone = {
  readonly pts: readonly Vec2[];
  readonly species: Species;
  /** Trees per 100 m². */
  readonly density: number;
  readonly seed: number;
};
export type Tree = {
  x: number;
  z: number;
  y: number;
  species: Species;
  trunkR: number;
  trunkH: number;
  /** Canopy ellipsoid centre height above y, horizontal and vertical radii. */
  cy: number;
  crx: number;
  cry: number;
  tint: number;
};

export type Tier = {
  /** Unit direction across the green (the step rises toward it). */
  readonly dir: Vec2;
  /** Offset of the step from the green centre along dir. */
  readonly at: number;
  readonly h: number;
  readonly w: number;
};
export type Green = Ellipse & {
  readonly fringe: number;
  /** Slope (rise per metre) along +x and +z. */
  readonly tilt: Vec2;
  readonly tiers: readonly Tier[];
  readonly mounds: readonly { readonly x: number; readonly z: number; readonly r: number; readonly h: number }[];
  /** Bowl depth (gathers the ball), metres at the rim. */
  readonly bowl?: number;
  /** A declared false front: drop of h metres over w metres at the front. */
  readonly falseFront?: { readonly h: number; readonly w: number };
};

export type Hole = {
  readonly id: string;
  readonly name: string;
  readonly par: 3 | 4 | 5;
  /** Length on the card, in the course's units. */
  readonly length: number;
  readonly tee: Vec2;
  readonly line: readonly Vec2[];
  readonly fairway: readonly number[];
  readonly firstCut: number;
  readonly bounds: number;
  readonly sides: { readonly left: SideKind; readonly right: SideKind };
  readonly base: { readonly seed: number; readonly amp: number; readonly rise: readonly number[] };
  readonly shapes: readonly Shape[];
  readonly walls: readonly Wall[];
  readonly bunkers: readonly Ellipse[];
  readonly water: readonly Polygon[];
  readonly penalty: readonly Polygon[];
  readonly paths: readonly Polyline[];
  readonly rocks: readonly Circle[];
  readonly trees: readonly TreeZone[];
  /** Single trees placed by hand (signature oaks). */
  readonly specimens?: readonly { readonly x: number; readonly z: number; readonly species: Species; readonly size: number }[];
  /** Species for the tree lines framing the hole beyond its bounds
   * (default: the first zone's). */
  readonly frame?: readonly Species[];
  readonly green: Green;
  readonly pins: readonly [Vec2, Vec2, Vec2];
  readonly obTee?: Vec2;
  /** Compass heading of play (radians), turns the round's wind per hole. */
  readonly bearing?: number;
  /** One line of design notes, shown on the tee card. */
  readonly note: string;
};

export type CourseTuning = {
  readonly units: Units;
  /** Fairway sliding friction and rolling decel (× g). */
  readonly fairwayMu: number;
  readonly fairwayE: number;
  /** Turf softness: Penner crater coefficient (degrees) on fairway. */
  readonly fairwayCrater: number;
  readonly greenStimp: number;
  readonly greenE: number;
  readonly greenCrater: number;
  /** Distance factor from rough. */
  readonly roughDistance: number;
  readonly obRule: "stroke" | "obTee";
  /** Wind speed range at 10 m, m/s, and direction spread per hole (rad). */
  readonly windRange: readonly [number, number];
  readonly windSpread: number;
  /** Base wind direction the round centres on (bearing the wind blows TOWARD). */
  readonly windFrom: number;
};

export type Course = {
  readonly id: CourseId;
  readonly name: string;
  readonly tuning: CourseTuning;
  readonly holes: readonly Hole[];
};

export type ClubId =
  | "D"
  | "3W"
  | "H"
  | "4i"
  | "5i"
  | "6i"
  | "7i"
  | "8i"
  | "9i"
  | "PW"
  | "GW"
  | "SW"
  | "LW"
  | "P";
export type ShotType = "full" | "punch" | "pitch" | "chip" | "flop" | "putt";

/** The lie under the ball. */
export type Lie = {
  surface: Surface;
  /** Slope along the aim (+ = uphill) and across it (+ = ball above feet). */
  up: number;
  side: number;
  /** Plugged in a bunker. */
  plugged?: boolean;
};

/** What the player chose and how they pressed. */
export type ShotInput = {
  club: ClubId;
  type: ShotType;
  /** −2 draw … +2 fade. */
  shape: number;
  /** Bearing in radians. */
  aim: number;
  /** 0..1.1 of the type's full power. */
  power: number;
  /** Contact offset in windows: 0 flush, − early, + late. */
  contact: number;
};

export type Launch = {
  speed: number;
  /** Vertical launch angle, radians. */
  angle: number;
  /** Horizontal bearing, radians. */
  dir: number;
  /** Backspin, rpm. */
  spin: number;
  /** Spin-axis tilt, radians: + curves right (fade/slice), − left. */
  tilt: number;
  /** A putt: starts rolling. */
  roll?: boolean;
  /** Mishit name, for the HUD ("Thin", "Fat", "Shank"). */
  mishit?: string;
};

export type Outcome = "rest" | "holed" | "water" | "penalty" | "ob";
export type ShotEventKind = "land" | "bounce" | "tree" | "trunk" | "wall" | "splash" | "cup" | "lip" | "stick" | "rest";
export type ShotEvent = { t: number; kind: ShotEventKind; x: number; y: number; z: number; surface: Surface };

export type ShotResult = {
  /** Playback samples (x, y, z) every SAMPLE_DT seconds; y is the ball's bottom. */
  path: Float32Array;
  events: ShotEvent[];
  rest: { x: number; y: number; z: number };
  surface: Surface;
  outcome: Outcome;
  /** Where it first touched down, and the carry from the start. */
  land: { x: number; y: number; z: number };
  carry: number;
  total: number;
  apex: number;
  /** Descent angle at first landing, radians. */
  landAngle: number;
  /** Last point before entering a penalty area or water (drop reference). */
  crossing: { x: number; z: number } | null;
  /** Last point inside bounds (OB reference). */
  duration: number;
  /** Seconds in the air before the first landing. */
  hang: number;
};
