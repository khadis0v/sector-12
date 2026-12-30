import {group,box,cyl} from './mesh.js';
import {portraitPose,portraitGrip} from './portrait.js';
import {chrome,steel,iron,dark,black,sides,fittings,finish,halfPi} from './mechanics.js';
import {chassis,legs,rig,trunk} from './chassis.js';
import {armor} from './armor.js';
import {skull} from './skull.js';

const alloy=0xd6d2cc,plateSteel=0x9ca6b2;

function armLinks(upper,lower,kit,s,hero){
  const {rod,hinge,plate,piston,cable,screw}=kit;
  const a=.425,b=.417;
  rod(upper,iron,[0,-.038,0],[0,-a,0],.025,.018);
  piston(upper,[s*.016,-.05,-.015],[s*.008,-a+.028,-.021],.019);
  cable(upper,dark,.009,[-s*.022,-.025,0],[-s*.036,-.159,-.012],
    [-s*.024,-.345,-.01],[0,-a,0]);
  for(const k of sides){
    const channel=group(upper,.023*k,-.05,0);
    channel.rotation.y=k*halfPi;
    plate(channel,k===s?alloy:steel,[[-.033,.013],[.028,.01],[.039,-.05],[.02,-.149],
      [.015,-.301],[-.016,-.298],[-.024,-.125]],-.012,.019,.004);
    plate(channel,iron,[[-.02,-.011],[.018,-.003],[.022,-.041],[.004,-.14],
      [-.011,-.107]],.005,.006,.003);
    screw(channel,0,-.022,.013,.005);
  }
  rod(upper,chrome,[0,-.112,.021],[0,-.392,.023],.012);
  plate(upper,plateSteel,[[-.031,-.052],[.028,-.051],[.023,-.163],[0,-.198],
    [-.024,-.134]],.014,.02,.004);
  hinge(lower,0,0,0,.043);
  rod(lower,iron,[0,-.017,0],[0,-b,0],.024,.018);
  for(const k of sides){
    piston(lower,[k*.028,-.057,0],[k*.014,-b+.018,.01],.015);
    rod(lower,alloy,[k*.021,-.207,.024],[k*.015,-b+.011,.019],.008);
  }
  // Ribbed struts rather than a solid slab over the elbow and forearm.
  for(const [y,r,d] of [[-.092,.046,.048],[-.299,.038,.041],[-a+.061,.04,.034]]){
    cyl(upper,steel,0,y,0,r,d,0,0,0,8);
    cyl(upper,chrome,0,y+d/2,0,r+.001,.005,0,0,0,8);
  }
  for(const [y,r,d] of [[-.071,.043,.033],[-b+.064,.039,.037]]){
    cyl(lower,steel,0,y,0,r,d,0,0,0,10);
    cyl(lower,chrome,0,y+d/2,0,r+.001,.006,0,0,0,10);
    cyl(lower,iron,0,y-d/2,0,r*.91,.013);
  }
  const cover=group(lower,0,-.074,.022);
  cover.rotation.y=s*.38;
  plate(cover,plateSteel,[[-.024,.012],[.019,.008],[.029,-.033],[.012,-.267],
    [-.013,-.27],[-.033,-.041]],-.021,.032,.004);
  plate(cover,iron,[[-.009,-.018],[.012,-.016],[.006,-.217],
    [-.004,-.234],[-.013,-.063]],.011,.005,.002);
  screw(cover,0,-.035,.018,.005);
  screw(cover,0,-.24,.018,.004);
  if(hero)cable(lower,black,.007,[0,0,-.022],[s*.021,-.142,-.024],[s*.014,-.27,-.021],[0,-b,0]);
  hinge(lower,0,-b,0,.031);
}

const palmLength=.154,fingerLength=.15;
function claw(palm,knuckles,tips,kit){
  const {plate,rod,screw}=kit;
  const mount=group(palm,.012,-.081,0);
  mount.rotation.y=1.09;
  plate(mount,plateSteel,[[-.024,.053],[.023,.053],[.041,-.052],
    [.025,-.065],[-.033,-.06]],-.03,.026,.004);
  screw(mount,0,.033,.001,.005);
  // Phalanges have dark pins, brighter bearing races and a separate wear strip.
  const finger=(part,a,b,r)=>{
    rod(part,iron,a,b,r,r*.79,8);
    const point=t=>a.map((v,i)=>v+(b[i]-v)*t);
    rod(part,steel,point(.14),point(.84),r*1.04,r*.969,7);
    rod(part,chrome,point(.11),point(.18),r*1.055,r*1.055,8);
    cyl(part,dark,...a,r*1.14,r*1.91,halfPi);
    cyl(part,chrome,a[0],a[1],a[2]+r,r*.68,r*.26,halfPi);
  };
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.032,fan=z*1.61,len=[.171,.24,.214,.151][i];
    finger(palm,[0,-.021,.39*z],[0,-palmLength,z],.014);
    finger(knuckles,[0,0,z],[.011,-fingerLength,fan],.013);
    const bend=[-.027,-len*.59,fan*1.15];
    finger(tips,[0,0,fan],bend,.012);
    rod(tips,steel,bend,[-.081,-len,fan*1.22],.011,.0075,7);
    cyl(tips,iron,...bend,.012,.021,halfPi);
  }
  finger(palm,[-.011,-.042,.016],[-.064,-.114,.061],.017);
  finger(palm,[-.064,-.114,.061],[-.094,-.196,.086],.014);
  finger(palm,[-.094,-.196,.086],[-.113,-.257,.082],.012);
  rod(palm,steel,[-.113,-.257,.082],[-.117,-.31,.064],.011,.006,7);
}

function triggerHand(hand,kit){
  const {rod}=kit;
  box(hand,iron,-.035,-.002,.042,.044,.086,.093,.011);
  box(hand,alloy,-.057,0,.041,.013,.067,.067,.004);
  for(let i=0;i<4;i++){
    const y=.035-i*.023;
    const path=[[-.034,y,.041],[-.026,y,.098],[.019,y,.111],[.038,y,.092],[.038,y,.064]];
    for(let k=1;k<path.length;k++)rod(hand,k%2?steel:chrome,path[k-1],path[k],.0125);
  }
  rod(hand,iron,[0,0,0],[.039,.021,.022],.015);
  rod(hand,chrome,[.039,.021,.022],[.044,.032,.074],.012);
}

// Both the poster and the live guard have the same skeleton. Aiming lifts
// the gun and the hand together, and keeps the stock clear of the elbow.
export function poseWeapon(upper,lower,hand,raise,swing=0,duck=0){
  const low=1-raise;
  upper.rotation.set(.12+low*(-.12+swing)-.655*duck,0,-.149-.066*low,'ZXY');
  lower.rotation.x=-1.795+low*1.54-.09*duck;
  hand.quaternion.multiplyQuaternions(upper.quaternion,lower.quaternion).invert();
  hand.rotateY(.067-.16*low);
  hand.rotateZ(-.036-.12*low);
  hand.rotateX(-.025+1.228*low+.5*swing*low);
  hand.rotateZ(1.18*low);
}

export function robotModel(m,hero=false){
  const root=group(),body=group(root),kit=fittings(hero);
  if(!hero){
    // This frame material is shared by the five guards and their wrecks.
    m.frame.color.set(0x939294);m.frame.roughness=1.24;m.frame.metalness=.81;
    m.frame.envMapIntensity=.64;
  }
  body.name='body';
  skull(root,m,kit,hero);
  // A satin oxide layer softens specular peaks on the side plates.
  // Keep the original warehouse light grid and the independent visor.
  const lighting=m.frame.onBeforeCompile.bind(m.frame);
  m.frame.onBeforeCompile=shader=>{
    lighting(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight*=.94/(1.+.84*peak);
      outgoingLight+=diffuseColor.rgb*vec3(.17,.145,.12);
      #include <opaque_fragment>`);
  };
  m.frame.customProgramCacheKey=()=>hero?'satin-portrait':'satin-warehouse';
  const head=root.getObjectByName('head');
  head.position.set(0,rig.head,rig.neck);
  head.scale.set(.734,.747,.712);
  const frame=trunk(body);
  chassis(frame,kit,hero);
  armor(frame,kit,hero);
  finish(body,m,hero);
  legs(root,kit,hero,p=>finish(p,m,hero));

  for(const s of sides){
    const armed=s<0;
    const upper=group(body,s*rig.shoulder,rig.height,0),lower=group(),hand=group();
    upper.name=armed?'gunArm':'arm';
    lower.name=armed?'gunElbow':'elbow';lower.position.y=-rig.bicep;
    hand.name=armed?'gunHand':'fist';hand.position.y=-rig.forearm;
    const humerus=group(upper),radius=group(lower);
    humerus.scale.set(.84,rig.bicep/.425,.84);
    radius.scale.set(.84,rig.forearm/.417,.84);
    armLinks(humerus,radius,kit,s,hero);
    finish(upper,m,hero);finish(lower,m,hero);
    upper.add(lower);lower.add(hand);
    hand.scale.setScalar(armed?.878:.82);
    if(armed){
      if(hero)portraitGrip(hand,kit);
      else triggerHand(hand,kit);
      finish(hand,m,hero);
      const mount=group(hand,0,.088,.092);
      mount.name='weaponMount';mount.scale.setScalar(.52);mount.rotation.y=Math.PI;
      if(!hero)poseWeapon(upper,lower,hand,0);
    }else{
      const joints=group(),tips=group();
      claw(hand,joints,tips,kit);
      finish(hand,m,hero);finish(joints,m,hero);
      // Short tapered tips would vanish when the coarser mesh drops small pins.
      finish(tips,m,true);
      joints.name='knuckles';joints.position.y=-palmLength;
      tips.name='tips';tips.position.set(.011,-fingerLength,0);
      hand.add(joints);joints.add(tips);
      upper.rotation.z=.255;upper.rotation.x=-.174;
      lower.rotation.x=-.61;hand.rotation.y=-1.20;
      joints.rotation.z=-.12;tips.rotation.z=-.08;
    }
  }
  if(hero)portraitPose(root,body,head);
  return root;
}
