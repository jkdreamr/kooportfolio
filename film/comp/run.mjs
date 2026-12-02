// Film layer: compositing passes over rendered frames, one output frame per input frame.
// A pass is film/comp/passes/<name>.js and registers
//   __comp.pass.<name> = { transition(framesA, framesB, p) }
// framesA / framesB: { img (ImageBitmap of this frame, or null), meta (that frame's entry of
// the shot's meta.json, or null), i, n }. p runs 0..1 over the frames being processed.
// `this` in transition is { ctx (2D context of the output canvas), w, h, t (seconds), fps, opt }.
// Deterministic: nothing reads the clock or Math.random.
//
// usage: node film/comp/run.mjs <pass> --a <dirA> [--b <dirB>] --out <dir> [--fps 30]
//          [--from 0] [--to n] [--bfrom 0] [--bhold] [--p0 0] [--p1 1] [--on b] [--opt '{"json":1}']
// Frames of A outside [from, to) are copied through untouched. B frame = bfrom + (i - from),
// or always bfrom with --bhold. p runs p0..p1 over [from, to).
// A transition that straddles a cut is run twice: over the tail of A (--p1 0.5 --bhold) and
// over the head of B with --on b (--p0 0.5): then B's frames are the ones walked and written,
// and A is held on its last frame (or --bfrom, counted in A).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { chromePath } from "../harness/paper.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2), name = args[0], o = {};
for (let i = 1; i < args.length; i++) if (args[i].startsWith("--")) o[args[i].slice(2)] = args[i + 1]?.startsWith("--") || args[i + 1] == null ? true : args[++i];
const list = (d) => (d ? fs.readdirSync(d).filter((f) => /^f\d+\.png$/.test(f)).sort() : []);
const metaOf = (d) => (d && fs.existsSync(path.join(d, "meta.json")) ? JSON.parse(fs.readFileSync(path.join(d, "meta.json"), "utf8")) : []);
const onB = o.on === "b";
if (onB) { [o.a, o.b] = [o.b, o.a]; o.bhold = true; }
const A = list(o.a), B = list(o.b), mA = metaOf(o.a), mB = metaOf(o.b);
// --x dirA,dirB: extra plates, walked with A from --xfrom (one value, or one per plate; clamped to their first and last frame); passes read them as this.X[k].img.
const XD = o.x ? o.x.split(",") : [], X = XD.map(list), xfrom = String(o.xfrom ?? 0).split(",").map(Number), xf = (k) => xfrom[Math.min(k, xfrom.length - 1)];
if (onB && o.bfrom == null) o.bfrom = B.length - 1;
const p0 = +(o.p0 ?? 0), p1 = +(o.p1 ?? 1);
const from = +(o.from ?? 0), to = +(o.to ?? A.length), fps = +(o.fps ?? 30), bfrom = +(o.bfrom ?? 0);
fs.mkdirSync(o.out, { recursive: true });

const browser = await chromium.launch({ executablePath: chromePath(), headless: true, args: ["--headless=new", "--use-gl=angle", "--use-angle=gl-egl", "--ignore-gpu-blocklist", "--force-color-profile=srgb"] });
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("[pageerror]", e.message));
await page.route("http://comp.local/**", (r) => {
  const u = new URL(r.request().url()), p = u.pathname;
  if (p === "/") return r.fulfill({ contentType: "text/html", body: "<canvas id=c></canvas>" });
  const file = p.startsWith("/x/") ? path.join(XD[+p.split("/")[2]], p.split("/")[3]) : p.startsWith("/a/") ? path.join(o.a, p.slice(3)) : p.startsWith("/b/") ? path.join(o.b, p.slice(3)) : path.join(here, p);
  r.fulfill({ contentType: "image/png", body: fs.readFileSync(file) });
});
await page.goto("http://comp.local/");
await page.evaluate(() => { window.__comp = { pass: {} }; });
await page.addScriptTag({ content: fs.readFileSync(path.join(here, "lib.js"), "utf8") });
await page.addScriptTag({ content: fs.readFileSync(path.join(here, "passes", name + ".js"), "utf8") });

for (let i = 0; i < A.length; i++) {
  const dst = path.join(o.out, A[i]);
  if (i < from || i >= to) { fs.copyFileSync(path.join(o.a, A[i]), dst); continue; }
  const bi = B.length ? Math.min(B.length - 1, o.bhold ? bfrom : bfrom + i - from) : -1;
  const xs = X.map((l, k) => `/x/${k}/${l[Math.max(0, Math.min(l.length - 1, xf(k) + i - from))]}`);
  const b64 = await page.evaluate(async ([name, a, b, ma, mb, i, n, p, fps, opt, bi, bn, swap, xs]) => {
    const load = async (u) => (u ? createImageBitmap(await (await fetch(u)).blob()) : null);
    const [ia, ib, ...ix] = await Promise.all([load(a), load(b), ...xs.map(load)]);
    const c = document.getElementById("c");
    if (c.width !== ia.width) { c.width = ia.width; c.height = ia.height; }
    const ctx = c.getContext("2d");
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = "none";
    ctx.drawImage(ia, 0, 0);
    const fa = { img: ia, meta: ma, i, n }, fb = { img: ib, meta: mb, i: bi, n: bn };
    __comp.pass[name].transition.call({ ctx, w: c.width, h: c.height, t: i / fps, fps, opt, X: ix.map((img) => ({ img })) }, swap ? fb : fa, swap ? fa : fb, p);
    ia.close(); ib?.close(); ix.forEach((x) => x.close());
    return c.toDataURL("image/png").slice(22);
  }, [name, "/a/" + A[i], bi >= 0 ? "/b/" + B[bi] : null, mA[i] ?? null, mB[bi] ?? null, i - from, to - from, p0 + (p1 - p0) * (to - from > 1 ? (i - from) / (to - from - 1) : 0), fps, o.opt ? JSON.parse(o.opt) : {}, bi, B.length, onB, xs]);
  fs.writeFileSync(dst, Buffer.from(b64, "base64"));
}
await browser.close();
console.log("comp", name, o.out, A.length, "frames");
