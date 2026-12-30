import * as T from 'three';
import {clear,floorHeight,trace} from './physics.js';

export const blastRadius=4, fuseSeconds=.35;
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
  impact(g,bot){
    const {shell,halo}=this.grenade;
    if(bot)return this.detonate(g,bot);
    this.remaining=fuseSeconds;
    shell.visible=true;
    halo.material.opacity=1;
    g.sound.play('metal',0,.52);
  }
  tick(dt,g){
    if(this.remaining>0){
      this.remaining=Math.max(0,this.remaining-dt);
      this.grenade.halo.material.opacity=.6+.4*Math.cos(this.remaining*47);
      if(this.remaining<1e-8)this.detonate(g);
    }else if(this.wave.visible)this.animate(dt);
  }
  detonate(g,direct){
    const {shell,direction}=this.grenade,p=shell.position;
    const {enemies,view}=g;
    this.remaining=0;
    shell.visible=false;
    // Test the nearest height on the robot. A floor hit reaches its feet,
    // but neither crates nor container walls conduct through their far side.
    const victims=enemies.list.filter(bot=>{
      if(bot.hp<=0||bot.ghost>0||!bot.root.visible)return false;
      if(bot===direct)return true;
      const q=this.target.copy(bot.pos);
      q.y=T.MathUtils.clamp(p.y,q.y,q.y+1.9);
      if(p.distanceToSquared(q)>blastRadius*blastRadius)return false;
      q.y=Math.max(q.y,bot.pos.y+.15);
      return clear(view.obstacles,p,q);
    });
    // damage removes its target from the active list.
    for(const bot of victims)enemies.damage(bot,g,false,bot.hp,'grenade');
    if(victims.length)g.weapon.hit=.13;
    const first=direct||victims[0];
    g.fx.splash(p,direction,first?enemies.wrecks.pool[first.id-1].model:null);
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
