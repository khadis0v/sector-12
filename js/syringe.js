import * as T from 'three';
import {group,box,cyl,bake,panel} from './mesh.js';
import {paint} from './materials.js';
import {random} from './config.js';
import {loft,sew,pad,strap,hide,leather,cloth,reinforcement,seam,sleeve,edge} from './gloves.js';

const V=T.Vector3,X=new V(1,0,0),Y=new V(0,1,0),Z=new V(0,0,1);
const smooth=T.MathUtils.smoothstep,half=Math.PI/2;
const gripY=.237,capY=-.008;

// The injector's origin is the point of contact. Retract the tip into
// the guard after use as the thumb releases the spring-loaded button.
function injector(root,m){
  const pen=group(root),body=group(pen),cap=group(root),button=group(pen);
  pen.name='injector';cap.name='safetyCap';button.name='release';
  const red=m.steel(0xe83e22),alloy=m.steel(0x899487),dark=m.graphite;
  const ring=(y,r,h,mat)=>cyl(body,mat,0,y,0,r,h,0,0,0,32);
  const tip=group(pen);
  cyl(tip,m.silver,0,.014,0,.002,.029);
  cyl(tip,dark,0,.029,0,.008,.014);
  ring(.039,.015,.013,m.silver);
  ring(.048,.026,.008,dark);
  ring(.055,.029,.012,red);
  ring(.064,.031,.009,alloy);
  const lens=new T.MeshStandardMaterial({color:0x91edce,transparent:true,opacity:.23,depthWrite:false,roughness:.14,metalness:.2});
  ring(.116,.027,.098,lens);
  ring(.165,.033,.014,dark);
  ring(.173,.034,.007,m.silver);
  ring(.243,.033,.138,dark);
  ring(.312,.035,.01,alloy);
  ring(.321,.028,.012,dark);
  for(let i=0;i<20;i++){
    const rib=group(body);
    rib.rotation.y=i*Math.PI/10;
    box(rib,alloy,0,.052,.028,.004,.014,.003);
    box(rib,m.black,0,.241,.033,.005,.112,.002);
    box(rib,m.silver,0,.313,.034,.005,.007,.003);
  }
  for(const s of [-1,1]){
    box(body,dark,s*.026,.116,0,.009,.101,.015,.003);
    box(body,alloy,s*.029,.116,0,.005,.092,.008,.002);
    box(body,m.silver,s*.015,.115,.022,.0014,.086,.001);
  }
  const label=paint(256,512,c=>{
    c.fillStyle='#192624';
    c.fillRect(0,0,256,103);
    c.fillStyle='#e3ece1';c.fillRect(10,38,77,24);c.fillRect(36,12,24,76);
    c.font='900 60px Arial';c.fillText('S12',112,73);
    for(let i=0;i<11;i++){
      const y=125+i*35;
      c.fillStyle='#12211e';c.fillRect(14,y,i%5?32:61,7);
    }
    c.fillStyle='#f4ffed';c.fillRect(180,121,5,338);
    c.fillStyle='#16241f';c.fillRect(0,485,256,27);
  });
  const print=new T.MeshBasicMaterial({map:label,transparent:true,depthWrite:false});
  panel(body,print,0,.116,.0276,.04,.091);
  bake(body);
  const liquid=new T.MeshStandardMaterial({color:0x26c78b,emissive:0x057752,metalness:.14,roughness:.22});
  const dose=cyl(pen,liquid,0,.115,0,.024,.094,0,0,0,28);
  dose.name='reservoir';
  const plunger=cyl(pen,dark,0,.161,0,.025,.01,0,0,0,28);
  const spring=cyl(pen,m.silver,0,.16,0,.012,.02,0,0,0,20);
  cyl(button,m.silver,0,-.013,0,.015,.037,0,0,0,24);
  cyl(button,red,0,0,0,.029,.022,0,0,0,28);
  cyl(button,red,0,.012,0,.024,.006,0,0,0,28);
  bake(button);
  cyl(cap,red,0,0,0,.031,.114,0,0,0,32);
  cyl(cap,dark,0,.054,0,.032,.006,0,0,0,32);
  cyl(cap,m.silver,0,.047,0,.0315,.006,0,0,0,32);
  cyl(cap,red,0,-.057,0,.027,.006,0,0,0,32);
  for(let i=0;i<20;i++){
    const fluting=group(cap);
    fluting.rotation.y=i*Math.PI/10;
    box(fluting,red,0,-.018,.031,.005,.068,.004,.001);
  }
  bake(cap);
  return {pen,cap,dispense(f){
    tip.position.y=.044*smooth(f,.95,1);
    button.position.y=.35-.017*f;
    plunger.position.y=.159-.087*f;
    spring.position.y=(plunger.position.y+.164)/2;spring.scale.y=.164-plunger.position.y;
    dose.scale.y=.087*(1-f);dose.position.y=.068+dose.scale.y*.5;
    dose.visible=f<1;
  }};
}

// Grip in the pen frame, from the little finger at the guard to the index
// finger under the button. The thumb has its own joint on the palm.
function rightGrip(pen){
  const hand=group(pen,0,gripY,0);
  hand.scale.set(.98,.89,1);
  loft(hand,leather,[
    [-.043,.004,-.043,.078,.012],[-.021,.001,-.054,.094,.024],[.018,0,-.062,.104,.032],
    [.059,-.002,-.044,.107,.055],[.096,-.01,-.014,.096,.06],[.125,-.016,0,.076,.056],
    [.147,-.023,.008,.07,.054]
  ],Y,20);
  for(let i=0;i<4;i++){
    const y=[.069,.026,-.019,-.059][i],r=[.023,.025,.024,.02][i],end=[.031,.042,.034,.023][i];
    const finger=group(hand,0,y,0);
    finger.rotation.set([.17,.04,-.05,-.16][i],[.03,.095,.03,-.12][i],[.19,.035,-.08,-.24][i]);
    finger.scale.x=[.97,1.05,1,.91][i];
    loft(finger,leather,[
      [-.008,0,-.058,r],[-.043,0,-.052,r],[-.055,0,-.03,r*.94],
      [-.057,0,-.009,r],[-.056,0,.008,r*.96],[-.047,0,.033,r],
      [-.029,0,.047,r*1.03],[-.009,0,.054,r*.94],[.005,0,.054,r*.91],
      [end-.008,0,.047,r*.92],[end,0,.04,r*.76],[end+.004,0,.034,r*.36]
    ],Y,16);
    pad(finger,-.05,0,.022,r*1.72,.05,.03,-.94,half);
    box(finger,hide,-.002,0,.072,.028,r*1.57,.01,.005);
    for(let j=0;j<3;j++)box(finger,edge,-.01+j*.007,0,.077,.002,r*1.28,.001);
    for(let j=0;j<5;j++)box(finger,edge,-.026+j*.01,-r*.7,.071-Math.abs(j-2)*.002,.006,.002,.003,.0007);
    for(let j=0;j<3;j++)box(finger,hide,-.038-j*.004,0,.062-j*.004,.002,r*1.12,.004,.001,0,-.8);
  }
  loft(hand,cloth,[[.064,-.023,.026,.071,.016],[.087,-.018,.037,.086,.021],
    [.123,-.024,.047,.069,.015],[.15,-.025,.046,.048,.01]],Y,16);
  sew(hand);
  const thumb=group(pen,.098,.235,.019);
  loft(thumb,leather,[
    [.004,-.031,0,.044,.035],[0,.008,.015,.044,.041],[-.009,.054,.017,.036,.035],
    [-.02,.087,.014,.029,.03],[-.027,.118,.007,.029,.029],[-.047,.139,.002,.029,.028],
    [-.073,.148,0,.027,.027],[-.097,.151,0,.025,.026],[-.114,.151,0,.02],[-.123,.149,0,.009]
  ],Z,18);
  pad(thumb,-.024,.092,.038,.041,.045,0,0,.32);
  for(let i=0;i<4;i++)box(thumb,edge,-.05-i*.014,.148,.028,.008,.002,.003,.001);
  for(let i=0;i<3;i++)box(thumb,hide,-.013+i*.002,.065-i*.008,.052,.034,.004,.006,.002,0,0,.32);
  return sew(thumb);
}

// Open and closed poses share the exact same vertex order. The other
// fingers trail the index as the hand catches and retains the safety cap.
function capGlove(open){
  const hand=group();
  loft(hand,leather,[
    [0,-.04,0,.068,.054],[0,.005,0,.071,.06],[0,.046,0,.083,.061],
    [0,.086,-.005,.098,.052],[0,.124,-.01,.102,.049],[0,.153,-.016,.088,.035]
  ],X,24);
  loft(hand,cloth,[
    [0,0,.04,.055,.009],[0,.028,.047,.063,.016],[0,.065,.044,.076,.016],
    [0,.1,.036,.084,.013],[0,.127,.032,.069,.007]
  ],X,18);
  loft(hand,hide,[[0,.079,.04,.063,.01],[0,.094,.035,.092,.017],
    [0,.116,.033,.095,.017],[0,.134,.027,.077,.016]],X,18);
  for(let i=0;i<4;i++){
    const x=.069-.046*i,y=[.139,.148,.142,.124][i],r=[.023,.025,.024,.021][i];
    const finger=group(hand,x,y,0);
    finger.rotation.z=open?(i-1.6)*.13:(i-1.6)*.026;
    finger.rotation.x=open?-.05-i*.08:-.25;
    const bend=open?.13+i*.1:1;
    const points=[[0,-.004],[.031,-.007],[.055,-.021],[.068,-.046],[.067,-.072],
      [.055,-.093],[.032,-.105],[.009,-.106],[-.011,-.096],[-.019,-.084]];
    loft(finger,leather,points.map(([a,b],k)=>{
      const size=[1.11,1,.95,1,.94,.98,.89,.93,.8,.39][k];
      return [0,a*bend+k*.017*(1-bend),b*bend-.005,r*size];
    }),X,14);
    pad(finger,0,.015,.014,.036,.039,-.21);
    for(let k=0;k<2;k++)box(finger,hide,0,.041+k*.008,.006-k*.004,.031,.005,.009,.002,-.44);
    pad(hand,x,.107-(i===3?.012:0),.044,.045,.054,-.24,x*3);
    for(let k=0;k<5;k++)box(hand,seam,x-.018+k*.009,.08,.059-Math.abs(x)*.062,.005,.002,.002,.001);
  }
  const thumb=group(hand,.053,.041,-.015);
  thumb.rotation.y=open?-.91:0;
  loft(thumb,leather,[[0,0,0,.048],[.032,.013,-.012,.045],[.051,.042,-.028,.036],
    [.054,.076,-.049,.032],[.038,.106,-.065,.03],[.023,.128,-.074,.028],[.009,.137,-.074,.012]],X,18);
  pad(thumb,.071,.061,-.028,.04,.046,0,1.1,.18);
  for(const s of [-1,1])for(let i=0;i<7;i++){
    box(hand,seam,s*(.045+i*.002),.018+i*.009,.058-i*.001,.002,.005,.002,.001,0,0,-s*.2);
  }
  for(let i=0;i<3;i++)box(hand,hide,0,.026+i*.014,.062,.054,.007,.004,.002,0,0,.1);
  return sew(hand);
}

const touch=new V(.027,-.164,.07);
function forearm(root){
  const skin=group(root),rng=random(612);
  const map=paint(256,256,(c,w,h)=>{
    const image=c.createImageData(w,h);
    for(let i=0;i<image.data.length;i+=4){
      const shade=247-rng()*17-(rng()<.004?rng()*67:0);
      image.data[i]=image.data[i+1]=image.data[i+2]=shade;
      image.data[i+3]=255;
    }
    c.putImageData(image,0,0);
  });
  const mat=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.0005,roughness:.71,vertexColors:true});
  const rings=[];
  for(let i=0;i<=36;i++){
    const y=-.34+i*.009,t=smooth(-y,.025,.32);
    rings.push([0,y,0,.068+.028*t,.06+.027*t]);
  }
  loft(skin,0xc1896a,rings,X,48);
  const geo=skin.children[0].geometry,p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i);
    if(p.getZ(i)>0){
      const tendons=Math.exp(-((x+y*.078)**2)*5800)+Math.exp(-((x+.03-y*.036)**2)*7600);
      p.setZ(i,p.getZ(i)+.005*tendons*smooth(y,-.28,-.04));
    }
  }
  geo.computeVertexNormals();
  sew(skin,mat);
  const mesh=skin.children[0],{color,position}=mesh.geometry.attributes;
  const pressedColor=color.clone(),pressed=position.clone(),v=new V();
  for(let i=0;i<position.count;i++){
    const y=position.getY(i),shade=.34+.66*smooth(y,-.298,-.237)*(1-smooth(y,-.096,-.045));
    color.setXYZ(i,color.getX(i)*shade,color.getY(i)*shade,color.getZ(i)*shade);
    v.fromBufferAttribute(position,i);
    const distance=v.distanceTo(touch);
    const occlusion=.26+.74*smooth(distance,.013,.055);
    pressedColor.setXYZ(i,color.getX(i)*occlusion,color.getY(i)*occlusion,color.getZ(i)*occlusion);
    const dent=.008*(1-smooth(distance,.018,.037));
    pressed.setXYZ(i,v.x-.38*dent,v.y,v.z-.92*dent);
  }
  mesh.geometry.morphAttributes={color:[pressedColor],position:[pressed]};
  mesh.updateMorphTargets();
  return mesh;
}

// The wrist is the shared origin of the hand, forearm and cuff. Local
// negative Y runs down the sleeve towards the elbow.
function arm(root,left){
  const joint=group(root),suit=group(joint);
  joint.name=left?'supportWrist':'injectorWrist';
  const end=left?-.29:-.047,r=left?.099:.077;
  loft(suit,sleeve,[
    [0,-.84,0,.159],[0,-.62,0,.143],[0,end-.305,0,.129],
    [0,end-.254,0,.137],[0,end-.237,0,.117],[0,end-.22,0,.13],
    [0,end-.167,0,.119],[0,end-.132,0,.125],[0,end-.111,0,.106],
    [0,end-.091,0,.119],[0,end-.076,0,.116],[0,end-.061,0,r+.011],[0,end-.026,0,r]
  ],X,28,.078);
  loft(suit,cloth,[
    [0,end-.052,0,r+.008],[0,end-.045,0,r+.017],
    [0,end-.015,0,r+.014],[0,end,0,r+.009],[0,end+.003,0,r-.005]
  ],X,28,.04);
  loft(suit,hide,[[0,end-.024,0,r+.019],[0,end-.018,0,r+.018]],X,28,.017);
  const wrist=group(suit,0,-.027,0);
  wrist.rotation.x=half;
  cyl(wrist,reinforcement,0,0,0,.072,.072,half,0,0,28);
  strap(wrist,.073,0);
  sew(suit);
  return joint;
}

export function syringeModel(m){
  const root=group(),space=group(root,0,0,.8);
  root.userData.warehouseSteel=true;
  const {pen,cap,dispense}=injector(space,m),thumb=rightGrip(pen);
  const left=arm(space,true),right=arm(space,false),skin=forearm(left);
  const hand=capGlove(false),fist=hand.children[0],open=capGlove(true).children[0].geometry;
  space.add(hand);
  fist.geometry.morphAttributes={position:[open.attributes.position],normal:[open.attributes.normal]};
  fist.updateMorphTargets();
  const catchRotation=new T.Quaternion().setFromAxisAngle(Z,half);
  const capRotation=catchRotation.clone().invert();
  const pickup=new T.Quaternion().setFromEuler(new T.Euler(.14,0,-1.05,'ZXY'));
  const anchor=new V(-.018,-.045,-.76),hold=new V(.081,.158,-.054);
  const axis=new V(),offset=new V(),rest=new V(),contact=new V(),elbow=new V();
  const down=new V(0,-1,0);
  root.pose=(t,used,player,aspect)=>{
    root.position.z=-.8-Math.max(0,1.31-aspect)*.5;
    const reach=smooth(t,0,.135),pull=smooth(t,.16,.24),turn=smooth(t,.22,.355);
    const strike=smooth(t,.334,.403)-smooth(t,.842,.934);
    const recoil=smooth(t,.392,.435)-smooth(t,.435,.572);
    const leave=smooth(t,.91,1.15),lift=reach-leave;
    const dose=used?1:smooth(t,.435,.8);
    const bob=Math.sin(player.stride*2)*player.moving*.0017;
    rest.set(.172-player.lagX*.4,-.215+bob+player.lagY*.35,-.831);
    // Transfer the cap to the left hand. Keep its axis and position
    // continuous at release even if a frame skips over the release time.
    hand.visible=left.visible=lift>0;
    fist.morphTargetInfluences[0]=1-smooth(t,.074,.156);
    hand.quaternion.copy(pickup).multiply(catchRotation);
    hand.position.copy(anchor).addScaledVector(axis.copy(Y).applyQuaternion(pickup),capY-.13*pull)
      .sub(offset.copy(hold).applyQuaternion(hand.quaternion));
    hand.position.lerp(offset.set(-.193-.012*recoil,-.063-.016*recoil,-.88-.01*recoil),turn);
    hand.position.x-=.235*(1-lift);
    hand.position.y-=.59*(1-lift);
    hand.rotation.set(.14-.39*turn,0,half-1.05-(half-1.05+.24)*turn,'ZXY');
    left.position.copy(hand.position);
    left.rotation.set(-.35-.21*turn,0,-.46-.32*turn,'ZXY');

    // Compute the tip in forearm space every frame so the pen follows
    // the skin during the small reaction to the impact.
    skin.morphTargetInfluences[0]=smooth(strike,.895,1);
    contact.copy(touch).applyQuaternion(left.quaternion).add(left.position);
    pen.rotation.set(.14+.27*turn*(1-leave),0,-.53-.52*lift-.35*turn*(1-leave)+player.lagX*(1-lift),'ZXY');
    axis.copy(Y).applyQuaternion(pen.quaternion);
    pen.position.copy(rest).lerp(anchor,reach).addScaledVector(axis,.039*pull);
    contact.addScaledVector(axis,.162-.205*strike);
    pen.position.lerp(contact,turn).lerp(rest,leave);
    pen.position.x+=.073*Math.sin(Math.PI*turn);
    cap.visible=!used||t>0;
    if(t<.16){
      cap.quaternion.copy(pen.quaternion);
      cap.position.copy(pen.position).addScaledVector(axis,capY);
    }else{
      cap.quaternion.copy(hand.quaternion).multiply(capRotation);
      cap.position.copy(hold).applyQuaternion(hand.quaternion).add(hand.position);
    }
    dispense(dose);
    thumb.rotation.z=.16*dose;
    right.position.set(.126,.222,.004).applyQuaternion(pen.quaternion).add(pen.position);
    right.quaternion.setFromUnitVectors(down,elbow.set(.86,-.62,-.13).sub(right.position).normalize());
  };
  return root;
}
