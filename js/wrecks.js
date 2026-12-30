import {Euler,MeshBasicMaterial} from 'three';
import {panel} from './mesh.js';
import {paint} from './materials.js';
import {CFG} from './config.js';
import {fallImpulse,fallStep,LooseGun} from './fall-physics.js';

// Both models share one hierarchy. Keep a direct reference to each moving
// joint, including the otherwise unnamed hip underneath each thigh.
function joints(root){
  const parts=['body','head','arm','elbow','fist','knuckles','tips','gunArm','gunElbow','gunHand','guardGun'].map(name=>root.getObjectByName(name));
  for(const name of ['left','right']){
    const thigh=root.getObjectByName(name),knee=thigh.getObjectByName('knee');
    parts.push(thigh,knee.parent,knee,knee.getObjectByName('foot'));
  }
  return parts;
}

// Lay the long limbs out along the floor, retaining the original pivots
// of the neck and pelvis. Rotate the barrel alongside the weapon wrist.
const resting={
  head:[0,.95,-.13],elbow:[-.055,0,.19],
  fist:[.06,-.07,0],knuckles:[0,0,-.17],tips:[0,0,-.32],
  gunElbow:[-.03,0,-.19],
  gunHand:[Math.PI/2,1.44,0,'YXZ']
};

// One shared soft contact texture for the sprawled silhouette. It extends
// under the shoulders and hands and fades with the sinking chassis.
function contact(){
  return paint(192,256,ctx=>{
    ctx.filter='blur(6px)';
    ctx.fillStyle='white';
    const patch=(x,y,w,h,angle=0)=>{
      ctx.beginPath();ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);ctx.fill();
    };
    patch(96,208,15,16);
    patch(96,167,29,25);
    patch(96,134,16,45);
    for(const s of [-1,1]){
      patch(96+s*15,72,11,51);
      patch(96+s*44,127,9,58,s*.43);
    }
  });
}

// Wrecks have independent transforms and sensor intensity, but reuse the live model's mesh data.
export class Wrecks{
  constructor(scene,template,sensor,walls){
    this.walls=walls;
    const map=contact();
    this.pool=Array.from({length:CFG.botCount},()=>{
      const model=template.clone(),eye=sensor.clone();
      model.traverse(o=>{if(o.material===sensor)o.material=eye});
      model.getObjectByName('aura').visible=false;
      model.getObjectByName('opticCore').visible=false;
      model.visible=false;scene.add(model);
      const links=joints(model).map(part=>{
        const rest=part.quaternion.clone();
        if(resting[part.name])rest.setFromEuler(new Euler(...resting[part.name]));
        return {part,rest,position:part.position.clone(),start:part.position.clone(),rotation:part.quaternion.clone()};
      });
      const shade=panel(scene,new MeshBasicMaterial({map,color:0x070b13,transparent:true,
        depthWrite:false}),0,.015,0,2.1,2.8,-Math.PI/2);
      shade.visible=false;shade.raycast=()=>{};
      const gun=model.getObjectByName('guardGun');
      gun.visible=false;
      return {model,eye,links,shade,gun,loose:new LooseGun(scene,gun)};
    });
    this.reset();
  }
  reset(){for(const w of this.pool){w.model.visible=w.shade.visible=w.loose.mesh.visible=false;w.life=0}}
  // A falling body belongs to a single spawn slot. Retire it before the live
  // model reappears, even when the respawn timer is advanced in one step.
  retire(bot){
    const w=this.pool[bot.id-1];
    w.model.visible=w.shade.visible=w.loose.mesh.visible=false;w.life=0;
  }
  drop(bot,impact,weapon,head){
    const w=this.pool[bot.id-1];
    w.gun.geometry=bot.gun.geometry;
    w.live??=joints(bot.root);
    for(let i=0;i<w.links.length;i++){
      const {part,start,rotation}=w.links[i];
      if(part===w.gun)w.links[i].position.z=bot.weapon.sample==='compact'?.24:0;
      part.position.copy(start.copy(w.live[i].position));
      part.quaternion.copy(rotation.copy(w.live[i].quaternion));
    }
    const p=bot.pos;
    const yaw=bot.root.rotation.y;
    fallImpulse(w,bot,impact,weapon,head,this.walls);
    w.loose.release(bot,w);
    for(const link of w.links){
      const {part,position,rest}=link;
      link.flex=({elbow:1,gunElbow:.88,knee:.52,head:-.56,fist:.39})[part.name]||0;
      link.bend=0;link.speed=link.flex*w.sign*w.push*1.27;link.hit=false;
      if(part.name==='head')position.z=w.sign>0?.028:-.044;
      // Fold the longer toe clear of the floor when falling face down.
      if(part.name==='foot')rest.setFromEuler(new Euler(w.sign>0?-1.31:.472,0,0));
      if(part.name==='arm')rest.setFromEuler(new Euler(w.sign>0?-.117:.023,.14,.326));
      if(part.name==='gunArm')rest.setFromEuler(new Euler(w.sign>0?-.063:.125,0,-.39));
    }
    w.model.position.copy(p);w.model.rotation.set(0,yaw,0,'YXZ');
    w.model.scale.setScalar(1);w.model.visible=true;w.age=0;w.life=CFG.botRespawn;
    w.shade.rotation.set(-Math.PI/2,w.angle,0,'YXZ');
    w.shade.position.set(p.x+1.08*Math.sin(w.angle),.015,p.z+1.08*Math.cos(w.angle));
    w.shade.visible=false;
    w.eye.emissive.set(weapon==='grenade'?0x48ceff:0xff1509);
    w.eye.emissiveIntensity=3;
  }
  tick(dt){
    for(const w of this.pool){
      if(!w.model.visible)continue;
      w.age+=dt;w.life-=dt;
      const t=w.age;
      const down=fallStep(w,dt);
      w.loose.tick(this.walls,dt,w.life);
      w.eye.emissiveIntensity=3*Math.max(0,1-t*2.7)*(.68+.32*Math.cos(t*42));
      w.shade.visible=down&&w.life>.08;
      w.shade.material.opacity=.61*Math.max(0,Math.min(1,(w.life-.08)*3.1));
      if(w.life<=0)w.model.visible=false;
    }
  }
}
