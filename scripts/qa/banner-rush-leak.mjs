// Banner Rush enter/exit soak (QA build, see scripts/qa/lib.mjs): opens the
// game from the Town Hall table N times (lobby, then a live match), leaves it
// by Exit and by a scene change, and checks nothing outlives it: the overlay
// React root is unmounted and emptied, and window/document listeners,
// intervals and AudioContexts return to the count before the first game.
//
//   node scripts/qa/banner-rush-leak.mjs [--base=<url> | --dist=dist] [--n=4]
import path from "node:path";
import { args, gatedContext, launch, reporter, serve, waitForGame, waitForScene, waitForState } from "./lib.mjs";

const arg = args("QA");
const N = Number(arg("n", 4));
const report = reporter(path.resolve(String(arg("out", "test-results/qa/banner-rush-leak"))));
let server = null;
let BASE = arg("base");
if (!BASE) {
  server = await serve({ dir: String(arg("dist", "dist")), port: Number(arg("port", 0)) });
  BASE = server.base;
}

/** Counts live listeners, intervals and audio contexts; tracks every React
 * root container the page removes (an unmounted root is left empty). */
const TRACK = () => {
  const T = (window.__leak = { listeners: new Map(), intervals: new Set(), audio: 0, removed: [] });
  let id = 0;
  const ids = new WeakMap();
  const fid = (f) => (ids.has(f) || ids.set(f, ++id), ids.get(f));
  const key = (type, fn, cap) => `${type}|${typeof cap === "object" ? !!cap?.capture : !!cap}|${fid(fn)}`;
  for (const target of [window, document]) {
    const set = new Set();
    T.listeners.set(target, set);
    const add = target.addEventListener.bind(target),
      remove = target.removeEventListener.bind(target);
    target.addEventListener = (type, fn, cap) => (fn && set.add(key(type, fn, cap)), add(type, fn, cap));
    target.removeEventListener = (type, fn, cap) => (fn && set.delete(key(type, fn, cap)), remove(type, fn, cap));
  }
  const si = window.setInterval,
    ci = window.clearInterval;
  window.setInterval = (...a) => {
    const i = si(...a);
    T.intervals.add(i);
    return i;
  };
  window.clearInterval = (i) => (T.intervals.delete(i), ci(i));
  for (const name of ["AudioContext", "webkitAudioContext"]) {
    const C = window[name];
    if (C)
      window[name] = class extends C {
        constructor(...a) {
          super(...a);
          T.audio++;
          const close = this.close.bind(this);
          this.close = () => (T.audio--, close());
        }
      };
  }
  new MutationObserver((ms) => {
    for (const m of ms)
      for (const n of m.removedNodes)
        if (n.nodeType === 1 && Object.keys(n).some((k) => k.startsWith("__reactContainer"))) T.removed.push(new WeakRef(n));
  }).observe(document, { childList: true, subtree: true });
  T.count = () => ({
    win: T.listeners.get(window).size,
    doc: T.listeners.get(document).size,
    intervals: T.intervals.size,
    audio: T.audio,
    overlays: document.querySelectorAll(".br-root").length,
    // A removed root container that still holds DOM was never unmounted.
    stale: T.removed.map((w) => w.deref()).filter((n) => n && !n.isConnected && n.childElementCount > 0).length,
  });
};

const browser = await launch();
const { context, gate } = await gatedContext(browser, BASE, { viewport: { width: 1440, height: 900 } }, { seed: { version: 1, revision: 0, coins: 0, xp: 0, position: [0, 5], world: "home", upgrades: {}, color: "#2f6f8f", hat: true, memories: [], rewards: [] } });
await context.addInitScript(TRACK);
const page = await context.newPage();
await page.goto(`${BASE}/play?tier=low`);
await waitForGame(page);
const count = () => page.evaluate(() => window.__leak.count());
const frames = (n) => page.evaluate((n) => new Promise((r) => { let k = 0; const f = () => (++k >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);
const go = async (scene) => {
  await page.evaluate((s) => window.__qa.game.getState().go(s), scene);
  await waitForScene(page, scene);
  await frames(6);
};
await go("townhall");
const base = await count();
const rows = [];
for (let i = 0; i < N; i++) {
  const how = i % 2 ? "scene" : "exit";
  await report.step("banner-rush", `enter/leave ${i + 1} (${how})`, async () => {
    await page.evaluate(() => window.__qa.bannerRushLaunch());
    await waitForState(page, () => !!document.querySelector(".br-root") && !!window.__qa.bannerRush);
    await frames(10);
    await page.evaluate(() => window.__qa.bannerRush.open("match", { seed: 3, tier: "sprout" }));
    await waitForState(page, () => window.__qa.bannerRush.state().screen === "match");
    await frames(20);
    if (how === "exit") await page.evaluate(() => window.dispatchEvent(new Event("interior-game-close")));
    else {
      await go("hub");
      await go("townhall");
    }
    await frames(20);
    const c = await count();
    rows.push(c);
    const mode = await page.evaluate(() => window.__qa.useGameMode?.getState().active?.id ?? null);
    const bad = [];
    if (mode) bad.push(`still in ${mode}`);
    if (c.overlays) bad.push(`${c.overlays} overlay(s) on the page`);
    if (c.stale) bad.push(`${c.stale} removed root(s) still mounted`);
    for (const k of ["win", "doc", "intervals", "audio"]) if (c[k] > base[k]) bad.push(`${k} ${base[k]} → ${c[k]}`);
    if (bad.length) throw new Error(bad.join(", "));
    return JSON.stringify(c);
  }, { gate, page });
}
console.log(report.table());
console.log("base", JSON.stringify(base));
await browser.close();
server?.close?.();
process.exit(report.failed() ? 1 : 0);
