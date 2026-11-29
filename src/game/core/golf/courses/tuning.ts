import type { CourseTuning } from "../types";

/** The Foothills: dry, firm, fast; a steady westerly sea breeze. */
export const FOOTHILLS: CourseTuning = {
  units: "yd",
  fairwayMu: 0.08,
  fairwayE: 0.48,
  fairwayCrater: 20,
  greenStimp: 10.5,
  greenE: 0.42,
  greenCrater: 19,
  roughDistance: 0.88,
  obRule: "stroke",
  windRange: [1.8, 5.4],
  windSpread: 0.35,
  windFrom: Math.PI / 2,
};

/** Pine Terraces: soft zoysia, slower greens, light swirling air. */
export const TERRACES: CourseTuning = {
  units: "m",
  fairwayMu: 0.13,
  fairwayE: 0.36,
  fairwayCrater: 24,
  greenStimp: 9,
  greenE: 0.36,
  greenCrater: 22,
  roughDistance: 0.85,
  obRule: "obTee",
  windRange: [0, 5],
  windSpread: 1.22,
  windFrom: 0,
};
