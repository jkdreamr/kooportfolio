// Flight keys for the stanford sequence (world metres; campus is about half human scale, ground y~0.2).
// s1+s2 are one continuous flight, split at the timeline cut (frame 223 = 3.7167 s).
export const S1_FRAMES = 223, S2_FRAMES = 112, CUT = S1_FRAMES / 60;
const D = -400; // "straight down" aim depth
export const fall = [
  { t: 0.0, p: [4.8, 62, 59.5], a: [4.8, 0, -10], r: 0, fov: 72 },
  { t: 0.3, p: [4.8, 48, 57], a: [4.8, D, 36], r: 45 },
  { t: 0.6, p: [4.8, 33, 54.6], a: [4.8, D, 50], r: 90 },
  { t: 0.85, p: [4.8, 21, 53.7], a: [4.8, D, 52], r: 90 },
  { t: 1.95, p: [4.8, 5, 53.4], a: [4.8, -60, 44], r: 55 },
  { t: 2.4, p: [5.6, 2.0, 51.2], a: [8, 0.8, 45], r: 0 },
  { t: 2.72, p: [8.3, 1.3, 47.2], r: 6 },
  { t: 3.0, p: [8.55, 1.2, 42.3], r: 0 },
  { t: 3.28, p: [8.9, 1.3, 36.8], r: -10 },
  { t: 3.5, p: [11.6, 1.9, 32.4], r: -24 },
  { t: CUT, p: [15.8, 2.3, 31.4], r: -8, dy: -0.9 },
  { t: 3.95, p: [21, 1.6, 31.6], r: -8, dy: -0.3 },
  { t: 4.25, p: [27.0, 1.1, 36.6], r: -22 },
  { t: 4.45, p: [27.85, 1.1, 41.5], r: -3 },
  { t: 5.1, p: [27.85, 1.1, 55.2], r: 0 },
  { t: 5.28, p: [26.6, 1.15, 57.0], r: 22 },
  { t: 5.5, p: [22.5, 1.3, 56.0], r: 10 },
  { t: 5.75, p: [17, 1.4, 55.2], r: 0 },
  { t: 6.0, p: [12.5, 1.5, 55], r: 0 },
];
// s11: street run west over the villagers' heads along the frontage, left round the pier, down the Oval's west
// side with its lamp posts passing on the right.
export const street = [
  { t: 0, p: [46, 2.3, 21.7], r: 0, dy: -0.35 },
  { t: 0.5, p: [34, 2.3, 21.7], r: 0, dy: -0.35 },
  { t: 1.0, p: [22, 2.2, 21.6], r: 4, dy: -0.35 },
  { t: 1.22, p: [16.2, 1.9, 21.9], r: 16, dy: -0.2 },
  { t: 1.4, p: [13.8, 1.6, 25.2], r: 20 },
  { t: 1.57, p: [13.3, 1.45, 29.3], r: 6 },
  { t: 1.72, p: [12.9, 1.45, 33], r: -6 },
  { t: 1.87, p: [13.4, 1.5, 36.6], r: -10 },
  { t: 2.05, p: [15, 1.5, 40.5], r: -6 },
];
// s10 part A (island): at the tower's real door.
export const door = [
  { t: 0, p: [0.6, 1.4, 39], r: 0 },
  { t: 0.3, p: [1.3, 1.2, 46.5], r: -10 },
  { t: 0.5, p: [3.9, 1.1, 50.8], r: 8 },
  { t: 0.6, p: [4.75, 1.05, 53.2], a: [4.82, 1.0, 56], r: 0 },
  { t: 0.667, p: [4.82, 1.0, 54.42], a: [4.82, 1.0, 57], r: 0 },
  { t: 0.8, p: [4.82, 1.0, 54.5], a: [4.82, 1.0, 58], r: 0 },
];
// s10 part B (vault room, its own coordinates): skimming the floor gold and the barrels, across the open chest, out along the left wall.
export const vault = [
  { t: 0, p: [5.4, 0.8, 9.5], r: 0 },
  { t: 0.25, p: [4.7, 0.5, 5.3], r: -4 },
  { t: 0.5, p: [5.5, 0.9, 1.4], r: 10 },
  { t: 0.72, p: [2.6, 1.7, -1.5], r: 20 },
  { t: 0.9, p: [0.2, 2.15, -2.5], r: 12 },
  { t: 1.08, p: [-3, 1.9, -2.8], r: 0 },
  { t: 1.28, p: [-6, 1.7, -1], r: -16 },
  { t: 1.55, p: [-7.6, 1.6, 3.5], r: -10 },
];
