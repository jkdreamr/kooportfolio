/**
 * Our own side-view pixel players, as palette-indexed strings: one character
 * per pixel, '.' clear. 16×20, facing right (the atlas mirrors them for the
 * defence and turns two of them flat for dives and downs). Helmets are a
 * plain colour with one stripe: no decals, nothing traced from any game.
 *   K ink outline · H/h helmet and shade · T stripe · F facemask
 *   S skin · J/j jersey and shade · W number · P/p pants and shade · B shoes
 */
export const SPRITE_W = 16;
export const SPRITE_H = 20;
/** Atlas cell (frames turned flat are 20 wide). */
export const CELL = 20;

const HEAD = [
  "....KKKKK.......",
  "..KKHTTTHKK.....",
  ".KHHHTTTHHHK....",
  "KHHHHHHHHHHHK...",
  "KHHHHHhHHHHHK...",
  "KhHHHHHHHKSSKFK.",
  "KhhHHHHHKSSSFFK.",
  ".KhhhhhhKKSFFK..",
];
const TORSO = [
  "..KKJJJJJJJK....",
  ".KJJJJJJJJJJK...",
  ".KJWjWJJJJJJK...",
  ".KJWWWJJJJJJK...",
  ".KJjjWJJJJJJK...",
  "..KjjjjjjjjK....",
];
const LEGS: Record<string, string[]> = {
  stand: [
    "...KPPPPPPPK....",
    "...KPPPPPPPK....",
    "...KPPpKPPPK....",
    "...KJJK.KJJK....",
    "..KBBBK.KBBBBK..",
    "..KKKK..KKKKK...",
  ],
  stride: [
    "...KPPPPPPPK....",
    "..KPPPPKPPPPK...",
    ".KPPpK..KPPPPK..",
    "KJJK.....KJJK...",
    "KBBK.....KBBBBK.",
    "KKK......KKKKK..",
  ],
  stride2: [
    "...KPPPPPPPK....",
    "..KppPPKPPPPK...",
    ".KpppK..KPPpPK..",
    "KJJK.....KjjK...",
    "KBBK.....KBBBBK.",
    "KKK......KKKKK..",
  ],
  pass: [
    "...KPPPPPPPK....",
    "...KPPPPPPPPK...",
    "....KPPK.KPPPK..",
    "....KJJK..KJJK..",
    "...KBBBBK.KBBK..",
    "...KKKKK..KKK...",
  ],
  pass2: [
    "...KPPPPPPPK....",
    "...KPPppPPPPK...",
    "....KPPK.KpPPK..",
    "....KJJK..KjjK..",
    "...KBBBBK.KBBK..",
    "...KKKKK..KKK...",
  ],
  wide: [
    "...KPPPPPPPK....",
    "..KPPPKKKPPPK...",
    ".KPPK....KPPK...",
    "KJJK......KJJK..",
    "KBBBK.....KBBBK.",
    "KKKK......KKKK..",
  ],
  crouch: [
    "..KPPPPPPPPK....",
    ".KPPPPpKPPPPK...",
    ".KPpK...KPPK....",
    ".KJJK...KJJK....",
    "KBBBK..KBBBBK...",
    "KKKK...KKKKK....",
  ],
};

const put = (rows: string[], x: number, y: number, c: string) => {
  if (y < 0 || y >= rows.length || x < 0 || x >= rows[y].length) return;
  rows[y] = rows[y].slice(0, x) + c + rows[y].slice(x + 1);
};
/** A line of pixels with an ink rim on the pixels around it that are still clear. */
function limb(rows: string[], pts: readonly (readonly [number, number, string])[]) {
  for (const [x, y] of pts)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ])
      if (rows[y + dy]?.[x + dx] === ".") put(rows, x + dx, y + dy, "K");
  for (const [x, y, c] of pts) put(rows, x, y, c);
}
/** Shift rows [a, b) by dx (lean). */
function lean(rows: string[], a: number, b: number, dx: number) {
  for (let r = a; r < b; r++) rows[r] = dx > 0 ? ".".repeat(dx) + rows[r].slice(0, rows[r].length - dx) : rows[r].slice(-dx) + ".".repeat(-dx);
}

const ARMS = {
  /** Hanging at the side, hand forward of the hip. */
  down: [
    [8, 9, "j"],
    [9, 10, "j"],
    [9, 11, "j"],
    [10, 12, "S"],
    [10, 13, "S"],
  ],
  forward: [
    [8, 9, "j"],
    [9, 10, "j"],
    [10, 10, "j"],
    [11, 10, "j"],
    [12, 9, "S"],
    [13, 9, "S"],
  ],
  back: [
    [6, 9, "j"],
    [5, 10, "j"],
    [4, 11, "j"],
    [3, 12, "j"],
    [2, 13, "S"],
    [1, 13, "S"],
  ],
  /** Cocked behind the helmet, ball up (throw 0). */
  cocked: [
    [4, 9, "j"],
    [3, 9, "j"],
    [2, 8, "j"],
    [1, 7, "S"],
    [1, 6, "S"],
  ],
  /** Follow-through, high and forward (throw 1). */
  release: [
    [9, 9, "j"],
    [10, 8, "j"],
    [11, 8, "j"],
    [12, 7, "j"],
    [13, 6, "S"],
    [14, 5, "S"],
  ],
  /** Hands up and out front (catch). */
  reach: [
    [9, 9, "j"],
    [10, 8, "j"],
    [11, 7, "j"],
    [12, 6, "j"],
    [13, 5, "S"],
    [14, 4, "S"],
    [13, 4, "S"],
  ],
  /** Arms out for a tackle. */
  wrap: [
    [9, 9, "j"],
    [10, 9, "j"],
    [11, 9, "j"],
    [12, 9, "j"],
    [13, 9, "S"],
    [14, 9, "S"],
    [14, 10, "S"],
  ],
} as const;

/** Frame names; the atlas packs every frame for both facings. */
export const FRAMES = ["idle0", "idle1", "run0", "run1", "run2", "run3", "back0", "back1", "throw0", "throw1", "catch", "juke", "dive", "down", "tackle", "cheer0", "cheer1"] as const;
export type FrameName = (typeof FRAMES)[number];
/** Frames drawn flat (turned 90°): 20 wide, 16 tall. */
export const FLAT: ReadonlySet<FrameName> = new Set<FrameName>(["dive", "down"]);

/** Jersey numbers (3×3 on the side of the shirt): 4, 7, 1, 11, 0; picked per roster slot. */
const NUMBERS = [
  ["WjW", "WWW", "jjW"],
  ["WWW", "jjW", "jjW"],
  ["jWj", "jWj", "jWj"],
  ["WjW", "WjW", "WjW"],
  ["WWW", "WjW", "WWW"],
];
let jersey = 0;
function body(legs: keyof typeof LEGS, arm?: keyof typeof ARMS): string[] {
  const rows = [...HEAD, ...TORSO, ...LEGS[legs]];
  const num = NUMBERS[jersey % NUMBERS.length];
  for (let r = 0; r < 3; r++) rows[10 + r] = rows[10 + r].slice(0, 3) + num[r] + rows[10 + r].slice(6);
  if (arm) limb(rows, ARMS[arm]);
  return rows;
}
/** Turns a standing frame 90° clockwise (head forward, face down): 20 wide × 16 tall, padded to the cell. */
function flat(rows: string[]): string[] {
  const out: string[] = [];
  for (let r = 0; r < SPRITE_W; r++) {
    let line = "";
    for (let c = 0; c < SPRITE_H; c++) line += rows[SPRITE_H - 1 - c][r];
    out.push(line);
  }
  return [...Array.from({ length: CELL - SPRITE_W }, () => ".".repeat(CELL)), ...out];
}

/** Pixel rows for a frame, facing right; standing frames are 16×20, flat ones 20×20. `num` picks the jersey number. */
export function spriteRows(name: FrameName, num = 0): string[] {
  jersey = num;
  switch (name) {
    case "idle0":
      return body("stand", "down");
    case "idle1": {
      // Breathing: the head and pads dip a pixel.
      const r = body("stand", "down");
      return [".".repeat(16), ...r.slice(0, 13), ...r.slice(14)];
    }
    case "run0": {
      const r = body("stride", "back");
      lean(r, 0, 8, 1);
      return r;
    }
    case "run1":
      return body("pass", "down");
    case "run2": {
      const r = body("stride2", "forward");
      lean(r, 0, 8, 1);
      return r;
    }
    case "run3":
      return body("pass2", "down");
    case "back0":
      return body("crouch", "forward");
    case "back1":
      return body("stand", "forward");
    case "throw0":
      return body("wide", "cocked");
    case "throw1": {
      const r = body("stride", "release");
      lean(r, 0, 8, 1);
      return r;
    }
    case "catch":
      return body("pass", "reach");
    case "juke": {
      const r = body("wide", "back");
      lean(r, 0, 8, -1);
      lean(r, 8, 14, -1);
      return r;
    }
    case "tackle": {
      const r = body("stride", "wrap");
      lean(r, 0, 8, 2);
      lean(r, 8, 11, 1);
      return r;
    }
    case "dive":
      return flat(body("stride", "reach"));
    case "down":
      return flat(body("stand", "down"));
    case "cheer0":
    case "cheer1": {
      const r = body(name === "cheer0" ? "stand" : "wide");
      const up = name === "cheer0" ? 0 : 1;
      limb(r, [
        [12, 8, "J"],
        [13, 7 - up, "J"],
        [14, 6 - up, "S"],
        [14, 5 - up, "S"],
      ]);
      limb(r, [
        [2, 8, "J"],
        [1, 7 - up, "S"],
        [1, 6 - up, "S"],
      ]);
      return r;
    }
  }
}

/** The ball: 4 rotation frames, 5×3 with a lace pixel. */
export const BALL_FRAMES = [
  [".bbb.", "bbwbb", ".bbb."],
  [".bb..", "bbwb.", ".bbbb"],
  ["..b..", ".bwb.", "..b.."],
  ["..bb.", ".bwbb", "bbbb."],
] as const;
/** Dithered oval shadow, 14×4. */
export const SHADOW = ["...d.d.d.d....", ".d.d.d.d.d.d..", "..d.d.d.d.d.d.", "....d.d.d.d..."];
