import * as T from 'three';
import {bake,cyl} from './mesh.js';
import {shadeJoint} from './plating.js';

const q=Math.PI/2;

// Coated glass changes hue with incidence. Keep the centre clear so the
// existing environment map still shows the moving window reflections.
export function coatedLens(material){
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float incidence=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
      float fringe=smoothstep(.011,.24,incidence);
      vec3 coating=mix(vec3(.015,.056,.076),vec3(.036,.024,.062),fringe);
      outgoingLight+=coating*(.06+.9*fringe);
      #include <opaque_fragment>`);
  };
  return material;
}

// Side profiles use the same local Z/Y coordinates as the two hand sockets.
// Actual openings keep the gaps dark and cast shadows on the parts inside.
export function plate(root,mat,outline,width,bevel=.002,x=0,holes=[]){
  const points=path=>path.map(([z,y])=>new T.Vector2(z,y));
  const shape=new T.Shape(points(outline));
  for(const path of holes)shape.holes.push(new T.Path(points(path)));
  const geo=new T.ExtrudeGeometry(shape,{depth:width,bevelEnabled:bevel>0,
    bevelSegments:1,bevelThickness:bevel,bevelSize:bevel});
  const mesh=new T.Mesh(geo,mat);
  mesh.rotation.y=-q;mesh.position.x=x+width/2;
  root.add(mesh);
}

export function slot(z,y,w,h){
  const a=w/2,b=h/2,k=b*.64;
  return [[z-a+k,y+b],[z+a-k,y+b],[z+a,y+b-k],[z+a,y-b+k],
    [z+a-k,y-b],[z-a+k,y-b],[z-a,y-b+k],[z-a,y+b-k]];
}

// A turned profile including the inner wall of the eyepiece.
export function turn(root,mat,y,profile,steps=32){
  const geometry=new T.LatheGeometry(profile.map(([z,r])=>new T.Vector2(r,z)),steps);
  const mesh=new T.Mesh(geometry,mat);
  mesh.position.y=y;mesh.rotation.x=q;root.add(mesh);
}

export function finish(part){
  bake(part);
  for(const mesh of part.children){
    const mat=mesh.material;
    if(mat.transparent){
      mesh.castShadow=false;mesh.receiveShadow=false;
      mesh.userData.decal=true;
      continue;
    }
    const geo=mesh.geometry,{position:p,normal:n,uv}=geo.attributes;
    // Real-size planar mapping after batching avoids stretching the scuff pattern
    // over the receiver and repeating the entire map on every rail tooth.
    const tint=new Float32Array(p.count*3).fill(1);
    for(let i=0;i<p.count;i+=3){
      const x=Math.abs(n.getX(i)+n.getX(i+1)+n.getX(i+2));
      const y=Math.abs(n.getY(i)+n.getY(i+1)+n.getY(i+2));
      const z=Math.abs(n.getZ(i)+n.getZ(i+1)+n.getZ(i+2));
      for(let j=i;j<i+3;j++){
        const u=z>Math.max(x,y)?p.getX(j):p.getZ(j);
        const v=y>Math.max(x,z)?p.getX(j):p.getY(j);
        uv.setXY(j,u*2.85+.357,v*2.85+.175);
        mat.color.toArray(tint,3*j);
        // Mill marks catch the narrow bevels where finish wears away first.
        if(mat.metalness>.52&&mat.roughnessMap){
          const bevel=1-Math.max(Math.abs(n.getX(j)),Math.abs(n.getY(j)),Math.abs(n.getZ(j)));
          const wear=T.MathUtils.smoothstep(bevel,.08,.28)*(.52+.38*Math.sin(183*u+101*v));
          for(let k=0;k<3;k++)tint[3*j+k]+=wear*.052;
        }
      }
    }
    geo.setAttribute('color',new T.BufferAttribute(tint,3));
    shadeJoint(geo);
  }
  return part;
}

export function driver(root,c,x,y,z,r){
  const s=Math.sign(x);
  cyl(root,c.recess,x,y,z,r*1.25,.004,0,0,q,16);
  cyl(root,c.steel,x+s*.003,y,z,r,.006,0,0,q,12);
  cyl(root,c.recess,x+s*.0063,y,z,r*.52,.001,0,0,q,6);
}
