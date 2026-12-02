const c = (pos, target, fov = 40) => ({ pos, target, fov, near: 0.15, far: 3000 });
const dump = `(async () => {
  const src = await (await fetch("/src/game/world/PlayerMarker.tsx")).text();
  const url = (src.match(/from "([^"]*deps\\/three\\.js[^"]*)"/) || [])[1];
  const V = __qa.camera.position.constructor, v = new V(), res = [];
  __qa.scene.updateMatrixWorld(true);
  __qa.scene.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const pos = o.geometry.attributes.position, col = o.geometry.attributes.color; let n = 0; const zs = {}, cols = {}; let bb = [1e9,1e9,1e9,-1e9,-1e9,-1e9];
    if (o.isInstancedMesh) return;
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
      if (v.x > 15.6 && v.x < 18.4 && v.y > 0.2 && v.y < 4 && v.z > 17.6 && v.z < 19.6) { n++; const k = v.z.toFixed(2); zs[k] = (zs[k] || 0) + 1; if (col) { const ck = [col.getX(i), col.getY(i), col.getZ(i)].map((x) => x.toFixed(2)).join(","); cols[ck] = (cols[ck] || 0) + 1; } bb = [Math.min(bb[0], v.x), Math.min(bb[1], v.y), Math.min(bb[2], v.z), Math.max(bb[3], v.x), Math.max(bb[4], v.y), Math.max(bb[5], v.z)]; } }
    if (n) res.push({ name: o.name, parent: o.parent?.name, count: pos.count, indexed: !!o.geometry.index, n, zs, cols, bb: bb.map((x) => +x.toFixed(2)), mat: o.material?.type, vc: o.material?.vertexColors, side: o.material?.side, interleaved: !!pos.isInterleavedBufferAttribute, cast: o.castShadow });
  });
  return { url, tm: __qa.gl.toneMapping, exp: __qa.gl.toneMappingExposure, res };
})()`;
export default [
  { eval: "__film.world('stanford'); __film.hour(12)", run: 60 },
  { eval: dump },
  { shot: "0_dummy", cam: c([24, 60, 28.01], [24, 0, 28], 40) },
  { shot: "map", cam: c([24, 60, 28.01], [24, 0, 28], 40) },
];
