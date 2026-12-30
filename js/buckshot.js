import * as T from 'three';
import {trace} from './physics.js';
import {CFG} from './config.js';

// Only count crates in front of the first robot or solid impact. Resolve the
// entire shot before applying damage so a kill never exposes a second target.
export function cast(g,dir){
  const {obstacles,camera}=g.view;
  const woodHits=[];
  const stop=trace(obstacles,camera.position,dir,woodHits);
  const victim=g.enemies.closest(camera.position,dir,stop);
  const end=victim?.dist??stop;
  let layers=0,limit=stop;
  for(const distance of woodHits){
    if(distance>=end)continue;
    layers++;
    limit=Math.min(limit,distance);
  }
  return {dir,limit,victim,layers};
}

export function pelletPower(distance){
  const beyond=Math.max(0,distance-3);
  return 1/(1+(beyond/9)**2);
}

// Only the fixed centre pellet gets the precision bonus. Keep the effect
// on the pellet that hit the head, not on the entire pattern. At 20 m it
// takes a centred hit plus roughly two body hits to drop a fresh robot.
export function pelletMultiplier(hit,primary){
  if(!hit.head)return pelletPower(hit.dist)*(hit.multiplier??1);
  const beyond=Math.max(0,hit.dist-3);
  return (primary?5:CFG.headMultiplier)/(1+(beyond/30)**4);
}

// Sample an uncovered part of the silhouette inside the same projected circle.
// Clamping to the rim can only result in a hit if the actual mesh crosses it.
function sample(g,bot,spread,inverse,first){
  const {camera}=g.view;
  const v=new T.Vector3();
  for(const height of [1.48,1.1,1.98,.65]){
    v.copy(bot.pos);v.y+=height;
    v.sub(camera.position).applyQuaternion(inverse);
    if(v.z>=0)continue;
    const radius=-v.z*spread;
    const offset=Math.hypot(v.x,v.y);
    if(offset>radius+.56)continue;
    if(offset>radius*.985){
      const factor=radius*.985/offset;
      v.x*=factor;v.y*=factor;
    }
    v.normalize().applyQuaternion(camera.quaternion);
    if(first&&first.distanceToSquared(v)<.00001)continue;
    const ray=cast(g,v);
    // A natural pellet may penetrate wood, but never steer one toward a hidden bot.
    if(!ray.layers&&ray.victim?.bot===bot)return ray;
  }
}

export function buckshot(g,{pellets,spread}){
  const {camera}=g.view;
  const roll=(Math.random()-.5)*.14;
  const c=spread*Math.cos(roll),s=spread*Math.sin(roll);
  const flip=Math.random()<.5?-1:1;
  const rays=pellets.map(([x,y])=>cast(g,new T.Vector3(x*c-y*flip*s,x*s+y*flip*c,-1)
    .normalize().applyQuaternion(camera.quaternion)));
  const inverse=camera.quaternion.clone().invert();
  for(const bot of g.enemies.list){
    if(bot.ghost>0||rays.some(r=>r.victim?.bot===bot))continue;
    // Keep the centre pellet fixed. Share a finite load: use a miss first,
    // then a duplicate hit, never another robot's only hit.
    let spare=rays.findIndex((r,i)=>i>0&&!r.victim);
    if(spare<0)spare=rays.findIndex((r,i)=>i>0&&rays.some((a,j)=>j<i&&a.victim?.bot===r.victim.bot));
    if(spare<0)break;
    const ray=sample(g,bot,spread,inverse);
    if(ray)rays[spare]=ray;
  }
  // At the rim a single pellet used to do very little at range. Use only
  // leftover misses to cover a second, distinct visible point on that target.
  for(const bot of g.enemies.list){
    const spare=rays.findIndex((r,i)=>i>0&&!r.victim);
    if(spare<0)break;
    const hits=rays.filter(r=>r.victim?.bot===bot);
    if(hits.length!==1||hits[0].layers)continue;
    const extra=sample(g,bot,spread,inverse,hits[0].dir);
    if(extra)rays[spare]=extra;
  }
  return rays;
}
