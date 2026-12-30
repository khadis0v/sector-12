import { CFG, clamp } from './config.js';
import { trace } from './physics.js';

// The visor and shoulders can lead the feet by a substantial angle. Let
// the guard track a walking target, but never start aiming during a pivot.
export function steadyAim(bot,eye,dt){
  if(eye){
    const delta=Math.atan2(eye.x-bot.pos.x,eye.z-bot.pos.z)-bot.root.rotation.y;
    const angle=Math.atan2(Math.sin(delta),Math.cos(delta));
    const speed=Math.abs(bot.turnRate);
    if(Math.abs(angle)>.11||Math.abs(angle-bot.torsoYaw)>.07||speed>1.25){
      // Keep the largest correction until the gun settles. A half turn
      // leaves a bigger error than a small adjustment to a moving target.
      bot.turnSpread=Math.max(bot.turnSpread,clamp((Math.abs(angle)-.11)/1.6,0,1),
        clamp((speed-1.25)/10,0,.5));
      return false;
    }
  }
  // A brief loss of sight must not instantly restore full precision.
  bot.turnSpread=bot.turnSpread>.001?bot.turnSpread*Math.exp(-2.8*dt):0;
  return !!eye;
}

// Observe once during the warning. No further correction after the trigger commits.
export function observe(bot,player,dist,rng=Math.random){
  const pos=player.camera.position, v=player.velocity;
  const nx=(pos.x-bot.source.x)/Math.max(dist,.001);
  const nz=(pos.z-bot.source.z)/Math.max(dist,.001);
  const speed=Math.hypot(v.x,v.z), side=Math.abs(v.x*nz-v.z*nx);
  // Past ten metres the group spreads faster for short-range weapons.
  // Aim the actual rays off centre so a missed tracer also misses the player.
  const far=Math.max(0,dist-10)*24/bot.weapon.range;
  const turn=bot.turnSpread??0;
  const shake=1+Math.min(1,bot.fault||0)*.96+(bot.suppressed||0)*.84;
  const error=(.16+.033*dist+.04*speed+.074*side+.058*far+turn*(.52+.093*dist))*shake;
  const offset=(rng()+rng()-1)*error;
  const lead=bot.warning*rng()*.78;
  bot.aim.copy(pos);
  bot.aim.x+=v.x*lead+nz*offset;
  bot.aim.z+=v.z*lead-nx*offset;
  bot.aim.y-=bot.aimDrop;
  bot.aim.y+=(rng()+rng()-1)*(.09+dist*.013+speed*.02+.034*far+turn*(.15+.016*dist))*shake;
  bot.locked=true;
}

// Ray against a vertical body cylinder and a separate head sphere. A missed shot
// continues to the first solid surface. The tracer uses the same ray as damage.
export function shotPath(walls,bot,player,src=bot.source,dir=bot.aim.clone().sub(src).normalize()){
  const eye=player.camera.position;
  let length=trace(walls,src,dir),part=null;
  const x=src.x-eye.x,z=src.z-eye.z,y=src.y-eye.y;
  const along=x*dir.x+z*dir.z, flat=dir.x**2+dir.z**2;
  const disc=along**2-flat*(x*x+z*z-CFG.radius**2);
  if(disc>=0&&flat>1e-8){
    let start=Math.max(0,(-along-Math.sqrt(disc))/flat);
    let end=(-along+Math.sqrt(disc))/flat;
    const low=player.feet.y-src.y,high=eye.y-.18-src.y;
    if(Math.abs(dir.y)>1e-8){
      start=Math.max(start,Math.min(low/dir.y,high/dir.y));
      end=Math.min(end,Math.max(low/dir.y,high/dir.y));
    }else if(low>0||high<0)end=-1;
    if(start<=end&&start<length){length=start;part='body'}
  }
  const b=along+y*dir.y,h=b*b-(x*x+y*y+z*z-.21**2);
  if(h>=0){
    const t=-b-Math.sqrt(h);
    if(t>=0&&t<length){length=t;part='head'}
  }
  return {part,end:src.clone().addScaledVector(dir,length)};
}
