// Node-side setup shared by the sports shots (s3 to s9): reach a world and scene in real time, before the clock freezes.
// Scenes and games mount lazily, so wait for the presented scene and the game's QA handle rather than a fixed time.
export async function enterScene(page, { world = "stanford", scene, gameId, hour = 17.5 }) {
  page.on("console", (m) => { if (m.text().startsWith("[film]")) console.log(m.text()); });
  await page.evaluate(([world, hour]) => { __film.hour(hour); __film.world(world); }, [world, hour]);
  await page.waitForFunction((w) => { const g = __film.G(); return g.world === w && !g.traveling; }, world, { timeout: 600000 });
  // Stand clear of the station so its launcher panel never opens.
  await page.evaluate(() => __film.teleport(0, 40));
  await page.waitForTimeout(3000);
  await page.evaluate((s) => __film.go(s), scene);
  await page.waitForFunction(([s, id]) => __film.G().scene === s && __qa.usePresented.getState().scene === s && (!id || __qa.games[id]), [scene, gameId ?? null], { timeout: 600000 });
  await page.waitForTimeout(8000);
}
