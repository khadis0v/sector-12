import {CFG} from './config.js';
import {clear,fits} from './physics.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>({x,y:.1,z});
const free=(p,routes)=>fits(routes.walls,p.x,p.z,CFG.botRadius+.04);
const occupied=(p,bot,others)=>others.some(b=>b!==bot&&b.ghost<=0&&
  (gap(b.pos,p)<1.9||b.plan&&gap(b.destination,p)<1.9));
const closeGun=b=>b.weapon.sample==='pump'||b.weapon.sample==='compact';

export function resetTactics(bot){
  bot.plan=null;
  bot.coverWait=bot.underFire=bot.contactTime=bot.reloadSeen=0;
  bot.side=bot.id%2?1:-1;
}

function order(bot,kind,p,time){
  bot.plan={kind,time};
  bot.destination=p;
  bot.repath=0;
}

// Slide along a clear strip of floor to find a corner with two usable
// positions. One must hide the visor, the other needs room for the gun.
function takeCover(bot,others,routes,eye){
  const pos=bot.pos,dx=eye.x-pos.x,dz=eye.z-pos.z;
  const angle=Math.atan2(dx,dz);
  let best;
  for(const turn of [1.57,-1.57,2.25,-2.25,.84,-.84]){
    const x=Math.sin(angle+turn),z=Math.cos(angle+turn);
    let peek=clear(routes.walls,bot.source,eye,.34)?point(pos.x,pos.z):null;
    for(let i=1;i<=8;i++){
      const n=i*.36;
      if(best&&n>=best.n)break;
      const p=point(pos.x+n*x,pos.z+n*z);
      if(!free(p,routes)||!routes.walkable(pos,p))break;
      const head={...p,y:1.61};
      if(clear(routes.walls,head,eye,.34))peek=p;
      if(!peek||clear(routes.walls,head,eye)||occupied(p,bot,others))continue;
      // Aim just inside the shadow of the obstacle, away from its edge.
      const hide=point(p.x+x*.28,p.z+z*.28);
      if(free(hide,routes)&&routes.walkable(pos,hide)&&
          !clear(routes.walls,{...hide,y:1.61},eye))best={hide,peek,n};
    }
  }
  if(!best)return false;
  order(bot,'cover',best.hide,1.55);
  bot.plan.peek=best.peek;
  bot.plan.hold=.26+Math.random()*.32;
  bot.coverWait=3.1+Math.random()*1.7;
  return true;
}

// The same route must survive losing sight during the dodge. Do not query
// the player's new location behind cover. Peek along the original approach.
export function behindCover(bot,dt){
  const plan=bot.plan;
  if(plan?.kind!=='cover'&&plan?.kind!=='peek')return false;
  plan.time-=dt;
  const near=gap(bot.pos,bot.destination)<.15;
  if(plan.kind==='cover'){
    if(near)plan.hold-=dt;
    if(plan.hold<=0||plan.time<=0)order(bot,'peek',plan.peek,1.35);
  }else if(near||plan.time<=0){
    bot.plan=null;
    bot.repath=0;
    return false;
  }
  return true;
}

// Keep a firing lane clear of teammates. Use a short cylinder around the
// torso, accounting for height when the player is on top of a stack.
export function blockedByAlly(bot,others,from,to,margin=0){
  const x=to.x-from.x,z=to.z-from.z,len=x*x+z*z;
  if(len<.01)return false;
  return others.some(b=>{
    if(b===bot||b.ghost>0)return false;
    const dx=b.pos.x-from.x,dz=b.pos.z-from.z,t=(dx*x+dz*z)/len;
    if(t<=0||t>=1||from.y+t*(to.y-from.y)>b.pos.y+2.06)return false;
    return (dx-x*t)**2+(dz-z*t)**2<(CFG.botRadius+margin)**2;
  });
}

// Make space across the firing line. Pick a side for the whole manoeuvre,
// and leave room for both current and reserved positions of teammates.
function sidestep(bot,others,routes,eye,d,flank){
  const angle=Math.atan2(eye.x-bot.pos.x,eye.z-bot.pos.z);
  const reach=bot.duty==='attack'?4:bot.weapon.sample==='carbine'?10:closeGun(bot)?4:7;
  const advance=Math.max(-1.6,Math.min(flank?3:1.8,d-reach));
  const size=flank?3.9:1.9;
  for(const scale of [1,.62,.34])for(const side of [bot.side,-bot.side]){
    const x=Math.sin(angle),z=Math.cos(angle),s=side*size*scale;
    const p=point(bot.pos.x+x*advance*scale+z*s,bot.pos.z+z*advance*scale-x*s);
    if(!free(p,routes)||occupied(p,bot,others)||!routes.walkable(bot.pos,p))continue;
    const visor={...p,y:1.61};
    if(!clear(routes.walls,visor,eye,.3)||blockedByAlly(bot,others,visor,eye,.2))continue;
    bot.side=Math.random()<.78?-side:side;
    order(bot,flank?'flank':'strafe',p,flank?2.45:1.25);
    return;
  }
  order(bot,'advance',point(eye.x,eye.z),.52);
}

function priority(b,target){
  return gap(b.pos,target)-(closeGun(b)?4:0)-(b.plan?.kind==='press'?1.5:0);
}

// Called only with visual contact. No inspection of ammo, keyboard or
// position during a silent search. Allow time to recognise a magazine change.
export function engage(bot,others,routes,dt,eye,reloading){
  const d=gap(bot.pos,eye);
  bot.contactTime+=dt;
  bot.reloadSeen=reloading?bot.reloadSeen+dt:0;
  const opening=bot.reloadSeen>.19;
  const plan=bot.plan;
  if(plan)plan.time-=dt;
  const hit=bot.underFire>0&&bot.coverWait<=0&&d>3.6&&!opening;
  if(!hit&&plan&&plan.time>0&&gap(bot.pos,bot.destination)>.2&&
    !(opening&&plan.kind!=='press'&&bot.reloadSeen<=.19+dt)&&d>2.2)return;
  // Do not change the route every frame in a crowded lane or at melee range.
  if(!hit&&d<=2.2&&bot.repath>0&&plan?.kind==='press')return;
  const rank=priority(bot,eye);
  const first=!others.some(b=>{
    if(b===bot||b.ghost>0||!b.tracking||b.duty==='guard')return false;
    const score=priority(b,eye);
    return score<rank||(score===rank&&b.id<bot.id);
  });
  // Close the gap, then step off the firing line of the covering team.
  const push=first&&(opening||(bot.duty==='attack'?d>4:closeGun(bot)||d<3.6));
  if(d>3.6&&!opening&&(hit||(!push&&bot.cool>.65&&bot.coverWait<=0&&Math.random()<.46))){
    if(takeCover(bot,others,routes,eye))return;
    bot.coverWait=1;
  }
  if(d<2.2||first&&(push||d>bot.weapon.range*.85)){
    order(bot,'press',point(eye.x,eye.z),.43);
  }else{
    sidestep(bot,others,routes,eye,d,!first&&d>4.5);
  }
}
