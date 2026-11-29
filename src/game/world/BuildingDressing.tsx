import { useMemo } from "react";
import {
  KitPieces,
  barrel,
  chimney,
  crate,
  flagstones,
  planks,
  rivetedDoor,
  rowboat,
  arcade,
  shutters,
  tub,
  type KitPiece,
} from "./ArchitectureKit";
import { BUILDING_PROPS, type BuildingProp } from "../core/buildingProps";

/** Kit pieces for a landmark's clutter (core/buildingProps: drawn and walked
 * from the same list). */
function propPieces(props: readonly BuildingProp[] = []): KitPiece[] {
  return props.flatMap((prop) => {
    const p: [number, number, number] = [...prop.p];
    if (prop.kind === "barrel") return barrel(p, prop.rot);
    if (prop.kind === "rowboat") return rowboat(p, prop.rot);
    if (prop.kind === "tub") return tub(p, prop.radius, prop.height, prop.water);
    return crate(p, prop.size, prop.rot, prop.color);
  });
}

/**
 * Per-building craft layer: board cladding with per-plank variance, riveted
 * round-top doors, shutters, flagstone approaches and the working clutter of
 * a lived-in village (tubs, barrels, crates, rowboats). Coordinates are in
 * each landmark's local frame (front faces +z), inside its StaticBatch, so a
 * building still bakes to a single draw. Props stay inside the footprint
 * skirt or beside walls: no walking route or door approach is blocked.
 */

type Spec = {
  wood: KitPiece[];
  paint: KitPiece[];
  stone: KitPiece[];
  metal: KitPiece[];
};
const empty = (): Spec => ({ wood: [], paint: [], stone: [], metal: [] });

/** The Study (home) and Boathouse (Stanford) cabin facade. */
export function houseCraft(study: boolean): Spec {
  const s = empty();
  const wall = study ? "#b88d5e" : "#9c6b45";
  const front = planks({
    center: [0, 0, 2.05],
    width: 5.5,
    y0: 0.9,
    height: 2.5,
    color: wall,
    openings: [
      [-0.85, 0.85, -1, 2.45],
      [-2.5, -1.0, 0.25, 1.75],
      [1.0, 2.5, 0.25, 1.75],
      [-1.3, 1.3, 1.95, 2.6],
    ],
  });
  const sides = [-1, 1].flatMap((side) =>
    planks({
      center: [side * 2.9, 0, 0],
      width: 3.8,
      y0: 0.9,
      height: 2.5,
      axis: "x",
      normal: side as 1 | -1,
      color: wall,
    }),
  );
  s.wood.push(...front, ...sides);
  s.paint.push(
    ...rivetedDoor({
      p: [0, 0.12, 2.09],
      color: study ? "#5b84a6" : "#4f7fa3",
    }),
    ...shutters({
      p: [-1.75, 1.85, 2.2],
      width: 0.8,
      color: study ? "#4f7566" : "#6d8fa3",
    }),
    ...shutters({
      p: [1.75, 1.85, 2.2],
      width: 0.8,
      color: study ? "#4f7566" : "#6d8fa3",
    }),
  );
  s.stone.push(...flagstones(0, 3.4, 5.6, 0.22, 1.5));
  s.wood.push(
    ...propPieces(study ? BUILDING_PROPS.home.office : BUILDING_PROPS.stanford.boathouse),
  );
  return s;
}

/** Village landmarks in the Home world. */
const HOME: Record<string, () => Spec> = {
  kitchen: () => {
    const s = empty();
    s.wood.push(
      ...[-1, 1].flatMap((side) =>
        planks({
          center: [side * 2.25, 0, 0],
          width: 3.5,
          y0: 0.5,
          height: 2.55,
          axis: "x",
          normal: side as 1 | -1,
          color: "#b07a48",
        }),
      ),
      ...propPieces(BUILDING_PROPS.home.kitchen),
    );
    s.paint.push(
      ...shutters({ p: [-1.5, 1.8, 2.0], width: 0.8, color: "#5f7a46" }),
      ...shutters({ p: [1.5, 1.8, 2.0], width: 0.8, color: "#5f7a46" }),
    );
    s.stone.push(...flagstones(0, 3.15, 4.9, 0.22, 1.3));
    return s;
  },
  office: () => empty(),
  writing: () => {
    const s = empty();
    s.wood.push(
      ...[-1, 1].flatMap((side) =>
        planks({
          center: [side * 3.5, 0, 0],
          width: 4.5,
          y0: 1.75,
          height: 2.8,
          axis: "x",
          normal: side as 1 | -1,
          color: "#8f6a43",
          board: 0.34,
        }),
      ),
      ...propPieces(BUILDING_PROPS.home.writing),
    );
    s.paint.push(
      ...shutters({
        p: [-2.2, 2.7, 2.7],
        width: 1.3,
        height: 1.25,
        color: "#3f6b5a",
      }),
      ...shutters({
        p: [2.2, 2.7, 2.7],
        width: 1.3,
        height: 1.25,
        color: "#3f6b5a",
      }),
    );
    s.stone.push(...flagstones(0, 3.75, 5.6, 0.22, 1.6));
    return s;
  },
  music: () => {
    const s = empty();
    s.wood.push(
      ...[-1, 1].flatMap((side) =>
        planks({
          center: [side * 3.1, 0, 0],
          width: 3.9,
          y0: 0.95,
          height: 2.75,
          axis: "x",
          normal: side as 1 | -1,
          color: "#a4623b",
        }),
      ),
      ...propPieces(BUILDING_PROPS.home.music),
    );
    s.stone.push(...flagstones(0, 3.0, 4.9, 0.22, 1.4));
    return s;
  },
  go: () => {
    const s = empty();
    s.wood.push(
      ...[-1, 1].flatMap((side) =>
        planks({
          center: [side * 3.25, 0, 0],
          width: 4.3,
          y0: 1.02,
          height: 2.35,
          axis: "x",
          normal: side as 1 | -1,
          color: "#9f8152",
          board: 0.26,
        }),
      ),
      ...propPieces(BUILDING_PROPS.home.go),
    );
    s.stone.push(...chimney([-2.2, 3.7, -1.3], 1.5, "#8d8478"));
    s.stone.push(...flagstones(0, 3.25, 5.1, 0.22, 1.5));
    return s;
  },
  theater: () => {
    const s = empty();
    s.wood.push(...propPieces(BUILDING_PROPS.home.theater));
    return s;
  },
};

/** Stanford: sandstone arcades and red tile, the Main Quad vocabulary. */
const STANFORD: Record<string, () => Spec> = {
  math: () => {
    const s = empty();
    s.stone.push(
      ...arcade({ z: 2.1, columns: [-3.0, -1.1, 1.1, 3.0], height: 2.3 }),
    );
    s.stone.push(...flagstones(0, 3.6, 5.2, 0.22, 1.6));
    s.wood.push(...propPieces(BUILDING_PROPS.stanford.math));
    return s;
  },
  gym: () => {
    const s = empty();
    s.stone.push(
      ...arcade({
        z: 2.4,
        columns: [-2.75, -1.05, 1.05, 2.75],
        height: 2.0,
        depth: 1.1,
      }),
    );
    s.wood.push(...propPieces(BUILDING_PROPS.stanford.gym));
    return s;
  },
};

export function BuildingDressing({ id, world }: { id: string; world: string }) {
  const spec = useMemo(() => {
    if (world === "home") return HOME[id]?.() ?? null;
    if (world === "stanford") return STANFORD[id]?.() ?? null;
    return null;
  }, [id, world]);
  if (!spec) return null;
  return <SpecPieces spec={spec} />;
}

export function SpecPieces({ spec }: { spec: Spec }) {
  return (
    <group name="building-craft">
      <KitPieces pieces={spec.wood} material="wood" />
      <KitPieces pieces={spec.paint} material="paint" />
      <KitPieces pieces={spec.stone} material="stone" />
      <KitPieces pieces={spec.metal} material="metal" />
    </group>
  );
}

export function HouseCraft({ study }: { study: boolean }) {
  const spec = useMemo(() => houseCraft(study), [study]);
  return <SpecPieces spec={spec} />;
}
