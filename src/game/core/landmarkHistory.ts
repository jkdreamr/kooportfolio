import type { WorldId } from "./worlds";
import { KOREA_LANDMARKS } from "./koreaLandmarks";
import { KOREA_SIGHTS } from "./koreaSights";
import { campusStops } from "./campus";

/**
 * History cards for the real monuments the worlds borrow: walk up, press E
 * (or Read), and a short card tells the story in plain words.
 *
 * Only widely documented facts, no contested dates. Where the game's model
 * is a stylised stand-in rather than a copy, the card says "inspired by".
 * Home is a made-up village with no real landmarks, so it has no cards.
 *
 * `p` is a walkable reading spot beside the landmark (tests check it). The
 * card text lives in content/landmarkHistoryText.ts (loaded with the card).
 */
export type LandmarkCard = {
  id: string;
  world: WorldId;
  /** The card's title. */
  name: string;
  /** Small line above the title, e.g. "Inspired by … · Seoul". */
  eyebrow: string;
  p: readonly [number, number];
  /** How close the reading spot is offered (metres). */
  reach?: number;
};

const S = KOREA_SIGHTS;
const L = KOREA_LANDMARKS;
const below = ([x, z]: readonly [number, number], dz: number) =>
  [x, z + dz] as const;

export const LANDMARK_CARDS: readonly LandmarkCard[] = [
  // --- Korea -------------------------------------------------------------
  {
    id: "gwanghwamun",
    world: "korea",
    name: "Gwanghwamun and Gyeongbokgung",
    eyebrow: "Inspired by Gwanghwamun · Seoul",
    p: below(L.palace.approach, -0.2),
  },
  {
    id: "sejong",
    world: "korea",
    name: "King Sejong the Great",
    eyebrow: "Inspired by the statue in Gwanghwamun Square",
    p: below(L.sejong.approach, -0.2),
  },
  {
    id: "namsan",
    world: "korea",
    name: "N Seoul Tower",
    eyebrow: "Namsan · Seoul",
    p: below(L.namsan.approach, -0.2),
  },
  {
    id: "bukchon",
    world: "korea",
    name: "Bukchon Hanok Village",
    eyebrow: "Inspired by Bukchon · Seoul",
    p: L.village.approach,
  },
  {
    id: "geunjeongjeon",
    world: "korea",
    name: "Geunjeongjeon throne hall",
    eyebrow: "Inspired by Gyeongbokgung · Seoul",
    p: [S.hall.x, S.hall.z + S.hall.depth / 2 + 1.6],
  },
  {
    id: "cheomseongdae",
    world: "korea",
    name: "Cheomseongdae",
    eyebrow: "Inspired by Cheomseongdae · Gyeongju",
    p: [S.cheomseongdae.x + 2, S.cheomseongdae.z],
  },
  {
    id: "seokgatap",
    world: "korea",
    name: "Seokgatap pagoda",
    eyebrow: "Inspired by Seokgatap · Bulguksa, Gyeongju",
    p: [S.pagoda.x, S.pagoda.z + 2],
  },
  {
    id: "hyangwonjeong",
    world: "korea",
    name: "Hyangwonjeong pavilion",
    eyebrow: "Inspired by Hyangwonjeong · Gyeongbokgung",
    p: [S.pavilion.x, S.pavilion.z - 4.8],
    reach: 2.6,
  },
  {
    id: "sungnyemun",
    world: "korea",
    name: "Sungnyemun",
    eyebrow: "Inspired by Sungnyemun (Namdaemun) · Seoul",
    p: [S.sungnyemun.x + 3, S.sungnyemun.z + 0.6],
  },
  {
    id: "jangseung",
    world: "korea",
    name: "Jangseung guardian posts",
    eyebrow: "Korean village tradition",
    p: [S.jangseung[0][0] + 0.9, (S.jangseung[0][1] + S.jangseung[1][1]) / 2],
  },
  {
    id: "ddp",
    world: "korea",
    name: "Dongdaemun Design Plaza",
    eyebrow: "Inspired by DDP · Seoul",
    p: [S.ddp.x, S.ddp.z + S.ddp.depth / 2 + 1.1],
  },
  {
    id: "banpo",
    world: "korea",
    name: "Banpo Bridge rainbow fountain",
    eyebrow: "Inspired by Banpo Bridge · Han River",
    p: [12.2, 45.3],
  },
  // --- Stanford ----------------------------------------------------------
  {
    id: "main-quad",
    world: "stanford",
    name: "Main Quad",
    eyebrow: "Inspired by Stanford's Main Quad",
    p: campusStops.mainQuad,
  },
  {
    id: "memorial-church",
    world: "stanford",
    name: "Memorial Church",
    eyebrow: "Inspired by Stanford Memorial Church",
    p: campusStops.memorialChurch,
  },
  {
    id: "hoover-tower",
    world: "stanford",
    name: "Hoover Tower",
    eyebrow: "Inspired by Hoover Tower · Stanford",
    p: [campusStops.hooverTower[0] + 1.6, campusStops.hooverTower[1] - 1.6],
  },
  {
    id: "oval",
    world: "stanford",
    name: "The Oval",
    eyebrow: "Inspired by the Oval · Stanford",
    p: campusStops.oval,
  },
  {
    id: "sculpture-court",
    world: "stanford",
    name: "Sculpture court",
    eyebrow: "Inspired by the Rodin Sculpture Garden",
    p: campusStops.sculptureCourt,
  },
];

const DEFAULT_REACH = 2.2;

/** The card whose reading spot is nearest (x, z) and in reach, if any. */
export function landmarkCardAt(
  world: WorldId,
  x: number,
  z: number,
): LandmarkCard | undefined {
  let best: LandmarkCard | undefined,
    bestD = Infinity;
  for (const card of LANDMARK_CARDS) {
    if (card.world !== world) continue;
    const d = Math.hypot(card.p[0] - x, card.p[1] - z);
    if (d <= (card.reach ?? DEFAULT_REACH) && d < bestD) {
      best = card;
      bestD = d;
    }
  }
  return best;
}

export const landmarkCard = (id: string) =>
  LANDMARK_CARDS.find((card) => card.id === id);

export { useLandmarkReading } from "./landmarkReading";
