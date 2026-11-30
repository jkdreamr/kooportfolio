import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import * as THREE from "three";
import { runtime, useGame, walkTo } from "../../../core/store";
import { useGameMode } from "../../../core/gameMode";
import { carriedIn, snackNames } from "../../../core/carry";
import { nearbyRegionalActivity } from "../../../core/regionalActivities";
import { KOREA_MARKET, KOREA_PICNIC } from "../../../core/koreaDistrict";
import { KOREA_SIGHTS } from "../../../core/koreaSights";
import { FOOD_CART, FOOD_VENDORS } from "../../../core/foodMarket";
import { terrainHeightAt } from "../../../core/terrain";
import { is } from "../../../core/keymap";
import { KeyHint } from "../../../ui/KeyHint";
import { heldArt, useActivities } from "../../RegionalActivities";
import { WorldSceneryParts, type SceneryPart } from "../../WorldSceneryParts";
import { FOODS, STALL_NAMES, foodIndex, foodsAt, type FoodId } from "./foods";
import { placeFood } from "./foodModels";
import { FoodSigns, foodSignMaterial } from "./foodSigns";
import { FOOD_STALLS, foodStallAt, type FoodStall } from "./stalls";
import { FoodCard, openFood, taste, useFoodCard } from "./FoodCard";

/**
 * The Korea street-food market (its own chunk): the three market stalls
 * (moved here from CommunityScenery, whose walk solids they keep), a street
 * cart on the plaza and the pojangmacha tent, each with its dishes on the
 * counter as instanced parts, a vendor, a hanging sign in Hangul and English
 * and menu tags. Walk up and press K (or tap a dish) for the food card.
 */

type P = SceneryPart;
const parts: P[] = [];
const part = (x: number, y: number, z: number, w: number, h: number, d: number, c: string, shape: P["shape"] = "block", r?: [number, number, number]) =>
  parts.push({ p: [x, y, z], s: [w, h, d], c, shape, r });
const signs = new FoodSigns();

/** Where each dish sits along its stall's counter (local x). */
export function slots(stall: FoodStall): number[] {
  const n = foodsAt(stall.id).length,
    gap = Math.min(1.7, (stall.half * 2) / n);
  return Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * gap);
}

// --- The market stalls ------------------------------------------------------
const { z: marketZ } = KOREA_MARKET;
const dancheong = ["#3f8a70", "#c9483b", "#2f62ad", "#f0e8d2", "#e0a93f"];
const SHIRTS = ["#3c6e9e", "#f2f0ea", "#7c4f8e", "#2f6d4f", "#c8463a"];
/** A vendor facing +z: legs, apron over a shirt, arms forward to the counter. */
function vendor(x: number, base: number, z: number, s: number, shirt: string, hair: string, cap: string) {
  const at = (dx: number, y: number, dz: number, w: number, h: number, d: number, c: string, shape: P["shape"] = "stone", r?: [number, number, number]) =>
    part(x + dx * s, base + y * s, z + dz * s, w * s, h * s, d * s, c, shape, r);
  at(0, 0.45, 0, 0.36, 0.9, 0.24, "#3b3f46");
  at(0, 1.25, 0, 0.52, 0.72, 0.3, shirt);
  at(0, 1.12, 0.16, 0.42, 0.62, 0.02, "#efe9dc", "block");
  for (const side of [-1, 1]) {
    at(side * 0.31, 1.3, 0.1, 0.13, 0.5, 0.14, shirt, "stone", [-0.9, 0, 0]);
    at(side * 0.31, 1.18, 0.33, 0.1, 0.1, 0.1, "#e2b48d", "rock");
  }
  at(0, 1.7, 0, 0.14, 0.12, 0.14, "#e2b48d", "column");
  at(0, 1.92, 0, 0.36, 0.38, 0.34, "#e7b991");
  at(0, 2.08, -0.03, 0.38, 0.14, 0.34, hair, "stone");
  at(0, 2.14, 0.02, 0.4, 0.07, 0.4, cap, "block");
  for (const side of [-1, 1]) at(side * 0.08, 1.95, 0.172, 0.04, 0.05, 0.01, "#2b2522", "block");
  at(0, 1.84, 0.172, 0.1, 0.025, 0.01, "#b7665a", "block");
}

KOREA_MARKET.stalls.forEach((x, i) => {
  part(x, 0.22, marketZ, 9.6, 0.12, 6.6, "#b6ada0");
  for (const dx of [-4.4, 4.4]) for (const dz of [-2.8, 2.8]) part(x + dx, 1.95, marketZ + dz, 0.14, 3.5, 0.14, "#5e6e65");
  for (const side of [-1, 1])
    part(x, 3.8, marketZ + side * 1.65, 10, 0.13, 3.8, i === 1 ? "#bd9861" : "#b76d52", "block", [side * 0.22, 0, 0]);
  // Counter, its top, and the back shelf with its pots.
  part(x, 1.2, marketZ + 2.2, 8.5, 1.6, 1.25, "#a28c69");
  part(x, 2.03, marketZ + 2.2, 8.8, 0.13, 1.5, "#c7bda6");
  part(x, 1.6, marketZ - 2.3, 8.5, 0.18, 1.3, "#879389");
  for (let j = 0; j < 4; j++) {
    const px = x - 2.7 + j * 1.8;
    part(px, 1.99, marketZ - 2.3, 1.15, 0.65, 1.15, i === 2 ? "#d8c3a8" : "#a8b3a8", "column");
    part(px, 2.35, marketZ - 2.3, 1.28, 0.1, 1.28, "#c5cbbd", "column");
    part(px, 2.46, marketZ - 2.3, 0.2, 0.2, 0.2, "#556b63", "column");
  }
  // Scalloped valance in the dancheong colours, warm bulbs under it.
  for (let k = 0; k < 13; k++)
    part(x - 4.5 + k * 0.75, 3.26 - (k % 2) * 0.07, marketZ + 3.52, 0.7, 0.3 + (k % 2) * 0.12, 0.06, dancheong[k % 4]);
  for (let k = 0; k < 9; k++) part(x - 4 + k, 2.98, marketZ + 3.32, 0.09, 0.12, 0.09, "#ffe2a0", "rock");
  // The sign board stands on the canopy's front edge, above the valance
  // (clear of the counter, so the dishes stay in view), on two short legs.
  part(x, 3.98, marketZ + 3.3, 3.7, 0.98, 0.06, "#3b2c22");
  for (const dx of [-1.5, 1.5]) part(x + dx, 3.45, marketZ + 3.3, 0.06, 0.3, 0.06, "#3b2c22");
  const stall = FOOD_STALLS[i];
  signs.board(stall.id, x, 3.98, marketZ + 3.335, 3.56);
  vendor(FOOD_VENDORS[i][0], 0.28, FOOD_VENDORS[i][1], 1.12, SHIRTS[i], i === 2 ? "#5a3a2a" : "#2b2522", i === 0 ? "#c8352b" : i === 1 ? "#f2f0ea" : "#d4568a");
});

// --- The picnic shelter's dancheong (moved from CommunityScenery): painted
// rafter ends under both eaves, a jade band with cinnabar lozenges on the
// purlins, and gilded ridge ends. Colour, not new structure.
{
  const [deckX, deckZ] = KOREA_PICNIC;
  const shelterZ = deckZ + 3.25;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 17; i++) {
      const x = deckX - 5.76 + i * 0.72;
      part(x, 3.3, shelterZ + side * 3.5, 0.2, 0.2, 0.42, dancheong[i % 4]);
      part(x, 3.3, shelterZ + side * 3.73, 0.24, 0.24, 0.05, dancheong[4]);
    }
    part(deckX, 3.31, shelterZ + side * 2.76, 11.5, 0.2, 0.03, dancheong[0]);
    for (let i = 0; i < 8; i++) part(deckX - 5.04 + i * 1.44, 3.31, shelterZ + side * 2.78, 0.2, 0.2, 0.03, dancheong[1], "block", [0, 0, Math.PI / 4]);
    part(deckX + side * 6.38, 4.72, shelterZ, 0.12, 0.42, 0.5, dancheong[4]);
  }
}

// --- The street cart on the plaza ----------------------------------------
{
  const { x, z, w, d } = FOOD_CART;
  const g = terrainHeightAt(x, z, "korea");
  part(x, g + 0.62, z, w, 0.78, d, "#c8463a", "stone");
  part(x, g + 0.62, z + d / 2 + 0.01, w - 0.1, 0.12, 0.02, "#f4efe4");
  part(x, g + 1.05, z, w + 0.1, 0.08, d + 0.1, "#d8d2c4", "stone");
  for (const dx of [-0.75, 0.75]) part(x + dx, g + 0.3, z + d / 2 + 0.02, 0.5, 0.5, 0.9, "#2e3236", "ring");
  for (const dx of [-1.15, 1.15]) for (const dz of [-0.55, 0.55]) part(x + dx, g + 1.75, z + dz, 0.05, 1.35, 0.05, "#8c9196", "column");
  for (let k = 0; k < 8; k++) part(x - 1.225 + k * 0.35, g + 2.45, z, 0.35, 0.06, d + 0.5, k % 2 ? "#f4efe4" : "#c8463a", "block", [0.06, 0, 0]);
  part(x, g + 2.15, z + 0.72, 2.1, 0.55, 0.04, "#2a2d31");
  signs.board("cart", x, g + 2.15, z + 0.745, 2.0);
  vendor(FOOD_VENDORS[3][0], g, FOOD_VENDORS[3][1], 0.78, SHIRTS[3], "#2b2522", "#2c4f8f");
}

// --- The pojangmacha (KoreaModernSeoul draws the tent): a cook behind the counter.
{
  const pc = KOREA_SIGHTS.pojangmacha;
  vendor(pc.x + 0.25, 0, pc.z - 0.9, 0.72, SHIRTS[4], "#2b2522", "#f2f0ea");
}

// --- Dishes on every counter, with their menu tags --------------------------
const RAMEN = foodIndex("ramyeon");
for (const stall of FOOD_STALLS) {
  const menu = foodsAt(stall.id),
    xs = slots(stall);
  const market = stall.id === "bunsik" || stall.id === "hansik" || stall.id === "sweets";
  const top = stall.id === "cart" ? terrainHeightAt(stall.x, stall.z, "korea") + 1.09 : stall.top + (market ? 0 : 0.005);
  menu.forEach((f, k) => {
    const x = stall.x + xs[k];
    parts.push(...placeFood(f.id, x, top, stall.z + (market ? 0.36 : 0), market ? 1.3 : 0.62));
    if (market) signs.tag(f.id, x, 1.5, stall.z + 0.64, 1.3);
    else if (stall.id === "cart") signs.tag(f.id, x, terrainHeightAt(stall.x, stall.z, "korea") + 0.78, stall.z + 0.63, 0.95);
  });
}
const geometry = signs.geometry();

// --- Taps and prompts -------------------------------------------------------
const hitBox = new THREE.BoxGeometry(),
  hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
const HELD = FOODS.map((f) => placeFood(f.id, 0, 0, 0, 0.62));
heldArt.snack = (item) => <WorldSceneryParts parts={HELD[item.parcel ?? 0] ?? []} />;
FOODS.forEach((f, i) => (snackNames[i] = `${f.en} · ${f.ko}`));

function available() {
  const g = useGame.getState();
  return g.world === "korea" && g.scene === "hub" && !g.paused && !g.traveling && !g.overlayLocked && g.panel === "none" && !useGameMode.getState().active;
}
/** The stall in reach, unless a door, a villager or a side activity has it. */
function stallHere() {
  if (!available() || useGame.getState().near) return undefined;
  if (nearbyRegionalActivity("korea", runtime.x, runtime.z, useActivities.getState().play)) return undefined;
  return foodStallAt(runtime.x, runtime.z);
}
/** The dish nearest the player along the counter. */
function nearestDish(stall: FoodStall, x: number): FoodId {
  const xs = slots(stall),
    menu = foodsAt(stall.id);
  let best = 0;
  xs.forEach((sx, k) => {
    if (Math.abs(stall.x + sx - x) < Math.abs(stall.x + xs[best] - x)) best = k;
  });
  return menu[best].id;
}
/** A tap on a dish far away walks there first; the card opens on arrival. */
const pending = { stall: null as FoodStall | null, food: null as FoodId | null };
function tapStall(stall: FoodStall, e: ThreeEvent<PointerEvent>) {
  e.stopPropagation();
  if (!available()) return;
  const food = nearestDish(stall, e.point.x);
  if (foodStallAt(runtime.x, runtime.z) === stall) return openFood(stall.id, food);
  pending.stall = stall;
  pending.food = food;
  walkTo(stall.prompt[0], stall.prompt[1]);
}

export function FoodMarket() {
  const [near, setNear] = useState<FoodStall | null>(null);
  // The prompt rides along the counter with the player (half-metre steps).
  const [promptX, setPromptX] = useState(0);
  const [empty, setEmpty] = useState(true);
  const open = useFoodCard((s) => s.open !== null);
  const timer = useRef(0);
  const material = useMemo(() => foodSignMaterial(), []);
  useFrame((_, delta) => {
    timer.current += delta;
    if (timer.current < 0.15) return;
    timer.current = 0;
    const stall = stallHere() ?? null;
    setNear((old) => (old === stall ? old : stall));
    if (stall) {
      const [cx, , hx] = stall.zone;
      const x = stall.id === "hansik" || stall.id === "pocha" ? stall.prompt[0] : Math.round(Math.max(cx - hx, Math.min(cx + hx, runtime.x)) * 2) / 2;
      setPromptX((old) => (old === x ? old : x));
    }
    const free = !carriedIn("korea", useActivities.getState().play);
    setEmpty((old) => (old === free ? old : free));
    if (pending.stall) {
      if (runtime.target === null && stall === pending.stall && pending.food) openFood(stall.id, pending.food);
      if (runtime.target === null) pending.stall = pending.food = null;
    }
  });
  // Eating counts as tasting: a snack (or the ramen bowl) leaves your hands
  // without being dropped or served.
  useEffect(
    () =>
      useActivities.subscribe((s, prev) => {
        const a = prev.play,
          b = s.play,
          droppedNow = s.dropped !== prev.dropped && s.dropped;
        if (a.snack !== null && b.snack === null && !(droppedNow && droppedNow.kind === "snack")) taste(a.snack);
        else if (a.bowl && !b.bowl && a.mealsServed === b.mealsServed && !(droppedNow && droppedNow.kind === "ramen")) taste(RAMEN);
      }),
    [],
  );
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!is("interact", e.key) || e.repeat || e.isComposing) return;
      if (e.target instanceof HTMLElement && (e.target.matches("input,textarea,select") || e.target.isContentEditable)) return;
      const stall = stallHere();
      if (!stall) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      openFood(stall.id, nearestDish(stall, runtime.x));
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  // The card lives in the HUD layer (a DOM root of its own, this chunk only).
  useEffect(() => {
    if (!open) return;
    const host = document.createElement("div");
    (document.querySelector(".game-ui") ?? document.querySelector(".game-shell") ?? document.body).append(host);
    const root = createRoot(host);
    root.render(<FoodCard />);
    return () => {
      root.unmount();
      host.remove();
    };
  }, [open]);
  useEffect(() => () => useFoodCard.setState({ open: null }), []);
  return (
    <group name="korea-food-market">
      <WorldSceneryParts parts={parts} />
      <mesh geometry={geometry} material={material} dispose={null} />
      {FOOD_STALLS.map((s) => (
        <mesh
          key={s.id}
          geometry={hitBox}
          material={hitMaterial}
          position={[s.x, s.top + 0.35, s.z]}
          scale={[s.half * 2, 0.9, 1.3]}
          onPointerDown={(e) => tapStall(s, e)}
          dispose={null}
        />
      ))}
      {near && !open && (
        <Html position={[promptX, 2.2, near.prompt[1]]} center zIndexRange={[19, 0]}>
          <button
            type="button"
            className="side-quest-action"
            onPointerDown={(ev) => ev.stopPropagation()}
            onClick={() => openFood(near.id, nearestDish(near, runtime.x))}
          >
            <span lang="ko">{STALL_NAMES[near.id].ko}</span> · {STALL_NAMES[near.id].en} menu
            {empty && <KeyHint action="interact" />}
          </button>
        </Html>
      )}
    </group>
  );
}
