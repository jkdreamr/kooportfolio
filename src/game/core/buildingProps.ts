/**
 * The working clutter beside the village landmarks (barrels, crates, tubs,
 * a rowboat), in each landmark's own frame (front faces +z, before the
 * building group's scale). One list draws them (world/BuildingDressing) and
 * gives each its walking footprint (core/world), so a prop is never drawn
 * where the walker can stand inside it.
 */
export type PropKind = "barrel" | "crate" | "tub" | "rowboat";
export type BuildingProp = {
  kind: PropKind;
  p: readonly [number, number, number];
  /** Turn about y (radians). */
  rot?: number;
  /** Crate edge. */
  size?: number;
  color?: string;
  /** Tub radius, height and water. */
  radius?: number;
  height?: number;
  water?: boolean;
};

/** Props per landmark id; "office" and "boathouse" are the Study and
 * Boathouse cabins (world/Models House). */
export const BUILDING_PROPS: Readonly<
  Record<"home" | "stanford", Readonly<Record<string, readonly BuildingProp[]>>>
> = {
  home: {
    office: [
      { kind: "tub", p: [2.75, 0.2, 2.75], radius: 0.36, height: 0.38 },
      { kind: "crate", p: [-3.25, 0.2, 1.4], size: 0.55, rot: 0.3 },
      { kind: "crate", p: [-3.2, 0.75, 1.45], size: 0.42, rot: -0.2, color: "#b48a5a" },
      { kind: "barrel", p: [-3.35, 0.2, -0.4], rot: 0.4 },
    ],
    kitchen: [
      { kind: "barrel", p: [-2.7, 0.2, 1.2], rot: 0.6 },
      { kind: "crate", p: [-2.75, 0.2, 0.3], size: 0.5, rot: 0.2, color: "#b98b52" },
      { kind: "tub", p: [2.75, 0.2, 0.2], radius: 0.32, height: 0.36, water: false },
    ],
    writing: [
      { kind: "crate", p: [3.95, 0.2, 1.7], size: 0.6, rot: 0.4 },
      { kind: "crate", p: [3.9, 0.8, 1.75], size: 0.45, rot: -0.1, color: "#c29a66" },
      { kind: "barrel", p: [-3.95, 0.2, 1.6], rot: 0.2 },
    ],
    music: [
      { kind: "crate", p: [-3.55, 0.2, 1.5], size: 0.55, rot: 0.25, color: "#7f5f9a" },
      { kind: "tub", p: [3.6, 0.2, 1.5], radius: 0.33, height: 0.36 },
    ],
    go: [
      { kind: "barrel", p: [3.75, 0.2, 1.7], rot: 0.1 },
      { kind: "barrel", p: [3.75, 0.2, 0.95], rot: 1.1 },
    ],
    theater: [
      { kind: "crate", p: [-5.4, 0.2, 2.9], size: 0.6, rot: 0.2, color: "#8a5a46" },
      { kind: "barrel", p: [5.4, 0.2, 2.9] },
    ],
  },
  stanford: {
    boathouse: [
      { kind: "tub", p: [2.75, 0.2, 2.75], radius: 0.36, height: 0.38 },
      { kind: "crate", p: [-3.25, 0.2, 1.4], size: 0.55, rot: 0.3 },
      { kind: "crate", p: [-3.2, 0.75, 1.45], size: 0.42, rot: -0.2, color: "#b48a5a" },
      // Beached clear of the north–south walk east of the cabin.
      { kind: "rowboat", p: [5.6, 0.2, 0], rot: 0.15 },
      { kind: "barrel", p: [-3.4, 0.2, -0.6] },
      { kind: "tub", p: [3.4, 0.2, 2.1], radius: 0.3, height: 0.32 },
    ],
    math: [
      { kind: "barrel", p: [-3.6, 0.2, -1.2] },
      { kind: "crate", p: [3.6, 0.2, -1.4], size: 0.55, rot: 0.3 },
    ],
    gym: [{ kind: "crate", p: [-3.3, 0.2, 1.8], size: 0.55, rot: 0.3, color: "#5f7d8a" }],
  },
};

/** A prop's footprint in its landmark's frame: [cx, cz, halfX, halfZ] of
 * the box around what is drawn (stacked props stand on one below: none). */
export function propFootprint(prop: BuildingProp): [number, number, number, number] | null {
  if (prop.p[1] > 0.3) return null;
  const [x, , z] = prop.p;
  const c = Math.abs(Math.cos(prop.rot ?? 0)),
    s = Math.abs(Math.sin(prop.rot ?? 0));
  switch (prop.kind) {
    case "barrel":
      // Widest hoop: 0.72 across.
      return [x, z, 0.36, 0.36];
    case "tub": {
      const r = (prop.radius ?? 0.42) + 0.035;
      return [x, z, r, r];
    }
    case "crate": {
      // Corner posts stand 0.035 proud of the slats.
      const h = (prop.size ?? 0.6) / 2 + 0.035;
      return [x, z, h * (c + s), h * (c + s)];
    }
    case "rowboat": {
      // Hull 1.25 × 3.1 (an ellipse), turned.
      const a = 0.63,
        b = 1.55;
      return [x, z, Math.hypot(a * c, b * s), Math.hypot(a * s, b * c)];
    }
  }
}
