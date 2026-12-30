import * as T from 'three';
import {group,box,bake,solid,link} from './mesh.js';
import {paint} from './materials.js';
import {random} from './config.js';

const V=T.Vector3,forward=new V(0,0,1),across=new V(1,0,0),up=new V(0,1,0);
const smooth=T.MathUtils.smoothstep;
export const hide=0x181d21,leather=0x282e32,cloth=0x353c3e,seam=0x979e99,
  reinforcement=0x101419,edge=0x555d5d,webbing=0x344044,sleeve=0x343d43;

// Each ring is [x,y,z,half width,half depth]. The two radii let the glove
// flatten against a handle and broaden over the knuckles and the heel.
export function loft(root,color,rings,guide=up,sides=12,folds=0){
  const points=rings.map(r=>new V(...r));
  const vertices=[],faces=[],axis=new V(),u=new V(),v=new V(),p=new V();
  for(let i=0;i<points.length;i++){
    axis.subVectors(points[Math.min(i+1,points.length-1)],points[Math.max(0,i-1)]).normalize();
    v.crossVectors(axis,guide).normalize();u.crossVectors(v,axis);
    const [,,,a,b=a]=rings[i];
    for(let j=0;j<sides;j++){
      const t=2*Math.PI*j/sides;
      const f=1+folds*(.55*Math.cos(4*t+i*.83)+.39*Math.sin(7*t-i*.4));
      p.copy(points[i]).addScaledVector(u,a*f*Math.cos(t)).addScaledVector(v,b*f*Math.sin(t));
      vertices.push(p.x,p.y,p.z);
      if(i){
        const k=(i-1)*sides+j,l=(i-1)*sides+(j+1)%sides;
        faces.push(k,l,k+sides,l,l+sides,k+sides);
      }
    }
  }
  const last=(rings.length-1)*sides;
  for(let j=1;j<sides-1;j++)faces.push(0,j+1,j,last,last+j,last+j+1);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setIndex(faces);geo.computeVertexNormals();
  geo.setAttribute('uv',new T.BufferAttribute(new Float32Array(points.length*sides*2),2));
  const piece=new T.Mesh(geo,solid);
  piece.userData.tint=color;root.add(piece);
}

let textile;
export function fabric(){
  if(textile)return textile;
  const rng=random(1533);
  const map=paint(256,256,(c,w,h)=>{
    const pixels=c.createImageData(w,h),weave=[133,164,179,156,182,239,231,173,201,255,248,207,166,224,217,178];
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const i=4*(y*w+x);
      const thread=((x+2*(y>>2))%4)*4+y%4;
      const ripstop=x%35<2||y%35<2;
      const shade=weave[thread]+(rng()-.5)*61+(ripstop?43:0)+10*Math.sin(x*.52+y*.32);
      pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=shade;
      pixels.data[i+3]=255;
    }
    c.putImageData(pixels,0,0);
  });
  textile=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0026,roughness:.835,vertexColors:true});
  // Leather and knuckle guards catch smaller, tighter highlights than the cloth.
  textile.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`
      #include <roughnessmap_fragment>
      float guard=1.-smoothstep(.012,.036,vColor.r);
      float grain=texture2D(map,vMapUv).g;
      roughnessFactor=mix(.88,.52,guard)+.073*(grain-.55);
    `);
  };
  return textile;
}

// One render batch for each hand and sleeve. Tight grain on the leather
// and pads, coarse weave on the back of the hand and nylon webbing.
const grain=new Map([[cloth,3.2],[webbing,3.8],[sleeve,2.85],[hide,11],[reinforcement,14]]
  .map(([tint,density])=>[Math.fround(new T.Color(tint).r),density]));
export function sew(root,material=fabric()){
  bake(root);
  const mesh=root.children[0];
  const {position:p,normal:n,uv,color}=mesh.geometry.attributes;
  for(let i=0;i<p.count;i+=3){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
    const scale=material===textile?(grain.get(color.getX(i))??7):3.35;
    for(let j=i;j<i+3;j++){
      const a=z>Math.max(x,y)?p.getX(j):p.getZ(j);
      const b=y>Math.max(x,z)?p.getX(j):p.getY(j);
      uv.setXY(j,a*scale,b*scale);
    }
  }
  mesh.material=material;
  return root;
}

// Each pad has a soft welt, a moulded shell and two ventilation holes.
// In the local frame the outside of the glove faces +Z.
export function pad(parent,x,y,z,width,height,rx=0,ry=0,rz=0){
  const patch=group(parent,x,y,z);
  patch.rotation.set(rx,ry,rz);
  const w=width*.5,h=height*.5;
  loft(patch,reinforcement,[[0,0,-.013,w*.87,h*.87],[0,0,.001,w,h],
    [0,0,.006,w*.94,h*.94]],across,16);
  loft(patch,hide,[[0,0,.005,w*.92,h*.91],[0,0,.012,w*.8,h*.77],
    [0,0,.015,w*.58,h*.59],[0,0,.016,w*.3,h*.26]],across,16);
  for(const s of [-1,1]){
    box(patch,reinforcement,s*width*.14,height*.08,.016,.004,.007,.002,.001);
    box(patch,leather,0,s*h*.63,.012,width*.38,.002,.003,.001,-s*.55);
  }
}

// Shared segmented wrist strap, built about the sleeve's Z axis.
export function strap(parent,r,z){
  const band=group(parent,0,0,z);
  for(let i=0;i<24;i++){
    const piece=group(band);
    piece.rotation.z=i*Math.PI/12;
    box(piece,reinforcement,0,r,0,r*.26,.012,.06,.003);
    box(piece,i%4?webbing:edge,0,r+.007,0,r*.21,.008,.046,.003);
    box(piece,hide,0,r+.011,.017,r*.18,.002,.003);
  }
  const tab=group(band);
  tab.rotation.z=.27;
  box(tab,reinforcement,0,r+.012,0,.082,.016,.062,.007);
  box(tab,edge,0,r+.019,0,.068,.011,.049,.004);
  box(tab,hide,0,r+.023,0,.058,.008,.039,.004);
  for(let i=-1;i<=1;i++)box(tab,0xb49256,i*.014,r+.028,0,.006,.003,.018,.001,0,-.35);
}

// Open the supporting hand at two knuckles per finger. The reinforcement
// pads follow the same joints as the fabric, including during a reload.
function hinge(x,z,angle){
  return new T.Matrix4().makeTranslation(x,0,z)
    .multiply(new T.Matrix4().makeRotationY(angle))
    .multiply(new T.Matrix4().makeTranslation(-x,0,-z));
}
function glove(mat,trigger,open=false){
  const root=group();
  // The outside of a right hand faces +X. Mirror this geometry for the left.
  loft(root,leather,[
    [.084,.006,-.077,.057,.014],[.086,.004,-.055,.099,.034],
    [.092,0,-.013,.111,.038],[.092,-.002,.049,.112,.04],
    [.071,-.011,.088,.106,.064],[.045,-.019,.115,.093,.081],
    [.039,-.026,.155,.078,.073],[.043,-.032,.176,.062,.047]
  ],up,20);
  // Individually tapered fingers. The index of the firing hand passes
  // through the bow instead of joining the three fingers below it.
  for(let i=0;i<4;i++){
    const y=[.078,.026,-.025,-.072][i],r=[.027,.029,.028,.025][i];
    const z=i===3?.011:0;
    const curl=trigger&&i===0;
    const finger=curl?[
      [.09,y,-.008,r],[.09,y+.02,-.064,r],[.079,y+.041,-.107,r*.94],
      [.059,y+.05,-.135,r],[.039,y+.052,-.144,r*.95],[.007,y+.052,-.143,r*.87],
      [-.011,y+.05,-.135,r*.77],[-.018,y+.049,-.129,r*.32]
    ]:[
      [.092,y,.004,r*1.1],[.087,y,-.04+z,r*1.09],[.079,y,-.067+z,r*.93],
      [.06,y-.002,-.089+z*.48,r],[.035,y-.003,-.095,r*.92],[.01,y,-.095,r*.94],
      [-.014,y,-.093,r*.86],[-.048,y+.001,-.089,r*.96],
      [-.071,y+.003,-.073,r],[-.08,y+.004,-.05,r*.95],
      [-.08,y+.003,-.027,r*.99],[-.078,y+.002,.005-i*.005,r],
      [-.074,y-.003,.052-i*.012,r*.95],[-.067,y-.005,.066-i*.012,r*.7],
      [-.066,y-.005,.071-i*.012,r*.35]
    ];
    const tips=group(root);
    if(open){
      const base=hinge(.06,-.089,-.87+i*.065);
      const tip=base.clone().multiply(hinge(-.071,-.073,-1.02));
      for(let j=4;j<finger.length;j++){
        const row=finger[j];
        new V(...row).applyMatrix4(j<=8?base:tip).toArray(row);
      }
      tips.applyMatrix4(tip);
    }
    loft(root,i%2?0x303439:leather,finger);
    // Soft compression bands at the bases of the first and second phalanges.
    for(const z1 of [-.055,-.044,-.033]){
      box(root,reinforcement,.103,y,z1,.006,r*1.36,.005,.002,.07,.07);
    }
    // Padded knuckles, articulated flex grooves and an abrasion strip.
    pad(root,.117,y,-.034+z,r*1.8,.072,0,1.71,Math.PI/2);
    for(let j=0;j<4;j++)box(root,seam,.116,y-r*.73,-.054+j*.012+z,.003,.002,.006,.001);
    if(!curl){
      box(tips,reinforcement,-.087,y+.003,-.07,.017,r*1.62,.043,.007,0,.49);
      box(tips,hide,-.1,y+.002,-.024,.012,r*1.55,.032,.006);
      for(let j=0;j<2;j++)box(tips,edge,-.106,y+.002,-.029+j*.01,.002,r*1.18,.002);
    }
  }
  // Thenar pad and thumb hook on the opposite face of the grip.
  const thumb=group(root);
  if(open)thumb.applyMatrix4(hinge(-.014,.122,1.05));
  loft(thumb,leather,[
    [.035,.005,.12,.064,.061],[-.014,.028,.122,.057,.055],
    [-.049,.052,.11,.045,.045],[-.077,.064,.084,.037,.04],
    [-.086,.072,.054,.037,.036],[-.09,.08,.019,.032,.034],
    [-.091,.084,-.007,.031,.032],[-.09,.094,-.046,.03],
    [-.089,.099,-.064,.022],[-.084,.1,-.072,.009]
  ],up,16);
  box(thumb,hide,-.117,.079,.014,.015,.045,.07,.007,.14,.08);
  for(let j=0;j<4;j++)box(thumb,edge,-.125,.077,.001+j*.009,.004,.03,.003,.001,.04);
  if(trigger)loft(root,0x303439,[
    [-.067,.05,.04,.019,.012],[-.076,.042,.063,.036,.027],
    [-.065,.024,.094,.053,.041],[-.048,.002,.117,.063,.048],
    [-.017,-.014,.133,.066,.045],[.017,-.021,.142,.058,.035],
    [.04,-.026,.144,.041,.018]
  ],up,20);
  for(let i=0;i<8;i++){
    box(thumb,seam,-.125,.091,.001+.007*i,.003,.002,.004);
    box(thumb,edge,-.12,.065,.001+.007*i,.002,.002,.004);
  }
  for(const s of [-1,1]){
    for(let i=0;i<7;i++){
      const t=i/7;
      box(root,edge,.077-.043*t,s*.094-.013,.012+t*.103,.015,.007,.006,.003,.34);
    }
  }
  // Stitched back panel, followed by the curved reinforcement at the wrist.
  loft(root,cloth,[
    [.122,.003,-.016,.081,.009],[.126,0,.004,.09,.015],
    [.124,-.006,.052,.087,.014],[.114,-.013,.094,.069,.011],
    [.104,-.022,.114,.056,.005]
  ],up,16);
  for(let j=0;j<3;j++)box(root,hide,.139,.047-j*.046,.019,.008,.012,.048,.004,-.19,.06);
  for(let j=0;j<12;j++){
    box(root,seam,.141,-.063+j*.011,.043,.003,.006,.002,.001);
    box(root,hide,.141,-.063+j*.011,-.008,.003,.006,.002,.001);
  }
  for(let i=0;i<9;i++){
    const f=i/8;
    box(root,seam,.131-f*f*.014,.067-f*.025,.006+.091*f,.004,.003,.007,.001,.26);
  }
  return sew(root,mat);
}

function jacket(mat){
  const root=group();
  // Wrist at z=0. The sleeve widens towards the elbow. Asymmetric rings
  // produce creases that pick up light from above while the weapon moves.
  const bands=(color,data,wrinkle=0)=>loft(root,color,data.map(([z,r])=>[0,0,z,r,.94*r]),across,24,wrinkle);
  bands(hide,[[-.055,.067],[-.037,.084],[.034,.093],[.08,.099],[.113,.09]]);
  // Bias-cut fabric. A continuous sleeve with asymmetric dart folds, seams
  // and a double row of stitches, all following the deformed cloth.
  const sides=48,rows=76,vertices=[],colors=[],faces=[];
  const base=new T.Color(sleeve);
  function point(z,a,d=0){
    const s=Math.sin(6.6*z+1.3*a),t=z+.02*Math.sin(a*2+z*13)+.01*s;
    const gather=.38+.62*Math.exp(-2.2*(z-.1));
    const fold=Math.sin(t*56+.9*Math.cos(a*3))+.48*Math.sin(t*112+.6*Math.sin(a*4));
    const radius=.093+.053*(1-Math.exp(-4.2*(z-.08)))+
      gather*(.013*fold+.008*Math.cos(a*5+z*19))+.004*Math.sin(3*a+z*7)+d;
    return [radius*Math.cos(a),.92*radius*Math.sin(a),z,.92+gather*(.155*fold+.08*s)];
  }
  const zs=[];
  for(let i=0;i<=rows;i++){
    const z=.072+1.1*(i/rows)**1.39;zs.push(z);
    for(let j=0;j<sides;j++){
      const [x,y,,shade]=point(z,j*Math.PI*2/sides);
      vertices.push(x,y,z);colors.push(base.r*shade,base.g*shade,base.b*shade);
      const u=i*sides+j,v=i*sides+(j+1)%sides;
      if(i)faces.push(u-sides,v-sides,u,u,v-sides,v);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(vertices.length*2/3),2));
  geo.setIndex(faces);geo.computeVertexNormals();
  root.add(new T.Mesh(geo,solid));
  for(const a of [.9,2.32,4.2]){
    for(let i=1;i<=rows&&zs[i]<.71;i++){
      const at=(z,k,d)=>point(z,a+.13*Math.sin(8*z)+k,d).slice(0,3);
      link(root,leather,at(zs[i-1],0,.001),at(zs[i],0,.001),.0037);
      if(zs[i]>.112)for(const k of [-.062,.062])link(root,0x69716e,
        at(zs[i-1],k,.002),at(.37*zs[i-1]+.63*zs[i],k,.002),.00082,.0016);
    }
  }
  bands(reinforcement,[[.013,.093],[.018,.102],[.099,.107],[.105,.099]]);
  bands(webbing,[[.024,.103],[.028,.105],[.087,.108],[.094,.106]]);
  strap(root,.108,.059);
  for(let j=0;j<68;j++){
    const a=2*Math.PI*j/68;
    for(const z of [.02,.098])box(root,0x848782,-Math.sin(a)*.114,Math.cos(a)*.114,z,.006,.002,.002,0,0,0,a);
  }
  return sew(root,mat);
}

// Poses: [y, z, pitch, width, length, depth] in the model's local frame.
// Magazine angles come from the magazine itself. Keep hands out of the
// source models: robots and thrown grenades reuse those meshes.
const rifle={
  trigger:[-.151,.054,-.24,.84,.83,.8],
  support:[.008,-.617,-Math.PI/2,1.06,1.15,1.08],
  magazine:[-.214,-.036,.91,1,1.26]
};
const grips={
  carbine:rifle,precision:{...rifle,magazine:[-.154,0,.94,.93,1.26]},
  compact:{
    trigger:[-.178,-.167,-.136,1.05,1.13,1.19],
    support:[-.158,-.592,.142,.99,1.15,.99],
    magazine:[-.139,0,.94,.96,.93]
  },
  pump:{
    trigger:[-.143,.08,-.25,.95,.85,.96],
    support:[-.059,0,-Math.PI/2,1.13,1.2,1.26],
    magazine:[-.092,.148,.82,.87,.94]
  },
  sidearm:{
    trigger:[-.156,.095,-.197,.95,.94,1.09],
    magazine:[-.023,0,.91,.72,1.21]
  }
};

function fit(hand,[y,z,angle,width,length,depth],side){
  hand.position.set(0,y,z);
  hand.rotation.set(angle,0,0);
  hand.scale.set(side*width,length,depth);
}

export class FirstPersonHands{
  constructor(scene){
    const mat=fabric();
    this.root=group(scene);
    this.root.name='playerHands';
    this.mount=group(this.root);
    this.mount.matrixAutoUpdate=false;
    this.right=glove(mat,true);
    const index=this.right.children[0];
    this.triggerGeometry=index.geometry;
    // Flex only the distal part of the index finger inside the trigger guard.
    const tip=index.geometry.attributes.position.clone();
    for(let i=0;i<tip.count;i++){
      const bend=smooth(tip.getY(i),.091,.119)*smooth(-tip.getZ(i),.065,.128);
      tip.setZ(i,tip.getZ(i)+.016*bend);
    }
    index.geometry.morphAttributes={position:[tip]};
    index.updateMorphTargets();
    this.left=glove(mat,false);
    this.closedGeometry=this.left.children[0].geometry.clone();
    const open=glove(mat,false,true).children[0].geometry;
    const support=this.left.children[0];
    support.geometry.morphAttributes={
      position:[open.attributes.position],normal:[open.attributes.normal]
    };
    support.updateMorphTargets();
    this.fingers=support.morphTargetInfluences;
    this.throwing=this.left.clone();
    this.throwing.position.set(0,-.103,-.015);
    this.throwing.scale.set(1.24,.91,1.16);
    this.throwing.rotation.set(-.15,1.36,.37,'YXZ');
    this.mount.add(this.right,this.left,this.throwing);
    this.rightSleeve=jacket(mat);
    this.leftSleeve=this.rightSleeve.clone();
    this.root.add(this.rightSleeve,this.leftSleeve);
    this.temp=new V();
    this.releasePosition=new V();
    this.releaseRotation=new T.Quaternion();
    this.root.visible=false;
  }
  startSwitch(){
    this.releasePosition.copy(this.left.position);
    this.releaseRotation.copy(this.left.quaternion);
    this.openAmount=this.fingers[0];
  }
  changeGrip(w){
    if(!this.left.visible||!w.drawTime)return;
    const hand=this.left,t=w.motion.reach;
    if(w.stowing){
      hand.position.copy(this.releasePosition);
      hand.quaternion.copy(this.releaseRotation);
      this.fingers[0]=this.openAmount+(1-this.openAmount)*smooth(t,0,.4);
    }else this.fingers[0]=smooth(t,0,.4);
    // Let go before the gun drops, meet the incoming fore-end with open fingers.
    hand.position.x-=.206*t;
    hand.position.y-=.185*t;
    hand.position.z+=.178*t;
    hand.rotateZ(-.32*t);
    hand.rotateY(.24*t);
  }
  holdGun(w){
    const {trigger,support,magazine}=grips[w.spec.sample];
    fit(this.right,trigger,1);
    const finger=this.right.children[0];
    finger.geometry=this.triggerGeometry;
    finger.morphTargetInfluences[0]=1-smooth(w.shotAge,.024,.126);
    if(w.spec.sample==='precision'&&w.shotAge<.95){
      const t=w.shotAge,grasp=smooth(t,.048,.193)-smooth(t,.79,.94);
      const hand=this.right;
      if(grasp>.45)hand.children[0].geometry=this.closedGeometry;
      w.bolt.updateMatrix();
      this.temp.set(.152,-.089,.072).applyMatrix4(w.bolt.matrix);
      this.temp.y-=.022;
      hand.position.lerp(this.temp,grasp);
      hand.scale.multiplyScalar(1-.12*grasp);
      hand.position.x+=.052*Math.sin(Math.PI*grasp);
      hand.rotation.z=grasp*(.36+w.bolt.rotation.z*.43);
    }
    const hand=this.left;
    const p=1-w.reload/w.spec.reload;
    const reach=smooth(p,.01,.16)-smooth(p,.71,.9);
    this.fingers[0]=smooth(reach,0,.24)-smooth(reach,.76,1);
    hand.visible=!!support||reach>0;
    if(!hand.visible)return;
    if(support){
      fit(hand,support,-1);
      if(support[2]<0)hand.rotation.set(support[2],0,1.48,'ZXY');
      if(w.spec.pellets)hand.position.z=w.bolt.position.z;
    }else{
      hand.position.set(-.19,-.81,.06);
      hand.rotation.set(0,0,-.32);
      hand.scale.set(-1,1,1);
    }
    if(reach>0){
      // Move outside the trigger guard, then follow the moving magazine
      // through extraction and insertion before returning to the support grip.
      const [y,z,width,length,depth]=magazine;
      const mag=w.magazine;
      const arc=Math.sin(Math.PI*reach);
      mag.updateMatrix();
      this.temp.set(0,y,z).applyMatrix4(mag.matrix);
      hand.position.lerp(this.temp,reach);
      hand.position.x-=.19*arc;
      hand.position.y-=.11*arc;
      hand.quaternion.slerp(mag.quaternion,reach);
      hand.scale.lerp(this.temp.set(-width,length,depth),reach);
    }
  }
  sleeve(arm,hand,side){
    arm.visible=hand.visible;
    if(!arm.visible)return;
    // Pivot at the wrist but keep the elbows below the camera as the gun tilts.
    const wrist=arm.position;
    wrist.set(.059,-.052,.124);
    wrist.applyMatrix4(hand.matrixWorld);
    const dir=this.temp.set(side<0?-.59:.71,-.785,-.035).sub(wrist).normalize();
    arm.quaternion.setFromUnitVectors(forward,dir);
    arm.scale.set(.706,.71,.91);
  }
  pose(w){
    const model=w.held;
    // During a switch the selected slot already points to the next weapon.
    // Keep the outgoing grip in place until the previous item is lowered.
    if(!w.stowing){
      this.root.visible=!w.spec.syringe;
      if(!this.root.visible)return;
      this.throwing.visible=!!w.spec.grenade;
      this.right.visible=!w.spec.grenade;
      if(w.spec.grenade)this.left.visible=false;
      else this.holdGun(w);
    }
    if(!this.root.visible)return;
    this.changeGrip(w);
    model.updateWorldMatrix(true,false);
    this.mount.matrix.copy(model.matrixWorld);
    this.mount.updateWorldMatrix(false,true);
    this.sleeve(this.rightSleeve,this.throwing.visible?this.throwing:this.right,1);
    this.sleeve(this.leftSleeve,this.left,-1);
  }
}
