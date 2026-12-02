// Page-side scouting helpers for the sports sequence (evaluated through repl.mjs).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
window.__sp = {
  sleep,
  // run world frames interleaved with real waits until cond() is true
  until: async (cond, max = 120) => { for (let i = 0; i < max; i++) { if (cond()) return i; __film.run(4); await sleep(400); } return -1; },
  enter: async (scene, gameId) => {
    __film.go(scene);
    const n = await __sp.until(() => __film.G().scene === scene && (!gameId || __qa.games[gameId]) && __qa.usePresented.getState().scene === scene);
    __film.run(20); await sleep(1500); __film.run(10);
    return n;
  },
};
return Object.keys(__qa);
