import { enterStanford } from "../shots/_stanford.mjs";
const near = `(()=>{const out=[]; const B=new (__qa.scene.children.find(o=>o.isMesh)||{}).constructor; const V=__qa.camera.position.constructor; __qa.scene.updateMatrixWorld(true);
 __qa.scene.traverse(o=>{ if(!o.isMesh||!o.geometry) return; const g=o.geometry; if(!g.boundingBox) g.computeBoundingBox(); const bb=g.boundingBox.clone().applyMatrix4(o.matrixWorld); const c=bb.min.clone().add(bb.max).multiplyScalar(.5); const s=bb.max.clone().sub(bb.min);
  if(Math.hypot(c.x-4.82,c.z-54.6)<1.6 && s.x<4 && s.z<4) out.push([o.name,o.type,o.isInstancedMesh?o.count:0,o.parent&&o.parent.name,c.toArray().map(v=>+v.toFixed(2)),s.toArray().map(v=>+v.toFixed(2)),o.material.type,o.material.color&&o.material.color.getHexString(), g.attributes.position.count]); });
 return out})()`;
const hide = "__qa.scene.traverse((o) => { if (/village-player|player-location-arrow/.test(o.name)) o.visible = false; })";
const C = (pos, target, fov = 70) => ({ pos, target, fov, near: 0.06 });
const plan = [{ eval: near }, { eval: hide }, { run: 1 },
  { shot: "pd_top", cam: C([15, 75, 42.01], [15, 0, 42], 40) },
  { shot: "pd_door", cam: C([5.2, 1.3, 51.5], [4.82, 1.3, 54.6]) },
  { shot: "pd_face", cam: C([5.75, 12, 54.45], [5.76, 0, 54.4]) },
  { shot: "pd_alley", cam: C([6.6, 1.3, 51.9], [9.07, 1.3, 43.4]) },
  { shot: "pd_exit", cam: C([9.07, 1.3, 43.4], [11.5, 1.3, 37.5]) },
  { shot: "pd_s", cam: C([13, 1.4, 35.5], [20, 1.0, 32]) },
  { shot: "pd_s2", cam: C([18, 1.5, 33], [29, 1.5, 30]) },
];
plan.setup = enterStanford(17.6); plan.settle = 3000;
export default plan;
