import * as T from 'three';
import {clamp} from './config.js';
import {posePunch} from './melee.js';
import {rig} from './chassis.js';
import {poseWeapon} from './models.js';
import {hurtPose} from './damage.js';

const tau=2*Math.PI;
const thigh=Math.hypot(rig.upper,.023),shin=Math.hypot(rig.lower,.021);
const thighRest=-Math.atan2(.023,rig.upper),shinRest=Math.atan2(.021,rig.lower);
const acos=x=>Math.acos(clamp(x,-1,1));
const ease=t=>t*t*(3-2*t);
const normal=new T.Quaternion(),footRotation=new T.Euler(0,0,0,'YXZ');

export function resetMotion(bot){
  bot.gunArm??=bot.root.getObjectByName('gunArm');
  bot.gunElbow??=bot.root.getObjectByName('gunElbow');
  bot.gunHand??=bot.root.getObjectByName('gunHand');
  bot.tips??=bot.root.getObjectByName('tips');
  bot.motion={raise:0,phase:(bot.id*.38197)%1,clock:bot.id*1.72,yaw:bot.root.rotation.y,
    forward:0,side:0,pace:0,rush:0,turn:0,flinch:0,duckTime:0,pose:{}};
  bot.duck=bot.vx=bot.vz=bot.torsoYaw=0;
  for(const leg of bot.legs){
    leg.x=leg.side*rig.stance;leg.z=leg.yaw=0;
    // The IK solver includes the original outward angle of the hips.
    leg.knee.parent.rotation.z=0;
    leg.upper.rotation.order='YZX';
  }
  bot.body.rotation.order=bot.head.rotation.order=bot.arm.rotation.order='YXZ';
  gait(bot,0);
}

// A planted boot cancels the translation and rotation of the chassis. Only
// the returning boot swings forward, with the toe trailing the heel.
function stepFoot(leg,m,dx,dz,turn,advance,dt,duck){
  const phase=(m.phase+(leg.side>0?.5:0)+1-(.5-m.stance)*.5)%1;
  const swing=clamp((phase-m.stance)/(1-m.stance),0,1);
  const c=Math.cos(turn),s=Math.sin(turn),x=leg.x,z=leg.z;
  leg.x=x*c-z*s-dx;
  leg.z=z*c+x*s-dz;
  leg.yaw-=turn;
  const home=leg.side*(rig.stance+.12*duck+.072*Math.abs(m.side));
  const reach=m.stride*m.stance*.5;
  const lift=Math.sin(swing*Math.PI)**2*m.pace;
  // Ease toward the predicted landing point without losing a step on a
  // sharp direction change. Settle both feet when the guard brakes.
  const blend=swing?clamp(advance/(1-m.stance)*6*swing/(1+swing-2*swing*swing),0,1):0;
  // On a change of direction, keep the supporting foot fixed until
  // lift-off. Ease into the idle stance only after coming to rest.
  const settle=lift>.002||m.pace<.14?1-Math.exp(-dt*15*(1-m.pace)):0;
  const move=blend+settle*(1-blend);
  leg.x+=((home+reach*m.side)-leg.x)*move;
  leg.z+=((reach*m.forward-.12*m.turn*leg.side)-leg.z)*move;
  leg.yaw+=(m.turn*.34-leg.yaw)*move;
  // During a strafe the torso travels almost over the inside boot before
  // lift-off. A wide minimum stance would drag that planted boot sideways.
  if(lift>.002){
    const adjust=ease(Math.min(1,lift*8));
    leg.x+=(leg.side*clamp(leg.x*leg.side,.018,.495)-leg.x)*adjust;
    leg.z+=(clamp(leg.z,-.42,.42)-leg.z)*adjust;
  }
  leg.yaw=clamp(leg.yaw,-.45,.45);
  leg.toe=lift*(.29-.58*swing);
  leg.height=.104+lift*(.104+.057*Math.abs(m.forward));
}

// Solve the two rigid links in a plane that fans outward at the knee.
// Compensate for the small forward offset of the model's knee pin.
function solveLeg(leg,pose,duck){
  const {upper,knee,foot,side}=leg;
  upper.position.set(pose.x+side*rig.base,pose.y,pose.z);
  const yaw=side*(.06+.474*duck)+leg.yaw*.45;
  const dx=leg.x-upper.position.x,dz=leg.z-upper.position.z;
  const x=dx*Math.cos(yaw)-dz*Math.sin(yaw),z=dz*Math.cos(yaw)+dx*Math.sin(yaw);
  const h=pose.y-leg.height,down=Math.hypot(x,h);
  const length=Math.hypot(down,z);
  const bend=acos((thigh*thigh+shin*shin-length*length)/(2*thigh*shin));
  const angle=acos((thigh*thigh+length*length-shin*shin)/(2*thigh*length));
  upper.rotation.set(Math.atan2(-z,down)-angle-thighRest,yaw,Math.atan2(x,h),'YZX');
  knee.rotation.x=Math.PI-bend-shinRest+thighRest;
  normal.multiplyQuaternions(upper.quaternion,knee.quaternion).invert();
  foot.quaternion.setFromEuler(footRotation.set(leg.toe,leg.yaw+side*(.065+.21*duck),0,'YXZ')).premultiply(normal);
}

export function gait(bot,dt,dx=0,dz=0){
  const m=bot.motion,pose=m.pose;
  const yaw=bot.root.rotation.y,turn=clamp(yaw-m.yaw,-6.4*dt,6.4*dt);
  const right=dx*Math.cos(yaw)-dz*Math.sin(yaw),ahead=dz*Math.cos(yaw)+dx*Math.sin(yaw);
  const distance=Math.hypot(dx,dz),speed=dt?distance/dt:0,pace=Math.min(1,speed/1.55);
  const blend=1-Math.exp(-dt*16);
  m.yaw=yaw;m.clock+=dt;
  m.forward+=((distance?pace*ahead/distance:0)-m.forward)*blend;
  m.side+=((distance?pace*right/distance:0)-m.side)*blend;
  m.turn+=(clamp(bot.turnRate/5,-1,1)-m.turn)*blend;
  m.pace+=(Math.max(pace,Math.abs(m.turn))-m.pace)*blend;
  m.rush+=(clamp((speed-1.55)/1.4,0,1)-m.rush)*blend;
  m.flinch+=((bot.flash>0?1:0)-m.flinch)*(1-Math.exp(-dt*(bot.flash>0?28:12)));
  // Lengthen the stride when rushing instead of just speeding up the
  // same walk. On a sidestep spend less of the cycle on the inside boot.
  m.stride=1.3+.46*m.rush-.48*Math.abs(m.side);
  m.stance=.5-.08*m.rush-.11*Math.abs(m.side);
  const advance=Math.hypot(distance/m.stride,turn*.31);
  m.phase=(m.phase+advance)%1;
  const target=bot.plan?.kind==='cover'&&bot.melee==null?bot.plan.lower||0:0;
  if(target)m.deep=bot.plan.deep;
  m.duckTime+=clamp(target-m.duckTime,-dt/.37,dt/.42);
  const duck=bot.duck=ease(m.duckTime);
  const fold=m.deep?duck:0;
  const wave=m.phase*tau,shift=Math.sin(wave)*m.pace,passing=Math.cos(wave)*m.pace;
  const breathe=Math.sin(m.clock*2.9)*(1-m.pace)*(1-duck);
  const ready=bot.tracking||bot.warning||bot.kick||duck>.04;
  const targetRaise=ready?1:(bot.alert||bot.memory>2 ? .55 : 0);
  m.raise+=clamp(targetRaise-m.raise,-dt/.46,dt/.19);
  const raise=ease(m.raise);
  const lean=(1-raise)*(1-duck)*(.09+.014*breathe);
  pose.x=-.034*shift+.012*m.side;
  pose.y=rig.hip-.01-.032*m.pace-.045*passing*passing+.004*breathe-.667*duck-.064*fold;
  pose.z=-.481*duck-.024*m.forward;
  pose.pitch=lean+.086*m.forward+.012*breathe+.909*duck+.146*fold-.076*m.flinch-.018*bot.kick;
  pose.roll=.045*shift-.07*m.side-.036*m.turn;
  pose.yaw=bot.torsoYaw+.055*passing*m.forward*(bot.warning||bot.kick ? .2 : 1);
  pose.armX=.182-lean-.29*passing*m.forward*(1-duck)+.012*breathe-1.10*duck-.15*fold;
  pose.armY=-.045*Math.abs(m.side);
  pose.armZ=.143+.09*Math.abs(m.side)+.24*duck;
  pose.elbow=-.277-.14*m.pace+.12*shift-1.20*duck-.12*fold;
  pose.wrist=.03*shift;pose.tuck=0;pose.grip=.095+.028*breathe+.08*m.pace+.34*duck;
  if(bot.melee!=null)posePunch(bot,pose);
  hurtPose(bot,pose,wave);
  for(const leg of bot.legs){
    stepFoot(leg,m,right,ahead,turn,advance,dt,duck);
    const x=leg.x-pose.x-leg.side*rig.base,z=leg.z-pose.z;
    // Lower the hips at heel strike instead of stretching a leg off the floor.
    const maxHeight=Math.sqrt(Math.max(0,(thigh+shin-.001)**2-x*x-z*z));
    pose.y=Math.min(pose.y,leg.height+maxHeight);
  }
  for(const leg of bot.legs)solveLeg(leg,pose,duck);
  const {body,head,arm,elbow,fist,gun}=bot;
  body.rotation.set(pose.pitch,pose.yaw,pose.roll,'YXZ');
  body.position.set(0,-rig.hip,0).applyQuaternion(body.quaternion);
  body.position.x+=pose.x;body.position.y+=pose.y;body.position.z+=pose.z;
  head.position.set(0,rig.head,rig.neck).applyQuaternion(body.quaternion).add(body.position);
  head.rotation.x=.108*(1-raise)-.06*duck-.07*m.flinch+.009*Math.sin(m.clock*2.9-.5)+.07*pose.pitch;
  head.rotation.z=pose.roll*.24-(.142+.029*Math.sin(m.clock*1.6))*(1-raise);
  arm.rotation.set(pose.armX,pose.armY,pose.armZ,'YXZ');
  elbow.rotation.x=pose.elbow;fist.rotation.x=pose.wrist;
  fist.rotation.y=-.96+.66*pose.grip;
  bot.knuckles.rotation.z=-pose.grip;
  bot.tips.rotation.z=-1.05*pose.grip;
  const reload=bot.reload>0?Math.sin(Math.PI*bot.reload/bot.weapon.reload):0;
  const disabled=Math.min(1,Math.max(bot.stun,bot.jam,bot.blind)*5);
  poseWeapon(bot.gunArm,bot.gunElbow,bot.gunHand,raise*(1-disabled),.2*passing*m.forward,duck);
  bot.gunElbow.rotateX(-.6*reload);
  bot.gunHand.rotateZ(.78*reload+.029*bot.fault*Math.sin(m.clock*19));
  bot.head.rotation.x+=.29*disabled+.21*reload;
  // Tuck the barrel across the chest while folding down behind a box.
  bot.gunHand.rotateY(.98*duck+.26*fold+pose.tuck);
  bot.gunHand.rotateX(-.24*duck);
  gun.rotation.x=bot.kick*.095;
  gun.position.z=(bot.weapon.sample==='compact'?.24:0)+bot.kick*.061;
  bot.source.set(bot.pos.x,1.61+(pose.y-rig.hip+.01)-.107*duck+.017*fold,bot.pos.z);
}
