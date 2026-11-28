/**
 * Lantern League pixel art: our own sprites as palette-indexed strings, one
 * character per pixel ('.' is clear). Players are 14×18 in a ¾ top view with
 * an oversized round helmet. Letters map to per-team colour slots:
 *   K ink outline · H/h helmet and shade · T stripe/trim · F facemask
 *   S skin · J/j jersey and shade · W number · P/p pants · B shoes
 */
export const SPRITE_W = 14;
export const SPRITE_H = 18;

const BACK_HEAD = [
  "....KKKKKK....",
  "...KHHTTHHK...",
  "..KHHHTTHHHK..",
  "..KHHHTTHHHK..",
  "..KhHHTTHHhK..",
  "..KhhHTTHhhK..",
  "...KhhhhhhK...",
];
const FRONT_HEAD = [
  "....KKKKKK....",
  "...KHHTTHHK...",
  "..KHHHTTHHHK..",
  "..KHHHHHHHHK..",
  "..KHKSSSSKHK..",
  "..KHFSKKSFHK..",
  "...KFFFFFFK...",
];
const BODY = [
  "..KJJKSSKJJK..",
  ".KJJJJJJJJJJK.",
  "KJJJJWWWWJJJJK",
  "KSJJJWJJWJJJSK",
  "KSJJJWWWWJJJSK",
  "KSKjjjjjjjjKSK",
  "..KPPPPPPPPK..",
  "..KPPppppPPK..",
];
const LEGS_STAND = ["..KPPK..KPPK..", "..KTTK..KTTK..", "..KBBK..KBBK.."];
const LEGS_L = ["..KPPK..KPPK..", "..KTTK..KBBK..", "..KBBK........"];
const LEGS_R = ["..KPPK..KPPK..", "..KBBK..KTTK..", "........KBBK.."];

/** Replace character `c` at column `x` of row `row`. */
const put = (rows: string[], row: number, x: number, c: string) => {
  rows[row] = rows[row].slice(0, x) + c + rows[row].slice(x + 1);
  return rows;
};
function frame(head: string[], legs: string[], edit?: (r: string[]) => void): string[] {
  const rows = [...head, ...BODY, ...legs];
  edit?.(rows);
  return rows;
}
/** Arms raised at the sides (catch, cheer). */
const armsUp = (r: string[]) => {
  for (const row of [4, 5, 6]) {
    put(r, row, 0, "K");
    put(r, row, 1, "S");
    put(r, row, 12, "S");
    put(r, row, 13, "K");
  }
  put(r, 3, 1, "K");
  put(r, 3, 12, "K");
  put(r, 10, 1, "J");
  put(r, 10, 12, "J");
  put(r, 11, 1, "J");
  put(r, 11, 12, "J");
};
/** Throwing arm cocked up over the right shoulder. */
const throwArm = (r: string[]) => {
  for (const row of [3, 4, 5, 6]) {
    put(r, row, 12, "S");
    put(r, row, 13, "K");
  }
  put(r, 2, 12, "K");
  put(r, 10, 12, "J");
  put(r, 11, 12, "J");
};
/** Arms swing with the stride. */
const swing = (dir: number) => (r: string[]) => {
  if (dir > 0) {
    put(r, 12, 1, "K");
    put(r, 9, 1, "S");
  } else {
    put(r, 12, 12, "K");
    put(r, 9, 12, "S");
  }
};

/** Frame names; the atlas packs every frame for both facings. */
export const FRAMES = ["idle", "run0", "run1", "run2", "run3", "throw", "catch", "cheer"] as const;
export type FrameName = (typeof FRAMES)[number];

/** Pixel rows for a frame, facing up the field (back view) or down it (front view). */
export function spriteRows(name: FrameName, up: boolean): string[] {
  const head = up ? BACK_HEAD : FRONT_HEAD;
  switch (name) {
    case "idle":
      return frame(head, LEGS_STAND);
    case "run0":
      return frame(head, LEGS_L, swing(1));
    case "run1":
      return frame(head, LEGS_STAND);
    case "run2":
      return frame(head, LEGS_R, swing(-1));
    case "run3":
      return frame(head, LEGS_STAND);
    case "throw":
      return frame(head, LEGS_R, throwArm);
    case "catch":
      return frame(head, LEGS_STAND, armsUp);
    case "cheer":
      return frame(head, LEGS_L, armsUp);
  }
}

/** The ball (4×3) and its lace. */
export const BALL = [".bb.", "bwwb", ".bb."];
/** Dithered oval shadow, 12×4. */
export const SHADOW = ["..d.d.d.d...", ".d.d.d.d.d.d", "d.d.d.d.d.d.", "..d.d.d.d..."];
/** Sideline marker pole (the down marker), 3×12; its number is painted on. */
export const POLE = [".A.", "AAA", "AAA", "AAA", "AAA", "AAA", ".K.", ".K.", ".K.", ".K.", ".K.", ".K."];
