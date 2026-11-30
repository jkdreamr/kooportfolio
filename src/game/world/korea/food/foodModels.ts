/**
 * Each food as a few instanced scenery parts (boxes, chamfered blocks,
 * cylinders, rocks, rings) in its own frame: origin on the counter top,
 * +z toward the customer, about 0.8 wide. The same parts are drawn on the
 * counter and, scaled down, in the player's hands.
 */
import type { SceneryPart } from "../../WorldSceneryParts";
import type { FoodId } from "./foods";

type P = SceneryPart;
const b = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, shape: P["shape"] = "block", r?: [number, number, number]): P => ({
  p: [x, y, z],
  s: [w, h, d],
  c,
  shape,
  r,
});
/** A round dish or bowl: radius, height, colour (a cylinder, slightly tapered). */
const dish = (x: number, z: number, r: number, h: number, c: string, y = 0) => b(x, y + h / 2, z, r, h, r, c, "column");
const plate = (r = 0.36, c = "#eeeae0") => dish(0, 0, r, 0.04, c);

const MODELS: Record<FoodId, () => P[]> = {
  tteokbokki: () => [
    dish(0, 0, 0.4, 0.1, "#3f7a50"),
    dish(0, 0, 0.36, 0.03, "#c8361f", 0.08),
    ...Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return b(Math.cos(a) * 0.2, 0.13, Math.sin(a) * 0.17, 0.2, 0.055, 0.055, i % 3 ? "#e9a487" : "#f0c3ad", "stone", [0, a + 1.2, 0]);
    }),
    b(0.04, 0.14, 0.02, 0.07, 0.06, 0.07, "#f7f3ea", "rock"),
  ],
  eomuk: () => [
    b(0, 0.07, 0, 0.82, 0.14, 0.42, "#9aa3a8"),
    b(0, 0.145, 0, 0.76, 0.02, 0.36, "#c99a52"),
    ...Array.from({ length: 5 }, (_, i): P[] => {
      const x = -0.3 + i * 0.15;
      return [b(x, 0.36, 0.02, 0.02, 0.56, 0.02, "#d9bf8c", "block", [-0.35, 0, 0]), b(x, 0.27, -0.02, 0.11, 0.24, 0.03, i % 2 ? "#e3b77b" : "#d9a663", "block", [-0.35, 0, 0])];
    }).flat(),
  ],
  gimbap: () => [
    plate(0.38),
    ...Array.from({ length: 7 }, (_, i): P[] => {
      const x = -0.27 + i * 0.09;
      return [
        b(x, 0.1, 0, 0.06, 0.05, 0.06, "#243320", "column", [0, 0, Math.PI / 2]),
        b(x, 0.1, 0.002, 0.046, 0.052, 0.046, "#f7f4ec", "column", [0, 0, Math.PI / 2]),
        b(x, 0.1, 0.004, 0.02, 0.055, 0.02, i % 2 ? "#f3d23c" : "#e5772c", "column", [0, 0, Math.PI / 2]),
      ];
    }).flat(),
  ],
  sundae: () => [
    plate(0.36),
    ...Array.from({ length: 8 }, (_, i) => b(-0.24 + (i % 4) * 0.16, 0.07, i > 3 ? 0.1 : -0.08, 0.075, 0.04, 0.06, "#4a3038", "rock")),
    dish(0.27, 0.22, 0.06, 0.03, "#ece6d8", 0.04),
  ],
  twigim: () => [
    b(0, 0.05, 0, 0.6, 0.1, 0.4, "#9aa3a8"),
    b(0, 0.1, 0, 0.56, 0.01, 0.36, "#f3efe4"),
    ...Array.from({ length: 9 }, (_, i) => b(-0.2 + (i % 3) * 0.2, 0.14, -0.1 + Math.floor(i / 3) * 0.1, 0.09, 0.045, 0.05, i % 2 ? "#d9a14a" : "#c98a35", "rock", [0, i, 0])),
  ],
  japchae: () => [
    plate(0.38),
    b(0, 0.07, 0, 0.27, 0.06, 0.2, "#8a5a32", "rock"),
    ...Array.from({ length: 7 }, (_, i) => b(-0.15 + i * 0.05, 0.11, (i % 3) * 0.05 - 0.05, 0.08, 0.015, 0.015, ["#e5772c", "#3e8a3a", "#f1e3b0"][i % 3], "block", [0, i * 0.9, 0])),
  ],
  mandu: () => [
    dish(0, 0, 0.34, 0.12, "#c9a066"),
    dish(0, 0, 0.3, 0.01, "#e2c48a", 0.12),
    ...Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * Math.PI * 2;
      return b(Math.cos(a) * 0.16, 0.16, Math.sin(a) * 0.14, 0.085, 0.055, 0.06, "#f4ecd8", "rock", [0, -a, 0]);
    }),
  ],
  // On the counter the ramen is RegionalActivities' bowl (the quest's pick-up).
  ramyeon: () => [dish(0, 0, 0.26, 0.16, "#e0b543"), dish(0, 0, 0.23, 0.02, "#c6421f", 0.15), b(0.05, 0.18, 0, 0.06, 0.03, 0.06, "#f7f3ea", "rock")],
  "kimchi-jjigae": () => [
    dish(0, 0, 0.24, 0.18, "#3d2a22"),
    dish(0, 0, 0.21, 0.02, "#c33a1c", 0.17),
    b(-0.06, 0.2, 0.03, 0.06, 0.04, 0.06, "#f6f1e3"),
    b(0.07, 0.2, -0.05, 0.06, 0.04, 0.06, "#f6f1e3"),
    b(0.03, 0.2, 0.08, 0.08, 0.02, 0.04, "#e07a3a", "rock"),
    dish(0.33, 0.12, 0.1, 0.03, "#eeeae0"),
    b(0.33, 0.05, 0.12, 0.06, 0.03, 0.05, "#d4502a", "rock"),
  ],
  bibimbap: () => [
    dish(0, 0, 0.26, 0.16, "#2e2e30"),
    dish(0, 0, 0.23, 0.02, "#efe9da", 0.15),
    ...["#3e8a3a", "#e5772c", "#7a4a2a", "#f1e8c8", "#6aa84f", "#5c2f2a"].map((c, i) => {
      const a = (i / 6) * Math.PI * 2;
      return b(Math.cos(a) * 0.14, 0.175, Math.sin(a) * 0.14, 0.07, 0.025, 0.06, c, "rock", [0, -a, 0]);
    }),
    b(0, 0.18, 0, 0.07, 0.015, 0.07, "#fbf8ef", "column"),
    b(0, 0.19, 0, 0.03, 0.02, 0.03, "#f3b52e", "rock"),
  ],
  hotteok: () => [
    b(0, 0.03, 0, 0.72, 0.06, 0.42, "#33373a", "stone"),
    ...Array.from({ length: 4 }, (_, i) => dish(-0.24 + i * 0.16, (i % 2) * 0.1 - 0.05, 0.075, 0.025, i % 2 ? "#d39443" : "#e2a650", 0.06)),
  ],
  bungeoppang: () => [
    b(0, 0.03, 0, 0.7, 0.06, 0.4, "#2f3133", "stone"),
    ...Array.from({ length: 4 }, (_, i): P[] => {
      const x = -0.24 + i * 0.16,
        z = (i % 2) * 0.12 - 0.06;
      return [b(x, 0.085, z, 0.06, 0.035, 0.1, "#c98a3c", "rock"), b(x, 0.085, z + 0.1, 0.06, 0.03, 0.04, "#b5702c", "block", [0, Math.PI / 4, 0])];
    }).flat(),
  ],
  "gyeran-ppang": () => [
    b(0, 0.02, 0, 0.6, 0.04, 0.34, "#eeeae0"),
    ...Array.from({ length: 3 }, (_, i): P[] => {
      const x = -0.19 + i * 0.19;
      return [b(x, 0.08, 0, 0.15, 0.08, 0.1, "#d58e42", "stone"), b(x, 0.125, 0, 0.055, 0.02, 0.04, "#fbf6e8", "rock"), b(x + 0.01, 0.135, 0, 0.022, 0.015, 0.022, "#f0a91e", "rock")];
    }).flat(),
  ],
  patbingsu: () => [
    dish(0, 0, 0.17, 0.11, "#cfe6ee"),
    b(0, 0.18, 0, 0.16, 0.13, 0.16, "#fbfdff", "rock"),
    b(0, 0.29, 0, 0.09, 0.035, 0.09, "#6d1f24", "rock"),
    b(0.08, 0.23, 0.08, 0.035, 0.03, 0.035, "#e9dcc0"),
  ],
  "banana-milk": () =>
    Array.from({ length: 5 }, (_, i): P[] => {
      const x = -0.24 + i * 0.12,
        z = (i % 2) * 0.1 - 0.05;
      return [dish(x, z, 0.05, 0.11, "#f2d66a"), dish(x, z, 0.022, 0.03, "#f5f1e4", 0.11)];
    }).flat(),
  sikhye: () => [
    dish(0, 0, 0.24, 0.12, "#5b4a3a"),
    dish(0, 0, 0.21, 0.02, "#efe2c2", 0.11),
    dish(-0.34, 0.14, 0.045, 0.12, "#e7dcc2"),
    dish(0.34, 0.14, 0.045, 0.12, "#e7dcc2"),
  ],
  dakkochi: () => [
    b(0, 0.05, 0, 0.82, 0.1, 0.36, "#2b2b2b", "stone"),
    b(0, 0.105, 0, 0.76, 0.01, 0.3, "#5a3a2a"),
    ...Array.from({ length: 4 }, (_, i): P[] => {
      const z = -0.11 + i * 0.075;
      return [b(0, 0.14, z, 0.66, 0.012, 0.012, "#d9bf8c"), ...[-0.22, -0.07, 0.08, 0.23].map((x, k) => b(x, 0.145, z, 0.07, 0.05, 0.05, k % 2 ? "#7fb35a" : i % 2 ? "#b2321e" : "#9b5222", "rock"))];
    }).flat(),
  ],
  "hoeori-gamja": () =>
    [-0.2, 0, 0.2].flatMap((x, k): P[] => [
      b(x, 0.3, 0, 0.018, 0.6, 0.018, "#d9bf8c"),
      ...Array.from({ length: 6 }, (_, i) => b(x, 0.12 + i * 0.075, 0, 0.17, 0.17, 0.5, i % 2 ? "#e2a43e" : "#f0bd55", "ring", [Math.PI / 2, 0, (i + k) * 0.3])),
    ]),
  chikin: () =>
    [-0.17, 0.17].flatMap((x, k): P[] => [
      dish(x, 0, 0.1, 0.14, "#f6f2e8"),
      b(x, 0.07, 0, 0.105, 0.03, 0.105, "#c8342a", "column"),
      ...Array.from({ length: 4 }, (_, i) => b(x + ((i % 2) - 0.5) * 0.08, 0.17, ((i >> 1) - 0.5) * 0.08, 0.06, 0.05, 0.055, (i + k) % 3 ? "#b3311d" : "#d79a42", "rock")),
    ]),
  bindaetteok: () => [
    b(0, 0.03, 0, 0.74, 0.06, 0.4, "#33373a", "stone"),
    dish(-0.17, 0, 0.15, 0.04, "#c27f36", 0.06),
    dish(0.17, 0, 0.15, 0.04, "#b5722e", 0.06),
    ...Array.from({ length: 8 }, (_, i) => b(((i % 4) - 1.5) * 0.09 + (i > 3 ? 0.17 : -0.17) * 0.6, 0.105, (i % 2) * 0.05, 0.03, 0.01, 0.02, ["#c8462f", "#5f9e3c"][i % 2])),
  ],
};

/** `id`'s parts moved to (x, y, z) and scaled by `s`. */
export const placeFood = (id: FoodId, x: number, y: number, z: number, s = 1): P[] =>
  MODELS[id]().map((p) => ({
    ...p,
    p: [x + p.p[0] * s, y + p.p[1] * s, z + p.p[2] * s],
    s: [p.s[0] * s, p.s[1] * s, p.s[2] * s],
  }));
