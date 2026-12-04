// Injected before any page script: a virtual clock so the world only advances when the film steps it.
(() => {
  // Seeded Math.random (mulberry32) so procedural choices repeat between runs.
  let seed = 0x4b6f6f;
  Math.random = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
  const realNow = performance.now.bind(performance);
  const realRaf = window.requestAnimationFrame.bind(window);
  const film = (window.__film = { t: 0, virtual: false, rafs: new Map(), id: 1, realNow, epoch: Date.now() });
  const origDateNow = Date.now.bind(Date);
  performance.now = () => (film.virtual ? film.t : realNow());
  Date.now = () => (film.virtual ? film.epoch + film.t : origDateNow());
  window.requestAnimationFrame = (cb) => {
    if (!film.virtual && film.rafMs > 0) {
      // Opt-in (FILM_LOAD_FPS): cap the real-time frame rate while the world loads. On a hardware GPU the app runs so
      // many frames per second that StaticBatch's "more than 8 rebakes in 12 s" valve trips and the campus is drawn unbaked.
      const id = -(1e9 + film.id++), slot = { raf: 0 };
      slot.timer = setTimeout(() => { slot.raf = realRaf((t) => { film.slow.delete(id); film.last = realNow(); cb(t); }); }, Math.max(0, (film.last ?? 0) + film.rafMs - realNow()));
      film.slow.set(id, slot);
      return id;
    }
    if (!film.virtual) return realRaf(cb);
    const id = film.id++;
    film.rafs.set(id, cb);
    return -id;
  };
  const realCancel = window.cancelAnimationFrame.bind(window);
  film.slow = new Map();
  window.cancelAnimationFrame = (id) => {
    const slot = film.slow.get(id);
    if (slot) { clearTimeout(slot.timer); realCancel(slot.raf); film.slow.delete(id); return; }
    return id < 0 ? film.rafs.delete(-id) : realCancel(id);
  };
  // Freeze: switch to virtual time starting at the current real time.
  film.freeze = () => {
    if (film.virtual) return;
    film.t = realNow();
    film.virtual = true;
  };
  // Advance virtual time by dt ms and run exactly one animation frame.
  film.step = (dt) => {
    film.t += dt;
    const cbs = [...film.rafs.values()];
    film.rafs.clear();
    for (const cb of cbs) cb(film.t);
    return cbs.length;
  };
})();
