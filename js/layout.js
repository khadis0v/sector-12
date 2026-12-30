import {CFG} from './config.js';

// One footprint serves the renderer, character collision and the visibility graph.
// Only quarter turns are allowed so the boxes always match the visible cargo.
function item(kind,x,z,w,d,h,finish=0){
  return {kind,x,z,w,d,h,finish,material:kind==='case'?'wood':kind==='dock'?'deck':'metal'};
}
function place(part,x,z,turn){
  const sideways=turn%2,sign=turn<2?1:-1;
  const w=sideways?part.d:part.w,d=sideways?part.w:part.d;
  x+=sign*(sideways?part.z:part.x);
  z+=sign*(sideways?-part.x:part.z);
  return {...part,turn,x,z,w,d,l:x-w/2,r:x+w/2,b:z-d/2,t:z+d/2};
}
const apart=(a,b,gap)=>a.l>=b.r+gap||a.r<=b.l-gap||a.b>=b.t+gap||a.t<=b.b-gap;

export function makeLayout(rng=Math.random){
  const walls=[],limit=CFG.half-2.4;
  const range=(a,b)=>a+(b-a)*rng();
  const pick=a=>a[Math.floor(rng()*a.length)];
  // Leave the menu camera and the opening of its aisle clear.
  const entrance={l:-.6,r:2.55,b:13,t:16};
  function insert(parts,x,z,turn){
    const group=parts.map(p=>place(p,x,z,turn));
    for(const o of group){
      if(Math.max(-o.l,o.r,-o.b,o.t)>limit||!apart(o,entrance,.45))return false;
      if(walls.some(w=>!apart(o,w,2.1)))return false;
    }
    walls.push(...group);
    return true;
  }

  // Put the two climbable loading bays on opposite sides. The two steps
  // and roof are each within a normal jump, without changing jump physics.
  const diagonal=pick([-1,1]);
  const corners=[[-1,-diagonal],[1,diagonal],[-1,diagonal],[1,-diagonal]];
  const bays=corners.map(([x,z])=>[x*12.3,z*12.3]);
  bays.push([0,0]);
  const sides=[[-12,0],[12,0],[0,-12],[0,12]];
  // If a side bay is blocked by the entrance or a long loading deck, retry
  // on an unused side instead of squeezing a container into the aisle.
  while(sides.length)bays.push(...sides.splice(Math.floor(rng()*sides.length),1));
  const color=pick([0,1]);
  let placed=0;
  for(const [i,[cx,cz]] of bays.entries()){
    if(placed===7)break;
    const length=i<2?6:pick([5.4,6,6.6]);
    const parts=[item('container',i<2?-2.55:0,0,length,2.7,3,(color+placed)%2)];
    if(i<2){
      parts.push(item('dock',1.8,0,2.6,3.8,2),item('dock',4.35,0,2.4,3.25,1));
    }
    for(let n=0;n<64;n++){
      if(insert(parts,cx+range(-2.35,2.35),cz+range(-2.35,2.35),pick([0,1,2,3]))){placed++;break}
    }
  }

  // Mix single cases, bundles and L-shaped stacks. Tight seams only occur
  // inside a bundle. Independent groups always have a walkable aisle.
  const cargo=(x,z,w,d,h)=>item('case',x,z,w,d,h,pick([0,1,2,3]));
  const unit=CFG.crateHeight;
  const bundles=[
    ()=>[cargo(0,0,2.45,1.24,.86)],
    ()=>[cargo(0,0,1.17,1.17,1.1)],
    ()=>[cargo(0,0,1.65,1.55,unit*2)],
    ()=>[cargo(-.83,0,1.6,1.55,unit*2),cargo(.83,0,1.56,1.51,unit)],
    ()=>[cargo(-.82,0,1.54,1.48,unit),cargo(.82,.13,1.54,1.22,.84)],
    ()=>[cargo(-.8,-.8,1.5,1.5,unit*2),cargo(.8,-.8,1.5,1.5,unit),cargo(-.8,.8,1.5,1.5,.9)]
  ];
  for(let i=0;i<14;i++){
    const parts=(i<bundles.length?bundles[i]:pick(bundles))();
    for(let n=0;n<110;n++){
      if(insert(parts,range(-limit,limit),range(-limit,limit),pick([0,1,2,3])))break;
    }
  }
  return walls;
}
