import { Suspense, lazy } from "react";
import type { TreePlacement } from "./TreeArt";

type Point = readonly [number, number];

/** Stone-paved public grounds (outline polygons): the environment keeps
 * grass off them. */
export const KOREA_PAVED_GROUNDS: (readonly Point[])[] = [];
const PAVED_NAMES = ["gwanghwamun-square", "bukchon-courts", "market-court"];
function ground(name: string, color: string, outline: readonly Point[]) {
  if (PAVED_NAMES.includes(name)) KOREA_PAVED_GROUNDS.push(outline);
  return { name, color, outline };
}

/** Drawn (with the tiles and the pond deck) by korea/KoreaPlaza. */
export const KOREA_GROUNDS = [
  ground("namsan-terrace", "#789172", [
    [-47, -24],
    [-39, -34.5],
    [-27.8, -45.1],
    [-21, -45.6],
    [-11.4, -44.6],
    [-10.4, -29],
    [49, -29],
    [49, -25.6],
    [-28, -25.6],
    [-35, -24],
  ]),
  ground("gwanghwamun-square", "#b8a897", [
    [-31.8, -13],
    [-7, -13],
    [-7, -7.7],
    [-5, -7.7],
    [-5, 10.2],
    [-28.2, 10.2],
    [-28.2, 5],
    [-31.8, 5],
  ]),
  ground("bukchon-courts", "#9c9b82", [
    [-55.5, -13],
    [-47, -13],
    [-47, -7.5],
    [-31, -7.5],
    [-31, 11],
    [-55.5, 11],
  ]),
  ground("market-court", "#b29279", [
    [7.5, -13],
    [49, -13],
    [49, 11],
    [25, 11],
    [25, 8.8],
    [7.5, 8.8],
  ]),
  ground("market-edge-grove", "#748c71", [
    [50.8, -23.7],
    [52.6, -23.7],
    [52.6, 10],
    [54.5, 12.5],
    [50.8, 12.5],
  ]),
  ground("pond-garden", "#7f9a5e", [
    [-30.5, 19],
    [-17, 19],
    [-17, 55.2],
    [-33.8, 49.1],
    [-38.6, 43.8],
    [-39.7, 37.7],
    [-38.1, 32.7],
    [-33.6, 30.8],
    [-30.5, 26],
  ]),
  ground("hangang-bank-park", "#7d9277", [
    [-15, 51.5],
    [42, 51.5],
    [44, 57.8],
    [-12, 57.1],
    [-15, 56],
  ]),
];

export const KOREA_PUBLIC_TREES: readonly TreePlacement[] = [
  { p: [-47, 0, -23], size: 0.85, variant: 2 },
  { p: [-37, 0, -33.5], size: 0.9, variant: 2 },
  { p: [4, 0, -28.8], size: 0.8, variant: 1 },
  { p: [27, 0, -28.8], size: 0.85, variant: 2 },
  { p: [51.4, 0, -17], size: 0.86, variant: 1 },
  { p: [51.4, 0, 6], size: 1, variant: 1 },
  { p: [-38, 0, 39.5], size: 1.05, variant: 1 },
];

/** The grounds, the statue and the square's dressing are their own chunk
 * (korea/KoreaPlaza). */
const KoreaPlaza = lazy(() => import("./korea/KoreaPlaza"));
export function KoreaPublicGrounds({
  onVisit,
}: {
  onVisit: (x: number, z: number) => void;
}) {
  return (
    <Suspense fallback={null}>
      <KoreaPlaza onVisit={onVisit} />
    </Suspense>
  );
}
