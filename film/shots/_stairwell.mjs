// The stairwell that joins the street entrance (hub scene, x2) to the station's street stair (subway scene, j5):
// film-only, built once in the station's own frame over its real street stair (core/subway STREET_STAIR: top edge
// z 20.9 y 6.4, foot z 15.5 y 3.2, 18 treads) and drawn in both scenes, in the hub through hubMatrix(). Every
// surface is unlit flat colour (not tone mapped, no fog), so a frame that sees only the stairwell is the same
// picture in either scene: that is where the two renders are joined.
// Inside: the kiosk's tiled lining above the street, lit ceiling panels, tiled walls, steel handrails, the Line 5
// stripe (the site's LINE_COLOR) down both walls, the site's tread size and yellow nosings, a bulkhead with the
// line's band at the foot and a granite apron with a tactile path on the concourse floor.
export const WELL = { xc: 0.8, half: 0.88, top: [6.4, 20.9], foot: [3.2, 15.5], treads: 18, head: 2.45, bulk: 2.15, apron: [-1.9, 3.2, 8.5], line: "#8a5cb8", tile: "#d9d4cb" };
// station (x, y, z) -> hub: the top edge at (topX, street), going down toward +x, the well's centre on z = z0
export const hubMatrix = (topX, street, z0) => [0, 0, 1, 0, 0, 1, 0, 0, -1, 0, 0, 0, topX + WELL.top[1], street - WELL.top[0], z0 - WELL.xc, 1];
export const toHub = (p, topX, street, z0) => [topX + WELL.top[1] - p[2], street - WELL.top[0] + p[1], z0 + p[0] - WELL.xc];
export const STAIR_SRC = `const filmStairwell = (T, order, cover) => { const W = ${JSON.stringify(WELL)}, g = new T.Group(); g.name = "film-stairwell";
  const flat = (hex, map) => new T.MeshBasicMaterial({ color: hex, map: map || null, toneMapped: false, fog: false, side: T.DoubleSide });
  const put = (o) => { o.frustumCulled = false; o.castShadow = o.receiveShadow = false; if (order != null) o.renderOrder = order; g.add(o); return o; };
  // a quad from four corners (counter-clockwise seen from the side it faces), uv 0..ru, 0..rv
  const quad = (a, b, c, d, m, ru = 1, rv = 1) => { const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.Float32BufferAttribute([...a, ...b, ...c, ...d], 3));
    geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, ru, 0, ru, rv, 0, rv], 2)); geo.setIndex([0, 1, 2, 0, 2, 3]); return put(new T.Mesh(geo, m)); };
  const box = (x0, x1, y0, y1, z0, z1, m) => { const o = put(new T.Mesh(new T.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m)); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return o; };
  const tiles = (() => { const c = document.createElement("canvas"); c.width = c.height = 128; const x = c.getContext("2d"); x.fillStyle = "#ffffff"; x.fillRect(0, 0, 128, 128); x.fillStyle = "#b9b6b0"; x.fillRect(0, 0, 128, 5); x.fillRect(0, 0, 5, 128);
    const t = new T.CanvasTexture(c); t.colorSpace = "srgb"; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t; })();
  const [yT, zT] = W.top, [yF, zF] = W.foot, run = (zT - zF) / W.treads, rise = (yT - yF) / W.treads, sl = (yT - yF) / (zT - zF), xl = W.xc - W.half, xr = W.xc + W.half;
  const wallM = flat("#a39f97", tiles), lineM = flat(W.line), railM = flat("#c9ced6"), ceilM = flat("#4d525b"), lampM = flat("#fff1d2"), treadM = flat("#77736c"), riserM = flat("#5d5a55"), noseM = flat("#b9973a");
  const yAt = (z) => yF + sl * (z - zF); // the tread line
  // treads (2 cm over the station's own), risers, nosings
  for (let i = 0; i < W.treads; i++) { const z0 = zF + i * run, top = yF + (i + 1) * rise + 0.02;
    quad([xl, top, z0], [xr, top, z0], [xr, top, z0 + run], [xl, top, z0 + run], treadM); quad([xl, top - rise, z0], [xr, top - rise, z0], [xr, top, z0], [xl, top, z0], riserM);
    quad([xl, top + 0.004, z0], [xr, top + 0.004, z0], [xr, top + 0.004, z0 + 0.035], [xl, top + 0.004, z0 + 0.035], noseM); }
  quad([xl, yT + 0.02, zT], [xr, yT + 0.02, zT], [xr, yT + 0.02, zT + 2.2], [xl, yT + 0.02, zT + 2.2], treadM);                         // the top landing under the kiosk
  quad([xl, yT + 0.026, zT + 0.25], [xr, yT + 0.026, zT + 0.25], [xr, yT + 0.026, zT + 0.6], [xl, yT + 0.026, zT + 0.6], noseM);       // tactile strip before the top step
  // walls: tile from under the foot to the kiosk roof, both sides, facing in
  const yTop = yT + 2.0, zBack = zT + 2.2, zEnd = zF - 0.02;
  for (const s of [-1, 1]) { const x = W.xc + s * W.half, xi = x - s * 0.012, f = (a, b, c, d, m, ru, rv) => (s < 0 ? quad(a, b, c, d, m, ru, rv) : quad(b, a, d, c, m, ru, rv));
    const xw = cover && s > 0 ? x - 0.006 : x; // clear of the station's granite stair wall, whose face lies in this plane
    f([xw, yF - 0.1, zBack], [xw, yF - 0.1, zEnd], [xw, yTop, zEnd], [xw, yTop, zBack], wallM, (zBack - zEnd) / 0.45, (yTop - yF + 0.1) / 0.3);
    f([xi, yT + 1.17, zBack], [xi, yT + 1.17, zT], [xi, yT + 1.33, zT], [xi, yT + 1.33, zBack], lineM);                               // the line's stripe: level under the kiosk,
    f([xi, yT + 1.17, zT], [xi, yF + 1.17, zF], [xi, yF + 1.33, zF], [xi, yT + 1.33, zT], lineM);                                     // then down the stair
    const xh = x - s * 0.08; f([xh, yT + 0.88, zT + 0.3], [xh, yF + 0.88, zF], [xh, yF + 0.93, zF], [xh, yT + 0.93, zT + 0.3], railM); // handrail
    quad([xh - 0.025, yT + 0.93, zT + 0.3], [xh + 0.025, yT + 0.93, zT + 0.3], [xh + 0.025, yF + 0.93, zF], [xh - 0.025, yF + 0.93, zF], railM);
    // in the station the real stair's own steel rail (x 1.59..1.65) pokes through this one on the +x side: sleeve it
    if (cover && s > 0) { const xc2 = x - 0.105; f([xc2, yT + 0.84, zT], [xc2, yF + 0.84, zF], [xc2, yF + 1.03, zF], [xc2, yT + 1.03, zT], railM);
      quad([xc2, yT + 0.94, zT], [x, yT + 0.94, zT], [x, yF + 0.94, zF], [xc2, yF + 0.94, zF], railM); }
    for (let z = zF + 0.4; z < zT + 0.3; z += 1.1) box(Math.min(x, xh) , Math.max(x, xh), yAt(z) + 0.86, yAt(z) + 0.89, z - 0.015, z + 0.015, railM); }
  // overhead: the kiosk's ceiling with its lamp, the back wall over the soffit, the soffit, the sloped ceiling
  const zS = zT - 3.2, zC = zT - (W.head + 0.03) / sl; // soffit from zS, sloped ceiling from zC
  quad([xl, yTop, zBack], [xl, yTop, zS], [xr, yTop, zS], [xr, yTop, zBack], ceilM);
  quad([W.xc - 0.25, yTop - 0.01, zT + 0.9], [W.xc - 0.25, yTop - 0.01, zT - 1.5], [W.xc + 0.25, yTop - 0.01, zT - 1.5], [W.xc + 0.25, yTop - 0.01, zT + 0.9], lampM);
  quad([xl, yT - 0.03, zS], [xr, yT - 0.03, zS], [xr, yTop, zS], [xl, yTop, zS], wallM, (2 * W.half) / 0.45, 2.03 / 0.3);
  quad([xl, yT + 1.17, zS + 0.012], [xr, yT + 1.17, zS + 0.012], [xr, yT + 1.33, zS + 0.012], [xl, yT + 1.33, zS + 0.012], lineM);
  quad([xl, yT - 0.03, zS], [xl, yT - 0.03, zC], [xr, yT - 0.03, zC], [xr, yT - 0.03, zS], ceilM);
  quad([xl, yT - 0.03, zC], [xl, yF + W.head, zF], [xr, yF + W.head, zF], [xr, yT - 0.03, zC], ceilM);
  quad([W.xc - 0.3, yT - 0.035, zS - 0.15], [W.xc - 0.3, yT - 0.035, zC + 0.1], [W.xc + 0.3, yT - 0.035, zC + 0.1], [W.xc + 0.3, yT - 0.035, zS - 0.15], lampM);
  { const z0 = zC - 0.15, z1 = zF + 0.2, e = 0.012; quad([W.xc - 0.3, yAt(z0) + W.head - e, z0], [W.xc - 0.3, yAt(z1) + W.head - e, z1], [W.xc + 0.3, yAt(z1) + W.head - e, z1], [W.xc + 0.3, yAt(z0) + W.head - e, z0], lampM); }
  // the bulkhead at the foot, with the line's band
  quad([xl, yF + W.bulk, zF], [xr, yF + W.bulk, zF], [xr, yF + W.head, zF], [xl, yF + W.head, zF], flat("#2a3350"));
  quad([xl, yF + W.bulk, zF + 0.01], [xr, yF + W.bulk, zF + 0.01], [xr, yF + W.bulk + 0.1, zF + 0.01], [xl, yF + W.bulk + 0.1, zF + 0.01], lineM);
  // the apron on the concourse floor: granite a shade darker than the station's, a tactile path down its middle
  const [ax0, ax1, az] = W.apron, y = yF + 0.012;
  quad([ax0, y, az], [ax1, y, az], [ax1, y, zF], [ax0, y, zF], flat("#6f6d69", tiles), (ax1 - ax0) / 0.6, (zF - az) / 0.6);
  quad([W.xc - 0.15, y + 0.004, az], [W.xc + 0.15, y + 0.004, az], [W.xc + 0.15, y + 0.004, zF - 0.5], [W.xc - 0.15, y + 0.004, zF - 0.5], noseM);
  quad([xl, y + 0.004, zF - 0.5], [xr, y + 0.004, zF - 0.5], [xr, y + 0.004, zF - 0.2], [xl, y + 0.004, zF - 0.2], noseM);
  return g; };`;
