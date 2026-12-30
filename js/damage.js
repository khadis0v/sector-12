import {CircleGeometry,Mesh,MeshBasicMaterial,Vector3} from 'three';
import {rig} from './chassis.js';
import {clamp} from './config.js';

const local=new Vector3(),forward=new Vector3(0,0,1);
const scorch=new CircleGeometry(.034,9);
const soot=new MeshBasicMaterial({color:0x100d0b,polygonOffset:true,polygonOffsetFactor:-2});

// Classify the actual animated link, even when the shooter is looking down
// at a crouched robot or the weapon arm is in front of the chest.
export function locate(bot,hit,direction){
  let link=hit.object.parent;
  while(link.parent!==bot.root&&link.parent!==bot.body&&link!==bot.root)link=link.parent;
  const normal=hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
  const zone={bot,normal,part:hit.object,dist:hit.distance,head:link===bot.head,side:0,multiplier:1};
  if(zone.head)zone.region='head';
  else if(link===bot.left||link===bot.right){
    zone.side=link===bot.left?-1:1;
    zone.region='leg';
    const knee=bot.legs[zone.side>0?1:0].knee;
    if(local.setFromMatrixPosition(knee.matrixWorld).distanceToSquared(hit.point)<.012)zone.multiplier=1.35;
    else zone.multiplier=.81;
  }else if(link===bot.arm||link===bot.gunArm){
    zone.side=link===bot.arm?1:-1;
    const hinge=local.setFromMatrixPosition(link.matrixWorld).distanceToSquared(hit.point)<.021;
    zone.region=hinge?'shoulder':zone.side<0?'weapon':'claw';
    zone.multiplier=hinge?1.24:.8;
  }else{
    bot.body.worldToLocal(local.copy(hit.point));
    zone.side=Math.sign(local.x);
    const rear=direction.x*Math.sin(bot.root.rotation.y)+direction.z*Math.cos(bot.root.rotation.y)>.48;
    // The pivot housing is welded to the torso, separate from the swinging arm.
    const hub=Math.abs(local.x)-rig.shoulder;
    if(Math.abs(local.x)>.153&&hub*hub+(local.y-rig.height)**2+local.z**2<.015){
      zone.region='shoulder';zone.multiplier=1.24;
    }else if(rear&&local.y>rig.hip&&local.y<rig.height&&Math.abs(local.x)<.115){
      zone.region='spine';zone.multiplier=1.65;
    }else if(!rear&&local.y>1.68&&local.y<1.88&&Math.abs(local.x)>.056){
      zone.region='plate';zone.multiplier=bot.cracked?1.25:.78;
    }else zone.region='body';
  }
  return zone;
}

export function resetDamage(b){
  b.limp=b.jam=b.stagger=b.fault=b.blind=b.stun=b.twist=b.suppressed=b.clawFault=0;
  b.cracked=false;b.leak=null;b.leakTime=0;b.dents??=[];
  for(const dent of b.dents)dent.removeFromParent();
  b.dentCount=0;
}

function mark(b,hit){
  const n=b.dentCount++%3;
  const dent=b.dents[n]??=new Mesh(scorch,soot);
  dent.raycast=()=>{};
  hit.part.add(dent);
  hit.part.worldToLocal(dent.position.copy(hit.point).addScaledVector(hit.normal,.003));
  local.copy(hit.normal).transformDirection(hit.part.matrixWorld.clone().invert());
  dent.quaternion.setFromUnitVectors(forward,local);
  dent.scale.setScalar(hit.region==='plate'?1.5:.83);
  b.leak=dent;b.leakTime=0;
}
export function wound(b,hit,fx){
  const side=hit.side||1;
  b.twist=side*(hit.region==='shoulder'?.37:.2);
  b.stagger=hit.region==='spine'?.49:.19;
  switch(hit.region){
    case 'leg':b.limp=side;break;
    case 'shoulder':b.fault=2.6;b.locked=false;break;
    case 'weapon':b.jam=.89;break;
    case 'claw':b.clawFault=1.14;b.melee=null;break;
    case 'plate':
      if(!b.cracked)fx.fragment(hit.point,hit.normal);
      b.cracked=true;
      break;
    case 'spine':b.jam=.64;break;
    case 'head':b.blind=.47;break;
  }
  mark(b,hit);
}

export function tickDamage(b,dt,fx){
  b.twist*=Math.exp(-dt*9);
  b.jam=Math.max(0,b.jam-dt);
  b.clawFault=Math.max(0,b.clawFault-dt);
  b.stagger=Math.max(0,b.stagger-dt);
  b.fault=Math.max(0,b.fault-dt);
  b.stun=Math.max(0,b.stun-dt);
  b.blind=Math.max(0,b.blind-dt);
  b.suppressed=Math.max(0,b.suppressed-dt);
  if(b.leak&&(b.leakTime-=dt)<=0){
    b.leakTime=.19+Math.random()*.23;
    fx.leak(b.leak.getWorldPosition(local),b.hp<1.6);
  }
}

// A disabling hit changes the pose as well as aim and movement. Keep the
// feet planted using the normal two-link IK after lowering the pelvis.
export function hurtPose(b,pose,wave){
  const limp=b.limp,drop=limp?.5+.5*limp*Math.cos(wave):0;
  const stagger=clamp(b.stagger*6,0,1),stun=clamp(b.stun*5,0,1);
  pose.x+=.048*limp*drop;
  pose.y-=.088*drop+.057*stagger+.224*stun;
  pose.yaw+=b.twist;
  pose.roll+=.095*limp*drop+.34*b.twist;
  pose.pitch+=.26*stun+.12*b.suppressed-.1*stagger;
  pose.armX+=.52*clamp(b.clawFault*6,0,1);
  if(b.reload>0){
    const reach=Math.sin(Math.PI*b.reload/b.weapon.reload);
    pose.armX-=.89*reach;pose.armY-=.88*reach;
    pose.elbow-=.88*reach;pose.grip+=.47*reach;
  }
}
