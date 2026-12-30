import {district,atmosphere} from './districts.js';
import {groundSize} from './surfaces.js';
import {makeLayout} from './layout.js';
import {container,containerPaint} from './containers.js';
import {lampColumns,lampRows} from './ceiling.js';
import {crate,cratePaint} from './crates.js';
import * as T from 'three';
import { CFG, random } from './config.js';
import { sign } from './materials.js';
import { bake,box,cyl,group,link,panel,solid } from './mesh.js';

const pi=Math.PI, half=CFG.half;
const steel=0x46525b, dark=0x273440, yellow=0xda8b27;
const span=half*2,bay=span/5;
function hall(g,m){
  const lamp=(tint,power)=>new T.MeshStandardMaterial({color:0x202020,emissive:tint,emissiveIntensity:power});
  const light=lamp(0xffe6bb,5.4), bulb=lamp(0xffb255,4.2);
  const number=sign('12','#c9d6d5','',235), loading=sign('СЕКТОР','#d7e8e9','',91);
  const spill=m.glow(0xfe8a39,.73), blue=m.glow(0x71c8ff,.45);
  for(let side=0;side<4;side++){
    const root=group(g); root.rotation.y=side*pi/2;
    const wall=group(root,0,0,-half);
    const sideWidth=half-3;
    panel(wall,m.wall,0,7.9,-.08,span+.5,8.35);
    for(const s of [-1,1]){
      const x=s*(half+3)/2;
      panel(wall,m.wall,x,1.83,-.08,sideWidth+.012,3.8);
      box(wall,0x314858,x,1.12,-.05,sideWidth,2.28,.1);
      box(wall,yellow,x,2.32,0,sideWidth,.103,.08);
    }
    district(wall,m,side);
    for(let i=-2;i<=2;i++){
      const x=i*bay;
      box(wall,steel,x,8,0,bay-.36,2.8,.22);
      panel(wall,m.windows,x,8.15,.12,bay-.53,2.36);
      for(const j of [-1,0,1])box(wall,dark,x+j*(bay-.53)/4,8,.14,.08,2.71,.12);
      panel(wall,blue,x,8,.22,10,5);

      const post=group(wall,x-bay/2,0,0);
      box(post,dark,0,6,.02,.4,12,.46);
      box(post,steel,0,6,.26,.56,12,.08);
      box(post,yellow,0,.76,.32,.54,1.52,.1);
      panel(post,m.stripe,0,1.42,.38,.54,.24);
      if(i===0||Math.abs(i)===2){
        if(i)box(wall,0x1b2b39,x,2.48,0,6.2,5,.28);
        box(wall,dark,x,4.95,.32,6.55,.33,.79);
        box(wall,bulb,x,4.82,.74,2.1,.11,.08);
        panel(wall,spill,x,4.78,.81,6,3.2);
        if(i)panel(wall,spill,x,2.82,.42,7,5);
        for(const s of [-1,1])panel(wall,m.stripe,x+s*3,1.07,.21,.2,2);
      }else{
        box(wall,0x283c48,x,3.1,.07,5.25,4.97,.2);
        panel(wall,loading,x,4.65,.18,2.76,.97);
        panel(wall,number,x,2.79,.18,4.4,3.69);
      }
    }
    for(let i=0;i<3;i++)cyl(wall,i===1?0xa35c33:steel,0,9.89+i*.25,.54,.094,span,0,0,pi/2);
    // Perimeter service gallery with safety handrails, out of jump range.
    box(wall,steel,0,5.22,.67,span,.19,1.65);
    for(const y of [5.82,6.33])box(wall,yellow,0,y,1.49,span,.046,.05);
    for(let x=1-half;x<half;x+=3)if(Math.abs(x)>2.18)link(wall,dark,[x,4.1,.01],[x,5.2,1.4],.12,.12);
  }
  for(const z of lampRows){
    for(let y of [10.33,11.86])box(g,steel,0,y,z,span,.21,.24);
    for(let x=-half,i=0;x<half;x+=2,i++)link(g,steel,[x,i%2?11.8:10.4,z],[x+2,i%2?10.4:11.8,z],.13,.16);
    for(const x of lampColumns){
      cyl(g,dark,x,10,z,.03,1.8);
      cyl(g,dark,x,9.16,z,.65,.26);
      if(!x||Math.abs(z+6.34)>.05)cyl(g,light,x,9,z,.54,.05,0,0,0,32);
    }
  }
  for(let x=1-half;x<half;x+=3)box(g,dark,x,11.94,0,.16,.19,span);
  for(const z of [-8,8]){
    box(g,0xb97124,0,8.85,z,span-2,.69,.74);
    for(const y of [8.52,9.2])box(g,yellow,0,y,z,span-2,.09,.94);
    box(g,dark,-6,8.29,z,1.8,.5,1);
    for(const s of [-1,1])cyl(g,dark,-6+s*.24,7,z,.029,2.4);
    box(g,yellow,-6,5.94,z,.8,.44,.47);
    panel(g,m.stripe,-6,5.94,z+.25,.76,.25);
  }
}
// Share one indexed cube across the repeated fittings. Keep each wall in its
// own local frame for culling and for the rotation of bullet impact normals.
function fixtures(building,m){
  const cube=new T.BoxGeometry(),metal=solid.clone();
  metal.vertexColors=false;
  const pose=new T.Object3D(),color=new T.Color(),rng=random(954);
  function batch(name,material,generate){
    const records=[];
    generate((...values)=>records.push(values));
    const mesh=new T.InstancedMesh(cube,material,records.length);
    mesh.name=name;mesh.receiveShadow=true;
    records.forEach(([x,y,z,w,h,d,tint,angle=0],i)=>{
      pose.position.set(x,y,z);pose.scale.set(w,h,d);pose.rotation.y=angle;
      pose.updateMatrix();mesh.setMatrixAt(i,pose.matrix);
      if(tint!==undefined)mesh.setColorAt(i,color.set(tint));
    });
    building.add(mesh);
    return mesh;
  }
  const shutters=batch('loading-bay',metal,put=>{
    for(const x of [-2*bay,0,2*bay]){
      for(let l=0;l<27;l++){
        const y=.086+.174*l;
        if(!x&&y<3.8)continue;
        put(x,y,.142,5.86,.161,.11,l%3?0x53616a:0x505e67);
        for(const s of [-1,1])put(x+s*2.83,y,.206,.037,.037,.022,0x303a40);
      }
    }
    for(let x=-half+.1;x<=half;x+=1.38){
      put(x,5.79,1.49,.045,1.13,.052,yellow);
      put(x,5.37,1.49,.099,.23,.09,dark);
    }
  });
  shutters.castShadow=true;
  for(let side=0;side<4;side++){
    const wall=side?shutters.clone():shutters;
    wall.rotation.y=side*pi/2;
    wall.position.set(0,0,-half).applyQuaternion(wall.quaternion);
    if(side)building.add(wall);
  }
  batch('lane-paint',m.line,put=>{
    for(const x of [-half+3,-8,8,half-3]){
      for(let z=1-half;z<half;z+=2.25)put(x,.002,z,.104,.004,1.56);
    }
    for(const z of [3-half,half-3])for(const x of [-12,0,12])put(x,.002,z,7,.003,.1);
  });
  const chips=batch('floor-chips',metal,put=>{
    for(let i=0;i<250;i++)put((rng()-.5)*(span-2),.008,(rng()-.5)*(span-2),
      .03+rng()*.14,.005,.01+rng()*.16,i%3?0x495157:0x99978c,rng()*pi);
  });
  chips.raycast=()=>{};
}
// Ribbed steel loading steps with painted edges and a recessed kick plate.
function dock(g,m,w,d,h){
  box(g,0x354352,0,h/2,0,w-.12,h-.06,d-.12);
  box(g,0x232e36,0,.09,0,w-.035,.17,d-.035);
  box(g,0x65727a,0,h-.065,0,w,.13,d);
  for(let i=0;i<4;i++){
    const side=group(g);
    side.rotation.y=i*pi/2;
    const length=i%2?d:w,z=(i%2?w:d)/2;
    for(const k of [-.44,0,.44]){
      box(side,steel,k*length,h*.5,z-.054,.104,h-.18,.094);
    }
    for(const s of [-1,1]){
      box(side,0x1d272e,s*.23*length,h*.53,z-.052,.36*length,h-.56,.026);
      for(let j=1;j<=3;j++)box(side,steel,s*.23*length,.3+(h-.55)*j/4,z-.032,.33*length,.04,.034);
      box(side,yellow,s*.29*length,h-.052,z+.003,.32*length,.083,.012);
    }
    panel(side,m.stripe,0,h-.12,z+.013,.69,.19);
    box(side,yellow,0,h+.002,z-.095,length-.13,.004,.065);
  }
  for(let z=-d/2+.45;z<d/2-.23;z+=.42)box(g,dark,0,h+.002,z,w-.35,.004,.023);
}

// Bake each design once. Regroup its geometry per match without rebuilding
// textures or allocating another set of materials on every restart.
function cargoModels(m){
  const marks=cratePaint(),coats=containerPaint(m);
  const model=build=>{const g=group();build(g);return bake(g)};
  const cases=[0xe0b28a,0xb28058,0xe4c89d,0x989783].map((tint,i)=>{
    const wood=m.wood.clone();wood.color.set(tint);
    return model(g=>crate(g,{...m,wood},marks,i));
  });
  const units=coats.map(coat=>model(g=>{
    container(g,m,6,3,coat);
    g.traverse(o=>{if(o.userData.tint!==undefined)o.material=m.container});
  }));
  const steps=[model(g=>dock(g,m,2.4,3.25,1)),model(g=>dock(g,m,2.6,3.8,2))];
  return (parent,o)=>{
    const g=group(parent,o.x,0,o.z);
    g.rotation.y=o.turn*pi/2;
    const w=o.turn%2?o.d:o.w,d=o.turn%2?o.w:o.d;
    if(o.kind==='container'){
      g.scale.x=w/6;
      g.add(units[o.finish].clone());
    }else if(o.kind==='dock'){
      g.add(steps[o.h-1].clone());
    }else{
      const count=Math.ceil(o.h/CFG.crateHeight);
      g.scale.set(w/1.5,o.h/(count*CFG.crateHeight),d/1.5);
      for(let layer=0;layer<count;layer++){
        const c=cases[(o.finish+layer)%cases.length].clone();
        c.position.y=layer*CFG.crateHeight;
        g.add(c);
      }
    }
  };
}

// Bake keeps neighbouring parts contiguous. Cull small runs of triangles for
// decal rays, without splitting the visible batches into extra draw calls.
function indexSurfaces(group){
  for(const mesh of group.children){
    const g=mesh.geometry,positions=g.attributes.position;
    if(g.index||positions.count<432||mesh.material.transparent)continue;
    const stride=108,boxes=[],inverse=new T.Matrix4(),local=new T.Ray();
    for(let i=0;i<positions.count;i+=stride){
      boxes.push(new T.Box3().setFromArray(positions.array.subarray(i*3,(i+stride)*3)));
    }
    const point=new T.Vector3();
    mesh.raycast=function(ray,hits){
      if(!g.boundingSphere)g.computeBoundingSphere();
      local.copy(ray.ray).applyMatrix4(inverse.copy(this.matrixWorld).invert());
      if(!local.intersectsSphere(g.boundingSphere))return;
      const {start,count}=g.drawRange;
      try{
        for(let i=0;i<boxes.length;i++){
          const box=boxes[i];
          if(!box.containsPoint(local.origin)&&(!local.intersectBox(box,point)||
            point.applyMatrix4(this.matrixWorld).distanceToSquared(ray.ray.origin)>ray.far*ray.far))continue;
          g.setDrawRange(i*stride,stride);
          T.Mesh.prototype.raycast.call(this,ray,hits);
        }
      }finally{g.setDrawRange(start,count)}
    };
  }
}

export function createArena(scene,m){
  const building=group(scene),geometry=group(building),cargo=group(building);
  building.name='building';
  hall(geometry,m);
  const roof=box(scene,new T.MeshStandardMaterial({color:0x243446,roughness:.8}),0,12.2,0,span+1,.2,span+1);
  roof.castShadow=false;
  const floor=panel(scene,m.floor,0,0,0,groundSize,groundSize,-pi/2);floor.castShadow=false;floor.name='floor';
  bake(geometry);
  indexSurfaces(geometry);
  fixtures(building,m);
  const assemble=cargoModels(m),obstacles=[];
  function rearrange(){
    for(const mesh of cargo.children)mesh.geometry.dispose();
    cargo.clear();
    // Keep references held by physics, projectiles and AI valid.
    obstacles.splice(0,obstacles.length,...makeLayout());
    // Merge fittings per local cargo bay. Aiming down a perimeter lane can
    // then cull most of the other cargo, including for the mirror camera.
    const groups=new Map();
    for(const obstacle of obstacles){
      const key=Math.round(obstacle.x/13)+3*Math.round(obstacle.z/13);
      if(!groups.has(key))groups.set(key,group());
      assemble(groups.get(key),obstacle);
    }
    for(const cell of groups.values())cargo.add(...bake(cell).children);
    indexSurfaces(cargo);
  }
  rearrange();
  return {obstacles,rearrange,room:atmosphere(scene,building)};
}
