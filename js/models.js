import {group,box} from './mesh.js';
import {rifle} from './rifle.js';
import {chrome,steel,iron,dark,black,sides,fittings,finish} from './mechanics.js';
import {chassis,legs} from './chassis.js';
import {armor,armCover} from './armor.js';
import {skull} from './skull.js';

function arm(parent,kit,elbow,wrist,side,hero){
  const {hinge,rod,piston,cable}=kit;
  const shoulder=[.358*side,1.636,.006];
  const offset=(point,x,y,z)=>[point[0]+x*side,point[1]+y,point[2]+z];
  rod(parent,iron,shoulder,elbow,.046,.039);
  piston(parent,offset(shoulder,.019,-.054,.024),offset(elbow,.014,0,.03),.037);
  piston(parent,offset(shoulder,-.026,-.036,-.041),offset(elbow,-.026,.006,-.031),.021);
  cable(parent,black,.009,offset(shoulder,.022,-.011,-.065),offset(shoulder,.065,-.124,-.054),
    offset(elbow,.061,.071,-.035),elbow);
  hinge(parent,...elbow,.057);
  rod(parent,iron,elbow,wrist,.03,.021);
  for(const s of sides){
    piston(parent,offset(elbow,.036*s,0,0),offset(wrist,.021*s,0,0),.021);
  }
  const along=t=>elbow.map((v,i)=>v+(wrist[i]-v)*t);
  rod(parent,steel,along(.116),along(.453),.062,.051);
  rod(parent,chrome,along(.1),along(.16),.067);
  rod(parent,dark,along(.385),along(.418),.055);
  rod(parent,chrome,along(.441),along(.46),.055);
  if(hero){
    cable(parent,iron,.006,offset(elbow,.051,.003,.017),offset(along(.34),.066,.022,.021),
      offset(along(.72),.045,.013,.017),offset(wrist,.035,.01,0));
    for(let i=0;i<4;i++)rod(parent,dark,along(.182+i*.034),along(.194+i*.034),.062-i*.001);
  }
  hinge(parent,...wrist,.033);
  armCover(parent,kit,shoulder,elbow,wrist,side);
}

function hand(parent,kit,grip){
  const {rod,oval}=kit;
  box(parent,dark,0,0,0,.069,.112,.084,.017);
  box(parent,iron,.025,0,0,.033,.086,.093,.01);
  box(parent,steel,.039,0,0,.014,.063,.078,.006);
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.024,len=i===3?.8:1;
    const points=[[.017,.041,z],[.005,-.05,z],[0,-.093*len,z+.003],
      [grip?-.047:-.016,grip?-.095:-.122*len,z],[grip?-.072:-.043,grip?-.061:-.134*len,z]];
    for(let j=1;j<points.length;j++){
      rod(parent,j===1?iron:dark,points[j-1],points[j],j===1?.015:.012);
      oval(parent,iron,...points[j],.013,.013,.012);
    }
  }
  rod(parent,steel,[-.013,.018,.014],[-.045,-.012,.052],.015);
  rod(parent,chrome,[-.045,-.012,.052],[-.066,-.052,.051],.011);
}

export function robotModel(m,hero=false){
  const root=group(),body=group(root),kit=fittings(hero);
  body.name='body';
  skull(root,m,kit,hero);
  chassis(body,kit,hero);
  armor(body,kit,hero);
  legs(root,kit,hero,p=>finish(p,m,hero));

  // Shoulder the rifle with a closed mechanical hand, leaving the other arm free to swing.
  const weapon=hero?rifle(m,true):group();
  weapon.name=hero?'rifle':'weaponMount';weapon.scale.setScalar(.52);
  weapon.position.set(hero?-.367:-.304,hero?1.456:1.474,hero?.413:.4);
  weapon.rotation.set(hero?-.1:-.035,Math.PI-(hero?.22:-.071),-.034,'YXZ');
  const palm=group(body);
  palm.position.set(.035,-.086,.072).applyQuaternion(weapon.quaternion).add(weapon.position);
  palm.rotation.copy(weapon.rotation);palm.rotateX(Math.PI/2);
  hand(palm,kit,true);
  arm(body,kit,[-.427,1.316,.064],[palm.position.x-.018,palm.position.y-.039,palm.position.z-.042],-1,hero);
  finish(body,m,hero);
  body.add(weapon);
  const loose=group(root);loose.name='arm';
  arm(loose,kit,[.417,1.32,-.047],[.443,1,.038],1,hero);
  const fingers=group(loose,.442,.945,.052);fingers.rotation.x=-.24;
  fingers.scale.setScalar(1.13);
  hand(fingers,kit,false);
  finish(loose,m,hero);
  // Pivot around the actual shoulder instead of the model's origin.
  loose.position.set(.358,1.636,.006);
  for(const part of loose.children)part.position.copy(loose.position).negate();
  loose.rotation.x=hero?-.18:0;
  return root;
}

// Advance the walking cycle by the distance actually travelled along the floor.
// The support foot stays level. Only the returning leg folds at the knee.
export function gait(bot,dt,travel){
  const pace=dt>0?Math.min(1,travel/(1.86*dt)):0;
  const blend=1-Math.exp(-dt*17);
  bot.stride+=(pace-bot.stride)*blend;
  const pivot=Math.max(-1,Math.min(1,bot.turnRate/4.5))*(1-pace);
  bot.pivot+=(pivot-bot.pivot)*blend;
  // Even with the centre stationary, a half turn needs two short steps.
  bot.walk+=Math.hypot(travel*4.85,bot.turnRate*dt*2);
  const swing=Math.sin(bot.walk)*.345*bot.stride;
  const recovery=Math.cos(bot.walk)*(bot.stride+.91*Math.abs(bot.pivot));
  // Counter-rotate the planted boot while the other one steps around it.
  // The boots are about 21 cm from the axis and the legs are 92 cm long.
  const toe=.55*Math.sin(bot.walk)*bot.pivot;
  const sweep=.23*Math.sin(toe);
  const drop=.919*(1-Math.cos(swing)*Math.cos(sweep));
  for(const {upper,knee,foot,side} of bot.legs){
    const lift=Math.max(0,-side*recovery);
    const bend=.73*lift*lift;
    const advance=side*swing-sweep;
    upper.position.y=1.021-drop;
    upper.rotation.x=advance-.5*bend;
    upper.rotation.z=side*.23*(Math.cos(toe)-1);
    knee.rotation.x=bend;
    foot.rotation.x=-advance-.5*bend+.13*lift;
    foot.rotation.y=-side*toe;
    foot.rotation.z=-upper.rotation.z;
  }
  bot.arm.rotation.x=-swing*.75;
  bot.arm.position.y=1.636-drop;
  bot.head.position.y=1.995-drop;
  bot.body.position.y=-drop;
}
