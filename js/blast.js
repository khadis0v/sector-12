import * as T from 'three';
import {clear,floorHeight,trace} from './physics.js';

export const blastRadius=6, lethalRadius=2, stunRadius=4, fuseSeconds=.35;
const segments=96, lifetime=.42;
const directions=Array.from({length:segments},(_,i)=>{
  const angle=i*2*Math.PI/segments;
  return new T.Vector3(Math.cos(angle),0,Math.sin(angle));
});

// The pulse and the fuse belong to the thrown charge, even if the player
// switches weapons. Both advance on the simulation clock.
export class ElectricBlast{
  constructor(scene,grenade){
    this.grenade=grenade;
    this.limits=new Float32Array(segments);
    this.target=new T.Vector3();
    const geometry=new T.RingGeometry(.9,1,segments);
    const material=new T.MeshBasicMaterial({color:0x58ddff,side:T.DoubleSide,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,forceSinglePass:true});
    this.wave=new T.Mesh(geometry,material);
    this.wave.frustumCulled=false;
    scene.add(this.wave);
    this.reset();
  }
  reset(){
    this.remaining=0;
    this.wave.visible=false;
  }
  arm(){
    if(this.remaining>0)return;
    this.remaining=fuseSeconds;
    this.grenade.halo.material.opacity=1;
  }
  tick(dt,g){
    if(this.remaining>0){
      this.remaining=Math.max(0,this.remaining-dt);
      this.grenade.halo.material.opacity=.6+.4*Math.cos(this.remaining*47);
      if(this.remaining<1e-8)this.detonate(g);
    }else if(this.wave.visible)this.animate(dt);
  }
  detonate(g){
    const {shell,direction}=this.grenade,p=shell.position;
    const {enemies,view}=g;
    this.remaining=0;
    this.grenade.flying=shell.visible=false;
    // Test the nearest height on the robot. A floor hit reaches its feet,
    // but neither crates nor container walls conduct through their far side.
    let first=null;
    const conductors=[];
    view.room.disturb(p,2.1);
    enemies.hearNoise(p,'blast');
    for(const bot of enemies.list.slice()){
      if(bot.hp<=0||bot.ghost>0||!bot.root.visible)continue;
      const q=this.target.copy(bot.pos);
      q.y=T.MathUtils.clamp(p.y,q.y,q.y+1.9);
      const d=p.distanceTo(q);
      if(d>blastRadius)continue;
      q.y=Math.max(q.y,bot.pos.y+.15);
      if(!clear(view.obstacles,p,q))continue;
      bot.warning=bot.remaining=0;bot.locked=bot.tracking=false;bot.melee=null;
      if(d<=stunRadius){
        bot.stun=2;
        const impulse=q.clone().sub(p).normalize();
        enemies.damage(bot,g,false,d<=lethalRadius?bot.hp:2,'grenade',{dir:impulse});
        g.weapon.hit=.13;
      }else bot.blind=Math.max(bot.blind,.72+.44*(blastRadius-d));
      conductors.push(bot.hp?bot.root:enemies.wrecks.pool[bot.id-1].model);
      if(!first||!bot.hp)first=bot;
    }
    const target=first?.hp?first.root:first?enemies.wrecks.pool[first.id-1].model:null;
    g.fx.splash(p,direction,target,conductors);
    g.effects.light(p,0x449eff,42,.27);
    const center=this.wave.position.copy(p);
    center.y=floorHeight(view.obstacles,p,.01)+.026;
    for(let i=0;i<segments;i++){
      this.limits[i]=Math.min(blastRadius,trace(view.obstacles,center,directions[i]));
    }
    this.age=0;this.wave.visible=true;
    this.animate(0);
  }
  animate(dt){
    this.age+=dt;
    const t=Math.min(1,this.age/lifetime);
    if(t===1){this.wave.visible=false;return}
    const radius=blastRadius*(1-(1-Math.min(1,t*1.65))**3);
    const pos=this.wave.geometry.attributes.position;
    for(let i=0;i<=segments;i++){
      const j=i%segments,d=directions[j],limit=this.limits[j];
      const outer=Math.min(radius,limit),inner=Math.min(limit,Math.max(0,radius-.16+.13*t));
      pos.setXYZ(i,d.x*inner,0,d.z*inner);
      pos.setXYZ(i+segments+1,d.x*outer,0,d.z*outer);
    }
    pos.needsUpdate=true;
    this.wave.material.opacity=.94*(1-t*t);
  }
}
