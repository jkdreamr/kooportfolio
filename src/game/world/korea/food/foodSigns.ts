/**
 * The market's signs: one canvas atlas (a hanging board per stall, a menu tag
 * per food, Hangul over English) drawn as quads in one geometry. The material
 * is the district sign material's twin (same shader and program key, its own
 * atlas), so it lights up after dusk with the rest of Seoul and links no new
 * program.
 */
import * as THREE from "three";
import { signMaterial } from "../signs";
import { FOODS, STALL_NAMES, won, type FoodId } from "./foods";
import type { FoodStallId } from "./stalls";

const W = 1024,
  H = 768;
const BOARD = { w: 512, h: 128 },
  TAG = { w: 256, h: 96 };
const BOARDS: FoodStallId[] = ["bunsik", "hansik", "sweets", "cart"];
const boardCell = (id: FoodStallId) => {
  const i = BOARDS.indexOf(id);
  return [(i % 2) * BOARD.w, Math.floor(i / 2) * BOARD.h, BOARD.w, BOARD.h] as const;
};
const tagCell = (id: FoodId) => {
  const i = FOODS.findIndex((f) => f.id === id);
  return [(i % 4) * TAG.w, 256 + Math.floor(i / 4) * TAG.h, TAG.w, TAG.h] as const;
};
export const BOARD_COLORS: Record<FoodStallId, [string, string]> = {
  bunsik: ["#c8352b", "#ffe9b0"],
  hansik: ["#1f6f5c", "#fff4dc"],
  sweets: ["#d4568a", "#fff6e8"],
  cart: ["#2c4f8f", "#ffe9b0"],
  pocha: ["#b8352b", "#fff4dc"],
};
const FONT =
  '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR","WenQuanYi Zen Hei","Nanum Gothic",sans-serif';

function paint(c: CanvasRenderingContext2D) {
  const text = (x: number, y: number, value: string, color: string, size: number, weight = 700, maxW = 9999) => {
    c.fillStyle = color;
    c.font = `${weight} ${size}px ${FONT}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(value, x, y, maxW);
  };
  c.fillStyle = "#f4efe4";
  c.fillRect(0, 0, W, H);
  for (const id of BOARDS) {
    const [x, y, w, h] = boardCell(id),
      [bg, ink] = BOARD_COLORS[id];
    c.fillStyle = bg;
    c.fillRect(x, y, w, h);
    c.strokeStyle = ink;
    c.lineWidth = 5;
    c.strokeRect(x + 8, y + 8, w - 16, h - 16);
    const name = id === "cart" ? "닭꼬치 · 회오리감자" : STALL_NAMES[id].ko;
    const en = id === "cart" ? "Chicken skewers · Tornado potato" : STALL_NAMES[id].en.toUpperCase();
    text(x + w / 2, y + 52, name, ink, id === "cart" ? 48 : 62, 800, w - 40);
    text(x + w / 2, y + 102, en, ink, 24, 700, w - 40);
  }
  for (const f of FOODS) {
    const [x, y, w, h] = tagCell(f.id);
    c.fillStyle = "#fbf6e6";
    c.fillRect(x + 2, y + 2, w - 4, h - 4);
    c.fillStyle = BOARD_COLORS[f.stall][0];
    c.fillRect(x + 2, y + 2, w - 4, 8);
    text(x + w / 2, y + 38, f.ko, "#2b2420", 36, 800, w - 16);
    text(x + w / 2 - 34, y + 74, f.en, "#5b5148", 16, 600, 150);
    text(x + w - 40, y + 74, won(f.won), BOARD_COLORS[f.stall][0], 18, 800, 72);
  }
}

let material: THREE.MeshBasicMaterial | null = null;
export function foodSignMaterial() {
  if (material) return material;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (ctx) paint(ctx);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  const twin = signMaterial();
  material = new THREE.MeshBasicMaterial({ map, vertexColors: true, toneMapped: true });
  material.onBeforeCompile = twin.onBeforeCompile;
  material.customProgramCacheKey = twin.customProgramCacheKey;
  return material;
}

/** Quads facing +z (or `rotY`), packed into one geometry. */
export class FoodSigns {
  private pos: number[] = [];
  private uv: number[] = [];
  private col: number[] = [];
  private light: number[] = [];
  private quad(x: number, y: number, z: number, w: number, h: number, cell: readonly [number, number, number, number], rotY: number) {
    const [cx, cy, cw, ch] = cell;
    const u0 = (cx + 1) / W,
      u1 = (cx + cw - 1) / W,
      v0 = 1 - (cy + ch - 1) / H,
      v1 = 1 - (cy + 1) / H;
    const rx = Math.cos(rotY) * (w / 2),
      rz = -Math.sin(rotY) * (w / 2);
    const corner = (sx: number, sy: number) => [x + rx * sx, y + (h / 2) * sy, z + rz * sx];
    const a = corner(-1, -1),
      b = corner(1, -1),
      c = corner(1, 1),
      d = corner(-1, 1);
    this.pos.push(...a, ...b, ...c, ...a, ...c, ...d);
    this.uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    for (let i = 0; i < 6; i++) {
      this.col.push(1, 1, 1);
      // Day brightness, night brightness, no warm glow (signs.ts LIGHT.sign).
      this.light.push(0.92, 1.18, 0);
    }
  }
  board(id: FoodStallId, x: number, y: number, z: number, w: number, rotY = 0) {
    this.quad(x, y, z, w, w / 4, boardCell(id), rotY);
  }
  tag(id: FoodId, x: number, y: number, z: number, w: number, rotY = 0) {
    this.quad(x, y, z, w, (w * TAG.h) / TAG.w, tagCell(id), rotY);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute("aLight", new THREE.Float32BufferAttribute(this.light, 3));
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
}
