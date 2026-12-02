// Keyed flight paths for the stanford fly-throughs. The source below is evaluated both in Node (scouting, checks)
// and in the page (render), so one definition drives both.
// keys: [{ t, p:[x,y,z], a?:[x,y,z] aim point, r?: roll in degrees, fov? }], t in seconds, cubic Hermite in time.
// Without `a` the camera looks along its own path (position `la` seconds ahead).
export const flySrc = `
const __mkFly = (keys, la = 0.35, sg = 0.11) => {
  const herm = (ks, get, t) => {
    const n = ks.length; let i = 0; while (i < n - 2 && t >= ks[i + 1].t) i++;
    const k0 = ks[i], k1 = ks[i + 1], h = k1.t - k0.t, u = (t - k0.t) / h;
    const tan = (j) => { const a = ks[Math.max(0, j - 1)], b = ks[Math.min(n - 1, j + 1)]; return (get(b) - get(a)) / (b.t - a.t); };
    const m0 = tan(i) * h, m1 = tan(i + 1) * h, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * get(k0) + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * get(k1) + (u3 - u2) * m1;
  };
  // Linear continuation past either end, then a Gaussian in time over every channel: no kinks at keys.
  const T0 = keys[0].t, T1 = keys[keys.length - 1].t, e = 0.02;
  const ext = (f) => (t) => {
    if (t >= T0 && t <= T1) return f(t);
    const b = t < T0 ? T0 : T1, c = t < T0 ? T0 + e : T1 - e, fb = f(b), fc = f(c);
    return fb.map((v, i) => v + (v - fc[i]) / (b - c) * (t - b));
  };
  const G = [-2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2].map((x) => [x * sg, Math.exp(-x * x / 2)]), GS = G.reduce((a, g) => a + g[1], 0);
  const smooth = (f) => (t) => { const o = f(t).map(() => 0); for (const [dt, w] of G) f(t + dt).forEach((v, i) => { o[i] += v * w / GS; }); return o; };
  const pos = smooth(ext((t) => [0, 1, 2].map((a) => herm(keys, (k) => k.p[a], t))));
  const aims = keys.map((k) => ({ t: k.t, a: k.a ?? pos(k.t + la).map((v, i) => i === 1 ? v + (k.dy ?? 0) : v) }));
  const target = smooth(ext((t) => [0, 1, 2].map((a) => herm(aims, (k) => k.a[a], t))));
  const misc = smooth(ext((t) => [herm(keys, (k) => k.r ?? 0, t), herm(keys, (k) => k.fov ?? 70, t)]));
  return (t) => { const m = misc(t); return { pos: pos(t), target: target(t), roll: m[0] * Math.PI / 180, fov: m[1], near: 0.06 }; };
};
const __hideMarkers = () => __qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; });
`;
export const mkFly = new Function(flySrc + "; return __mkFly;")();
// A frame function for render.mjs: keys + hour(t) are baked into source evaluated in the page.
export const flyFrame = (keys, { hour = "17.8", t0 = 0, la = 0.35 } = {}) => ({
  toString: () => `(() => { ${flySrc}; const fly = __mkFly(${JSON.stringify(keys)}, ${la}); return (t) => { __film.hour(${typeof hour === "string" ? hour : `(${hour.toString()})(t)`}); __hideMarkers(); __film.cam = fly(t + ${t0}); }; })()`,
});
