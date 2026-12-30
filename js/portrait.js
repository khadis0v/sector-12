import * as T from 'three';
import {group,box,cyl} from './mesh.js';
import {steel,chrome,iron,dark,black,sides} from './mechanics.js';
import {rig} from './chassis.js';

// The lowered sidearm is part of the static portrait. Its grip and the
// fingers are in the same rigid batch, with the wrist as their origin.
export function portraitGrip(hand,kit){
  const {rod,plate,hinge,screw}=kit;
  const gun=group(hand,.101,.017,.024);
  gun.rotation.set(0,-.56,-.354,'ZXY');
  box(gun,iron,0,-.205,0,.088,.421,.076,.008);
  box(gun,dark,-.023,-.214,0,.081,.353,.081,.009);
  box(gun,steel,0,-.004,0,.058,.051,.056,.005);
  box(gun,steel,-.038,-.213,.043,.018,.354,.009,.003);
  box(gun,chrome,-.048,-.21,.046,.006,.326,.003);
  box(gun,black,.019,-.204,.039,.035,.288,.007,.003);
  for(let i=0;i<5;i++)box(gun,iron,.018,-.133-i*.046,.042,.026,.008,.004);
  for(const y of [-.035,-.388]){
    box(gun,iron,.017,y,0,.098,.034,.093,.006);
    screw(gun,.037,y,.048,.009);
  }
  for(const s of sides)box(gun,steel,-.053,-.212,.033*s,.019,.386,.011,.003);
  cyl(gun,dark,0,-.453,0,.017,.091);
  cyl(gun,steel,0,-.491,0,.022,.059);
  cyl(gun,iron,0,-.517,0,.0225,.007);
  const handle=group(gun,-.097,-.128,-.038);
  box(handle,dark,0,0,0,.119,.065,.044,.01,0,0,-.085);
  plate(gun,iron,[[-.024,-.211],[-.046,-.205],[-.09,-.293],[-.08,-.32],[-.012,-.29]],-.031,.055);
  const palm=group(hand,-.006,-.03,-.023);
  palm.rotation.z=-.307;
  box(palm,dark,0,-.049,0,.052,.109,.068,.011);
  box(palm,steel,-.01,-.048,.022,.041,.086,.038,.007);
  box(palm,chrome,-.013,-.044,.041,.026,.065,.005,.002);
  hinge(palm,0,-.01,0,.022,'z');
  for(let i=0;i<4;i++){
    const x=(i-1.6)*.022;
    rod(palm,steel,[x*.41,-.059,0],[x,-.108,.005],.011,.012);
    rod(palm,iron,[x,-.108,.005],[x,-.14,.033],.012,.011);
    rod(palm,chrome,[x,-.14,.033],[x,-.112,.066],.011,.008);
  }
  rod(palm,steel,[.009,-.032,0],[.067,-.072,.026],.014);
  rod(palm,iron,[.067,-.072,.026],[.038,-.094,.06],.014);
}

// Specify the gesture in camera space, then transfer each rotation to
// its parent. All joints keep exactly the lengths of the playable rig.
export function portraitPose(root,body,head){
  const rotation=(x,y,z)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z,'ZXY'));
  body.rotation.set(.355,.437,-.05,'YXZ');
  body.position.set(0,-rig.hip,0).applyQuaternion(body.quaternion);
  body.position.y+=rig.hip;
  head.position.z+=.054;
  head.position.applyQuaternion(body.quaternion).add(body.position);
  head.rotation.set(.17,.396,-.171,'ZXY');
  function arm(armed,u,l,h){
    const upper=root.getObjectByName(armed?'gunArm':'arm');
    const lower=root.getObjectByName(armed?'gunElbow':'elbow');
    const wrist=root.getObjectByName(armed?'gunHand':'fist');
    upper.quaternion.copy(body.quaternion).invert().multiply(u);
    lower.quaternion.copy(u).invert().multiply(l);
    wrist.quaternion.copy(l).invert().multiply(h);
  }
  arm(true,rotation(.124,.31,-.56),rotation(-.695,.55,-.324),rotation(-.058,.06,.021));
  arm(false,rotation(.273,.17,.095),rotation(-.636,.34,.25),rotation(-.136,-.664,.055));
  root.getObjectByName('knuckles').rotation.z=-.131;
  root.getObjectByName('tips').rotation.z=-.23;
  for(const s of sides){
    const thigh=root.getObjectByName(s<0?'left':'right');
    thigh.position.set(s*rig.base,rig.hip,0).applyQuaternion(body.quaternion).add(body.position);
    thigh.rotation.set(s<0?-.684:.034,.366,s<0?-.092:-.058,'YXZ');
    thigh.getObjectByName('knee').rotation.x=s<0?.839:.305;
  }
}
