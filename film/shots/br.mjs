// br: Banner Rush in the Home Town Hall, the real engine and arena (lane battler with towers and a card hand).
// The match is opened through the game's own QA handle with a fixed seed. PRE frames of battle run before the first
// frame used (cards put in through the game's deploy()), so the right lane is already being fought over. In the frames
// used, three cards are dragged out of the hand with real pointer events (the game's own ghost preview and deploy):
// a troop card at s 6-20 (seen on the cinema screen), a troop card at s 54-66, and the game's Go Stone spell at
// s 89-96, which drops a black stone on the lane. The right enemy lookout is toppled through the game's topple() at
// s TOPPLE if the troops have not finished it. The DOM hand tray is not in the WebGL grab, so `after` saves it per
// frame against black and white (hud/k*, hud/w*) for _v5.py to lay over the frame with its own alpha.
// Camera (fov 30 throughout, which keeps the edge of the game's ground out of the corner): the game's fitted pose
// until s 49, then one forward move: down off the high view onto the right lane behind the player's troops
// (pitch 56 -> about 20 deg, one way), creeping on toward the enemy lookout, which is toppled at s TOPPLE.
// The Go Stone: the game's spell stone lands at about s 96. A film-only copy (same size, a 64-segment flattened
// sphere, black with a view-space highlight and rim: STONE_GLSL, shared with g1.mjs) lifts off it toward the lens
// over s 96-104.5, turning to face the lens, slowing as it arrives, so that it covers about 75 % of the frame on
// the last frame; g1 starts with the same stone at the same place and size.
import fs from "node:fs";
import { enter } from "./_reveal.mjs";
export const PRE = +(process.env.BR_PRE || 60), LEN = 107, TOPPLE = 82;
// black with a soft highlight and a faint rim, computed from the view-space normal, so it is the same in any scene's light
export const STONE_GLSL = "{ vec3 n_ = normalize(normal); float h_ = max(dot(n_, normalize(vec3(-0.512, 0.162, 0.843))), 0.0); gl_FragColor = vec4(vec3(0.82, 0.86, 0.95) * (pow(h_, 120.0) * 0.8 + pow(h_, 40.0) * 0.05) + vec3(0.05, 0.055, 0.07) * pow(1.0 - abs(n_.z), 2.0), 1.0); }";
const TABLE = Array.from({ length: 12 }, () => ({ pos: [0, 6, 6], target: [0, 1, -5], fov: 50, roll: 0 }));
const room = enter("home", "townhall", TABLE);
const STONE_TILE = [13.3, 7.5]; // on the fallen lookout, ahead of the troops
const DRAGS = [                               // [from s, to s, card or null (slot 0), tile]
  [6, 20, null, [12.5, 15.6]],
  [50, 61, null, [11.6, 15.6]],
  [85, 91, "gostone", STONE_TILE],
];
let cur = null;
export default {
  id: "br", frames: (PRE + LEN) * 2, preroll: 100000,
  setup: async (page, opt) => {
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
    // the tray is laid out in CSS px for a 960x540 page; on a larger page (4K master) it is zoomed by the same factor
    if (opt && opt.w !== 960) await page.addStyleTag({ content: `body .br-root .br-tray{zoom:${opt.w / 960}}` });
    await page.evaluate(({ PRE, TOPPLE, GLSL, TILE }) => { window.__br = { PRE, TOPPLE, GLSL, TILE }; }, { PRE, TOPPLE, GLSL: STONE_GLSL, TILE: STONE_TILE });
    console.log('brstate sky ' + JSON.stringify(await page.evaluate(() => ({ bg: __qa.scene.background && (__qa.scene.background.getHexString ? __qa.scene.background.getHexString() : 'tex'), fog: !!__qa.scene.fog }))));
  },
  pageSetup: async function () {
    while (!__film.rafs.size) await new Promise((r) => setTimeout(r, 50));
    // film-only stone
    let Sph = null, std = null, Mesh = null;
    __qa.scene.traverse((o) => { if (!o.isMesh) return;
      if (!Mesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isBatchedMesh) Mesh = o.constructor;
      if (!Sph && o.geometry.type === "SphereGeometry") Sph = o.geometry.constructor;
      const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!std && (m.type === "MeshStandardMaterial" || m.type === "MeshLambertMaterial") && !m.map && !o.isInstancedMesh) std = m; });
    if (!Sph || !std || !Mesh) throw new Error("br stone: " + [!!Sph, !!std, !!Mesh]);
    const black = std.clone(); black.vertexColors = false; black.transparent = false; black.opacity = 1; black.side = 0; black.depthTest = true; black.depthWrite = true; black.visible = true;
    black.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <dithering_fragment>", window.__br.GLSL + "\n#include <dithering_fragment>"); };
    black.customProgramCacheKey = () => "film-stone-gloss"; black.needsUpdate = true;
    const stone = new Mesh(new Sph(1, 64, 32), black); stone.name = "film-stone"; stone.visible = false; stone.frustumCulled = false; stone.castShadow = false; __qa.scene.add(stone);
    window.__stone = stone; window.__V = __qa.camera.position.constructor;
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
    if (first && f === B.PRE + B.TOPPLE) console.log("brstate topple " + st() + " " + q.topple(3));
    if (first && (f % 6 === 0 || f === B.PRE)) console.log("brstate f" + f + " s" + (f - B.PRE) + " " + st());
    // camera
    const ss = (x) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, L = (a, b, u) => a.map((v, n) => v + (b[n] - v) * u), Wd = (x, y, h) => [(x - 8) / 2, Y + h / 2, (y - 14) / 2];
    const P0 = [0, 1031.0402, 22.9369], T0 = [0, 1000, 2.0], C = window.__brCam || { p1: [14.6, 18.4, 5.6], t1: [12.8, 9.5, 0.6], p2: [14.2, 15.5, 4.7], t2: [12.56, 7.8, 0.6] };
    const P1 = Wd(...C.p1), T1 = Wd(...C.t1), P2 = Wd(...C.p2), T2 = Wd(...C.t2);
    const A = ss((s - 49) / 29), At = ss((s - 49) / 24), Bc = 2 * ss((0.5 * (s - 62)) / 42.5);
    const pos = L(P0, P1, A).map((v, n) => v + (P2[n] - P1[n]) * Bc), target = L(T0, T1, At).map((v, n) => v + (T2[n] - T1[n]) * Bc);
    __film.cam = { pos, target, fov: 30, roll: 0, near: 0.2, far: 200 };
    // the film stone lifts off the landed spell stone toward the lens
    const st0 = 96, x = Math.max(0, Math.min(1, (s - st0) / 8.5)), w = 1 - (1 - x) * (1 - x), R = 0.8, stone = window.__stone, V = window.__V;
    stone.visible = s >= st0;
    if (stone.visible) {
      const S0 = Wd(B.TILE[0], B.TILE[1], 0.25), fw = new V(target[0] - pos[0], target[1] - pos[1], target[2] - pos[2]).normalize(), dEnd = (270 / Math.tan((15 * Math.PI) / 180)) * R / 352;
      const E = [pos[0] + fw.x * dEnd, pos[1] + fw.y * dEnd, pos[2] + fw.z * dEnd], p = L(S0, E, w);
      stone.position.set(p[0], p[1], p[2]); stone.scale.set(R * 1.02, R * 1.02 * 0.48, R * 1.02);
      const q = stone.quaternion.clone().setFromUnitVectors(new V(0, 1, 0), fw.clone().multiplyScalar(-1));
      stone.quaternion.set(0, 0, 0, 1).slerp(q, w);
    }
  },
};
