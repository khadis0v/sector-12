import * as T from 'three';
import {trace} from './physics.js';
import {CFG} from './config.js';

// The view model is drawn with its own projection. Use a world-space stock
// and barrel for collisions, independent of render rate and weapon animation.
function stock(g,from){
  const {zoom}=g.player,{camera}=g.view;
  return from.set(.185*(1-zoom),-.205+.116*zoom,-.05).applyQuaternion(camera.quaternion).add(camera.position);
}
export function barrel(g,from,forward){
  const {obstacles,camera}=g.view;
  stock(g,from);
  camera.getWorldDirection(forward);
  return trace(obstacles,from,forward,null,.032);
}

// Use the sight ray for the intended impact. Then trace the actual line from
// the stock through the muzzle to that point. A crate just below the camera
// or a container next to the right shoulder can intercept that second ray.
export function cast(g,dir){
  const {obstacles,camera}=g.view;
  const origin=camera.position;
  const stop=trace(obstacles,origin,dir,[]);
  const target=g.enemies.closest(origin,dir,stop);
  const range=target?.dist??stop;
  const from=stock(g,new T.Vector3());
  const flight=origin.clone().addScaledVector(dir,range).sub(from);
  const reach=flight.length();
  flight.normalize();
  const woodHits=[];
  const barrier=trace(obstacles,from,flight,woodHits);
  // Another body can cross the barrel line even when it misses the
  // crosshair. Exclude the intended target to preserve its exact hit zone.
  const blocker=target&&g.enemies.list.length>1
    ?g.enemies.closest(from,flight,Math.min(reach,barrier),target.bot):null;
  const end=blocker?.dist??Math.min(reach,barrier);
  const victim=blocker??(target&&barrier>=reach-1e-5?target:null);
  let layers=0,limit=end;
  for(const distance of woodHits){
    if(distance>=end)continue;
    layers++;
    limit=Math.min(limit,distance);
  }
  const ray={dir,from,flight,limit,victim,layers,end};
  if(victim&&g.weapon.spec.sample==='precision'){
    const second=g.enemies.closest(from,flight,barrier,victim.bot);
    if(second&&second.dist>end){
      ray.exit={dir:flight,from,flight,limit:barrier,victim:second,end:second.dist,
        layers:woodHits.filter(d=>d<second.dist).length,power:.62};
    }
  }
  return ray;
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
  for(const height of [1.48,1.76,1.66,1.1,1.98,.65]){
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

export function buckshot(g,{pellets,spread},cone=spread){
  const {camera}=g.view;
  spread=cone;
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
