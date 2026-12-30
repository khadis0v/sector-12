import * as T from 'three';
import { CFG,clamp } from './config.js';
import { floorHeight,moveActor,slide } from './physics.js';
import {Recoil} from './recoil.js';
export class Player {
  crouchKey='KeyC';
  mouseScale=1;
  incoming=[];
  recoil=new Recoil();
  constructor(camera,walls){
    this.camera=camera;this.walls=walls;
    this.feet=new T.Vector3();this.velocity=new T.Vector3();this.keys=new Set();
    this.reset();
  }
  reset(){
    this.fall=null;this.killer=null;
    this.recoil.reset();
    this.release();this.velocity.set(0,0,0);this.feet.set(0,0,15);this.hp=CFG.hp;
    this.yaw=0;this.pitch=0;this.vy=0;this.grounded=true;
    this.crouch=0;this.zoom=0;this.sprint=0;this.impact=0;this.lagX=0;this.lagY=0;
    this.stride=0;this.moving=0;this.incoming.length=0;
    this.sync();
  }
  takeDamage(damage,bot,time){
    this.hp=Math.max(0,this.hp-damage);
    if(this.hp===0)this.killer=bot;
    // Remember where the shot came from, without tracking an attacker out of sight.
    const bearing=Math.atan2(bot.pos.x-this.feet.x,this.feet.z-bot.pos.z);
    const previous=this.incoming[bot.id-1];
    const initial=previous?this.damageOpacity(previous,time):0;
    this.incoming[bot.id-1]={bearing,time,initial};
  }
  damageOpacity(hit,time){
    const age=time-hit.time;
    const enter=T.MathUtils.smoothstep(age,0,.095);
    return (hit.initial+(1-hit.initial)*enter)*(1-T.MathUtils.smoothstep(age,.5,1));
  }
  release(){
    this.keys.clear();this.jumpQueued=false;this.firing=false;this.aiming=false;this.trigger=false;
    this.runBoost=0;
  }
  look(dx,dy){
    dx*=this.mouseScale;
    dy*=this.mouseScale;
    this.lagX=clamp(this.lagX+dx*.00037,-.048,.048);
    this.lagY=clamp(this.lagY+dy*.00033,-.042,.042);
    const sensitivity=CFG.sensitivity*(1-this.zoom*.59);
    this.yaw+=this.recoil.yaw.compensate(-dx*sensitivity);
    this.pitch=clamp(this.pitch+this.recoil.pitch.compensate(-dy*sensitivity),-1.525,1.525);
    this.sync();
  }
  tick(dt,reloading=false,zoomFov=28,bots=[]){
    this.recoil.tick(dt);
    const down=k=>Number(this.keys.has(k));
    const forward=down('KeyW')-down('KeyS'),side=down('KeyD')-down('KeyA');
    const low=this.keys.has(this.crouchKey);
    if(zoomFov==null){this.aiming=false;this.zoom=0}
    const aiming=this.aiming&&!reloading;
    this.crouch=clamp(this.crouch+(low?1:-1)*dt*5.7,0,1);
    this.zoom=clamp(this.zoom+(aiming?1:-1)*dt*6.6,0,1);
    // Ease only the extra speed from Shift. Direction changes and stops stay immediate.
    const running=down('ShiftLeft')||down('ShiftRight');
    if(low||aiming||(!forward&&!side))this.runBoost=0;
    else this.runBoost=clamp(this.runBoost+(running?dt/CFG.sprintRise:-dt/CFG.sprintFall),0,1);
    const speed=low?2.45:aiming?3.3:T.MathUtils.lerp(CFG.walk,CFG.sprint,this.runBoost);
    const dist=dt*speed/Math.max(1,Math.hypot(forward,side));
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    const p=this.feet,x=p.x,z=p.z;
    if(this.jumpQueued&&this.grounded){this.vy=CFG.jump;this.grounded=false}
    this.jumpQueued=false;
    moveActor(this.walls,p,CFG.radius,(side*c-forward*s)*dist,(-forward*c-side*s)*dist,bots);
    const h=floorHeight(this.walls,p,CFG.radius);
    p.y+=this.vy*dt-.5*CFG.gravity*dt*dt;
    this.vy-=CFG.gravity*dt;
    this.impact*=Math.exp(-14*dt);
    if(!this.grounded&&p.y<=h)this.impact=clamp(-this.vy/7,0,1.3);
    this.grounded=p.y<=h;
    if(this.grounded){p.y=h;this.vy=0}
    this.velocity.set((p.x-x)/dt,0,(p.z-z)/dt);
    const moved=Math.hypot(p.x-x,p.z-z);
    if(!moved)this.runBoost=0;
    const pace=this.grounded?moved/dt:0;
    const quick=T.MathUtils.smoothstep(pace,CFG.walk,CFG.sprint);
    this.sprint+=(quick-this.sprint)*(1-Math.exp(-16*dt));
    this.lagX*=Math.exp(-11*dt);this.lagY*=Math.exp(-11*dt);
    const fov=(65+this.sprint*2)*(1-this.zoom)+(zoomFov??65)*this.zoom;
    if(Math.abs(this.camera.fov-fov)>.002){this.camera.fov=fov;this.camera.updateProjectionMatrix()}
    this.stride+=moved*2.35;
    this.moving+=(pace-this.moving)*(1-Math.exp(-11*dt));
    this.sync();
  }
  startFall(deaths){
    const c=this.camera,cos=Math.cos(this.yaw),sin=Math.sin(this.yaw);
    const back=deaths%2===0,side=this.velocity.x*cos-this.velocity.z*sin;
    const sign=Math.abs(side)>.5?Math.sign(side):Math.random()<.5?-1:1;
    const floor=floorHeight(this.walls,this.feet,CFG.radius);
    const base=this.feet.clone();base.y=floor;
    const height=c.position.y-floor-.16;
    // Buckling knees slow a standing collapse. In the air, carry the jump into the fall.
    const gravity=this.grounded?5.6:9.81,vy=clamp(this.vy*.58,-2.2,3.8);
    const speed=Math.sqrt(vy*vy+2*gravity*height);
    const duration=clamp((vy+speed)/gravity,.42,1.02);
    // Preserve some momentum, but don't slide off the supporting crate.
    const reach=1-.34*this.crouch;
    const dx=floor>0?0:reach*(back?.72*sin:sign*.62*cos)+this.velocity.x*.07;
    const dz=floor>0?0:reach*(back?.72*cos:-sign*.62*sin)+this.velocity.z*.07;
    this.fall={base,dx,dz,travel:0,height,vy,duration,back,sign,landed:false,
      yaw:c.rotation.y,pitch:c.rotation.x,fov:c.fov,level:clamp(speed/4,.65,1.2)};
  }
  fallView(remaining){
    const f=this.fall,c=this.camera;
    if(!f)return;
    const elapsed=Math.max(0,CFG.respawn-remaining);
    const t=Math.min(1,elapsed/f.duration),travel=T.MathUtils.smoothstep(t,0,1);
    const step=travel-f.travel;
    if(step>0)slide(this.walls,f.base,.14,step*f.dx,step*f.dz);
    f.travel=travel;
    const after=Math.max(0,elapsed-f.duration);
    const settle=Math.sin(34*after)*Math.exp(-17*after)*f.level;
    // Accelerate into contact, then let the head follow the shoulder a little.
    const tilt=t*t*(2-t);
    c.position.copy(f.base);
    c.position.y+=.16+(1-t)*(f.height*(1+t)+f.vy*f.duration*t)-.032*settle;
    c.rotation.set(T.MathUtils.lerp(f.pitch,f.back?1.48:.06,tilt)+(f.back?.09:-.055)*settle,
      f.yaw-f.sign*(f.back?.06:.16)*travel,-f.sign*(f.back?.09:1.35)*(tilt+.085*settle),'YXZ');
    const fov=T.MathUtils.lerp(f.fov,65,T.MathUtils.smoothstep(elapsed,0,.18));
    if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix()}
    c.updateMatrixWorld();
    if(t===1&&!f.landed){f.landed=true;return f}
  }
  sync(){
    this.camera.position.copy(this.feet);this.camera.position.y+=CFG.eye-.69*this.crouch*this.crouch*(3-2*this.crouch);
    this.camera.rotation.set(clamp(this.pitch+this.recoil.pitch.value,-1.525,1.525),
      this.yaw+this.recoil.yaw.value,0,'YXZ');
    this.camera.updateMatrixWorld();
  }
}
