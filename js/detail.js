import * as T from 'three';
import {solid,group,bake} from './mesh.js';

// One extra geometry per joint, shared by every robot. Build it once from the same
// primitive transforms so the armour, articulation and silhouette stay aligned.
const distant=new WeakMap();
const cube=new T.BoxGeometry(),ball=new T.SphereGeometry(1,8,5);
const tube=new T.CylinderGeometry(1,1,1,7);
export function coarsePart(parent){
  const out=group();
  parent.updateWorldMatrix(true,true);
  const local=parent.matrixWorld.clone().invert();
  const size=new T.Vector3(),center=new T.Vector3();
  parent.traverse(part=>{
    if(!part.isMesh||part.material!==solid)return;
    const g=part.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    g.boundingBox.getSize(size).multiply(part.scale);
    const longest=Math.max(size.x,size.y,size.z);
    const width=Math.min(size.x,size.z);
    if(longest<.018)return;
    let geometry=g,fitBox=false;
    if(g.type==='CylinderGeometry'){
      if((width<.024&&longest<.061)||(size.y<.014&&width<.106))return;
      const {radiusTop,radiusBottom,height}=g.parameters;
      geometry=radiusTop===1&&radiusBottom===1&&height===1?tube:
        new T.CylinderGeometry(radiusTop,radiusBottom,height,7);
    }else if(g.type==='SphereGeometry'){
      if(longest<.05)return;
      geometry=ball;
    }else if(g.type==='TubeGeometry'){
      const {path,radius}=g.parameters;
      if(radius<.008)return;
      geometry=new T.TubeGeometry(path,path.points.length+1,radius,4);
    }else if(g.type==='ExtrudeGeometry'){
      if(longest<.05)return;
      // Preserve the actual curvature on the skull. Omit secondary bevels elsewhere.
      const options=g.parameters.options;
      if(parent.name!=='head'&&options.bevelEnabled){
        geometry=new T.ExtrudeGeometry(g.parameters.shapes,{depth:options.depth,bevelEnabled:false});
      }
    }else if(g.attributes.position.count>36&&longest<.033){
      fitBox=true;
    }else if(g.isBoxGeometry||g.type==='BoxGeometry'||g.type==='RoundedBoxGeometry'){
      if(longest<.038)return;
      fitBox=true;
    }
    const o=new T.Mesh(fitBox?cube:geometry,solid);
    o.matrix.multiplyMatrices(local,part.matrixWorld);
    if(fitBox){
      g.boundingBox.getCenter(center);
      o.matrix.multiply(new T.Matrix4().makeTranslation(center.x,center.y,center.z));
      o.matrix.scale(g.boundingBox.getSize(size));
    }
    o.matrixAutoUpdate=false;
    o.userData.tint=part.userData.tint;
    out.add(o);
  });
  return bake(out).children[0]?.geometry;
}
export function registerDetail(mesh,lite){
  if(lite)distant.set(mesh.geometry,lite);
}
export function levels(root){
  const pairs=[];
  root.traverse(o=>{
    const low=distant.get(o.geometry);
    if(!low)return;
    const high=o.geometry;
    pairs.push({mesh:o,high,low});
    // A zoom change cannot change which shot connects. Keep exact ray geometry.
    o.raycast=function(ray,out){
      const rendered=this.geometry;
      this.geometry=high;
      try{T.Mesh.prototype.raycast.call(this,ray,out)}
      finally{this.geometry=rendered}
    };
  });
  let reduced=false;
  return (distance,fov)=>{
    const projected=distance*Math.tan(fov*Math.PI/360);
    const far=projected>(reduced?2.36:2.55);
    if(reduced===far)return;
    reduced=far;
    for(const {mesh,high,low} of pairs)mesh.geometry=far?low:high;
  };
}
