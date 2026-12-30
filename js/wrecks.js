import {CFG} from './config.js';
import {clear} from './physics.js';
// Wrecks have independent transforms and sensor intensity, but reuse the live model's mesh data.
export class Wrecks{
  constructor(scene,template,sensor,walls){
    this.walls=walls;
    this.pool=Array.from({length:CFG.botCount},()=>{
      const model=template.clone(),eye=sensor.clone();
      model.traverse(o=>{if(o.material===sensor)o.material=eye});
      model.getObjectByName('aura').visible=false;
      model.getObjectByName('opticCore').visible=false;
      model.visible=false;scene.add(model);
      return {model,eye,body:model.getObjectByName('body'),head:model.getObjectByName('head')};
    });
    this.reset();
  }
  reset(){for(const w of this.pool){w.model.visible=false;w.life=0}}
  // A falling body belongs to a single spawn slot. Retire it before the live
  // model reappears, even when the respawn timer is advanced in one step.
  retire(bot){
    const w=this.pool[bot.id-1];
    w.model.visible=false;w.life=0;
  }
  drop(bot){
    const w=this.pool[bot.id-1];
    w.model.getObjectByName('guardGun').geometry=bot.gun.geometry;
    const p=bot.pos;
    const yaw=bot.root.rotation.y;
    const back={x:p.x-2*Math.sin(yaw),y:.01,z:p.z-2*Math.cos(yaw)};
    w.sign=clear(this.walls,p,back,.35)&&Math.max(Math.abs(back.x),Math.abs(back.z))<CFG.half-.4?-1:1;
    w.model.position.copy(p);w.model.rotation.set(0,yaw,0,'YXZ');
    w.model.scale.setScalar(1);w.model.visible=true;w.age=0;w.life=CFG.botRespawn;
    w.body.rotation.x=w.head.rotation.x=0;w.eye.emissiveIntensity=3;
  }
  tick(dt){
    for(const w of this.pool){
      if(!w.model.visible)continue;
      w.age+=dt;w.life-=dt;
      const t=w.age;
      const impact=Math.sqrt(1.49/5.6);
      const a=t<impact?5.6*t*t:1.49-.14*Math.abs(Math.sin((t-impact)*22))*Math.exp(-11*(t-impact));
      w.model.rotation.x=w.sign*a;
      w.body.rotation.x=.18*Math.min(1,t*5);w.head.rotation.x=.28*Math.min(1,t*6);
      w.eye.emissiveIntensity=3*Math.max(0,1-t*3.6);
      w.model.position.y=(w.sign>0?.51:.32)*Math.sin(a)-Math.max(0,.41-w.life)*2.12;
      if(w.life<=0)w.model.visible=false;
    }
  }
}
