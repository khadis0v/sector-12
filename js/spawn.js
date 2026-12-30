import {CFG} from './config.js';
import {clear,fits,trace} from './physics.js';
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const pick=points=>points[Math.floor(Math.random()*points.length)];
const reach=CFG.half-1;

// Test at the top of the player, with cover shrunk by a shoulder radius.
// A low crate or a ray that only grazes a corner isn't a safe spawn.
function hidden(walls,a,b){
  const y=2.05;
  return !clear(walls,{x:a.x,y,z:a.z},{x:b.x,y,z:b.z},-CFG.radius);
}

export function botPoint(walls,player,others,death,lastSpawn){
  const candidates=[];
  function consider(x,z){
    const p={x,y:0,z};
    if(dist(p,player)<9||(death&&dist(p,death)<6)||(lastSpawn&&dist(p,lastSpawn)<5)||
       !fits(walls,x,z,.85)||!hidden(walls,p,player))return;
    const spacing=Math.min(12,...others.map(o=>dist(o.pos,p)));
    if(spacing>=2.5)candidates.push({p,spacing});
  }
  for(let i=0;i<180&&candidates.length<16;i++){
    consider((Math.random()*2-1)*reach,(Math.random()*2-1)*reach);
  }
  if(!candidates.length)for(let x=-reach;x<=reach;x+=2)for(let z=-reach;z<=reach;z+=2)consider(x,z);
  if(!candidates.length)return;
  const best=Math.min(8,Math.max(...candidates.map(c=>c.spacing)));
  return pick(candidates.filter(c=>c.spacing>=best)).p;
}

// Examine both long sides and both ends of each container. Check the actual
// sight lines from all opponents, including those still materialising.
function shelter(walls,bots,previous){
  const options=[];
  for(const o of walls){
    if(o.material!=='metal')continue;
    for(const side of [-1,1])for(const axis of ['x','z']){
      const other=axis==='x'?'z':'x';
      const span=(axis==='x'?o.d:o.w)-.9,depth=(axis==='x'?o.w:o.d)/2;
      const n=Math.ceil(span/.48);
      for(let i=0;i<=n;i++){
        const p={x:o.x,z:o.z,y:0};
        p[axis]+=side*(depth+.9+Math.random()*.38);
        p[other]+=span*(i/n-.5);
        if((previous&&dist(p,previous)<5)||!fits(walls,p.x,p.z,.85))continue;
        const exposed=bots.filter(b=>dist(p,b.pos)<8||!hidden(walls,p,b.pos));
        options.push({p,axis,side,exposed});
      }
    }
  }
  const fewest=Math.min(...options.map(o=>o.exposed.length));
  return pick(options.filter(o=>o.exposed.length===fewest));
}

export function placePlayer(player,bots,previous){
  const {p,axis,side,exposed}=shelter(player.walls,bots,previous);
  player.reset();player.feet.set(p.x,0,p.z);
  // Look down a free lane alongside the container, away from its wall.
  const forward={x:0,y:0,z:0},along=axis==='x'?'z':'x';
  forward[axis]=side*.23;
  let best=-1;
  for(const sign of [-1,1]){
    forward[along]=sign;
    const space=trace(player.walls,{...p,y:1},forward)+Math.random()*2;
    if(space>best){best=space;player.yaw=Math.atan2(-forward.x,-forward.z)}
  }
  player.sync();
  return exposed;
}
