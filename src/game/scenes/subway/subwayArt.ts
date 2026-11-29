import * as THREE from "three";
import { LINE_COLOR, STATIONS, STATION_ORDER, type StationId } from "../../core/subway";

/**
 * The station's painted surfaces: three canvas textures, all drawn on ONE
 * unlit material program (MeshBasicMaterial + map):
 *   A  fixed art: posters, machines, wayfinding, tactile tiles, glass;
 *   B  the station's own dress (names, exit number, map, wall tiles),
 *      redrawn when the train arrives somewhere else;
 *   C  LED text (platform boards, the car's ticker, the door-top map),
 *      redrawn only when a line changes.
 * Original art throughout: no operator marks or real route maps.
 */
export const FONT =
  '"Apple SD Gothic Neo","Malgun Gothic","Noto Sans KR","Noto Sans CJK KR","WenQuanYi Zen Hei","Nanum Gothic",system-ui,sans-serif';

type Draw = (c: CanvasRenderingContext2D, w: number, h: number) => void;
export type Cell = { x: number; y: number; w: number; h: number };
export type Sheet = {
  canvas: HTMLCanvasElement;
  texture: THREE.CanvasTexture;
  cells: Record<string, Cell>;
  size: [number, number];
  /** UV rect of a cell, inset half a texel. */
  uv: (name: string) => [number, number, number, number];
};

/** Shelf-pack cells into a canvas of `w`×`h` (logical px; drawn at `scale`). */
function sheet(w: number, h: number, scale: number, layout: [string, number, number][]): Sheet {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  // First fit by decreasing height: each cell goes on the first shelf with
  // room and height for it, else opens a new shelf.
  const cells: Record<string, Cell> = {};
  const shelves: { y: number; h: number; x: number }[] = [];
  for (const [name, cw, ch] of [...layout].sort((a, b) => b[2] - a[2])) {
    let shelf = shelves.find((s) => s.h >= ch && s.x + cw <= w);
    if (!shelf) {
      const top = shelves.length ? shelves[shelves.length - 1].y + shelves[shelves.length - 1].h : 0;
      if (top + ch > h) throw new Error("subway atlas overflow");
      shelves.push((shelf = { y: top, h: ch, x: 0 }));
    }
    cells[name] = { x: shelf.x, y: shelf.y, w: cw, h: ch };
    shelf.x += cw;
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return {
    canvas,
    texture,
    cells,
    size: [w, h],
    uv: (name) => {
      const c = cells[name];
      return [(c.x + 0.5) / w, 1 - (c.y + c.h - 0.5) / h, (c.x + c.w - 0.5) / w, 1 - (c.y + 0.5) / h];
    },
  };
}
function paint(s: Sheet, scale: number, draws: Record<string, Draw>) {
  const c = s.canvas.getContext("2d")!;
  for (const [name, draw] of Object.entries(draws)) {
    const cell = s.cells[name];
    if (!cell) continue;
    c.save();
    c.scale(scale, scale);
    c.translate(cell.x, cell.y);
    c.beginPath();
    c.rect(0, 0, cell.w, cell.h);
    c.clip();
    draw(c, cell.w, cell.h);
    c.restore();
  }
  s.texture.needsUpdate = true;
}

// --- drawing helpers ---------------------------------------------------------
const text = (
  c: CanvasRenderingContext2D,
  t: string,
  x: number,
  y: number,
  px: number,
  color: string,
  weight = 700,
  align: CanvasTextAlign = "center",
  max?: number,
) => {
  c.font = `${weight} ${px}px ${FONT}`;
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  c.fillText(t, x, y, max);
};
const rect = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string) => {
  c.fillStyle = color;
  c.fillRect(x, y, w, h);
};
const round = (c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, color: string) => {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
};
/** The plain line roundel: a coloured circle with a 5. */
const roundel = (c: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  c.fillStyle = LINE_COLOR;
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fill();
  text(c, "5", x, y + r * 0.06, r * 1.35, "#ffffff", 800);
};
const exitBox = (c: CanvasRenderingContext2D, x: number, y: number, s: number, n: number) => {
  round(c, x, y, s, s, s * 0.12, "#f2c230");
  text(c, String(n), x + s / 2, y + s / 2 + 1, s * 0.72, "#1d1d1d", 800);
};

// --- A: fixed art ---------------------------------------------------------------
const A_LAYOUT: [string, number, number][] = [
  ["white", 32, 32],
  ["glass", 32, 32],
  ["dark", 32, 32],
  ["warm", 32, 32],
  ["tactile", 64, 64],
  ["mark", 128, 64],
  ["roundel", 64, 64],
  ["glow", 64, 64],
  ["platformSign", 512, 96],
  ["oos", 384, 64],
  ["clock", 128, 128],
  ["poster0", 192, 272],
  ["poster1", 192, 272],
  ["poster2", 192, 272],
  ["poster3", 192, 272],
  ["poster4", 192, 272],
  ["drinks", 192, 320],
  ["snacks", 192, 320],
  ["ticket", 160, 288],
  ["lockers", 256, 192],
  ["kiosk", 256, 256],
  ["counter", 256, 80],
  ["fire", 96, 160],
  ["mirror", 96, 160],
  ["cab", 256, 192],
  ["ad0", 256, 80],
  ["ad1", 256, 80],
  ["ad2", 256, 80],
  ["door1", 80, 40],
  ["door2", 80, 40],
  ["door3", 80, 40],
  ["door4", 80, 40],
  ["escalator", 64, 128],
  ["daylight", 256, 128],
  ["mouth", 128, 128],
  ["seat", 128, 32],
];
const DRINKS = [
  ["식혜", "Sikhye", "#e8d6a8"],
  ["보리차", "Barley tea", "#b98a4e"],
  ["유자", "Yuja", "#f2c230"],
  ["캔커피", "Can coffee", "#7a4b32"],
] as const;
export const DRINK_NAMES = DRINKS.map(([ko, en]) => `${ko} ${en}`);

function poster(c: CanvasRenderingContext2D, w: number, h: number, bg: string, ink: string, ko: string, en: string, sub: string, art: (c: CanvasRenderingContext2D) => void) {
  rect(c, 0, 0, w, h, "#f4f0e6");
  rect(c, 8, 8, w - 16, h - 16, bg);
  c.save();
  c.translate(8, 8);
  art(c);
  c.restore();
  rect(c, 8, h - 92, w - 16, 84, "rgba(255,255,255,0.9)");
  text(c, ko, w / 2, h - 70, 24, ink, 800, "center", w - 30);
  text(c, en, w / 2, h - 44, 16, ink, 700, "center", w - 30);
  text(c, sub, w / 2, h - 22, 12, "#555", 500, "center", w - 30);
}
const A_DRAW: Record<string, Draw> = {
  white: (c, w, h) => rect(c, 0, 0, w, h, "#ffffff"),
  glass: (c, w, h) => rect(c, 0, 0, w, h, "#cfeef0"),
  dark: (c, w, h) => rect(c, 0, 0, w, h, "#16181c"),
  warm: (c, w, h) => rect(c, 0, 0, w, h, "#ffe2a8"),
  tactile: (c, w, h) => {
    rect(c, 0, 0, w, h, "#f0c419");
    c.fillStyle = "#d9a80c";
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.beginPath();
      c.arc(8 + i * 16, 8 + j * 16, 4.5, 0, Math.PI * 2);
      c.fill();
    }
  },
  mark: (c, w, h) => {
    rect(c, 0, 0, w, h, "#d6d4ce");
    c.fillStyle = "#f0c419";
    for (const x of [18, 82]) {
      c.beginPath();
      c.moveTo(x, 12);
      c.lineTo(x + 28, 12);
      c.lineTo(x + 28, 36);
      c.lineTo(x + 38, 36);
      c.lineTo(x + 14, 58);
      c.lineTo(x - 10, 36);
      c.lineTo(x, 36);
      c.fill();
    }
    rect(c, 60, 4, 8, h - 8, LINE_COLOR);
  },
  roundel: (c, w) => roundel(c, w / 2, w / 2, w / 2 - 2),
  glow: (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
    g.addColorStop(0, "#fffbe8");
    g.addColorStop(0.35, "#ffe9a8");
    g.addColorStop(1, "#000000");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  },
  platformSign: (c, w, h) => {
    rect(c, 0, 0, w, h, "#20304f");
    rect(c, 0, h - 10, w, 10, LINE_COLOR);
    roundel(c, 52, h / 2 - 4, 30);
    text(c, "타는 곳", 200, h / 2 - 6, 46, "#ffffff", 800);
    text(c, "Platform", 360, h / 2 - 4, 30, "#d8deea", 600);
    text(c, "↓", 470, h / 2 - 4, 54, "#f2c230", 800);
  },
  oos: (c, w, h) => {
    rect(c, 0, 0, w, h, "#2b2b2e");
    text(c, "운행 종료", 100, h / 2, 30, "#f2c230", 800);
    text(c, "Out of service", 270, h / 2, 22, "#e9e9e9", 600);
  },
  clock: (c, w) => {
    const r = w / 2;
    c.fillStyle = "#30343a";
    c.beginPath();
    c.arc(r, r, r - 1, 0, Math.PI * 2);
    c.fill();
    c.fillStyle = "#f7f5ef";
    c.beginPath();
    c.arc(r, r, r - 9, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = "#30343a";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.lineWidth = i % 3 ? 2 : 5;
      c.beginPath();
      c.moveTo(r + Math.sin(a) * (r - 14), r - Math.cos(a) * (r - 14));
      c.lineTo(r + Math.sin(a) * (r - 24), r - Math.cos(a) * (r - 24));
      c.stroke();
    }
    c.lineCap = "round";
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(r, r);
    c.lineTo(r + 26, r - 18);
    c.stroke();
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(r, r);
    c.lineTo(r - 8, r - 42);
    c.stroke();
  },
  poster0: (c, w, h) =>
    poster(c, w, h, "#5da0d4", "#1d3f63", "한강 유람선", "Silver River cruise", "Pier · every 86 s", (c) => {
      rect(c, 0, 120, 176, 60, "#2f6fa8");
      c.fillStyle = "#ffffff";
      c.beginPath();
      c.moveTo(30, 118);
      c.lineTo(150, 118);
      c.lineTo(136, 138);
      c.lineTo(42, 138);
      c.fill();
      rect(c, 70, 96, 46, 22, "#f4f0e6");
      c.fillStyle = "#ffe27a";
      c.beginPath();
      c.arc(136, 42, 18, 0, Math.PI * 2);
      c.fill();
    }),
  poster1: (c, w, h) =>
    poster(c, w, h, "#8cc06b", "#2d4f22", "소나무 테라스 골프", "Pine Terraces Golf", "6 holes above the clouds", (c) => {
      rect(c, 0, 0, 176, 180, "#a9d8ef");
      c.fillStyle = "#ffffff";
      for (const [x, y] of [[40, 60], [120, 40]]) {
        c.beginPath();
        c.ellipse(x, y, 30, 12, 0, 0, Math.PI * 2);
        c.fill();
      }
      c.fillStyle = "#6aa84f";
      c.beginPath();
      c.ellipse(88, 170, 110, 50, 0, 0, Math.PI * 2);
      c.fill();
      rect(c, 112, 70, 3, 60, "#333");
      c.fillStyle = "#d9534f";
      c.beginPath();
      c.moveTo(115, 70);
      c.lineTo(140, 80);
      c.lineTo(115, 90);
      c.fill();
    }),
  poster2: (c, w, h) =>
    poster(c, w, h, "#2a2342", "#2a2342", "서울 시네마", "Seoul Cinema · Late show", "Tonight at the plaza", (c) => {
      for (let i = 0; i < 7; i++) {
        c.fillStyle = `rgba(255,226,140,${0.2 + i * 0.1})`;
        c.beginPath();
        c.arc(88, 90, 70 - i * 9, 0, Math.PI * 2);
        c.fill();
      }
      rect(c, 40, 60, 96, 60, "#f7f2e2");
      text(c, "★", 88, 90, 40, "#2a2342", 800);
    }),
  poster3: (c, w, h) =>
    poster(c, w, h, "#f2c230", "#5a3a00", "닫히는 문에 뛰어들지 마세요", "Do not run for closing doors", "Safety first · 안전 제일", (c) => {
      rect(c, 30, 30, 50, 130, "#555c66");
      rect(c, 96, 30, 50, 130, "#555c66");
      c.fillStyle = "#1d1d1d";
      c.beginPath();
      c.arc(88, 70, 12, 0, Math.PI * 2);
      c.fill();
      rect(c, 82, 84, 12, 40, "#1d1d1d");
      c.strokeStyle = "#d9312b";
      c.lineWidth = 10;
      c.beginPath();
      c.arc(88, 96, 62, 0, Math.PI * 2);
      c.moveTo(44, 52);
      c.lineTo(132, 140);
      c.stroke();
    }),
  poster4: (c, w, h) =>
    poster(c, w, h, "#e9e2d0", "#3b3325", "분실물 안내", "Lost and found", "Ask at the booth · 역무실", (c) => {
      c.fillStyle = "#e0b86d";
      c.beginPath();
      c.ellipse(88, 110, 74, 22, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.ellipse(88, 92, 40, 30, 0, Math.PI, 0);
      c.fill();
      rect(c, 50, 96, 76, 8, "#b0573a");
      text(c, "?", 150, 40, 40, "#3b3325", 800);
    }),
  drinks: (c, w, h) => {
    rect(c, 0, 0, w, h, "#c8463c");
    rect(c, 12, 12, w - 24, 196, "#1f2a33");
    DRINKS.forEach(([, , color], i) => {
      for (let k = 0; k < 4; k++) {
        const x = 26 + k * 38,
          y = 22 + i * 46;
        round(c, x, y, 26, 36, 6, color);
        rect(c, x + 4, y + 12, 18, 8, "rgba(255,255,255,0.55)");
        rect(c, x - 2, y + 40, 30, 4, "#e94c4c");
      }
    });
    text(c, "음료 Drinks", w / 2, 226, 22, "#ffffff", 800);
    rect(c, 30, 246, 90, 22, "#0d1a12");
    text(c, "1,200", 75, 257, 16, "#7cff9a", 700);
    rect(c, 132, 244, 34, 26, "#30363c");
    rect(c, 30, 284, w - 60, 26, "#1b1b1b");
  },
  snacks: (c, w, h) => {
    rect(c, 0, 0, w, h, "#3c7bc8");
    rect(c, 12, 12, w - 24, 196, "#eef3f7");
    const colors = ["#f2c230", "#e94c4c", "#6ab04c", "#9b59b6", "#e67e22"];
    for (let i = 0; i < 4; i++)
      for (let k = 0; k < 3; k++) round(c, 22 + k * 52, 22 + i * 46, 44, 36, 4, colors[(i + k) % colors.length]);
    text(c, "과자 Snacks", w / 2, 226, 22, "#ffffff", 800);
    rect(c, 30, 246, 90, 22, "#0d1a12");
    text(c, "1,500", 75, 257, 16, "#7cff9a", 700);
    rect(c, 30, 284, w - 60, 26, "#1b1b1b");
  },
  ticket: (c, w, h) => {
    rect(c, 0, 0, w, h, "#d7dbe0");
    rect(c, 14, 20, w - 28, 120, "#244b7a");
    roundel(c, 40, 46, 16);
    text(c, "교통카드 충전", w / 2 + 10, 46, 17, "#ffffff", 800);
    text(c, "Top up · Single ticket", w / 2, 76, 13, "#cfe0f5", 600);
    for (let i = 0; i < 3; i++) round(c, 24 + i * 40, 96, 32, 30, 4, "#f2c230");
    rect(c, 20, 160, w - 40, 24, "#30363c");
    rect(c, 50, 200, w - 100, 30, "#1b1b1b");
    text(c, "카드 Card", w / 2, 250, 14, "#30363c", 700);
  },
  lockers: (c, w, h) => {
    rect(c, 0, 0, w, h, "#8d9aa6");
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        rect(c, 6 + i * 62, 6 + j * 62, 56, 56, "#b9c4cd");
        rect(c, 50 + i * 62, 30 + j * 62, 6, 14, "#4a535b");
        text(c, String(11 + j * 4 + i), 20 + i * 62, 18 + j * 62, 12, "#333", 700);
      }
  },
  kiosk: (c, w, h) => {
    rect(c, 0, 0, w, h, "#6b8f71");
    rect(c, 0, 0, w, 54, "#2f4a35");
    text(c, "꽃집", 70, 28, 30, "#ffe9ef", 800);
    text(c, "Flowers", 180, 28, 20, "#ffe9ef", 600);
    for (let y = 64; y < h; y += 10) rect(c, 8, y, w - 16, 6, y % 20 ? "#aab3b8" : "#c3cbcf");
  },
  counter: (c, w, h) => {
    rect(c, 0, 0, w, h, "#2e7d4f");
    text(c, "편의점", 72, h / 2, 30, "#ffffff", 800);
    text(c, "Mini mart · 24", 182, h / 2, 18, "#d8f3e2", 600);
  },
  fire: (c, w, h) => {
    rect(c, 0, 0, w, h, "#c0392b");
    rect(c, 10, 34, w - 20, h - 44, "#e05a4c");
    text(c, "소화전", w / 2, 18, 18, "#ffffff", 800);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 4;
    c.beginPath();
    c.arc(w / 2, 96, 22, 0, Math.PI * 2);
    c.stroke();
  },
  mirror: (c, w, h) => {
    rect(c, 0, 0, w, h, "#9aa3ab");
    const g = c.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, "#e9f1f5");
    g.addColorStop(0.5, "#b9c8d1");
    g.addColorStop(1, "#dfe8ee");
    c.fillStyle = g;
    c.fillRect(6, 6, w - 12, h - 12);
  },
  cab: (c, w, h) => {
    rect(c, 0, 0, w, h, "#d7dbdf");
    round(c, 18, 18, w - 36, 90, 10, "#1b2430");
    rect(c, 70, 26, 116, 26, "#0b0d10");
    text(c, "5  공항 Airport", 128, 40, 15, "#ffb347", 700);
    rect(c, 0, 126, w, 18, LINE_COLOR);
    for (const x of [36, w - 36]) {
      c.fillStyle = "#fff8d8";
      c.beginPath();
      c.arc(x, 160, 12, 0, Math.PI * 2);
      c.fill();
    }
  },
  ad0: (c, w, h) => {
    rect(c, 0, 0, w, h, "#fff6e5");
    rect(c, 0, 0, 10, h, "#e67e22");
    text(c, "김밥 한 줄 어때요?", 136, 28, 20, "#5a3a00", 800);
    text(c, "Kimbap at the Plaza mart", 136, 56, 14, "#7a5a20", 600);
  },
  ad1: (c, w, h) => {
    rect(c, 0, 0, w, h, "#eaf3fb");
    rect(c, 0, 0, 10, h, "#3f6f9a");
    text(c, "여권 도장 모으기", 136, 28, 20, "#1d3f63", 800);
    text(c, "Collect Village Passport stamps", 136, 56, 13, "#3f6f9a", 600);
  },
  ad2: (c, w, h) => {
    rect(c, 0, 0, w, h, "#f2ecfa");
    rect(c, 0, 0, 10, h, LINE_COLOR);
    text(c, "노약자석 Priority seats", 136, 28, 18, "#4b2d6e", 800);
    text(c, "Please offer your seat", 136, 56, 14, "#6a4b8e", 600);
  },
  door1: (c, w, h) => doorNo(c, w, h, "5-1"),
  door2: (c, w, h) => doorNo(c, w, h, "5-2"),
  door3: (c, w, h) => doorNo(c, w, h, "5-3"),
  door4: (c, w, h) => doorNo(c, w, h, "5-4"),
  escalator: (c, w, h) => {
    rect(c, 0, 0, w, h, "#4a4f55");
    for (let y = 0; y < h; y += 8) rect(c, 0, y, w, 3, "#30343a");
    rect(c, 0, 0, w, 6, "#f0c419");
    rect(c, 0, h - 6, w, 6, "#f0c419");
  },
  daylight: (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#fffdf2");
    g.addColorStop(1, "#cfe6f2");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  },
  mouth: (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h * 0.6, 4, w / 2, h * 0.6, w * 0.7);
    g.addColorStop(0, "#050608");
    g.addColorStop(1, "#23262b");
    c.fillStyle = g;
    c.fillRect(0, 0, w, h);
  },
  seat: (c, w, h) => {
    rect(c, 0, 0, w, h, "#3b4f8a");
    for (let x = 0; x < w; x += 32) rect(c, x, 0, 2, h, "#2d3d6c");
  },
};
function doorNo(c: CanvasRenderingContext2D, w: number, h: number, label: string) {
  round(c, 2, 2, w - 4, h - 4, 8, LINE_COLOR);
  text(c, label, w / 2, h / 2 + 1, 24, "#ffffff", 800);
}

// --- B: the station's dress ------------------------------------------------------
const B_LAYOUT: [string, number, number][] = [
  ["nameWall", 640, 160],
  ["plate", 256, 96],
  ["exitSign", 384, 96],
  ["board", 384, 256],
  ["tiles", 256, 256],
  ["trackName", 384, 128],
  ["band", 256, 32],
];
const neighbours = (id: StationId) => {
  const i = STATION_ORDER.indexOf(id);
  return [STATION_ORDER[i - 1], STATION_ORDER[i + 1]].map((s) => (s ? STATIONS[s] : null));
};
function dress(id: StationId): Record<string, Draw> {
  const s = STATIONS[id];
  const [prev, next] = neighbours(id);
  const motif = (c: CanvasRenderingContext2D, x: number, y: number, size: number, ink: string) => {
    c.strokeStyle = ink;
    c.fillStyle = ink;
    c.lineWidth = size * 0.12;
    if (id === "pier") {
      c.beginPath();
      for (let k = 0; k <= 16; k++) {
        const px = x + (k / 16) * size,
          py = y + Math.sin((k / 16) * Math.PI * 2) * size * 0.16;
        if (k) c.lineTo(px, py);
        else c.moveTo(px, py);
      }
      c.stroke();
    } else if (id === "airport") {
      c.save();
      c.translate(x + size / 2, y);
      c.rotate(-0.5);
      c.beginPath();
      c.ellipse(0, 0, size * 0.48, size * 0.08, 0, 0, Math.PI * 2);
      c.fill();
      c.beginPath();
      c.moveTo(-size * 0.05, 0);
      c.lineTo(-size * 0.2, -size * 0.34);
      c.lineTo(size * 0.06, 0);
      c.lineTo(-size * 0.2, size * 0.34);
      c.fill();
      c.restore();
    } else {
      c.beginPath();
      c.arc(x + size / 2, y, size * 0.22, 0, Math.PI * 2);
      c.fill();
    }
  };
  return {
    nameWall: (c, w, h) => {
      rect(c, 0, 0, w, h, "#f6f4ef");
      rect(c, 0, 0, w, 16, s.accent);
      rect(c, 0, h - 30, w, 30, "#20304f");
      roundel(c, 64, 70, 38);
      text(c, s.ko, 300, 62, 64, "#1d2433", 800);
      text(c, s.en, 300, 112, 30, "#4b5466", 600);
      motif(c, 500, 74, 90, s.accent);
      text(c, prev ? `← ${prev.ko} ${prev.en}` : "", 20, h - 15, 18, "#ffffff", 600, "left");
      text(c, next ? `${next.ko} ${next.en} →` : "", w - 20, h - 15, 18, "#ffffff", 600, "right");
    },
    plate: (c, w, h) => {
      rect(c, 0, 0, w, h, "#20304f");
      rect(c, 0, h - 8, w, 8, s.accent);
      roundel(c, 34, h / 2 - 4, 20);
      text(c, s.ko, 150, 34, 32, "#ffffff", 800);
      text(c, s.en, 150, 66, 18, "#d8deea", 600);
    },
    exitSign: (c, w, h) => {
      rect(c, 0, 0, w, h, "#20304f");
      text(c, "나가는 곳", 110, h / 2 - 2, 38, "#ffffff", 800);
      text(c, "Exit ↑", 250, h / 2, 26, "#d8deea", 600);
      exitBox(c, w - 82, 14, 66, s.exit);
    },
    board: (c, w, h) => {
      rect(c, 0, 0, w, h, "#fbfaf6");
      rect(c, 0, 0, w, 40, "#20304f");
      text(c, "주변 안내 · Around this station", w / 2, 21, 18, "#ffffff", 700);
      // The river as a blue band; the line, three dots, this one ringed.
      c.fillStyle = "#9ccbe8";
      c.beginPath();
      c.moveTo(0, 150);
      c.bezierCurveTo(120, 120, 260, 190, w, 160);
      c.lineTo(w, 196);
      c.bezierCurveTo(260, 226, 120, 156, 0, 186);
      c.fill();
      text(c, "한강 Han River", 300, 214, 14, "#3f86c6", 700);
      rect(c, 60, 98, 264, 10, LINE_COLOR);
      STATION_ORDER.forEach((sid, i) => {
        const x = 60 + i * 132;
        c.fillStyle = sid === id ? "#ffffff" : LINE_COLOR;
        c.strokeStyle = LINE_COLOR;
        c.lineWidth = 6;
        c.beginPath();
        c.arc(x, 103, sid === id ? 16 : 11, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        text(c, STATIONS[sid].ko, x, 72, 18, "#1d2433", 800);
        text(c, STATIONS[sid].en, x, 134, 12, "#4b5466", 600);
      });
      text(c, "● 현재 위치 You are here", 20, h - 16, 13, "#1d2433", 700, "left");
      exitBox(c, w - 46, h - 40, 30, s.exit);
    },
    tiles: (c, w, h) => {
      rect(c, 0, 0, w, h, s.tile);
      c.fillStyle = "rgba(0,0,0,0.07)";
      for (let i = 0; i <= 16; i++) {
        c.fillRect(i * 16, 0, 1.5, h);
        c.fillRect(0, i * 16, w, 1.5);
      }
      rect(c, 0, 176, w, 32, s.accent);
      for (let x = 8; x < w; x += 64) motif(c, x, 192, 48, "rgba(255,255,255,0.85)");
    },
    trackName: (c, w, h) => {
      rect(c, 0, 0, w, h, "#f6f4ef");
      rect(c, 0, 0, 14, h, s.accent);
      roundel(c, 62, h / 2, 32);
      text(c, s.ko, 232, 52, 50, "#1d2433", 800, "center", 260);
      text(c, s.en, 232, 98, 24, "#4b5466", 600, "center", 260);
    },
    band: (c, w, h) => rect(c, 0, 0, w, h, s.accent),
  };
}

// --- C: LED text ------------------------------------------------------------------
const C_LAYOUT: [string, number, number][] = [
  ["board", 512, 128],
  ["ticker", 512, 64],
  ["gate", 256, 64],
  ["strip", 512, 64],
];
export type LedText = {
  board: [string, string];
  ticker: string;
  gate: string;
  strip: { at: number; next: number; blink: boolean };
};
function led(t: LedText, tick: number): Record<string, Draw> {
  return {
    board: (c, w, h) => {
      rect(c, 0, 0, w, h, "#101215");
      rect(c, 4, 4, w - 8, h - 8, "#05060a");
      text(c, t.board[0], 20, 38, 34, "#ffb347", 700, "left", w - 40);
      text(c, t.board[1], 20, 90, 26, "#7cd7ff", 600, "left", w - 40);
    },
    ticker: (c, w, h) => {
      rect(c, 0, 0, w, h, "#05060a");
      c.font = `700 30px ${FONT}`;
      const width = c.measureText(t.ticker).width + 80;
      const off = width > w - 20 ? -((tick * 70) % width) : 0;
      text(c, t.ticker, 12 + off, h / 2, 30, "#ff6b4a", 700, "left");
      if (off) text(c, t.ticker, 12 + off + width, h / 2, 30, "#ff6b4a", 700, "left");
    },
    gate: (c, w, h) => {
      rect(c, 0, 0, w, h, "#06120c");
      text(c, t.gate, w / 2, h / 2, 26, "#7cff9a", 700);
    },
    strip: (c, w, h) => {
      rect(c, 0, 0, w, h, "#f6f4ef");
      rect(c, 60, 28, w - 120, 8, LINE_COLOR);
      STATION_ORDER.forEach((sid, i) => {
        const x = 60 + i * ((w - 120) / 2);
        const lit = i === t.strip.next && t.strip.blink;
        c.fillStyle = i === t.strip.at ? "#ffffff" : lit ? "#ff6b4a" : LINE_COLOR;
        c.strokeStyle = LINE_COLOR;
        c.lineWidth = 4;
        c.beginPath();
        c.arc(x, 32, lit ? 12 : 9, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        text(c, STATIONS[sid].ko, x, 54, 13, "#1d2433", 700);
        text(c, STATIONS[sid].en, x, 10, 10, "#4b5466", 600);
      });
    },
  };
}

// --- The three sheets --------------------------------------------------------------
export type Art = { A: Sheet; B: Sheet; C: Sheet; scale: number };
export function createArt(low: boolean): Art {
  const scale = low ? 0.5 : 1;
  const A = sheet(1024, 1024, scale, A_LAYOUT);
  const B = sheet(1024, 512, scale, B_LAYOUT);
  const C = sheet(1024, 256, scale, C_LAYOUT);
  paint(A, scale, A_DRAW);
  return { A, B, C, scale };
}
export function paintStation(art: Art, id: StationId) {
  paint(art.B, art.scale, dress(id));
}
export function paintLed(art: Art, t: LedText, tick: number) {
  paint(art.C, art.scale, led(t, tick));
}
export function disposeArt(art: Art) {
  for (const s of [art.A, art.B, art.C]) s.texture.dispose();
}
