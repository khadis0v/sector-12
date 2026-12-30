import {Euler,Mesh,Quaternion,Vector3} from 'three';
import {clamp} from './config.js';
import {trace,slide,floorHeight} from './physics.js';

const axis=new Vector3(),p=new Vector3(),dir=new Vector3();
const horizontal=new Euler(0,0,Math.PI/2,'YXZ');
const halfPi=Math.PI/2;

// Sweep a torso-sized capsule along a fan about the impact. Prefer the
// impulse, then the nearest clear sector. In a recess, let the wall carry
// the upper body instead of laying it out through the metal.
export function fallImpulse(w,bot,impact,weapon,head,walls){
  const yaw=w.yaw=bot.root.rotation.y;
  const force=weapon==='grenade'?2.9:weapon==='precision'?2.2:weapon==='pump'?1.85:1.28;
  const x=(impact?.x??-Math.sin(yaw))*force+bot.vx*.26;
  const z=(impact?.z??-Math.cos(yaw))*force+bot.vz*.26;
  const bearing=Math.atan2(x,z);
  let best=-Infinity;
  p.copy(bot.pos);p.y=.62;
  for(let i=0;i<16;i++){
    const a=bearing+i*Math.PI/8;
    dir.set(Math.sin(a),0,Math.cos(a));
    const room=trace(walls,p,dir,null,.36);
    const score=Math.min(2.24,room)*3+Math.cos(a-bearing);
    if(score>best){best=score;w.angle=a;w.room=room}
  }
  w.sign=Math.cos(w.angle-yaw)<0?-1:1;
  const delta=w.angle-yaw-(w.sign<0?Math.PI:0);
  w.turn=Math.atan2(Math.sin(delta),Math.cos(delta));
  w.tilt=w.rebounds=0;
  w.limit=Math.asin(clamp((w.room-.025)/2.19,.04,1));
  w.angular=(.74+.64*force+(head?.51:0))*(bot.duck>.65?.73:1);
  w.push=force;
  w.landed=false;
}

// Integrate the pivot and its contact impulse independently of render time.
// Limbs continue to swing after torso contact, with damped joint limits.
export function fallStep(w,dt){
  if(!w.landed){
    w.angular+=dt*(4.1+9.4*Math.sin(w.tilt));
    w.tilt+=dt*w.angular;
    if(w.tilt>=w.limit){
      w.tilt=w.limit;
      w.angular*=-.19;
      w.rebounds++;
      if(Math.abs(w.angular)<.36||w.rebounds>=3)w.landed=true;
    }
  }
  const u=clamp(w.tilt/w.limit,0,1);
  const settle=w.rebounds?1:u*u*(3-2*u);
  const m=w.model;
  m.rotation.set(w.sign*w.tilt,w.yaw+w.turn*settle,0,'YXZ');
  m.position.y=.17*Math.sin(w.tilt)-Math.max(0,.41-w.life)*2.12;
  for(const link of w.links){
    const {part}=link;
    part.position.lerpVectors(link.start,link.position,settle);
    part.quaternion.slerpQuaternions(link.rotation,link.rest,settle);
    if(!link.flex)continue;
    if(w.rebounds&&!link.hit){
      link.hit=true;
      link.speed-=link.flex*w.sign*1.65;
    }
    link.speed+=(-64*link.bend-10*link.speed)*dt;
    link.bend=clamp(link.bend+link.speed*dt,-.31,.31);
    part.rotateX(link.bend);
  }
  return w.rebounds>0;
}

// Independent rigid prop. Keep the centre of mass separate from the model's
// trigger pivot, so a tumbling rifle doesn't orbit its grip in mid-air.
export class LooseGun{
  constructor(scene,gun){
    this.mesh=new Mesh(gun.geometry,gun.material);
    this.mesh.visible=false;
    scene.add(this.mesh);
    this.pos=new Vector3();this.v=new Vector3();this.offset=new Vector3();
    this.spin=new Vector3();
    this.rest=new Quaternion();
  }
  release(bot,w){
    const {mesh,pos,offset}=this;
    bot.gun.updateWorldMatrix(true,false);
    bot.gun.matrixWorld.decompose(pos,mesh.quaternion,mesh.scale);
    mesh.geometry=bot.gun.geometry;
    if(!mesh.geometry.boundingBox)mesh.geometry.computeBoundingBox();
    mesh.geometry.boundingBox.getCenter(offset).multiply(mesh.scale);
    pos.add(p.copy(offset).applyQuaternion(mesh.quaternion));
    this.radius=bot.weapon.sample==='sidearm'?.15:.31;
    const a=w.angle;
    this.v.set(bot.vx*.6+w.push*.56*Math.sin(a)-.76*Math.cos(w.yaw),.52+w.push*.28,
      bot.vz*.6+w.push*.56*Math.cos(a)+.76*Math.sin(w.yaw));
    this.spin.set(3.2,w.sign*4.4,-5.7);
    this.rest.setFromEuler(horizontal.set(0,a+w.sign*.76,halfPi,'YXZ'));
    this.contact=false;this.asleep=false;
    mesh.visible=true;this.sync();
  }
  sync(){
    this.mesh.position.copy(this.pos).sub(p.copy(this.offset).applyQuaternion(this.mesh.quaternion));
  }
  tick(walls,dt,life){
    const {mesh,pos,v,spin}=this;
    if(!this.asleep){
      const x=pos.x,z=pos.z;
      slide(walls,pos,this.radius,v.x*dt,v.z*dt);
      if(Math.abs(pos.x-x-v.x*dt)>1e-6)v.x*=-.34;
      if(Math.abs(pos.z-z-v.z*dt)>1e-6)v.z*=-.34;
      const floor=floorHeight(walls,pos,this.radius)+.046;
      v.y-=9.81*dt;pos.y+=v.y*dt;
      if(pos.y<floor){
        pos.y=floor;this.contact=true;
        v.y*=-.27;v.x*=.57;v.z*=.57;spin.multiplyScalar(.34);
        if(v.y<.14){this.asleep=true;mesh.quaternion.copy(this.rest)}
      }
      if(!this.asleep){
        mesh.rotateOnWorldAxis(axis.copy(spin).normalize(),spin.length()*dt);
        if(this.contact)mesh.quaternion.slerp(this.rest,1-Math.exp(-dt*17));
      }
    }
    this.sync();
    mesh.position.y-=Math.max(0,.23-life)*1.8;
    if(life<=0)mesh.visible=false;
  }
}
