import * as T from 'three';
import {trunk} from './chassis.js';
import {group,box,bake} from './mesh.js';
import {random} from './config.js';

const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.48,metalness:.38});
const cylinder=new T.CylinderGeometry(1,1,1,8);
const strut=new T.MeshStandardMaterial({roughness:.35,metalness:.72});
const up=new T.Vector3(0,1,0),temp=new T.Object3D();
const base=new T.Vector3(),end=new T.Vector3(),mid=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
const ink=new T.Color(0xffebce).multiplyScalar(1.43);

// The identifying mark stays with the same suit during its death animation.
export function numberSuit(root,wreck,id){
  const frame=trunk(root.getObjectByName('body'));
  const collar=group(frame,-.126,1.803,.132);
  collar.rotation.set(-.091,-.355,.05,'YXZ');
  const label=group(collar,-.015,-.041,-.002);
  const segments=[[0,.022,1],[.011,.011,0],[.011,-.011,0],[0,-.022,1],[-.011,-.011,0],[-.011,.011,0],[0,0,1]];
  const digits=['012345','12','01643','01623','5612','05623'];
  for(const [index,digit] of [0,id].entries()){
    for(const n of digits[digit]){
      const [x,y,wide]=segments[n];
      box(label,0xffffff,x+.035*index-.016,y,.024,wide?.018:.007,wide?.006:.016,.001).userData.tint=ink;
    }
  }
  const rng=random(id*736);
  for(let i=0;i<8;i++){
    box(label,i%3?0x3f454b:0xc2b39e,.047+.036*rng(),.006+.027*rng(),.024,.001,.005+.015*rng(),.001,0,0,0,.33+.17*rng());
  }
  // Collapse the local mount into one small batch. Retain the collar's transform.
  const mesh=bake(frame).children[0];
  mesh.name='serial-'+String(id).padStart(2,'0');
  mesh.material=alloy;mesh.castShadow=false;mesh.raycast=()=>{};
  const copy=frame.clone();copy.children[0].raycast=()=>{};
  wreck.getObjectByName('body').add(copy);
}

// Drive both halves of each ram from the actual joint rotation. Hoses bend as
// the gap between forearm and shoulder changes. One instanced draw per suit.
export function actuators(root){
  const hardware=new T.InstancedMesh(cylinder,strut,14);
  hardware.name='hydraulics';hardware.raycast=()=>{};
  hardware.frustumCulled=false;
  hardware.instanceMatrix.setUsage(T.DynamicDrawUsage);
  root.getObjectByName('body').add(hardware);
  const arms=['arm','gunArm'].map((name,i)=>{
    const upper=root.getObjectByName(name),joint=upper.getObjectByName(i?'gunElbow':'elbow');
    return {upper,joint,sign:i?-1:1};
  });
  const color=new T.Color();
  for(let i=0;i<14;i++)hardware.setColorAt(i,color.set([0x505966,0xbec5ce,0x939fa6,0x25292e,0x25292e,0x25292e,0x25292e][i%7]));
  let idx;
  function segment(x,y,r){
    temp.position.lerpVectors(x,y,.5);
    temp.scale.set(r,x.distanceTo(y)+.001,r);
    mid.subVectors(y,x).normalize();
    temp.quaternion.setFromUnitVectors(up,mid);
    temp.updateMatrix();hardware.setMatrixAt(idx++,temp.matrix);
  }
  function update(){
    idx=0;
    for(const {upper,joint,sign} of arms){
      base.set(sign*.039,-.208,.028).applyQuaternion(upper.quaternion).add(upper.position);
      end.set(sign*.036,-.136,.032).applyQuaternion(joint.quaternion).add(joint.position)
        .applyQuaternion(upper.quaternion).add(upper.position);
      a.copy(end).sub(base).setLength(Math.min(.132,.73*base.distanceTo(end))).add(base);
      b.copy(a).lerp(end,.09);
      segment(base,a,.014);segment(a,end,.009);segment(a,b,.016);
      a.copy(base);
      const flex=.023+.115*Math.max(0,.29-base.distanceTo(end));
      for(let j=1;j<=4;j++){
        b.lerpVectors(base,end,j/4);
        b.x+=sign*flex*Math.sin(Math.PI*j/4);
        b.z-=.061*Math.sin(Math.PI*j/4);
        segment(a,b,.0067);a.copy(b);
      }
    }
    hardware.instanceMatrix.needsUpdate=true;
  }
  update();
  return update;
}
