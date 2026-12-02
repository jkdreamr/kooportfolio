// Client for repl-server.mjs: evaluate JS in the open film page, optionally grab a still.
import { chromium } from "playwright-core";
import fs from "node:fs";
const argv = process.argv.slice(2), opt = { port: 9333, out: "film/out/stills" };
let code = "";
while (argv.length) { const a = argv.shift(); if (a === "-e") code = argv.shift(); else if (a.startsWith("--")) opt[a.slice(2)] = argv.shift(); else code = fs.readFileSync(a, "utf8"); }
const browser = await chromium.connectOverCDP(`http://localhost:${opt.port}`);
const page = browser.contexts().flatMap((c) => c.pages()).find((p) => p.url().includes("/play"));
if (code) console.log(JSON.stringify(await page.evaluate(`(async()=>{${code}})()`)));
if (opt.shot) {
  fs.mkdirSync(opt.out, { recursive: true });
  const b64 = await page.evaluate(() => { __film.frame(0, 0, 0); return __film.grab(); });
  fs.writeFileSync(`${opt.out}/${opt.shot}.png`, Buffer.from(b64, "base64"));
}
if (opt.dump) {
  // window.__sp.shots: base64 PNGs grabbed by the script; written as <dump>_<i>.png plus a 2-column sheet.
  fs.mkdirSync(opt.out, { recursive: true });
  const shots = await page.evaluate(() => { const s = __sp.shots || []; __sp.shots = []; return s; });
  shots.forEach((b, i) => fs.writeFileSync(`${opt.out}/${opt.dump}_${i}.png`, Buffer.from(b, "base64")));
}
await browser.close();
