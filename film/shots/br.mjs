// br: Banner Rush in the Home Town Hall, the real engine and arena (lane battler with towers and a card hand).
// The match is opened through the game's own QA handle with a fixed seed. PRE frames of battle run before the first
// frame used (cards put in through the game's deploy()), so the right lane is already being fought over. In the frames
// used, three cards are dragged out of the hand with real pointer events (the game's own ghost preview and deploy):
// a troop card at s 6-20 (seen on the cinema screen), a troop card at s 54-66, and the game's Go Stone spell at
// s 89-96, which drops a black stone on the lane. The right enemy lookout is toppled through the game's topple() at
// s TOPPLE if the troops have not finished it. The DOM hand tray is not in the WebGL grab, so `after` saves it per
// frame against black and white (hud/k*, hud/w*) for _v5.py to lay over the frame with its own alpha.
// Camera: the game's fitted pose until s 49, then one arc in the arena's centre plane: closing in and tipping from
// 56 deg to plumb, the closing rate rising to about 3 % a frame, ending (s 104) with the falling stone where a
// black stone of the same size lies in the Go drop's frame (g1 frame 77: 633, 269, radius 33 px). The sim runs at
// 2x until the stone is released, then 1x.
import fs from "node:fs";
import { enter } from "./_reveal.mjs";
export const PRE = +(process.env.BR_PRE || 60), LEN = 107, TOPPLE = 82;
const TABLE = Array.from({ length: 12 }, () => ({ pos: [0, 6, 6], target: [0, 1, -5], fov: 50, roll: 0 }));
const room = enter("home", "townhall", TABLE);
const DRAGS = [                               // [from s, to s, card or null (slot 0), tile]
  [6, 20, null, [12.5, 15.6]],
  [54, 66, null, [11.6, 15.6]],
  [89, 96, "gostone", [12.5, 9]],
];
let cur = null;
export default {
  id: "br", frames: (PRE + LEN) * 2, preroll: 100000,
  setup: async (page) => {
    page.on("console", (m) => { const x = m.text(); if (x.startsWith("brstate")) console.log(x.slice(0, 900)); });
    await room(page);
    await page.evaluate(() => __qa.bannerRushLaunch());
    await page.waitForFunction(() => !!__qa.bannerRush, null, { timeout: 120000 });
    await page.waitForTimeout(3000);
    await page.evaluate(() => { __qa.bannerRush.open("match", { seed: 7 }); });
    await page.waitForTimeout(500);
    await page.evaluate(() => { __qa.bannerRush.speed(0); });
    await page.waitForTimeout(8000);
    await page.addStyleTag({ content: ".br-top,.br-emote-wrap,.br-pause,.br-info,.br-drag-chip{display:none!important} *{cursor:none!important} body .br-root .br-tray, body .br-root .br-tray *:not(canvas){visibility:visible!important}" });
    await page.evaluate(([PRE, TOPPLE]) => { window.__br = { PRE, TOPPLE, DE: 20.9, GX: -1.2, GZ: -2.79 }; }, [PRE, TOPPLE]);
    console.log('brstate sky ' + JSON.stringify(await page.evaluate(() => ({ bg: __qa.scene.background && (__qa.scene.background.getHexString ? __qa.scene.background.getHexString() : 'tex'), fog: !!__qa.scene.fog }))));
  },
  pageSetup: async function () {
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    __film.cam = null; __film.run(10);
  },
  node: async (page, f) => {
    const s = f - PRE;
    for (const d of DRAGS) {
      if (s === d[0]) {
        const g = await page.evaluate(([card, tile]) => { const q = __qa.bannerRush, slot = card ? q.state().hand.indexOf(card) : q.state().hand.findIndex((c) => !["gostone", "smash", "comet"].includes(c));
          const r = document.querySelectorAll(".br-slot")[slot].getBoundingClientRect(); return { slot, card: q.state().hand[slot], from: [r.x + r.width / 2, r.y + r.height / 2], to: q.tileToScreen(tile[0], tile[1]) }; }, [d[2], d[3]]);
        console.log("drag", s, JSON.stringify(g)); cur = { d, g };
        await page.mouse.move(g.from[0], g.from[1]); await page.mouse.down();
      } else if (cur && cur.d === d && s > d[0] && s <= d[1]) {
        const u = (s - d[0]) / (d[1] - d[0]), e = u * u * (3 - 2 * u), g = cur.g;
        await page.mouse.move(g.from[0] + (g.to[0] - g.from[0]) * e, g.from[1] + (g.to[1] - g.from[1]) * e);
        if (s === d[1]) { await page.mouse.up(); cur = null; }
      }
    }
  },
  after: async (page, f, out) => {
    if (f < PRE - 1) return;
    fs.mkdirSync(out + "/hud", { recursive: true });
    for (const bg of ["#000", "#fff"]) {
      await page.evaluate((bg) => { __qa.gl.domElement.style.setProperty("visibility", "hidden", "important"); document.body.style.setProperty("background", bg, "important"); document.documentElement.style.setProperty("background", bg, "important"); }, bg);
      await page.screenshot({ path: `${out}/hud/${bg === "#000" ? "k" : "w"}${String(f).padStart(6, "0")}.png` });
    }
    await page.evaluate(() => { __qa.gl.domElement.style.removeProperty("visibility"); });
  },
  frame: function (t, f, fps) {
    const q = __qa.bannerRush, first = Math.abs(t * fps - f) < 1e-6, B = window.__br, s = t * fps - B.PRE, Y = 1000;
    const st = () => { const x = q.state(); return JSON.stringify({ tick: x.tick, towers: x.towers, glow: x.glow.map((g) => +g.toFixed(1)), hand: x.hand, u: x.units.map((u) => [u.kind, u.side, +u.x.toFixed(1), +u.y.toFixed(1), u.hp]) }); };
    if (first && f === 0) { q.speed(4); q.setGlow(0, 10); console.log("brstate pre0 " + q.deploy(q.state().hand.indexOf("haycart"), 12.5, 15.6)); }
    if (first && f === 12) { q.setGlow(0, 10); console.log("brstate pre1 " + q.deploy(q.state().hand.indexOf("skater"), 12.5, 15.6)); }
    if (first && f === B.PRE) { q.speed(2); q.setGlow(0, 10); }
    if (first && f === B.PRE + 40) q.setGlow(0, 10);
    if (first && f === B.PRE + 96) q.speed(1);
    if (first && f === B.PRE + B.TOPPLE) console.log("brstate topple " + st() + " " + q.topple(3));
    if (first && (f % 10 === 0 || f === B.PRE)) console.log("brstate f" + f + " s" + (f - B.PRE) + " " + st());
    if (s < 0) { __film.cam = null; return; }
    // camera
    const N = 55, u = Math.max(0, Math.min(1, (s - 49) / N)), sm = u * u * (3 - 2 * u), w = Math.max(0, Math.min(1, (u - 0.45) / 0.55)), tip = w * w * (3 - 2 * w), e = 0.45 * u + 0.55 * Math.pow(u, 4);
    const D0 = 37.44, DE = +(window.__br.DE), th = ((56 + 34 * tip) * Math.PI) / 180, gz = 2.0 + (window.__br.GZ - 2.0) * sm, gx = window.__br.GX * sm, d = D0 * Math.pow(DE / D0, e);
    __film.cam = { pos: [gx, Y + d * Math.sin(th), gz + d * Math.cos(th)], target: [gx, Y, gz], quat: [Math.sin(-th / 2), 0, 0, Math.cos(th / 2)], fov: 32, roll: 0, near: 0.5, far: 200 };
  },
};
