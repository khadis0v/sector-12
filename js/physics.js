import {CFG, clamp} from './config.js';
const eps=1e-6;
function overlaps(x,z,r,o){
  return x>o.l-r+eps && x<o.r+r-eps && z>o.b-r+eps && z<o.t+r-eps;
}
export function fits(walls,x,z,r){
  return Math.max(Math.abs(x),Math.abs(z))<=CFG.half-r &&
    !walls.some(o=>overlaps(x,z,r,o));
}
export function floorHeight(walls,p,r){
  let h=0;
  for(const o of walls) if(p.y+eps>=o.h && overlaps(p.x,p.z,r,o)) h=Math.max(h,o.h);
  return h;
}
// Resolve each axis separately. Sweeping up to the nearest face preserves the tangent motion.
export function slide(walls,p,r,dx,dz){
  const limit=CFG.half-r;
  let x=clamp(p.x+dx,-limit,limit),z=clamp(p.z+dz,-limit,limit);
  for(const o of walls){
    if(p.y>=o.h-eps || p.z<=o.b-r+eps || p.z>=o.t+r-eps)continue;
    if(dx>0 && p.x<=o.l-r+eps)x=Math.min(x,o.l-r);
    if(dx<0 && p.x>=o.r+r-eps)x=Math.max(x,o.r+r);
  }
  for(const o of walls){
    if(p.y>=o.h-eps || x<=o.l-r+eps || x>=o.r+r-eps)continue;
    if(dz>0 && p.z<=o.b-r+eps)z=Math.min(z,o.b-r);
    if(dz<0 && p.z>=o.t+r-eps)z=Math.max(z,o.t+r);
  }
  p.x=x;p.z=z;
}
// Slab intersection. With a normalized direction t is a distance, otherwise a fraction.
export function rayBox(p,d,l,r,b,t,h,low=0){
  let near=0,far=Infinity;
  if(Math.abs(d.x)<1e-9){if(p.x<l||p.x>r)return Infinity}
  else{
    const a=(l-p.x)/d.x,c=(r-p.x)/d.x;
    near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));
  }
  if(Math.abs(d.z)<1e-9){if(p.z<b||p.z>t)return Infinity}
  else{
    const a=(b-p.z)/d.z,c=(t-p.z)/d.z;
    near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));
  }
  if(Math.abs(d.y)<1e-9){if(p.y<low||p.y>h)return Infinity}
  else{
    const a=(low-p.y)/d.y,c=(h-p.y)/d.y;
    near=Math.max(near,Math.min(a,c));far=Math.min(far,Math.max(a,c));
  }
  return near<=far?near:Infinity;
}
export function clear(walls,a,b,pad=0){
  const d={x:b.x-a.x,y:b.y-a.y,z:b.z-a.z};
  for(const o of walls){
    if(rayBox(a,d,o.l-pad,o.r+pad,o.b-pad,o.t+pad,o.h)<.999999)return false;
  }
  return true;
}
// Only player gunfire supplies a collector. Sight, melee and enemy rays still
// treat crates as solid. A stack shares one collider but contains separate boxes.
export function trace(walls,p,d,woodHits=null,radius=0){
  const h=CFG.half-radius;
  let dist=Math.min(d.x?(Math.sign(d.x)*h-p.x)/d.x:Infinity,
    d.z?(Math.sign(d.z)*h-p.z)/d.z:Infinity,d.y?((d.y>0?12-radius:radius)-p.y)/d.y:Infinity);
  for(const o of walls){
    const near=rayBox(p,d,o.l-radius,o.r+radius,o.b-radius,o.t+radius,o.h+radius);
    if(near>=dist)continue;
    if(!woodHits||o.material!=='wood'){
      dist=near;
      continue;
    }
    if(o.h<=CFG.crateHeight||Math.abs(d.y)<1e-9){
      woodHits.push(near);
      continue;
    }
    for(let y=0;y<o.h;y+=CFG.crateHeight){
      const top=Math.min(y+CFG.crateHeight,o.h);
      const entry=rayBox(p,d,o.l,o.r,o.b,o.t,top,y);
      if(entry<dist)woodHits.push(entry);
    }
  }
  return dist;
}

// Resolve solid characters after the wall sweep. Substeps prevent crossing
// a centre even on a long sprint frame. Reject a squeeze against solid cover.
export function moveActor(walls,p,r,dx,dz,bots,player){
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/r));
  function separate(other,range,push){
    const x=p.x-other.x,z=p.z-other.z,d2=x*x+z*z;
    if(d2>=range*range-eps)return true;
    if(!push||d2<eps)return false;
    const k=range/Math.sqrt(d2)-1;
    slide(walls,p,r,x*k,z*k);
    return false;
  }
  function clearOfActors(push){
    let free=true;
    for(const bot of bots){
      if(bot.pos!==p&&!separate(bot.pos,r+CFG.botRadius,push))free=false;
    }
    if(player&&!separate(player,r+CFG.radius,push))free=false;
    return free;
  }
  for(let i=0;i<steps;i++){
    const x=p.x,z=p.z;
    slide(walls,p,r,dx/steps,dz/steps);
    if(!clearOfActors(true)&&!clearOfActors(true)&&!clearOfActors(false)){
      p.x=x;p.z=z;
    }
  }
}
