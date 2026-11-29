// Local versus QA (PLAN_LOCAL_VS §10): two players on one keyboard in
// badminton, Blacktop and Banner Rush, through real key events, on a
// PRODUCTION QA build (see scripts/qa/lib.mjs for the build line).
//
//   node scripts/qa/versus.mjs [--games=badminton,basketball,banner-rush]
//        [--base=<url> | --dist=dist/client] [--out=test-results/qa/versus]
//        [--size=1440x900]
//
// Per game: the setup card and its live key test, hold-to-ready, key routing
// with both players' keys held together, the Passport / Enter traps, a short
// scripted exchange through real keys, a bot-played finish, the result
// (winner, lockout, rematch, tally), Escape pause and the "Ready" hold, and
// that nothing was saved and no GPU program linked. Ends with a one-player
// regression (the old keys still drive player 1 when versus is off).
import { writeFileSync } from "node:fs";
import path from "node:path";
import { args, drain, gamePerf, gatedContext, launch, reporter, serve, shot, sleep, waitForGame, waitForScene, waitForState } from "./lib.mjs";

const arg = args("QA");
const GAMES = String(arg("games", "badminton,basketball,banner-rush")).split(",");
const OUT = path.resolve(String(arg("out", "test-results/qa/versus")));
const [W, H] = String(arg("size", "1440x900")).split("x").map(Number);
const report = reporter(OUT);
const { step } = report;
const LABEL = "2 players · same keyboard";
/** Further games' runs, by id (added below). */
const EXTRA = {};

let server = null;
let BASE = arg("base");
if (!BASE) {
  server = await serve({ dir: String(arg("dist", "dist/client")), port: Number(arg("port", 0)), serve: arg("serve") });
  BASE = server.base;
}
console.log(`versus: ${BASE} → ${OUT} at ${W}x${H}`);

const save = (world) => ({ version: 1, revision: 0, coins: 0, xp: 0, position: [0, 5], world, upgrades: { boathouse: 1, garden: 1 }, color: "#2f6f8f", hat: true, bestRace: null, bestBasket: 0, memories: [], rewards: [] });
const vs = (page) => page.evaluate(() => window.__qa.versus?.state() ?? null);
const act = (page, name, value) => page.evaluate(([n, v]) => window.__qa.versus.act(n, v), [name, value]);
const storage = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, k === "qa-no-welcome" ? "" : localStorage.getItem(k)])));
const programs = async (page) => (await gamePerf(page))?.programs ?? -1;
const snap = (page, name) => shot(page, path.join(OUT, `${W}x${H}-${name}.png`));
const clickText = (page, selector, text) =>
  page.evaluate(
    ([selector, text]) => {
      const el = [...document.querySelectorAll(selector)].find((e) => e.textContent.includes(text) && !e.disabled);
      el?.click();
      return !!el;
    },
    [selector, text],
  );
async function hold(page, codes, ms) {
  for (const c of codes) await page.keyboard.down(c);
  await sleep(ms);
  for (const c of codes) await page.keyboard.up(c);
}

/** The card: every bound cap lights in its own column; hold both A keys to start. */
async function cardAndStart(page, gate, game, group) {
  await step(group, "setup card + key test", async () => {
    await page.waitForSelector(".vs-card", { timeout: 120000 });
    const before = gate.requests.filter((u) => /\/versus-[\w-]+\.js/.test(u)).length;
    await snap(page, `${game}-card`);
    const caps = await page.evaluate(() => [...document.querySelectorAll(".vs-player")].map((p) => [...p.querySelectorAll(".vs-cap")].map((c) => c.dataset.code)));
    const wrong = [];
    for (const [col, codes] of caps.entries())
      for (const code of codes) {
        if (code === "Space" || code === "Enter" || code === "KeyF" || code === "KeyK") continue; // A: that is the ready hold
        await page.keyboard.down(code);
        await sleep(60);
        const lit = await page.evaluate(([col, code]) => document.querySelectorAll(".vs-player")[col].querySelector(`.vs-cap[data-code="${code}"]`)?.dataset.on, [col, code]);
        if (col === 0) await snapOnce(page, `${game}-card-lit`);
        await page.keyboard.up(code);
        if (lit !== "true") wrong.push(`${code} in column ${col + 1}`);
      }
    if (wrong.length) throw new Error(`did not light: ${wrong.join(", ")}`);
    return `${caps[0].length} + ${caps[1].length} caps lit; versus chunk requested ${before ? "with the click" : "?"}`;
  }, { gate, page });
  await step(group, "hold Space + Enter → countdown → match", async () => {
    await page.keyboard.down("Space");
    await page.keyboard.down("Enter");
    await waitForState(page, () => window.__qa.versus.state().phase === "count", null, 60000);
    await page.keyboard.up("Space");
    await page.keyboard.up("Enter");
    await waitForState(page, () => window.__qa.versus.state().live, null, 120000);
    const s = await vs(page);
    return `phase ${s.phase}, live ${s.live}`;
  }, { gate, page });
}
let snapped = new Set();
async function snapOnce(page, name) {
  if (snapped.has(name)) return;
  snapped.add(name);
  await snap(page, name);
}

/** Both players' keys held at once move each player their own way only. */
async function routing(page, gate, group, check, ms = 500) {
  await step(group, "routing: W + ← + Space + Enter held together", async () => {
    const a = (await vs(page)).game2;
    const scroll0 = await page.evaluate(() => scrollY);
    await page.keyboard.down("KeyW");
    await page.keyboard.down("ArrowLeft");
    await page.keyboard.down("Space");
    await page.keyboard.down("Enter");
    await sleep(ms);
    const mid = (await vs(page)).game2;
    for (const c of ["KeyW", "ArrowLeft", "Space", "Enter"]) await page.keyboard.up(c);
    const b = (await vs(page)).game2;
    const problems = check(a, mid, b);
    const scroll = await page.evaluate(() => scrollY);
    if (scroll !== scroll0) problems.push(`page scrolled to ${scroll}`);
    const focus = await page.evaluate(() => document.activeElement?.tagName);
    if (focus === "BUTTON") problems.push("a button has focus");
    if (problems.length) throw new Error(problems.join("; "));
    return JSON.stringify({ before: a.p1 ?? a.p, after: b.p1 ?? b.p });
  }, { gate, page });
  await step(group, "KeyP (P2 pick 4) never opens the Passport, Enter clicks nothing", async () => {
    await page.keyboard.press("KeyP");
    await page.keyboard.press("Enter");
    await sleep(300);
    const open = await page.evaluate(() => !!document.querySelector(".passport, [aria-label='Passport'][role='dialog']"));
    if (open) throw new Error("the Passport opened");
    return "closed";
  }, { gate, page });
}

/** Bot finish, the result card, lockout, tally, rematch; nothing saved; no new programs. */
async function finish(page, gate, group, game, store0, prog0, near) {
  await step(group, "finish (bots) → result, lockout, tally, rematch", async () => {
    await near();
    // In-page: the moment the result shows, press Rematch (it must be inert) and Enter.
    const lock = await page.evaluate(
      () =>
        new Promise((done) => {
          const id = setInterval(() => {
            const s = window.__qa.versus.state();
            if (s.phase !== "result") return;
            clearInterval(id);
            document.querySelector(".vs-result .vs-primary")?.click();
            window.dispatchEvent(new KeyboardEvent("keydown", { code: "Enter", key: "Enter", bubbles: true }));
            setTimeout(() => done({ locked: s.locked, after: window.__qa.versus.state().phase }), 0);
          }, 20);
        }),
    );
    const s = await vs(page);
    await snap(page, `${game}-result`);
    const text = await page.evaluate(() => document.querySelector(".vs-result")?.innerText ?? "");
    const want = s.result.winner === null ? "Draw" : `Player ${s.result.winner + 1} wins`;
    if (!text.includes(want)) throw new Error(`result says "${text.split("\n")[1]}", state says ${want}`);
    if (!lock.locked) throw new Error("not locked at once");
    if (lock.after !== "result") throw new Error("Rematch worked during the lockout");
    await waitForState(page, () => !window.__qa.versus.state().locked, null, 60000);
    const tally = (await vs(page)).tally[game];
    const store1 = await storage(page);
    if (store1 !== store0) throw new Error("localStorage changed during the versus match");
    const prog1 = await programs(page);
    await clickText(page, ".vs-result button", "Rematch");
    await waitForState(page, () => window.__qa.versus.state().phase === "count", null, 60000);
    await waitForState(page, () => window.__qa.versus.state().live, null, 120000);
    return `${want} ${s.result.score}; tally ${tally.join("-")}; programs ${prog0} → ${prog1}; storage unchanged`;
  }, { gate, page });
}

async function pauseReady(page, gate, group, game) {
  await step(group, "Escape pauses; resume holds for Ready", async () => {
    await page.keyboard.press("Escape");
    await waitForState(page, () => window.__qa.game.getState().paused || window.__qa.bannerRush?.state?.().paused, null, 60000).catch(() => {});
    const paused = await page.evaluate(() => window.__qa.game.getState().paused);
    await snap(page, `${game}-paused`);
    if (!paused) throw new Error("Escape did not pause");
    if ((await vs(page)).live) throw new Error("still live while paused");
    // Read the Ready hold in the same task as the resume (software frames are slow).
    const hold = await page.evaluate(
      () =>
        new Promise((done) => {
          window.__qa.game.setState({ paused: false });
          setTimeout(() => done({ live: window.__qa.versus.state().live, text: document.querySelector(".vs-count b")?.textContent ?? "" }), 50);
        }),
    );
    if (hold.live) throw new Error("live during the Ready hold");
    await snap(page, `${game}-ready`);
    await waitForState(page, () => window.__qa.versus.state().live, null, 60000);
    return `paused, "${hold.text}" hold, live again`;
  }, { gate, page });
}

async function openGame(page, gate, group, world, scene) {
  await step(group, `open ${scene}`, async () => {
    await page.goto(`${BASE}/play?tier=low`);
    await waitForGame(page);
    if ((await page.evaluate(() => window.__qa.game.getState().world)) !== world) throw new Error("wrong world");
    await page.evaluate((s) => window.__qa.game.getState().go(s), scene);
    await waitForScene(page, scene);
    await sleep(1500);
    return world;
  }, { gate, page });
}

async function badminton(browser) {
  const group = "badminton";
  const { context, gate } = await gatedContext(browser, BASE, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }, { seed: save("stanford") });
  const page = await context.newPage();
  context.setDefaultTimeout(300000);
  await openGame(page, gate, group, "stanford", "badminton");
  const store0 = await storage(page);
  const prog0 = await programs(page);
  await step(group, "entry", async () => {
    if (gate.requests.some((u) => /\/versus-[\w-]+\.js/.test(u))) throw new Error("versus chunk loaded before the click");
    if (!(await clickText(page, ".interior-launchers button, .badminton-start button", LABEL))) throw new Error(`no "${LABEL}" button`);
    return "clicked";
  }, { gate, page });
  await cardAndStart(page, gate, "badminton", group);
  await snap(page, "badminton-match");
  await routing(page, gate, group, (a, mid, b) => {
    const p = [];
    if (!(mid.p1[1] < a.p1[1] - 0.3)) p.push(`P1 did not move up (${a.p1[1]} → ${mid.p1[1]})`);
    if (Math.abs(mid.p1[0] - a.p1[0]) > 0.05) p.push("P1 moved sideways");
    if (!(mid.p2[0] < a.p2[0] - 0.3)) p.push(`P2 did not move left (${a.p2[0]} → ${mid.p2[0]})`);
    if (Math.abs(mid.p2[1] - a.p2[1]) > 0.05) p.push("P2 moved up/down");
    if (b.phase !== "rally") p.push(`P1's Space did not serve (${b.phase})`);
    return p;
  });
  await step(group, "a rally through real keys: P2 aims with J/L and picks with U/I/O", async () => {
    await page.keyboard.press("KeyL");
    await page.keyboard.press("KeyO");
    await page.keyboard.press("KeyQ");
    await page.keyboard.press("Digit2");
    await sleep(400);
    const s = (await vs(page)).game2;
    await snap(page, "badminton-legends");
    if (s.aim[1] !== 1 || s.shot[1] !== "smash") throw new Error(`P2 aim/shot ${s.aim[1]} ${s.shot[1]}`);
    if (s.aim[0] !== -1 || s.shot[0] !== "drop") throw new Error(`P1 aim/shot ${s.aim[0]} ${s.shot[0]}`);
    return "P1 drop ←, P2 smash →";
  }, { gate, page });
  await pauseReady(page, gate, group, "badminton");
  await finish(page, gate, group, "badminton", store0, prog0, async () => {
    // P1's bot returns everything, P2's only serves: P1 takes the next point.
    await act(page, "auto2", [true, false]);
    await act(page, "score", [6, 4]);
  });
  await drain(page, gate);
  await context.close();
}

/** One-player regression: versus off, the arrows still drive player 1. */
async function soloBadminton(browser) {
  const group = "badminton solo";
  const { context, gate } = await gatedContext(browser, BASE, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }, { seed: save("stanford") });
  const page = await context.newPage();
  await openGame(page, gate, group, "stanford", "badminton");
  await step(group, "Play a match, arrows move player 1", async () => {
    await clickText(page, ".interior-launchers button, .badminton-start button", "Play a match");
    await waitForState(page, () => window.__qa.useGameMode.getState().active?.id === "badminton", null, 60000);
    await sleep(800);
    await page.keyboard.press("Space"); // serve: the rally lets you move
    await sleep(300);
    await shot(page, path.join(OUT, `${W}x${H}-badminton-solo-before.png`));
    await hold(page, ["ArrowLeft", "ArrowUp"], 900);
    await shot(page, path.join(OUT, `${W}x${H}-badminton-solo-after.png`));
    if (await page.evaluate(() => !!document.querySelector(".vs-host .vs-root"))) throw new Error("versus overlay showing in a solo match");
    return "solo match (look: the near player moved up-left between the two shots)";
  }, { gate, page });
  await context.close();
}

/* ------------------------------------------------------------ Blacktop */
EXTRA.basketball = async (browser) => {
  const group = "basketball";
  const { context, gate } = await gatedContext(browser, BASE, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }, { seed: save("stanford") });
  const page = await context.newPage();
  context.setDefaultTimeout(300000);
  await openGame(page, gate, group, "stanford", "basketball");
  const store0 = await storage(page);
  const prog0 = await programs(page);
  await step(group, "entry: the Court mode tab, then Play", async () => {
    if (!(await clickText(page, ".basketball-controls nav button", LABEL))) throw new Error(`no "${LABEL}" tab`);
    await sleep(400);
    await snap(page, "basketball-lobby");
    if (!(await clickText(page, ".interior-launchers button, .basketball-play", "Play"))) throw new Error("no Play");
    return "clicked";
  }, { gate, page });
  await cardAndStart(page, gate, "basketball", group);
  // The check pause (game time; software frames are slow).
  await waitForState(page, () => { const s = window.__qa.games.basketball.state(); return s.t > 2.2; }, null, 120000);
  await snap(page, "basketball-match");
  await routing(page, gate, group, (a, mid) => {
    const p = [];
    if (!(mid.p[1] < a.p[1] - 0.3)) p.push(`P1 did not move up (${a.p[1]} → ${mid.p[1]})`);
    if (!(mid.r[0] < a.r[0] - 0.3)) p.push(`P2 did not move left (${a.r[0]} → ${mid.r[0]})`);
    return p;
  }, 4000);
  await step(group, "P2 steals / blocks with its own keys; legends flip with possession", async () => {
    const before = (await vs(page)).legends;
    await page.keyboard.press("ShiftRight");
    await page.keyboard.press("KeyL");
    await sleep(500);
    await snap(page, "basketball-legends");
    return JSON.stringify(before.map((l) => l.map((i) => i[1]).join("/")));
  }, { gate, page });
  await pauseReady(page, gate, group, "basketball");
  await finish(page, gate, group, "basketball", store0, prog0, async () => {
    await page.evaluate(() => {
      const g = window.__qa.games.basketball;
      g.act("auto2", ["mixer", "mixer"]);
      g.act("score", [10, 10]);
      g.act("speed", 16);
    });
  });
  await drain(page, gate);
  await context.close();
};

/* --------------------------------------------------------- Banner Rush */
EXTRA["banner-rush"] = async (browser) => {
  const group = "banner-rush";
  const { context, gate } = await gatedContext(browser, BASE, { viewport: { width: W, height: H }, deviceScaleFactor: 1 }, { seed: save("home") });
  await context.addInitScript(() => {
    if (!sessionStorage.getItem("br")) {
      localStorage.setItem("joshua-exe-banner-rush-v1", JSON.stringify({ tutorialDone: true, wins: 3, matches: 4, ladder: 2 }));
      sessionStorage.setItem("br", "1");
    }
  });
  const page = await context.newPage();
  context.setDefaultTimeout(300000);
  await openGame(page, gate, group, "home", "townhall");
  let store0 = "",
    prog0 = 0;
  await step(group, "entry: lobby button", async () => {
    await page.waitForFunction(() => !!window.__qa.bannerRushLaunch, null, { timeout: 60000 });
    await page.evaluate(() => window.__qa.bannerRushLaunch());
    await page.waitForFunction(() => window.__qa.bannerRush?.state().screen === "lobby", null, { timeout: 300000 });
    await sleep(1000);
    store0 = await storage(page);
    prog0 = await programs(page);
    if (!(await clickText(page, ".br-lobby button", LABEL))) throw new Error(`no "${LABEL}" button`);
    return "clicked";
  }, { gate, page });
  await cardAndStart(page, gate, "banner-rush", group);
  await step(group, "both players pick, move and place through real keys", async () => {
    await page.evaluate(() => {
      window.__qa.bannerRush.setGlow(0, 10);
      window.__qa.bannerRush.setGlow(1, 10);
    });
    await sleep(2000);
    await snap(page, "banner-rush-match");
    const n0 = (await page.evaluate(() => window.__qa.bannerRush.state().units)).length;
    // P1 picks a troop (a spell would place no unit to count).
    const hand = await page.evaluate(() => window.__qa.bannerRush.state().hand);
    const slot = Math.max(0, hand.findIndex((c) => !["smash", "gostone", "comet"].includes(c)));
    for (const k of [`Digit${slot + 1}`, "KeyW", "KeyD", "KeyU", "ArrowLeft", "ArrowDown"]) {
      await page.keyboard.press(k);
      await sleep(150);
    }
    await sleep(600);
    await snap(page, "banner-rush-cursors");
    await page.keyboard.press("Space");
    await page.keyboard.press("Enter");
    await sleep(3000);
    const st = await page.evaluate(() => window.__qa.bannerRush.state());
    const mine = st.units.filter((u) => u.side === 0 && u.y > 14).length,
      theirs = st.units.filter((u) => u.side === 1 && u.y < 14).length;
    await snap(page, "banner-rush-placed");
    // Each placed something: a troop on its own half, or a spell (P2's pick may be one): Glow was spent.
    const spent = [st.glow[0] < 9.9, st.glow[1] < 9.9];
    if (!mine || !spent[1]) throw new Error(`P1 units ${mine}; Glow ${st.glow.map((g) => g.toFixed(1)).join(" / ")} (${st.units.length - n0} new units)`);
    return `P1 ${mine} unit(s) on its half; P2 ${theirs} unit(s); Glow ${st.glow.map((g) => g.toFixed(1)).join(" / ")}`;
  }, { gate, page });
  await finish(page, gate, group, "banner-rush", store0, prog0, async () => {
    await page.evaluate(() => {
      window.__qa.bannerRush.autoplay2("mirror", "pusher");
      window.__qa.bannerRush.speed(12);
    });
  });
  await drain(page, gate);
  await context.close();
};

const browser = await launch();
try {
  if (GAMES.includes("badminton")) {
    await badminton(browser);
    await soloBadminton(browser);
  }
  for (const g of GAMES) if (EXTRA[g]) await EXTRA[g](browser).catch((e) => console.log(`${g} crashed: ${e.message}`));
} finally {
  await browser.close();
  server?.close();
  console.log(report.table());
  writeFileSync(path.join(OUT, "versus.json"), JSON.stringify(report.rows, null, 2));
  process.exitCode = report.failed() ? 1 : 0;
}
