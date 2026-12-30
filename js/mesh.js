import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function group(parent, x=0,y=0,z=0) {
  const g = new T.Group();
  g.position.set(x,y,z);
  if (parent) parent.add(g);
  return g;
}
export const solid = new T.MeshStandardMaterial({vertexColors:true});
const unit = new T.BoxGeometry();
const plane = new T.PlaneGeometry();
const cylinder = new Map(), rounds = new Map();
function piece(p, g, m, x,y,z, rx=0,ry=0,rz=0) {
  const isFlat = typeof m==='number';
  const o = new T.Mesh(g, isFlat ? solid : m);
  if(isFlat) o.userData.tint = m;
  o.position.set(x,y,z); o.rotation.set(rx,ry,rz);
  o.castShadow = o.receiveShadow = !o.material.isMeshBasicMaterial;
  p.add(o);
  return o;
}
export function box(p,m,x,y,z,w,h,d,r=0,rx=0,ry=0,rz=0){
  if(!r){
    const o = piece(p,unit,m,x,y,z,rx,ry,rz);
    o.scale.set(w,h,d);
    return o;
  }
  const key = [w,h,d,r].join();
  if(!rounds.has(key)) rounds.set(key,new RoundedBoxGeometry(w,h,d,1,r));
  return piece(p,rounds.get(key),m,x,y,z,rx,ry,rz);
}
export function panel(p,m,x,y,z,w,h,rx=0,ry=0,rz=0) {
  const o = piece(p,plane,m,x,y,z,rx,ry,rz);
  o.scale.set(w,h,1);
  return o;
}
export function cyl(p,m,x,y,z,r,h,rx=0,ry=0,rz=0,n=12){
  if(!cylinder.has(n)) cylinder.set(n,new T.CylinderGeometry(1,1,1,n));
  const o=piece(p,cylinder.get(n),m,x,y,z,rx,ry,rz);
  o.scale.set(r,h,r); return o;
}
const up=new T.Vector3(0,1,0);
export function link(p,m,a,b,r,depth=0){
  const v=new T.Vector3(...a), u=new T.Vector3(...b).sub(v);
  v.addScaledVector(u,.5);
  const o=depth?box(p,m,...v,r,u.length(),depth):cyl(p,m,...v,r,u.length());
  o.quaternion.setFromUnitVectors(up,u.normalize()); return o;
}
// Merge static parts in the local frame of each independently moving joint.
export function bake(root) {
  const batches=new Map();
  root.updateWorldMatrix(true,true);
  const inverse=root.matrixWorld.clone().invert();
  let instance=0;
  root.traverse(o=>{
    if(!o.isMesh) return;
    const m=o.material;
    if(!batches.has(m)) batches.set(m,[]);
    const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
    // Break alignment of dents and wood knots without allocating texture clones.
    if(m.name==='wood'||m.name==='coat'||m.name==='rust'||m.name==='steel'){
      const uv=g.attributes.uv;
      const du=(++instance*.618034)%1,dv=(instance*.754877)%1;
      const board=o.userData.timber;
      if(board){
        const scale=board.tint;
        const colors=new Float32Array(uv.count*3).fill(scale);
        g.setAttribute('color',new T.BufferAttribute(colors,3));
      }
      for(let j=0;j<uv.count;j++){
        const s=uv.getX(j),t=uv.getY(j);
        if(board){
          const across=board.axis==='x'?t:s;
          const along=board.axis==='x'?s:t;
          uv.setXY(j,across*.16+du,along*.76*(instance%2?1:-1)+dv);
        }
        else if(m.name==='wood')uv.setXY(j,s*(instance%2?1:-1)+Math.floor(du*7)/7,t+dv);
        else uv.setXY(j,s+du,t+dv);
      }
    }
    g.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,o.matrixWorld));
    if(o.userData.tint!==undefined){
      const c=new T.Color(o.userData.tint), data=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<data.length;i+=3) c.toArray(data,i);
      g.setAttribute('color',new T.BufferAttribute(data,3));
    }
    batches.get(m).push(g);
  });
  root.clear();
  for (const [m,list] of batches){
    const geometry=mergeGeometries(list);
    const mesh=new T.Mesh(geometry,m);
    mesh.castShadow=mesh.receiveShadow=!m.isMeshBasicMaterial;
    root.add(mesh);
    list.forEach(g=>g.dispose());
  }
  return root;
}
export const unlit = (color,extra={})=>new T.MeshBasicMaterial({color,...extra});
