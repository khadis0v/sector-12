import {clear,fits} from './physics.js';
import {blockedByAlly} from './tactics.js';

const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const point=(x,z)=>({x,y:.1,z});
const visor=p=>({x:p.x,y:1.61,z:p.z});

// Keep the assignment on the robot, including while it waits to respawn.
// Prefer short-range weapons up front without changing pool or spawn order.
export function assignSquad(pool,previous=0){
  const count=previous?pool.length-previous:Math.random()<.5?2:3;
  const order=pool.map(bot=>({bot,rank:(bot.weapon?.range??20)+Math.random()*6}));
  order.sort((a,b)=>a.rank-b.rank);
  order.forEach(({bot},i)=>{
    bot.duty=i<count?'attack':'guard';
    bot.post=null;
    if(bot.duty==='guard')bot.patrolTime=0;
  });
  return count;
}

// One graph per warehouse layout. Cache only the geometry, never a sight
// line or an occupied position. Test the actual target when choosing a post.
const stations=new WeakMap();
function coverPairs(routes){
  if(stations.has(routes))return stations.get(routes);
  const pairs=[];
  const free=p=>fits(routes.walls,p.x,p.z,.68);
  for(const box of routes.walls){
    if(box.h<1.08)continue;
    for(const sign of [-1,1])for(const alongX of [true,false]){
      const start=alongX?box.l:box.b,end=alongX?box.r:box.t;
      const face=alongX?(sign>0?box.t:box.b):(sign>0?box.r:box.l);
      const outside=face+sign*.88;
      const onFace=v=>alongX?point(v,outside):point(outside,v);
      if(box.h<1.61){
        const p=onFace((start+end)/2);
        if(free(p))pairs.push({box,peek:p,hide:p,low:true});
        continue;
      }
      for(const side of [-1,1]){
        const edge=side>0?end:start;
        const hide=onFace(edge-side*Math.min(.8,(end-start)/2));
        if(!free(hide))continue;
        for(const extension of [.92,1.72]){
          const peek=onFace(edge+side*extension);
          if(free(peek)&&routes.walkable(hide,peek))pairs.push({box,peek,hide,low:false});
        }
      }
    }
  }
  stations.set(routes,pairs);
  return pairs;
}

// With no contact, watch a nearby aisle. This deliberately takes no player
// coordinates: a silent player can still approach from the blind side.
export function watchAisle(bot,others,routes){
  let best,cost=12;
  for(const {peek,hide,box,low} of coverPairs(routes)){
    if(low)continue;
    const travel=gap(peek,bot.pos);
    if(travel>=cost||!routes.walkable(bot.pos,peek))continue;
    if(others.some(b=>b!==bot&&gap(peek,b.destination??b.pos)<3.15))continue;
    const look=point(peek.x,peek.z);
    if(peek.x===hide.x)look.x+=peek.x<box.l?5:-5;
    else look.z+=peek.z<box.b?5:-5;
    if(!fits(routes.walls,look.x,look.z,.1)||!clear(routes.walls,visor(peek),visor(look)))continue;
    const score=travel+Math.random()*3;
    if(score<cost){best={peek,look};cost=score}
  }
  return best;
}

function choosePost(bot,others,routes,eye){
  const range=Math.max(9,bot.weapon.range*.62);
  const start=gap(bot.pos,eye);
  let best,cost=Infinity;
  function consider(peek,pair){
    const distance=gap(peek,eye);
    if(distance<7||distance>Math.max(19,bot.weapon.range+2))return;
    const travel=gap(bot.pos,peek);
    // Reject a move across the target, even to an otherwise ideal box.
    const along=(start*start+travel*travel-distance*distance)/2;
    if(along>0&&along<travel*travel&&start*start-(along/travel)**2<25)return;
    let score=travel+Math.abs(distance-range)*.78;
    if(score>=cost)return;
    if(others.some(b=>b!==bot&&b.post&&(gap(b.post.peek,peek)<3.15||
        pair&&b.post.hide&&gap(b.post.hide,pair.hide)<3.2)))return;
    const from=visor(peek);
    if(!clear(routes.walls,from,eye,.32))return;
    let deep=false;
    if(pair){
      const {box,hide,low}=pair;
      if(others.some(b=>b!==bot&&b.duty==='guard'&&gap(b.pos,hide)<2.4))score+=6;
      // Low boxes require a working crouch. A tall corner must actually
      // block sight on the sheltered side, not just stand near the shooter.
      if(low&&bot.duck==null)return;
      if(clear([box],{...hide,y:low?1:1.61},eye,-.13))return;
      deep=low&&clear([box],{...hide,y:1.17},eye,-.13);
      if(low)score+=1;
    }
    if(!routes.walkable(bot.pos,peek))score+=3;
    // A passing attacker may clear the lane before the guard arrives.
    if(blockedByAlly(bot,others,from,eye,.3))score+=2.5;
    if(others.some(b=>b!==bot&&gap(b.pos,peek)<2.5))score+=3;
    if(score>=cost)return;
    cost=score;
    best={peek,hide:pair?.hide,low:pair?.low,deep};
  }
  for(const pair of coverPairs(routes))consider(pair.peek,pair);
  // A blocked aisle can have no usable corner. Hold an open lane at range
  // instead of falling back to the assault team's close approach.
  if(!best){
    const angle=Math.atan2(bot.pos.x-eye.x,bot.pos.z-eye.z);
    for(const r of [range,8])for(let i=0;i<16;i++){
      const a=angle+i*Math.PI/8;
      const p=point(eye.x+r*Math.sin(a),eye.z+r*Math.cos(a));
      if(fits(routes.walls,p.x,p.z,.66))consider(p);
    }
  }
  return best??{peek:point(bot.pos.x,bot.pos.z)};
}

// Input is a visible target or a single report, never a live position
// behind a wall. Stay on the same corner through brief losses of contact.
export function holdPost(bot,others,routes,eye,dt){
  bot.watch=null;
  let post=bot.post;
  if(post)post.check-=dt;
  if(!post||post.check<=0){
    if(!post||gap(post.focus,eye)>4||gap(post.peek,eye)<6||
        (post.hide&&clear(routes.walls,{...post.hide,y:post.low?1:1.61},eye))||
        !clear(routes.walls,visor(post.peek),eye,.28)||
        blockedByAlly(bot,others,visor(post.peek),eye,.1)){
      post=bot.post=choosePost(bot,others,routes,eye);
      post.focus={x:eye.x,z:eye.z};
    }
    post.check=.65+Math.random()*.35;
  }
  if(bot.destination!==post.peek){
    bot.destination=post.peek;
    bot.repath=0;
  }
  if(bot.plan?.kind!=='post')bot.plan={kind:'post'};
  if(!bot.tracking||!post.hide||bot.coverWait>0||gap(bot.pos,post.peek)>.38)return;
  if(!bot.reload&&!bot.underFire&&(bot.warning||bot.cool<.45))return;
  bot.destination=post.hide;
  bot.plan={kind:'cover',time:1.9,peek:post.peek,low:post.low,deep:post.deep,hold:.35+Math.random()*.42};
  bot.coverWait=2.7+Math.random()*1.5;
  bot.repath=0;
}
