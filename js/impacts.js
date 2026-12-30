import * as T from 'three';
import {paint} from './materials.js';
import {random,CFG} from './config.js';

// One texture per substrate. Reuse the same fifty quads across all four.
export function impactMaterials(){
  const rng=random(1151);
  function texture(kind){
    const map=paint(160,160,c=>{
      c.translate(80,80);
      function spot(r,tint,rough=0){
        c.fillStyle=tint;c.beginPath();
        for(let i=0;i<32;i++){
          const a=Math.PI*i/16,rad=r*(1+rough*(rng()-.5));
          c.lineTo(Math.cos(a)*rad,Math.sin(a)*rad);
        }
        c.closePath();c.fill();
      }
      if(kind==='glass'){
        for(let i=0;i<12;i++){
          c.save();c.rotate((i+rng()*.46)*Math.PI/6);
          c.lineWidth=.85+rng();c.strokeStyle='#c9f1ffdd';
          c.beginPath();c.moveTo(6,0);c.lineTo(22,-4);c.lineTo(35,1);
          c.lineTo(64+rng()*12,-6+rng()*15);c.moveTo(22,-4);
          c.lineTo(27,-13);c.lineTo(39,-16);c.stroke();c.restore();
        }
        spot(13,'#c7e9f4',.56);spot(8,'#3b617a',.6);return;
      }
      if(kind==='metal'){
        const g=c.createLinearGradient(0,-29,0,29);
        g.addColorStop(0,'#2c3037');g.addColorStop(.52,'#82888a');g.addColorStop(1,'#e1e2d4');
        spot(40,'#16191b50',.33);spot(33,g,.37);spot(24,'#35383a',.29);
      }else if(kind==='wood'){
        for(let i=0;i<38;i++){
          c.fillStyle=['#311e15','#e6b16c','#ad7441','#654026'][i%4];
          c.fillRect((rng()-.5)*48,0,1.3+rng()*4,(rng()>.5?1:-1)*(20+55*rng()));
        }
        spot(27,'#dea767',.45);spot(21,'#613a1c',.48);
      }else{
        spot(44,'#1c1d2052',.54);spot(36,'#aaaba2',.78);spot(26,'#626565',.46);
        for(let i=0;i<41;i++){
          c.fillStyle=i%2?'#b8bbae':'#27282a';c.fillRect(112*rng()-56,112*rng()-56,1+rng()*3,2);
        }
      }
      spot(18,'#151616',.38);spot(12,'#080a0c',.44);
    });
    return new T.MeshBasicMaterial({name:kind,map,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-1});
  }
  return Object.fromEntries(['wood','metal','concrete','glass'].map(k=>[k,texture(k)]));
}

// Extra pellets already have a physical contact. Resolve to the nearest
// axis-aligned face, without a second full-detail mesh raycast for each one.
export function secondaryImpact(g,point,wood){
  const n=new T.Vector3(),limit=CFG.half;
  let best=Infinity,type='concrete';
  function face(distance,x,y,z,material){
    if(Math.abs(distance)>=best)return;
    n.set(x,y,z);best=Math.abs(distance);type=material;
  }
  face(point.y,0,1,0,'concrete');face(12-point.y,0,-1,0,'concrete');
  const glass=point.y<3.75&&Math.min(Math.abs(point.x),Math.abs(point.z))<2.88;
  face(limit-Math.abs(point.x),-Math.sign(point.x),0,0,glass?'glass':'metal');
  face(limit-Math.abs(point.z),0,0,-Math.sign(point.z),glass?'glass':'metal');
  for(const o of g.view.obstacles){
    if(point.y>o.h+.01||point.x<o.l-.01||point.x>o.r+.01||point.z<o.b-.01||point.z>o.t+.01)continue;
    const k=o.material==='wood'?'wood':'metal';
    face(point.x-o.l,-1,0,0,k);face(point.x-o.r,1,0,0,k);
    face(point.z-o.b,0,0,-1,k);face(point.z-o.t,0,0,1,k);
    face(point.y-o.h,0,1,0,k);
  }
  g.effects.mark(point,n,wood?'wood':type);
}
