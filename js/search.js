import {holdPost,watchAisle} from './squad.js';
import {behindCover,engage,resetTactics} from './tactics.js';
import {CFG,clamp} from './config.js';
import {clear,fits} from './physics.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>({x,y:.1,z});
const heading=(p,q)=>Math.atan2(q.x-p.x,q.z-p.z);

function patrol(bot,others,walls){
  let best=-Infinity,target;
  for(let i=0;i<36;i++){
    const p=point((Math.random()*2-1)*(CFG.half-1),(Math.random()*2-1)*(CFG.half-1));
    if(!fits(walls,p.x,p.z,.78))continue;
    const length=dist(p,bot.pos);
    if(length<4)continue;
    // Reserve different destinations, favouring nearby areas nobody is checking.
    let spacing=11;
    for(const other of others)if(other!==bot){
      spacing=Math.min(spacing,dist(p,other.pos),dist(p,other.destination??other.pos));
    }
    const score=spacing-.52*Math.abs(length-10)+Math.random()*2;
    if(score>best){best=score;target=p}
  }
  return target;
}

// Reuse the static graph but keep only the chosen waypoint on this robot.
// Route costs are temporary and can immediately be reused for a different destination.
function route(bot,routes){
  if(!bot.destination)bot.destination=bot.pos.clone();
  routes.rebuild(bot.destination);
  bot.goal=routes.next(bot.pos);
  bot.repath=.24+Math.random()*.16;
}

export function search(bot,others,routes,turn=false){
  resetTactics(bot);
  bot.post=null;
  bot.lastSeen=null;bot.memory=0;bot.tracking=false;bot.alert=null;
  bot.watch=bot.duty==='guard'?watchAisle(bot,others,routes):null;
  bot.destination=bot.watch?.peek??patrol(bot,others,routes.walls);
  bot.patrolTime=6+Math.random()*3;
  route(bot,routes);
  if(turn){
    bot.root.rotation.y=heading(bot.pos,bot.goal);
    bot.turnRate=bot.torsoYaw=bot.turnSpread=0;
    bot.walkScale=1;
    bot.head.rotation.y=bot.body.rotation.y=0;
  }
}

export function sees(bot,eye,dist,walls){
  const yaw=bot.root.rotation.y+bot.head.rotation.y;
  const forward=(eye.x-bot.pos.x)*Math.sin(yaw)+(eye.z-bot.pos.z)*Math.cos(yaw);
  if(dist>2.2&&bot.flash<=0&&forward<dist*(bot.tracking?0:.36))return false;
  return clear(walls,bot.source,eye);
}

// Keep the gaze ahead of the shoulders and the shoulders ahead of the feet.
// Joint angles are local to the root, so subtract its step before tracking.
function followYaw(angle,step,error,limit,speed,dt){
  const local=angle-step;
  const change=(error-local)*(1-Math.exp(-speed*3*dt));
  return clamp(local+clamp(change,-speed*dt,speed*dt),-limit,limit);
}

function turnTowards(bot,target,dt,visible){
  const root=bot.root.rotation;
  const delta=target&&dist(bot.pos,target)>.01?heading(bot.pos,target)-root.y:0;
  let error=Math.atan2(Math.sin(delta),Math.cos(delta));
  // A sound directly behind us may drift across the +/- pi seam.
  if(Math.abs(error)>3.02&&error*bot.turnRate<0)error-=Math.sign(error)*2*Math.PI;
  const maxRate=visible?6.4:bot.alert?5.4:3.4;
  const acceleration=visible?54:bot.alert?40:23;
  const speed=Math.min(maxRate,Math.abs(error)*11,Math.sqrt(2*acceleration*Math.abs(error)));
  bot.turnRate+=clamp(Math.sign(error)*speed-bot.turnRate,-acceleration*dt,acceleration*dt);
  let step=bot.turnRate*dt;
  if(step*error>0&&Math.abs(step)>=Math.abs(error)){
    step=error;bot.turnRate=0;
  }
  root.y+=step;
  // Plant the feet on a reversal. Once facing the target, sidesteps and
  // flanking routes are free to travel in any direction.
  bot.walkScale=Math.max(0,Math.cos(error-step));
  bot.head.rotation.y=followYaw(bot.head.rotation.y,step,error-step,.94,11,dt);
  bot.torsoYaw=followYaw(bot.torsoYaw,step,error-step,.48,7.7,dt);
  // The firing check and muzzle use this frame's shoulder alignment.
  // The gait layer adds weight shift only after the shot is resolved.
  bot.body.rotation.y=bot.torsoYaw;
}

const ranges={sprint:16,slide:14,step:8,sneak:2,land:12,reload:5,
  sidearm:25,compact:31,pump:37,carbine:40,precision:Infinity,blast:Infinity};
// Sound provides a noisy bearing and range. Keep the error stable through
// a burst, so ten samples don't give the squad a perfect triangulation.
export function hearShot(others,walls,origin,shooter=null,kind=shooter?.weapon.sample??'carbine'){
  const radius=ranges[kind];
  const subtle=radius<=16;
  for(const bot of others){
    if(bot===shooter||bot.ghost>0||bot.melee!=null||bot.stun>0)continue;
    const d=dist(bot.pos,origin);
    if(d>radius)continue;
    const open=clear(walls,bot.source,origin);
    if(!open&&d>radius*(subtle?.53:.71))continue;
    const support=shooter?.lastSeen&&open&&!bot.blind&&sees(bot,origin,d,walls);
    const contact=(!shooter&&kind!=='blast')||!!support;
    const old=bot.alert;
    if(subtle&&((bot.tracking&&kind!=='reload')||(old&&!old.subtle&&old.age<.55)))continue;
    if(kind==='reload')bot.heardReload=.84;
    // Don't abandon fresh evidence about the player to chase a friendly muzzle.
    if(!contact&&(bot.memory>1||(old?.contact&&old.age<2)))continue;
    const target=support?shooter.lastSeen:origin;
    const reuse=old?.kind===kind&&old.age<.45;
    const error=support?0:Math.min(3.2,(.15+d*(subtle?.105:.048))*(open?1:1.75))*
      (bot.role==='hunter'?.65:1)*(1-.05*(bot.tier||0));
    const angle=reuse?old.angle:Math.random()*Math.PI*2;
    const edge=CFG.half-.6;
    const focus=point(clamp(target.x+Math.sin(angle)*error,-edge,edge),
      clamp(target.z+Math.cos(angle)*error,-edge,edge));
    const ttl=Math.min(18,(subtle?2.7:6)+dist(bot.pos,focus)/2.4);
    // Refresh on repeated shots without picking new positions for each bullet.
    const anchor=old?.anchor&&dist(old.anchor,focus)<1.6?old.anchor:null;
    bot.alert={focus,anchor,contact,ttl,age:0,kind,angle,subtle};
  }
}

// Pick a free position overlooking the sound, leaving room for other responders.
function responsePost(bot,others,walls,target){
  const angle=heading(target,bot.pos);
  let best=-Infinity,post=target;
  for(const radius of [2.4,4.8])for(let i=0;i<12;i++){
    const a=angle+i*Math.PI/6;
    const p=point(target.x+Math.sin(a)*radius,target.z+Math.cos(a)*radius);
    if(!fits(walls,p.x,p.z,.7)||!clear(walls,{...p,y:1.61},{...target,y:1.61}))continue;
    let gap=5;
    for(const other of others)if(other!==bot){
      gap=Math.min(gap,dist(p,other.pos));
      if(other.alert?.anchor)gap=Math.min(gap,dist(p,other.destination));
    }
    const score=gap-.32*dist(bot.pos,p)-.24*radius;
    if(score>best){best=score;post=p}
  }
  return post;
}

// A spotter can call nearby partners even before shots ring out. Sharing a
// snapshot leads the partner to investigate, never to shoot without sight.
// This runs independently of the radio volume and playback cooldown.
function callPartner(bot,others){
  const count=1+(bot.role==='leader'?1:0)+(bot.tier>=2?1:0);
  const partners=others.filter(o=>o!==bot&&o.ghost<=0&&!o.stun&&o.melee==null&&
    !o.tracking&&!o.plan&&!(o.alert?.contact&&o.alert.age<1));
  partners.sort((a,b)=>dist(bot.pos,a.pos)-dist(bot.pos,b.pos));
  for(const partner of partners.slice(0,count)){
    const focus=point(bot.lastSeen.x,bot.lastSeen.z);
    partner.alert={focus,anchor:null,contact:true,age:0,ttl:Math.min(16,5+dist(partner.pos,focus)/2.4)};
  }
}

export function navigate(bot,others,routes,dt,eye,visible,reloading){
  bot.repath-=dt;
  bot.underFire=Math.max(0,bot.underFire-dt);
  bot.coverWait=Math.max(0,bot.coverWait-dt);
  const leavingCover=bot.plan?.kind==='peek';
  const hiding=behindCover(bot,dt);
  if(!visible){
    bot.contactTime=bot.reloadSeen=0;
    if(!hiding&&bot.plan?.kind!=='post')bot.plan=null;
  }
  if(visible){
    bot.alert=null;
    bot.lastSeen??=point(0,0);
    bot.lastSeen.x=eye.x;bot.lastSeen.z=eye.z;
    bot.memory=3+.37*bot.tier+(bot.role==='hunter'?1:0);bot.tracking=true;
    if(!hiding){
      if(bot.duty==='guard'){
        bot.contactTime+=dt;
        holdPost(bot,others,routes,eye,dt);
      }else engage(bot,others,routes,dt,eye,reloading);
      const delay=.19-.019*bot.tier;
      if(bot.contactTime>=delay&&bot.contactTime-dt<delay)callPartner(bot,others);
    }
  }else if(hiding){
    bot.memory-=dt;
    bot.tracking=false;
  }else if(bot.alert){
    const alert=bot.alert;
    if(!alert.anchor){
      bot.tracking=false;bot.lastSeen=null;bot.memory=0;
      alert.anchor=alert.focus;
      if(bot.duty==='guard'){
        if(bot.post)bot.post.check=0;
        holdPost(bot,others,routes,{...alert.focus,y:1.61},dt);
      }else bot.destination=responsePost(bot,others,routes.walls,alert.focus);
      bot.repath=0;
    }
    alert.age+=dt;
    if(dist(bot.pos,bot.destination)<1)alert.ttl=Math.min(alert.ttl,2.5);
    alert.ttl-=dt;
    if(alert.ttl<=0)search(bot,others,routes);
  }else{
    if(bot.tracking||leavingCover){
      bot.tracking=false;bot.repath=0;bot.destination=bot.post?.peek??bot.lastSeen;
    }
    bot.patrolTime-=dt;bot.memory-=dt;
    const expired=bot.lastSeen?bot.memory<=0:bot.patrolTime<=0;
    if(expired||(!bot.post&&!bot.watch&&dist(bot.pos,bot.destination)<.65))search(bot,others,routes);
  }
  if(bot.repath<=0)route(bot,routes);
  if(bot.melee!=null)return;
  const watching=bot.watch&&dist(bot.pos,bot.watch.peek)<.6;
  const focus=bot.alert?.focus??(bot.post?bot.lastSeen:watching&&bot.watch.look);
  const faceSound=focus&&clear(routes.walls,bot.source,{...focus,y:1.61});
  const target=bot.plan?.kind==='evade'?bot.goal:visible||hiding?bot.lastSeen:faceSound?focus:bot.goal;
  turnTowards(bot,target,dt,visible);
}
