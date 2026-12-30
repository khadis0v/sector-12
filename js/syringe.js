import * as T from 'three';
import {group,box,cyl,bake,unlit} from './mesh.js';
import {paint} from './materials.js';

const smooth=T.MathUtils.smoothstep;
const halfPi=Math.PI/2;

function cloth(){
  const map=paint(256,128,(c,w,h)=>{
    for(let y=0;y<h;y+=2)for(let x=0;x<w;x+=2){
      const shade=175+((x*97+y*31+x*y*3)%59)+((x+y)%8<4?18:0);
      c.fillStyle='rgb('+shade+','+shade+','+shade+')';c.fillRect(x,y,2,2);
    }
    c.fillStyle='#484a50';
    for(let x=0;x<w;x+=8)c.fillRect(x,h/2,6,1);
  });
  map.repeat.set(3,5);
  return new T.MeshStandardMaterial({color:0x435253,map,roughness:.89});
}

// The sleeve and the glove share a local axis from elbow to wrist.
function forearm(m,light,sleeve,glove){
  const arm=group();
  const wrap=(mat,x,len,r1,r2=r1)=>{
    const piece=new T.Mesh(new T.CylinderGeometry(r2,r1,len,24),mat);
    piece.rotation.z=-halfPi;piece.position.x=x;arm.add(piece);
  };
  wrap(sleeve,-.19,.67,.124,.066);
  for(let i=0;i<5;i++){
    const r=.086+i*.005;
    wrap(sleeve,-.064-.047*i,.026,r+.007,r-.003);
  }
  wrap(m.graphite,.006,.097,.085,.081);
  for(const s of [-1,1]){
    wrap(m.black,.006+s*.043,.008,.088);
    wrap(glove,.163+s*.016,.007,.072);
  }
  // The injector seats in a socket above the protective fabric.
  box(arm,m.black,0,.074,0,.102,.026,.097,.009);
  cyl(arm,m.silver,0,.09,0,.041,.013,0,0,0,24);
  cyl(arm,light,0,.098,0,.034,.006,0,0,0,24);
  cyl(arm,m.graphite,0,.102,0,.026,.006,0,0,0,24);
  box(arm,m.black,0,.006,.085,.074,.05,.014,.006);
  box(arm,light,0,.006,.093,.034,.01,.002);
  box(arm,light,0,.006,.093,.01,.034,.002);
  wrap(glove,.16,.054,.072);
  wrap(m.black,.157,.028,.074);
  box(arm,glove,.23,-.002,0,.129,.094,.133,.036);
  box(arm,m.black,.223,.037,0,.073,.02,.113,.009);
  for(let i=0;i<4;i++){
    const z=(i-1.5)*.031,x=.295+(i===1?.013:i===3?-.018:0);
    box(arm,glove,x,.002,z,.082,.038,.03,.014,0,0,-.27);
    box(arm,glove,x+.049,-.034,z,.038,.067,.029,.014,0,0,.36);
    box(arm,m.black,x+.03,.01,z,.026,.013,.025,.005,0,0,-.5);
  }
  box(arm,glove,.235,-.002,.066,.094,.043,.041,.019,0,-.24,.23);
  box(arm,glove,.294,.005,.071,.053,.04,.038,.016,0,.29,-.29);
  return bake(arm);
}

// Gloved fingers curl around the two flanges. The thumb follows the moving cap.
function grip(pen,m,sleeve,glove){
  const hand=group(pen);
  box(hand,glove,.078,.304,-.049,.147,.162,.092,.043,0,-.16,-.31);
  box(hand,glove,.004,.293,-.058,.114,.081,.063,.029);
  for(const s of [-1,1]){
    const x=s*.059;
    box(hand,glove,x,.273,-.012,.042,.044,.116,.02,.15);
    box(hand,glove,x*.87,.265,.042,.042,.044,.054,.018,-.22,-s*.44);
    box(hand,m.black,x*.92,.268,.065,.027,.02,.008,.003,0,-s*.44);
  }
  for(let i=0;i<2;i++){
    const x=.081+i*.035,y=.231+i*.008;
    box(hand,glove,x,y,-.009,.041,.045,.099,.02,-.16,0,.32);
    box(hand,glove,x-.007,y+.015,.033,.039,.055,.041,.019,-.37,.27,.12);
  }
  box(hand,glove,.098,.36,-.011,.089,.092,.101,.038,0,0,.22);
  const wrist=group(hand,.121,.309,-.055);
  wrist.rotation.z=-1.05;
  cyl(wrist,glove,0,.049,0,.071,.111,0,0,0,20);
  cyl(wrist,m.black,0,.096,0,.074,.042,0,0,0,24);
  box(wrist,m.graphite,0,.094,.069,.079,.036,.015,.006);
  cyl(wrist,sleeve,0,.35,0,.084,.48,0,0,0,24);
  for(let i=0;i<4;i++)cyl(wrist,sleeve,0,.135+i*.047,0,.089+i*.002,.024,0,0,-.08,24);
  bake(hand);
  const thumb=group(pen,.105,.36,.011);
  box(thumb,glove,-.044,.02,.006,.117,.052,.059,.024,0,0,-.32);
  box(thumb,glove,-.095,.024,.004,.06,.049,.054,.022,0,-.1,.19);
  box(thumb,m.black,-.095,.044,.005,.038,.009,.038,.004,0,0,.19);
  return bake(thumb);
}

export function syringeModel(m){
  const root=group(),pen=group(root),housing=group(pen);
  const mint=unlit(0x64ffca,{toneMapped:false});
  const white=new T.MeshStandardMaterial({color:0xe1e8e7,metalness:.27,roughness:.28});
  const serum=new T.MeshStandardMaterial({color:0x0cc685,emissive:0x008757,roughness:.16});
  const glass=new T.MeshStandardMaterial({color:0xbffff6,transparent:true,opacity:.2,depthWrite:false,roughness:.1});
  const ring=(mat,y,r,h)=>cyl(housing,mat,0,y,0,r,h,0,0,0,28);
  // Local origin is the tip. It follows the moving arm throughout the injection.
  ring(m.silver,.026,.0026,.052);
  ring(m.black,.054,.011,.021);
  ring(m.silver,.068,.021,.015);
  ring(white,.088,.034,.032);
  ring(mint,.089,.035,.005);
  ring(glass,.166,.035,.126);
  ring(m.graphite,.232,.038,.019);
  ring(white,.27,.041,.063);
  ring(m.black,.306,.045,.013);
  for(const s of [-1,1]){
    box(housing,m.silver,s*.034,.162,0,.006,.133,.012,.002);
    box(housing,white,s*.046,.303,0,.055,.013,.048,.006);
  }
  for(let i=0;i<=10;i++){
    box(housing,m.graphite,-.009,.111+i*.01,.035,i%5?.011:.022,.0019,.002);
  }
  box(housing,m.graphite,0,.27,.041,.051,.05,.005,.005);
  box(housing,mint,0,.27,.044,.035,.01,.002);
  box(housing,mint,0,.27,.044,.01,.035,.002);
  bake(housing);
  const fluid=cyl(pen,serum,0,.161,0,.031,.116,0,0,0,28);
  const piston=group(pen);
  const seal=cyl(pen,m.black,0,.219,0,.032,.011,0,0,0,24);
  cyl(piston,m.silver,0,.069,0,.013,.13);
  cyl(piston,m.black,0,.136,0,.042,.016,0,0,0,24);
  cyl(piston,serum,0,.145,0,.036,.006,0,0,0,24);
  bake(piston);
  const rod=cyl(pen,m.silver,0,.17,0,.009,.12);
  const sleeve=cloth(),glove=new T.MeshStandardMaterial({color:0x27323b,roughness:.75});
  const thumb=grip(pen,m,sleeve,glove);
  const arm=forearm(m,mint,sleeve,glove);
  root.add(arm);
  const socket=new T.Vector3(),rest=new T.Vector3(),axis=new T.Vector3();
  root.pose=(t,used,player,aspect)=>{
    const enter=smooth(t,0,.33),retract=smooth(t,.84,1.15);
    const align=enter-retract;
    const lift=smooth(t,0,.27)-smooth(t,.91,1.15);
    const press=smooth(t,.32,.42)-smooth(t,.82,.93);
    const dose=used?1:smooth(t,.43,.8);
    arm.visible=lift>0;
    arm.position.set(-.087,-.234-.37*(1-lift)-.012*press,-.66);
    arm.rotation.set(.43,.2,.17-.47*(1-lift),'ZYX');
    socket.set(0,.104,0).applyQuaternion(arm.quaternion).add(arm.position);
    const bob=Math.sin(player.stride*2)*player.moving*.0017;
    rest.set(Math.min(.144,aspect*.085)-player.lagX*.4,-.042+bob+player.lagY*.35,-.85);
    pen.rotation.set(.24+.14*align,0,-2.36+1.49*align+player.lagX*(1-align),'ZXY');
    pen.position.copy(rest).lerp(socket,align);
    pen.position.y+=.135*Math.sin(Math.PI*align);
    pen.position.addScaledVector(axis.copy(pen.up).applyQuaternion(pen.quaternion),align*(.089-.112*press));
    piston.position.y=.219-.04*dose;
    thumb.rotation.z=.42*dose;
    seal.position.y=.219-.112*dose;
    rod.scale.y=piston.position.y-seal.position.y+.01;
    rod.position.y=.5*(piston.position.y+seal.position.y);
    fluid.scale.y=.112*(1-dose);
    fluid.position.y=.103+fluid.scale.y*.5;
    fluid.visible=dose<1;
  };
  return root;
}
