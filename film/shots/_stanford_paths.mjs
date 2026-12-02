// Flight keys for the stanford sequence (world metres; campus is about half human scale, ground y~0.2).
// s1+s2 are one continuous flight, split at the timeline cut (frame 223 = 3.7167 s).
export const S1_FRAMES = 223, S2_FRAMES = 112, CUT = S1_FRAMES / 60;
const D = -400; // "straight down" aim depth
export const fall = [
  { t: 0.0, p: [4.8, 62, 59.5], a: [4.8, 0, 38], r: 0, fov: 72 },
  { t: 0.45, p: [4.8, 44, 56.2], a: [4.8, D, 40], r: 30 },
  { t: 0.9, p: [4.8, 27, 54.0], a: [4.8, D, 51], r: 70 },
  { t: 1.4, p: [4.8, 14, 53.5], a: [4.8, D, 52], r: 90 },
  { t: 1.7, p: [4.8, 9, 53.5], a: [4.9, -60, 49], r: 74 },
  { t: 2.0, p: [4.9, 5, 53.2], a: [5.5, -9, 45], r: 50 },
  { t: 2.45, p: [5.7, 2.0, 50.8], a: [8, 0.8, 44], r: 10 },
  { t: 2.8, p: [8.0, 1.4, 46.8], r: 0 },
  { t: 3.1, p: [8.55, 1.3, 42.2], r: 0 },
  { t: 3.4, p: [9.4, 1.5, 37.2], r: -6 },
  { t: CUT, p: [14.2, 2.1, 32.2], r: -10, dy: -0.6 },
  { t: 4.1, p: [20.6, 1.7, 31.3], r: -6, dy: -0.4 },
  { t: 4.45, p: [26.2, 1.3, 33.4], r: -10 },
  { t: 4.7, p: [27.85, 1.1, 37.4], r: -4 },
  { t: 5.1, p: [27.85, 1.1, 43.4], r: 0 },
  { t: 5.6, p: [27.85, 1.1, 51], r: 0 },
  { t: 6.0, p: [27.85, 1.1, 57], r: 0 },
];
// s11: street run west over the villagers' heads along the frontage, left round the pier, down the Oval's west
// side with its lamp posts passing on the right.
export const street = [
  { t: -0.3, p: [48, 2.3, 21.7], r: 0, dy: -0.35 },
  { t: 0.3, p: [38, 2.3, 21.7], r: 0, dy: -0.35 },
  { t: 0.9, p: [28, 2.25, 21.7], r: 0, dy: -0.35 },
  { t: 1.35, p: [20.5, 2.1, 21.7], r: 2, dy: -0.3 },
  { t: 1.65, p: [15.8, 2.0, 21.9], r: 8, dy: -0.25 },
  { t: 1.9, p: [13.6, 1.75, 24.4], r: 10, dy: -0.1 },
  { t: 2.15, p: [13.2, 1.6, 28.4], r: 4 },
  { t: 2.5, p: [13.2, 1.5, 34], r: 0 },
];
// s10 part A (island): at the tower's real door.
export const door = [
  { t: -0.2, p: [0.4, 1.5, 41], r: 0 },
  { t: 0.2, p: [1.9, 1.3, 46.6], r: -4 },
  { t: 0.5, p: [4.0, 1.1, 51.2], a: [4.82, 1.0, 56], r: 0 },
  { t: 0.667, p: [4.82, 1.0, 54.42], a: [4.82, 1.0, 57], r: 0 },
  { t: 0.9, p: [4.82, 1.0, 54.5], a: [4.82, 1.0, 58], r: 0 },
];
// s10 part B (vault room, its own coordinates): skimming the floor gold and the barrels, across the open chest, out along the left wall.
export const vault = [
  { t: -0.3, p: [5.6, 0.9, 12], r: 0 },
  { t: 0.1, p: [5.2, 0.7, 7.2], r: 0 },
  { t: 0.5, p: [4.4, 0.8, 2.6], r: 4 },
  { t: 0.85, p: [2.4, 1.6, -1.0], r: 8 },
  { t: 1.15, p: [-0.4, 2.1, -2.6], r: 6 },
  { t: 1.45, p: [-3.6, 1.9, -2.4], r: 0 },
  { t: 1.8, p: [-6.6, 1.7, -0.4], r: -6 },
];
