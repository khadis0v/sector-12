import * as T from 'three';
import {shadeJoint} from './plating.js';
import {coarsePart,registerDetail} from './detail.js';
import {group,box,cyl,solid,bake} from './mesh.js';

export const chrome=0xb6b4af, steel=0x81858b, iron=0x535965, dark=0x252b30, black=0x090c10;
export const sides=[-1,1], halfPi=Math.PI/2;
const up=new T.Vector3(0,1,0);

// Parts are built once. Vertex colours let different steel finishes share a draw call.
export function finish(parent,m,hero){
  const low=hero?null:coarsePart(parent);
  bake(parent);
  for(const obj of parent.children)if(obj.material===solid){
    obj.material=m.frame;
    shadeJoint(obj.geometry,low);
    registerDetail(obj,low);
  }
  return parent;
}

export function fittings(hero){
  const n=hero?24:10;
  const ball=new T.SphereGeometry(1,n,hero?12:5);
  function add(p,color,geometry,x,y,z){
    const o=new T.Mesh(geometry,solid);
    o.position.set(x,y,z);o.userData.tint=color;p.add(o);return o;
  }
  function oval(p,color,x,y,z,w,h=w,d=w){
    const o=add(p,color,ball,x,y,z);o.scale.set(w,h,d);return o;
  }
  function rod(p,color,a,b,r,top=r,detail=n){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a));
    const center=new T.Vector3(...a).addScaledVector(axis,.5);
    const o=top===r?cyl(p,color,...center,r,axis.length(),0,0,0,detail):
      add(p,color,new T.CylinderGeometry(top,r,axis.length(),detail),...center);
    o.quaternion.setFromUnitVectors(up,axis.normalize());
    return o;
  }
  function cable(p,color,r,...path){
    const curve=new T.CatmullRomCurve3(path.map(a=>new T.Vector3(...a)));
    const tube=new T.TubeGeometry(curve,(path.length-1)*(hero?6:3),r,hero?9:5,false);
    add(p,color,tube,0,0,0);
  }
  function plate(p,color,outline,z,depth,bevel=.004){
    const shape=new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y)));
    const g=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSize:bevel,
      bevelThickness:bevel,bevelSegments:hero?2:1,curveSegments:2});
    // Give stamped sheet metal a slight crown across the front face.
    const positions=g.attributes.position,normals=g.attributes.normal;
    g.computeBoundingBox();
    const center=g.boundingBox.getCenter(new T.Vector3()),span=g.boundingBox.getSize(new T.Vector3());
    for(let i=0;i<positions.count;i++){
      const uv=g.attributes.uv;
      uv.setXY(i,.52+positions.getX(i)*2.107,.11+positions.getY(i)*2.107);
      if(normals.getZ(i)<.99)continue;
      const x=(positions.getX(i)-center.x)/span.x,y=(positions.getY(i)-center.y)/span.y;
      normals.setXYZ(i,x*.37,y*.23,1);
    }
    g.normalizeNormals();
    return add(p,color,g,0,0,z);
  }
  // Loft a shell between cross-sections [height, half width, half depth, forward offset].
  function shell(p,color,rows,exponent=.8,count=hero?40:18){
    const positions=[],uv=[],faces=[];
    const power=a=>Math.sign(a)*Math.pow(Math.abs(a),exponent);
    for(let i=0;i<rows.length;i++){
      const [y,rx,rz,offset=0]=rows[i];
      for(let j=0;j<count;j++){
        const a=(j/count-.5)*2*Math.PI;
        positions.push(rx*power(Math.sin(a)),y,offset+rz*power(Math.cos(a)));
        uv.push(j/count,.21+3.1*y);
        if(i>0){
          const l=(i-1)*count+j,r=(i-1)*count+(j+1)%count;
          faces.push(l,r,l+count,r,r+count,l+count);
        }
      }
    }
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
    geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geometry.setIndex(faces);geometry.computeVertexNormals();
    // Unwrap the final strip across the seam without breaking smooth normals.
    const expanded=geometry.toNonIndexed(),u=expanded.attributes.uv;
    for(let i=0;i<rows.length-1;i++){
      const end=(i+1)*count*6;
      for(let j=end-6;j<end;j++)if(u.getX(j)===0)u.setX(j,1);
    }
    geometry.dispose();
    return add(p,color,expanded,0,0,0);
  }
  function screw(p,x,y,z,r=.008){
    cyl(p,black,x,y,z,r,.004,halfPi,0,0,10);
    cyl(p,steel,x,y,z+.003,r*.74,.005,halfPi,0,0,6);
    if(hero)cyl(p,black,x,y,z+.006,r*.38,.002,halfPi,0,0,6);
  }
  // Hydraulic strut with a polished stem, cylinder, end caps and seals.
  function piston(p,a,b,r){
    const axis=new T.Vector3(...b).sub(new T.Vector3(...a));
    const g=group(p,...a);g.quaternion.setFromUnitVectors(up,axis.clone().normalize());
    const length=axis.length();
    const part=(lo,hi,k,color)=>cyl(g,color,0,(lo+hi)*length*.5,0,r*k,(hi-lo)*length,0,0,0,n);
    part(0,1,.48,chrome);
    part(.026,.63,1,steel);
    part(.01,.115,1.08,iron);
    part(.55,.63,1.06,chrome);
    part(.63,.675,.83,black);
    part(.91,1,.84,iron);
    if(hero){part(.59,.601,1.075,dark);part(.125,.14,1.01,black)}
  }
  function hinge(p,x,y,z,r,axis='x'){
    const a=group(p,x,y,z);if(axis==='z')a.rotation.y=halfPi;
    const disk=(mat,offset,k,depth,detail=n)=>cyl(a,mat,r*offset,0,0,r*k,r*depth,0,0,halfPi,detail);
    disk(dark,0,1,1.48);
    for(const s of sides){
      disk(steel,.69*s,1.03,.22);
      disk(chrome,.798*s,.926,.044);
      disk(black,.83*s,.78,.08);
      disk(iron,.91*s,.65,.115);
      disk(steel,.99*s,.415,.06,12);
      disk(black,1.03*s,.22,.025,6);
    }
    return a;
  }
  return {oval,rod,cable,plate,shell,screw,piston,hinge};
}
