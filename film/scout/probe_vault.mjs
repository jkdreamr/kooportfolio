import { enterVault } from "../shots/_stanford.mjs";
const big = `(()=>{const out=[]; __qa.scene.updateMatrixWorld(true);
 __qa.scene.traverse(o=>{ if(!o.isMesh||!o.geometry) return; for(let a=o;a;a=a.parent) if(!a.visible) return; const g=o.geometry; if(!g.boundingBox) g.computeBoundingBox(); const bb=g.boundingBox.clone().applyMatrix4(o.matrixWorld); const c=bb.min.clone().add(bb.max).multiplyScalar(.5); const s=bb.max.clone().sub(bb.min);
  if(Math.max(s.x,s.y,s.z)>3 || (Math.abs(c.x)<2.5&&c.z>10)) out.push([o.name,o.isInstancedMesh?o.count:0,o.parent&&o.parent.name,c.toArray().map(v=>+v.toFixed(2)),s.toArray().map(v=>+v.toFixed(2)),o.material.type,o.material.color&&o.material.color.getHexString(),o.material.side,!!o.material.map, g.attributes.position.count]); });
 const L=[]; __qa.scene.traverse(o=>{ if(o.isLight){ let v=true; for(let a=o;a;a=a.parent) if(!a.visible) v=false; L.push([o.type,v,o.intensity,o.color.getHexString(),o.position.toArray().map(x=>+x.toFixed(1))]); } }); return [out, L, __qa.scene.children.map(c=>c.type+':'+c.name), __qa.scene.background&&(__qa.scene.background.getHexString?__qa.scene.background.getHexString():'tex'), __qa.camera.far]})()`;
const hide = "__qa.scene.traverse((o) => { if (/player|arrow|marker|avatar/i.test(o.name)) o.visible = false; })";
const C = (pos, target, fov = 70) => ({ pos, target, fov, near: 0.06 });
const plan = [{ eval: big }, { eval: hide }, { run: 1 }, { shot: "pv_x", cam: C([0, 30, 0.01], [0, 0, 0], 50) },
  { shot: "pv_arch", cam: C([0.5, 1.6, 7], [0, 1.4, 11.3]) },
  { shot: "pv_out", cam: C([0, 1.4, 16], [0, 1.4, -3]) },
];
plan.setup = enterVault; plan.settle = 5000;
export default plan;
