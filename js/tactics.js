import {CFG} from './config.js';
import {clear,fits} from './physics.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>({x,y:.1,z});
const free=(p,routes)=>fits(routes.walls,p.x,p.z,CFG.botRadius+.04);
const occupied=(p,bot,others)=>others.some(b=>b!==bot&&b.ghost<=0&&
  (gap(b.pos,p)<1.9||b.plan&&gap(b.destination,p)<1.9));
const closeGun=b=>b.weapon.sample==='compact';

export function resetTactics(bot){
  bot.plan=null;
  bot.heardReload=0;
  bot.coverWait=bot.underFire=bot.contactTime=bot.reloadSeen=0;
  bot.side=bot.id%2?1:-1;
}

function order(bot,kind,p,time){
  bot.plan={kind,time};
  bot.destination=p;
  bot.repath=0;
}

// Behind a low crate the robot can break sight by folding down, then
// re-establish it simply by standing. Check the actual line from the player
// to the top of the tucked head, including when the player is elevated.
function lowCover(bot,others,routes,eye){
  let best=null,travel=3.45,deep=false;
  for(const box of routes.walls){
    if(box.material!=='wood'||box.h<1.08||box.h>=1.55)continue;
    const cx=(box.l+box.r)/2,cz=(box.b+box.t)/2;
    if(Math.hypot(cx-bot.pos.x,cz-bot.pos.z)>travel+3)continue;
    const length=Math.hypot(cx-eye.x,cz-eye.z);
    if(length<.1)continue;
    const x=(cx-eye.x)/length,z=(cz-eye.z)/length;
    const radius=Math.min(((box.r-box.l)/2+.95)/Math.abs(x),((box.t-box.b)/2+.95)/Math.abs(z));
    for(const offset of [0,.38,-.38]){
      const p=point(cx+x*radius+z*offset,cz+z*radius-x*offset);
      const n=gap(bot.pos,p);
      if(n>=travel||!free(p,routes)||occupied(p,bot,others)||!routes.walkable(bot.pos,p))continue;
      const fold=clear([box],{...p,y:1.17},eye,-.16);
      if(fold&&clear([box],{...p,y:1},eye,-.16))continue;
      if(!clear(routes.walls,{...p,y:1.61},eye))continue;
      // Leave space to sit back and to swing the gun in front of the chest.
      if(!fits(routes.walls,p.x+x*.39,p.z+z*.39,.39)||!fits(routes.walls,p.x,p.z,.72))continue;
      best=p;travel=n;deep=fold;
    }
  }
  if(!best)return false;
  order(bot,'cover',best,1.9+travel/2.5);
  bot.plan.peek=best;bot.plan.low=true;bot.plan.deep=deep;
  bot.plan.hold=.48+Math.random()*.37;
  bot.coverWait=3.4+Math.random()*1.8;
  return true;
}

// Slide along a clear strip of floor to find a corner with two usable
// positions. One must hide the visor, the other needs room for the gun.
function takeCover(bot,others,routes,eye){
  if(lowCover(bot,others,routes,eye))return true;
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
  if(plan?.kind==='evade'){
    plan.time-=dt;
    if(plan.time>0&&gap(bot.pos,bot.destination)>.14)return true;
    bot.plan=null;bot.repath=0;
    if(bot.alert)bot.alert.anchor=null;
    return false;
  }
  if(plan?.kind!=='cover'&&plan?.kind!=='peek')return false;
  plan.time-=dt;
  const near=gap(bot.pos,bot.destination)<.15;
  if(plan.kind==='cover'){
    if(near)plan.lower=plan.low?1:.44;
    if(near&&(!plan.low||bot.duck>.96))plan.hold-=dt;
    if(!bot.reload&&(plan.hold<=0||plan.time<=0))order(bot,'peek',plan.peek,1.35);
  }else if((near&&bot.duck<.04)||plan.time<=0){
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
    if(t<=0||t>=1||from.y+t*(to.y-from.y)>b.pos.y+(b.head?.position.y??1.88)+.18)return false;
    return (dx-x*t)**2+(dz-z*t)**2<(CFG.botRadius+margin)**2;
  });
}

// Make space across the firing line. Pick a side for the whole manoeuvre,
// and leave room for both current and reserved positions of teammates.
function sidestep(bot,others,routes,eye,d,flank){
  const angle=Math.atan2(eye.x-bot.pos.x,eye.z-bot.pos.z);
  const reach=bot.duty==='attack'?4:bot.role==='cautious'&&others.length>1?12:bot.weapon.sample==='carbine'?10:closeGun(bot)?4:7;
  const advance=Math.max(-1.6,Math.min(flank?3:1.8,d-reach));
  const size=flank?3.9+.38*bot.tier+(bot.role==='tactician'?1:0):1.9;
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
  return gap(b.pos,target)-(closeGun(b)?4:0)-(b.plan?.kind==='press'?1.5:0)
    +(b.reload||b.jam||b.stun?50:0)+(b.role==='cautious'?4:b.role==='assault'?-1.5:0);
}

// Called only with visual contact. No inspection of ammo, keyboard or
// position during a silent search. Allow time to recognise a magazine change.
export function engage(bot,others,routes,dt,eye,reloading){
  const d=gap(bot.pos,eye);
  bot.contactTime+=dt;
  bot.reloadSeen=reloading?bot.reloadSeen+dt:0;
  const opening=bot.reloadSeen>.19-.018*bot.tier||bot.heardReload>0;
  const plan=bot.plan;
  if(plan)plan.time-=dt;
  const hit=(bot.underFire>0||bot.suppressed>.3)&&bot.coverWait<=0&&d>3.6&&!opening;
  if(bot.reload>0){
    if(!bot.findShelter)return;
    bot.findShelter=false;
    if(!takeCover(bot,others,routes,eye))sidestep(bot,others,routes,eye,d,false);
    return;
  }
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
  const push=first&&(opening||(bot.duty==='attack'?d>4:closeGun(bot)||d<3.6||bot.role==='assault'&&d<7));
  const hideChance=(bot.role==='cautious'&&others.length>1?.82:.46)+.065*bot.tier;
  if(d>3.6&&!opening&&(hit||(!push&&bot.cool>.65&&bot.coverWait<=0&&Math.random()<hideChance))){
    if(takeCover(bot,others,routes,eye))return;
    bot.coverWait=1;
  }
  if(d<2.2||first&&(push||d>bot.weapon.range*.85)){
    order(bot,'press',point(eye.x,eye.z),.43);
  }else{
    sidestep(bot,others,routes,eye,d,(!first||bot.role==='tactician'&&others.length>1)&&d>4.5);
  }
}

// React to a visible, closing grenade. Estimate a short flight segment, then
// choose a free strip to run along. A box between the destination and pulse
// is more useful than a slightly longer dash across an open lane.
export function evade(bot,grenade,others,routes,dt){
  if(!grenade.flying){bot.dodgeDelay=null;return}
  if(bot.plan?.kind==='evade'||bot.dodgeDelay===-1||bot.blind||bot.melee!=null)return;
  const p=grenade.shell.position,v=grenade.velocity;
  const dx=bot.pos.x-p.x,dz=bot.pos.z-p.z;
  const t=Math.max(0,Math.min(grenade.blast.remaining||.31,(dx*v.x+dz*v.z)/(1+v.x*v.x+v.z*v.z)));
  const target=point(p.x+v.x*t,p.z+v.z*t);
  if(gap(bot.pos,target)>5.4||p.y>4.4)return;
  const yaw=bot.root.rotation.y+bot.head.rotation.y;
  if(-dx*Math.sin(yaw)-dz*Math.cos(yaw)<0||!clear(routes.walls,bot.source,p))return;
  bot.dodgeDelay??=.12+Math.random()*.14-.016*bot.tier;
  if((bot.dodgeDelay-=dt)>0)return;
  bot.dodgeDelay=-1;
  let best,score=gap(bot.pos,target);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    for(const n of [2.4,1.1]){
      const dest=point(bot.pos.x+n*Math.cos(a),bot.pos.z+n*Math.sin(a));
      if(!free(dest,routes)||occupied(dest,bot,others)||!routes.walkable(bot.pos,dest))continue;
      const value=gap(dest,target)+(clear(routes.walls,dest,target)?0:2.5);
      if(value>score){best=dest;score=value}
    }
  }
  if(best)order(bot,'evade',best,.73);
}
