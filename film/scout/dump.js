(()=>{const V=__qa.camera.position.constructor;const r=[];
const root=__qa.scene.getObjectByName("scene-root");
const box=(o)=>{let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];const v=new V();o.updateWorldMatrix(true,true);o.traverse(m=>{if(!m.isMesh||!m.geometry)return;const g=m.geometry;if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox;if(m.isInstancedMesh)return;for(const x of[b.min.x,b.max.x])for(const y of[b.min.y,b.max.y])for(const z of[b.min.z,b.max.z]){v.set(x,y,z).applyMatrix4(m.matrixWorld);mn=[Math.min(mn[0],v.x),Math.min(mn[1],v.y),Math.min(mn[2],v.z)];mx=[Math.max(mx[0],v.x),Math.max(mx[1],v.y),Math.max(mx[2],v.z)];}});return mn.map(x=>x.toFixed(1))+" .. "+mx.map(x=>x.toFixed(1))};
const walk=(o,d)=>{if(d>DEPTH)return;r.push("  ".repeat(d)+(o.name||o.type)+(o.visible?"":" [hidden]")+" k="+o.children.length+" "+box(o));if(o.children.length<40)o.children.forEach(c=>walk(c,d+1))};
walk(root,0);return __film.G().scene+"\n"+r.join("\n")})()
