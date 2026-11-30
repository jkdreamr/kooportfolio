/**
 * Food card illustrations: each dish drawn with the 2D canvas API on a
 * 480 x 280 board (a warm backdrop and a wooden counter). No images, no
 * fonts beyond the system's. Deterministic: a seeded random scatters the
 * pieces so a dish looks the same every time it is opened.
 */
import type { FoodId } from "./foods";

type C = CanvasRenderingContext2D;
type Fill = string | CanvasGradient;
export const ART_W = 480,
  ART_H = 280;

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const TAU = Math.PI * 2;

function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: Fill, rot = 0) {
  c.beginPath();
  c.ellipse(x, y, rx, ry, rot, 0, TAU);
  c.fillStyle = fill;
  c.fill();
}
function rrect(c: C, x: number, y: number, w: number, h: number, r: number, fill: Fill) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = fill;
  c.fill();
}
function grad(c: C, x0: number, y0: number, x1: number, y1: number, stops: string[]) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function radial(c: C, x: number, y: number, r: number, inner: string, outer: string) {
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  return g;
}
/** Soft contact shadow under a dish. */
function shadow(c: C, x: number, y: number, rx: number, ry: number) {
  const g = c.createRadialGradient(x, y, 0, x, y, rx);
  g.addColorStop(0, "rgba(40,24,10,0.35)");
  g.addColorStop(1, "rgba(40,24,10,0)");
  c.save();
  c.scale(1, ry / rx);
  c.fillStyle = g;
  c.fillRect(x - rx, y * (rx / ry) - rx, rx * 2, rx * 2);
  c.restore();
}
function steam(c: C, x: number, y: number, n = 3, h = 70) {
  c.save();
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const sx = x + (i - (n - 1) / 2) * 26;
    c.beginPath();
    c.moveTo(sx, y);
    for (let k = 1; k <= 6; k++) c.lineTo(sx + Math.sin(k * 1.3 + i) * 7, y - (k * h) / 6);
    c.strokeStyle = `rgba(255,255,255,${0.45 - i * 0.06})`;
    c.lineWidth = 6 - i;
    c.stroke();
  }
  c.restore();
}
/** A plate seen from above at a slant. */
function plate(c: C, x: number, y: number, rx: number, ry: number, rim = "#f4f1ea", well = "#e7e2d6") {
  shadow(c, x, y + ry * 0.35, rx * 1.15, ry * 1.1);
  ellipse(c, x, y + 5, rx, ry, "#cfc8b8");
  ellipse(c, x, y, rx, ry, rim);
  ellipse(c, x, y + 2, rx * 0.78, ry * 0.74, well);
}
/** A bowl: rim ellipse at (x, y), body below. Returns nothing; draw contents inside rx*0.9. */
function bowl(c: C, x: number, y: number, rx: number, ry: number, depth: number, body: string, inner: string, contents: string) {
  shadow(c, x, y + depth + ry * 0.2, rx * 1.1, ry * 0.8);
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI);
  c.bezierCurveTo(x - rx * 0.8, y + depth, x + rx * 0.8, y + depth, x + rx, y);
  c.fillStyle = body;
  c.fill();
  ellipse(c, x, y, rx, ry, inner);
  ellipse(c, x, y + 2, rx * 0.9, ry * 0.85, contents);
}
function bg(c: C, top: string, bottom: string) {
  c.fillStyle = grad(c, 0, 0, 0, ART_H, [top, bottom]);
  c.fillRect(0, 0, ART_W, ART_H);
  // Warm lamp glow behind the dish.
  const g = c.createRadialGradient(ART_W / 2, 90, 10, ART_W / 2, 90, 260);
  g.addColorStop(0, "rgba(255,240,200,0.55)");
  g.addColorStop(1, "rgba(255,240,200,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, ART_W, ART_H);
  // The counter: wood planks.
  c.fillStyle = grad(c, 0, 170, 0, ART_H, ["#b98a5a", "#8d6239"]);
  c.fillRect(0, 170, ART_W, ART_H - 170);
  c.strokeStyle = "rgba(70,40,15,0.25)";
  c.lineWidth = 2;
  for (const y of [205, 240]) {
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(ART_W, y);
    c.stroke();
  }
  c.fillStyle = "rgba(255,255,255,0.18)";
  c.fillRect(0, 170, ART_W, 3);
}
function stick(c: C, x0: number, y0: number, x1: number, y1: number, w = 5) {
  c.beginPath();
  c.moveTo(x0, y0);
  c.lineTo(x1, y1);
  c.strokeStyle = "#d9bf8c";
  c.lineWidth = w;
  c.lineCap = "round";
  c.stroke();
}
function seeds(c: C, x: number, y: number, rx: number, ry: number, n: number, color = "#f6ecd2") {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU,
      d = Math.sqrt(rnd());
    ellipse(c, x + Math.cos(a) * rx * d, y + Math.sin(a) * ry * d, 2.2, 1.2, color, rnd() * 3);
  }
}
function onion(c: C, x: number, y: number, rx: number, ry: number, n: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd() * TAU,
      d = Math.sqrt(rnd());
    const px = x + Math.cos(a) * rx * d,
      py = y + Math.sin(a) * ry * d;
    ellipse(c, px, py, 5, 3.5, "#5f9e3c");
    ellipse(c, px, py, 3, 2, "#a9d27a");
  }
}
function smallDish(c: C, x: number, y: number, fill: string, r = 30) {
  shadow(c, x, y + 8, r * 1.2, r * 0.45);
  ellipse(c, x, y + 3, r, r * 0.42, "#c9c2b2");
  ellipse(c, x, y, r, r * 0.42, "#f2efe8");
  ellipse(c, x, y + 1, r * 0.75, r * 0.3, fill);
}
function gloss(c: C, x: number, y: number, rx: number, ry: number, a = 0.35) {
  ellipse(c, x, y, rx, ry, `rgba(255,255,255,${a})`, -0.4);
}

const draw: Record<FoodId, (c: C) => void> = {
  tteokbokki(c) {
    bg(c, "#f3c9a0", "#e79a6f");
    plate(c, 240, 175, 170, 70, "#4f8f5f", "#3f7a50");
    ellipse(c, 240, 178, 140, 55, "#c8361f");
    ellipse(c, 230, 172, 110, 40, "#d9472a");
    for (let i = 0; i < 16; i++) {
      const x = 130 + rnd() * 220,
        y = 150 + rnd() * 52,
        a = rnd() * Math.PI;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      rrect(c, -22, -8, 44, 16, 8, "#f1d2b8");
      rrect(c, -22, -8, 44, 16, 8, "rgba(220,70,30,0.55)");
      rrect(c, -16, -6, 26, 4, 2, "rgba(255,255,255,0.45)");
      c.restore();
    }
    for (let i = 0; i < 4; i++) {
      const x = 150 + i * 55 + rnd() * 10,
        y = 160 + rnd() * 30;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + 26, y - 6);
      c.lineTo(x + 18, y + 16);
      c.closePath();
      c.fillStyle = "#e9b67a";
      c.fill();
    }
    ellipse(c, 300, 168, 24, 17, "#fbf7ee");
    ellipse(c, 302, 168, 11, 9, "#f2b62e");
    onion(c, 240, 172, 120, 40, 14);
    steam(c, 240, 110);
  },
  eomuk(c) {
    bg(c, "#cfe0e6", "#9fbcc8");
    shadow(c, 220, 222, 190, 30);
    rrect(c, 60, 150, 320, 70, 10, "#9aa3a8");
    rrect(c, 66, 152, 308, 40, 8, "#c99a52");
    rrect(c, 66, 152, 308, 40, 8, "rgba(255,230,170,0.35)");
    for (let i = 0; i < 6; i++) {
      const x = 95 + i * 48;
      stick(c, x + 18, 175, x - 4, 62, 4);
      c.beginPath();
      for (let k = 0; k <= 5; k++) {
        const y = 92 + k * 14;
        c.lineTo(x + (k % 2 ? 16 : -8) + (62 - y) * -0.19, y);
      }
      for (let k = 5; k >= 0; k--) {
        const y = 92 + k * 14;
        c.lineTo(x + (k % 2 ? 32 : 8) + (62 - y) * -0.19, y + 6);
      }
      c.closePath();
      c.fillStyle = "#e3b77b";
      c.fill();
      c.strokeStyle = "#c08f52";
      c.lineWidth = 2;
      c.stroke();
    }
    // Paper cup of broth.
    shadow(c, 410, 238, 40, 10);
    c.beginPath();
    c.moveTo(380, 170);
    c.lineTo(440, 170);
    c.lineTo(432, 236);
    c.lineTo(388, 236);
    c.closePath();
    c.fillStyle = "#f4f0e6";
    c.fill();
    ellipse(c, 410, 170, 30, 9, "#d8b47a");
    steam(c, 410, 160, 2, 50);
  },
  gimbap(c) {
    bg(c, "#e2ecd2", "#b9cf9c");
    plate(c, 240, 180, 190, 62);
    for (let i = 0; i < 9; i++) {
      const x = 95 + i * 36,
        y = 172 + Math.sin(i) * 6;
      ellipse(c, x, y + 6, 26, 24, "#1d2a1c");
      ellipse(c, x, y, 26, 24, "#253522");
      ellipse(c, x, y, 22, 20, "#f7f4ec");
      const fill = ["#f3d23c", "#e5772c", "#3e8a3a", "#f6e08a", "#e88c9a"];
      fill.forEach((f, k) => {
        const a = (k / fill.length) * TAU + i;
        ellipse(c, x + Math.cos(a) * 8, y + Math.sin(a) * 7, 5, 4.5, f);
      });
      ellipse(c, x, y, 4, 4, "#c8462f");
      seeds(c, x, y, 18, 16, 4);
    }
    gloss(c, 160, 160, 30, 6, 0.25);
  },
  sundae(c) {
    bg(c, "#e9d5c8", "#c9a593");
    plate(c, 220, 180, 170, 62);
    for (let i = 0; i < 12; i++) {
      const x = 105 + (i % 6) * 42 + (i > 5 ? 20 : 0),
        y = i > 5 ? 192 : 160;
      ellipse(c, x, y + 5, 24, 18, "#2b1c22");
      ellipse(c, x, y, 24, 18, "#4a3038");
      for (let k = 0; k < 9; k++) ellipse(c, x + (rnd() - 0.5) * 32, y + (rnd() - 0.5) * 22, 2.5, 1.5, "#8e6f74", rnd() * 3);
      gloss(c, x - 8, y - 6, 8, 3, 0.25);
    }
    smallDish(c, 410, 200, "#e8e2d4");
    seeds(c, 410, 201, 18, 6, 26, "#3a3634");
  },
  twigim(c) {
    bg(c, "#f4dfb0", "#e2b874");
    shadow(c, 240, 215, 180, 26);
    c.beginPath();
    c.moveTo(80, 140);
    c.lineTo(400, 140);
    c.lineTo(370, 215);
    c.lineTo(110, 215);
    c.closePath();
    c.fillStyle = "#f7f3e8";
    c.fill();
    const piece = (x: number, y: number, w: number, h: number, a: number, col: string) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      c.beginPath();
      for (let k = 0; k < 14; k++) {
        const t = (k / 14) * TAU,
          r = 1 + (rnd() - 0.5) * 0.18;
        c.lineTo(Math.cos(t) * w * r, Math.sin(t) * h * r);
      }
      c.closePath();
      c.fillStyle = col;
      c.fill();
      for (let k = 0; k < 8; k++) ellipse(c, (rnd() - 0.5) * w * 1.4, (rnd() - 0.5) * h * 1.2, 3, 2, "rgba(255,240,190,0.6)");
      c.restore();
    };
    for (let i = 0; i < 9; i++) piece(120 + (i % 5) * 60, 140 + Math.floor(i / 5) * 34, 34, 18, rnd() - 0.5, i % 3 ? "#d9a14a" : "#c98a35");
    // A gimmari roll showing its seaweed.
    piece(250, 120, 40, 15, -0.15, "#d6a04d");
    rrect(c, 285, 110, 10, 20, 4, "#2f3a26");
  },
  japchae(c) {
    bg(c, "#efe0c8", "#d6b98d");
    plate(c, 240, 180, 180, 64);
    c.lineCap = "round";
    for (let i = 0; i < 70; i++) {
      const x = 130 + rnd() * 220,
        y = 150 + rnd() * 55;
      c.beginPath();
      c.moveTo(x, y);
      c.bezierCurveTo(x + 30, y - 25 + rnd() * 50, x - 40, y - 20 + rnd() * 40, x + (rnd() - 0.5) * 90, y + (rnd() - 0.5) * 20);
      c.strokeStyle = i % 3 ? "rgba(122,78,40,0.8)" : "rgba(170,120,70,0.8)";
      c.lineWidth = 3;
      c.stroke();
    }
    for (let i = 0; i < 18; i++) {
      const x = 140 + rnd() * 200,
        y = 150 + rnd() * 50,
        a = rnd() * Math.PI;
      c.save();
      c.translate(x, y);
      c.rotate(a);
      rrect(c, -12, -2, 24, 4, 2, ["#e5772c", "#3e8a3a", "#6b4a3a", "#f1e3b0"][i % 4]);
      c.restore();
    }
    seeds(c, 240, 172, 100, 34, 30);
    gloss(c, 210, 150, 60, 8, 0.2);
  },
  mandu(c) {
    bg(c, "#e9e2cf", "#c8bb98");
    shadow(c, 220, 215, 180, 30);
    ellipse(c, 220, 182, 165, 62, "#b08a4f");
    ellipse(c, 220, 175, 158, 56, "#d4b073");
    c.strokeStyle = "rgba(120,85,40,0.35)";
    c.lineWidth = 1.5;
    for (let i = -150; i < 160; i += 12) {
      c.beginPath();
      c.moveTo(220 + i, 125);
      c.lineTo(220 + i + 20, 230);
      c.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const x = 130 + (i % 3) * 90 + (i > 2 ? 40 : 0),
        y = i > 2 ? 195 : 160;
      c.beginPath();
      c.moveTo(x - 38, y + 10);
      c.quadraticCurveTo(x, y - 46, x + 38, y + 10);
      c.quadraticCurveTo(x, y + 22, x - 38, y + 10);
      c.fillStyle = radial(c, x, y, 40, "#fffaf0", "#e6dcc4");
      c.fill();
      c.strokeStyle = "#cfc2a2";
      c.lineWidth = 2;
      for (let k = -2; k <= 2; k++) {
        c.beginPath();
        c.moveTo(x + k * 10, y - 16 + Math.abs(k) * 4);
        c.lineTo(x + k * 12, y - 4);
        c.stroke();
      }
    }
    smallDish(c, 420, 215, "#5b3420", 28);
    steam(c, 220, 120);
  },
  ramyeon(c) {
    bg(c, "#f2d7a4", "#dcae64");
    shadow(c, 230, 230, 180, 28);
    // A yellow aluminium pot (nambi) with handles.
    rrect(c, 40, 150, 50, 14, 6, "#c79a2e");
    rrect(c, 370, 150, 50, 14, 6, "#c79a2e");
    c.beginPath();
    c.ellipse(230, 150, 160, 52, 0, 0, Math.PI);
    c.lineTo(80, 210);
    c.ellipse(230, 210, 150, 30, 0, Math.PI, 0, true);
    c.closePath();
    c.fillStyle = grad(c, 70, 0, 390, 0, ["#c9962a", "#f3cf63", "#d3a53a"]);
    c.fill();
    ellipse(c, 230, 150, 160, 52, "#e8bd48");
    ellipse(c, 230, 154, 148, 45, "#c6421f");
    c.lineWidth = 3.5;
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      const y = 130 + rnd() * 45;
      c.moveTo(110 + rnd() * 40, y);
      for (let k = 0; k < 10; k++) c.lineTo(110 + k * 24 + rnd() * 6, y + Math.sin(k * 1.7 + i) * 6);
      c.strokeStyle = "#f2d38f";
      c.stroke();
    }
    ellipse(c, 270, 150, 34, 22, "#fbf7ee");
    ellipse(c, 274, 151, 14, 11, "#f3b52e");
    onion(c, 220, 152, 110, 30, 12);
    steam(c, 230, 100);
  },
  "kimchi-jjigae"(c) {
    bg(c, "#efcfb4", "#cf9a77");
    bowl(c, 215, 150, 140, 45, 85, "#3d2a22", "#5a4034", "#c33a1c");
    for (let i = 0; i < 6; i++) {
      const x = 130 + rnd() * 170,
        y = 140 + rnd() * 25;
      rrect(c, x, y, 26, 20, 3, "#f6f1e3");
    }
    for (let i = 0; i < 8; i++) {
      const x = 120 + rnd() * 190,
        y = 135 + rnd() * 30;
      ellipse(c, x, y, 18, 8, "#e07a3a", rnd() * 3);
      ellipse(c, x, y, 10, 4, "#f2c39a", rnd() * 3);
    }
    for (let i = 0; i < 4; i++) ellipse(c, 150 + i * 40, 150 + rnd() * 15, 14, 7, "#e8c3b0", rnd());
    for (let i = 0; i < 10; i++) {
      const x = 120 + rnd() * 190,
        y = 135 + rnd() * 35;
      c.beginPath();
      c.arc(x, y, 3 + rnd() * 4, 0, TAU);
      c.strokeStyle = "rgba(255,200,170,0.6)";
      c.lineWidth = 1.5;
      c.stroke();
    }
    onion(c, 215, 145, 110, 25, 8);
    steam(c, 215, 95);
    // Rice and a side dish of kimchi.
    bowl(c, 410, 190, 48, 16, 34, "#e9e4d8", "#f7f4ec", "#fbfaf6");
    smallDish(c, 70, 220, "#d4502a", 34);
  },
  bibimbap(c) {
    bg(c, "#e7dcc6", "#c4ae86");
    bowl(c, 240, 150, 160, 55, 80, "#2e2e30", "#48484c", "#efe9da");
    const parts = ["#3e8a3a", "#e5772c", "#f1e8c8", "#7a4a2a", "#5c2f2a", "#6aa84f", "#e2b33c"];
    parts.forEach((col, k) => {
      const a0 = (k / parts.length) * TAU,
        a1 = ((k + 1) / parts.length) * TAU;
      c.beginPath();
      c.moveTo(240, 152);
      c.ellipse(240, 152, 138, 46, 0, a0, a1);
      c.closePath();
      c.fillStyle = col;
      c.fill();
      c.strokeStyle = "rgba(0,0,0,0.12)";
      c.lineWidth = 2;
      c.stroke();
      for (let i = 0; i < 10; i++) {
        const t = a0 + rnd() * (a1 - a0),
          d = 0.4 + rnd() * 0.5;
        ellipse(c, 240 + Math.cos(t) * 138 * d, 152 + Math.sin(t) * 46 * d, 7, 2, "rgba(255,255,255,0.18)", t);
      }
    });
    ellipse(c, 240, 150, 50, 22, "#fbf8ef");
    ellipse(c, 236, 147, 20, 12, "#f3b52e");
    gloss(c, 230, 143, 8, 3, 0.5);
    ellipse(c, 280, 150, 14, 8, "#b8261c");
    seeds(c, 240, 150, 120, 40, 20);
  },
  hotteok(c) {
    bg(c, "#f0d9b5", "#d9b07a");
    for (const [x, y, r] of [
      [150, 175, 70],
      [300, 165, 74],
    ] as const) {
      shadow(c, x, y + 30, r * 1.2, 22);
      ellipse(c, x, y + 6, r, r * 0.45, "#a8622a");
      ellipse(c, x, y, r, r * 0.45, radial(c, x, y, r, "#f2c062", "#c27a2e"));
      for (let i = 0; i < 6; i++) ellipse(c, x + (rnd() - 0.5) * r, y + (rnd() - 0.5) * r * 0.4, 10, 4, "rgba(120,60,20,0.35)", rnd());
    }
    // The bitten one shows the syrup and seeds.
    ellipse(c, 330, 160, 30, 12, "#6b3412");
    ellipse(c, 330, 158, 24, 9, "#8d4a1a");
    seeds(c, 330, 158, 22, 8, 12, "#d8c08a");
    gloss(c, 320, 155, 10, 3, 0.4);
    steam(c, 230, 120, 3, 60);
  },
  bungeoppang(c) {
    bg(c, "#e8d9bd", "#c9a878");
    const fish = (x: number, y: number, s: number, bite = false) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      shadow(c, 0, 32, 90, 14);
      c.beginPath();
      c.moveTo(-70, 0);
      c.quadraticCurveTo(-30, -42, 40, -18);
      c.lineTo(78, -34);
      c.lineTo(70, 0);
      c.lineTo(78, 34);
      c.lineTo(40, 18);
      c.quadraticCurveTo(-30, 42, -70, 0);
      c.fillStyle = grad(c, 0, -40, 0, 40, ["#d99a45", "#b5702c"]);
      c.fill();
      c.strokeStyle = "rgba(110,60,20,0.45)";
      c.lineWidth = 2;
      for (let i = 0; i < 4; i++)
        for (let k = 0; k < 3; k++) {
          c.beginPath();
          c.arc(-20 + i * 14, -12 + k * 12, 6, 0.3, Math.PI - 0.3);
          c.stroke();
        }
      ellipse(c, -48, -6, 5, 5, "#6a3a14");
      if (bite) {
        ellipse(c, -70, 4, 24, 20, "#e8d9bd");
        ellipse(c, -55, 4, 12, 13, "#5a1f1f");
      }
      c.restore();
    };
    fish(245, 112, 0.8);
    fish(140, 185, 1);
    fish(345, 188, 1, true);
  },
  "gyeran-ppang"(c) {
    bg(c, "#f2e2bf", "#dbbd84");
    for (const [x, y] of [
      [140, 175],
      [250, 160],
      [360, 178],
    ] as const) {
      shadow(c, x, y + 32, 70, 14);
      rrect(c, x - 50, y - 18, 100, 50, 18, "#b97434");
      rrect(c, x - 50, y - 24, 100, 46, 18, grad(c, 0, y - 24, 0, y + 20, ["#e8a654", "#c9843c"]));
      ellipse(c, x, y - 14, 38, 16, "#fbf6e8");
      ellipse(c, x + 4, y - 16, 14, 9, "#f0a91e");
      gloss(c, x, y - 18, 6, 2.5, 0.6);
      seeds(c, x, y - 12, 34, 12, 4, "#5b8d3b");
    }
  },
  patbingsu(c) {
    bg(c, "#d9e8ee", "#a9c9d6");
    shadow(c, 240, 230, 130, 18);
    // Glass bowl.
    c.beginPath();
    c.moveTo(130, 150);
    c.quadraticCurveTo(140, 225, 240, 228);
    c.quadraticCurveTo(340, 225, 350, 150);
    c.closePath();
    c.fillStyle = "rgba(220,240,250,0.65)";
    c.fill();
    c.strokeStyle = "rgba(255,255,255,0.9)";
    c.lineWidth = 3;
    c.stroke();
    // Snow mound.
    c.beginPath();
    c.moveTo(135, 155);
    c.quadraticCurveTo(160, 60, 240, 50);
    c.quadraticCurveTo(320, 60, 345, 155);
    c.closePath();
    c.fillStyle = radial(c, 220, 90, 140, "#ffffff", "#e5edf0");
    c.fill();
    for (let i = 0; i < 40; i++) ellipse(c, 150 + rnd() * 180, 70 + rnd() * 80, 2, 2, "rgba(200,215,225,0.8)");
    // Red beans on top.
    ellipse(c, 240, 70, 60, 22, "#6d1f24");
    for (let i = 0; i < 26; i++) ellipse(c, 190 + rnd() * 100, 58 + rnd() * 24, 5, 4, "#8a2b30");
    for (let i = 0; i < 5; i++) rrect(c, 160 + i * 30, 100 + rnd() * 30, 18, 14, 4, "#e9dcc0");
    c.beginPath();
    c.moveTo(180, 90);
    c.bezierCurveTo(220, 120, 260, 80, 310, 120);
    c.strokeStyle = "rgba(255,250,235,0.9)";
    c.lineWidth = 6;
    c.stroke();
  },
  "banana-milk"(c) {
    bg(c, "#fbf0c2", "#efd47a");
    const bottle = (x: number, y: number, s: number) => {
      c.save();
      c.translate(x, y);
      c.scale(s, s);
      shadow(c, 0, 92, 70, 12);
      c.beginPath();
      c.moveTo(-22, -70);
      c.lineTo(22, -70);
      c.quadraticCurveTo(26, -40, 56, -20);
      c.quadraticCurveTo(70, 30, 52, 80);
      c.quadraticCurveTo(0, 96, -52, 80);
      c.quadraticCurveTo(-70, 30, -56, -20);
      c.quadraticCurveTo(-26, -40, -22, -70);
      c.fillStyle = grad(c, -60, 0, 60, 0, ["#f2d66a", "#fff1a8", "#e9c94f"]);
      c.fill();
      rrect(c, -24, -84, 48, 16, 4, "#f5f1e4");
      rrect(c, -46, 10, 92, 34, 6, "rgba(255,255,255,0.75)");
      ellipse(c, -6, 27, 22, 10, "#f0cc3c", -0.3);
      ellipse(c, 14, 27, 6, 6, "#7a5a1e");
      c.restore();
    };
    bottle(170, 130, 1);
    bottle(310, 140, 0.85);
    stick(c, 175, 50, 205, -10, 6);
  },
  sikhye(c) {
    bg(c, "#efe6d2", "#d0bf98");
    bowl(c, 240, 140, 140, 48, 80, "#5b4a3a", "#7a6450", "#efe2c2");
    for (let i = 0; i < 70; i++) ellipse(c, 140 + rnd() * 200, 120 + rnd() * 40, 4, 2, "#fffaf0", rnd() * 3);
    for (let i = 0; i < 6; i++) ellipse(c, 200 + rnd() * 80, 128 + rnd() * 24, 4, 2.5, "#e6c27a", rnd() * 3);
    gloss(c, 200, 125, 60, 8, 0.25);
    // A tall glass beside it.
    rrect(c, 380, 90, 56, 120, 8, "rgba(255,255,255,0.45)");
    rrect(c, 384, 110, 48, 96, 6, "#ecdcb8");
    for (let i = 0; i < 12; i++) ellipse(c, 388 + rnd() * 40, 114 + rnd() * 10, 3, 1.6, "#fffaf0");
  },
  dakkochi(c) {
    bg(c, "#f0cfa9", "#c9895a");
    for (let s = 0; s < 3; s++) {
      const y = 120 + s * 42,
        x0 = 70 + s * 20;
      shadow(c, 240, y + 30, 170, 10);
      stick(c, x0, y, x0 + 340, y - 30, 5);
      for (let k = 0; k < 6; k++) {
        const x = x0 + 40 + k * 48,
          yy = y - (x - x0) * 0.088;
        if (k % 2) {
          rrect(c, x - 10, yy - 14, 20, 28, 6, "#e9eedc");
          rrect(c, x - 10, yy - 14, 20, 10, 5, "#7fb35a");
        } else {
          c.beginPath();
          for (let i = 0; i < 10; i++) {
            const t = (i / 10) * TAU,
              r = 22 + (rnd() - 0.5) * 6;
            c.lineTo(x + Math.cos(t) * r, yy + Math.sin(t) * r * 0.8);
          }
          c.closePath();
          c.fillStyle = s === 1 ? "#b2321e" : "#9b5222";
          c.fill();
          gloss(c, x - 6, yy - 8, 8, 4, 0.4);
          ellipse(c, x + 6, yy + 6, 5, 3, "rgba(30,15,5,0.35)");
        }
      }
    }
    seeds(c, 240, 150, 160, 50, 20);
  },
  "hoeori-gamja"(c) {
    bg(c, "#f6e2ae", "#e0b562");
    shadow(c, 240, 240, 100, 12);
    stick(c, 240, 250, 240, 20, 6);
    for (let i = 0; i < 12; i++) {
      const y = 40 + i * 17;
      c.beginPath();
      c.ellipse(240, y, 58, 14, 0.12 * (i % 2 ? 1 : -1), 0, TAU);
      c.fillStyle = i % 2 ? "#e2a43e" : "#f0bd55";
      c.fill();
      c.strokeStyle = "#b9782a";
      c.lineWidth = 2;
      c.stroke();
      seeds(c, 240, y, 50, 10, 4, "#f7e3a0");
    }
  },
  chikin(c) {
    bg(c, "#f1d3b0", "#cf9a6a");
    // A paper cup.
    shadow(c, 220, 238, 120, 16);
    c.beginPath();
    c.moveTo(120, 120);
    c.lineTo(320, 120);
    c.lineTo(296, 236);
    c.lineTo(144, 236);
    c.closePath();
    c.fillStyle = "#f6f2e8";
    c.fill();
    c.fillStyle = "#c8342a";
    c.fillRect(132, 170, 176, 18);
    for (let i = 0; i < 9; i++) {
      const x = 140 + (i % 4) * 50 + (i > 3 ? 25 : 0),
        y = i > 3 ? 100 : 122;
      c.beginPath();
      for (let k = 0; k < 12; k++) {
        const t = (k / 12) * TAU,
          r = 26 + (rnd() - 0.5) * 10;
        c.lineTo(x + Math.cos(t) * r, y + Math.sin(t) * r * 0.8);
      }
      c.closePath();
      c.fillStyle = i % 3 === 1 ? "#d79a42" : "#b3311d";
      c.fill();
      gloss(c, x - 6, y - 8, 9, 4, 0.4);
    }
    seeds(c, 220, 110, 90, 25, 20);
    // Pickled radish cubes.
    smallDish(c, 410, 210, "#f6f3dc", 36);
    for (let i = 0; i < 5; i++) rrect(c, 392 + (i % 3) * 13, 202 + Math.floor(i / 3) * 8, 11, 10, 2, "#fffbe6");
  },
  bindaetteok(c) {
    bg(c, "#efdcbc", "#cba26d");
    plate(c, 220, 178, 175, 64);
    ellipse(c, 220, 180, 130, 48, "#8e5a24");
    ellipse(c, 220, 174, 128, 46, radial(c, 220, 174, 130, "#d79a48", "#b06c2c"));
    for (let i = 0; i < 28; i++) {
      const a = rnd() * TAU,
        d = Math.sqrt(rnd()) * 0.9;
      ellipse(c, 220 + Math.cos(a) * 120 * d, 174 + Math.sin(a) * 42 * d, 6, 3, ["#c8462f", "#5f9e3c", "#efe4c0", "#7a3e1c"][i % 4], rnd() * 3);
    }
    gloss(c, 190, 160, 50, 8, 0.25);
    smallDish(c, 410, 210, "#4a2a18", 32);
    for (let i = 0; i < 6; i++) ellipse(c, 400 + rnd() * 22, 208 + rnd() * 6, 4, 2, "#efe7d4", rnd() * 3);
  },
};

/** Paints `id` onto a canvas sized for the card (device pixels). */
export function paintFood(canvas: HTMLCanvasElement, id: FoodId) {
  const dpr = Math.min(2, typeof devicePixelRatio === "number" ? devicePixelRatio : 1);
  canvas.width = ART_W * dpr;
  canvas.height = ART_H * dpr;
  const c = canvas.getContext("2d");
  if (!c) return;
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  seed = 7 + id.length * 131;
  draw[id](c);
}
