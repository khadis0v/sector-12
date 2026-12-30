import * as T from 'three';
import {group,box,cyl} from './mesh.js';
import {paint} from './materials.js';
import {random} from './config.js';
import {plate,slot,turn,driver,finish} from './gun-mesh.js';
import {q,finishes,assembled,stamp,cartridge,rail} from './long-gun.js';
export {pistol} from './pistol.js';

function walnut(){
  const grain=paint(512,256,(ctx,w,h)=>{
    const rand=random(721),img=ctx.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const a=x*2*Math.PI/w,b=y*2*Math.PI/h;
      const grain=b+.089*Math.sin(a+2*b)+.064*Math.sin(2*a-b)+.02*Math.sin(4*a+5*b);
      const n=12*Math.sin(5*grain)+7*Math.cos(21*grain)+8*Math.sin(76*grain+.5*Math.sin(6*a))
        +13*(rand()-.5)-22*Math.max(0,Math.sin(31*grain))**14;
      const i=(y*w+x)*4;
      img.data[i]=125+n;img.data[i+1]=65+n*.71;img.data[i+2]=36+n*.45;img.data[i+3]=255;
    }
    ctx.putImageData(img,0,0);
  });
  return new T.MeshStandardMaterial({color:0xe2c3ad,map:grain,bumpMap:grain,bumpScale:.0015,
    roughness:.55,metalness:.08,vertexColors:true});
}

function cradle(g,c){
  // Four spare shells in separate dark spring clips on the left wall.
  plate(g,c.grip,slot(-.082,.025,.323,.114),.016,.005,-.078);
  for(let i=0;i<4;i++){
    const z=-.192+i*.075;
    const round=group(g,-.113,.036,z);
    round.rotation.set(-q,0,0);round.rotateY(.075);
    cartridge(round,c,true);
    turn(round,c.blue,0,[[-.024,.029],[-.024,.034],[-.02,.036],[.022,.036],[.026,.034],[.026,.029]],20);
    for(const z of [-.017,.02])cyl(round,c.steel,0,0,z,.0365,.002,q,0,0,20);
    box(g,c.grip,-.096,.037,z,.037,.046,.069,.004);
  }
  for(const z of [-.229,.063])driver(g,c,-.089,-.018,z,.006);
}

export function shotgun(m){
  const g=group(),c=finishes(m);
  const {blue,steel,grip,recess,edge}=c,wood=c.wood=walnut();
  // Sloped steel receiver, wrist, ribbed butt plate and loading gate.
  plate(g,blue,[[-.376,-.049],[-.376,.089],[-.36,.109],[.062,.109],
    [.142,.069],[.166,.021],[.079,-.056],[-.31,-.056]],.127,.009);
  plate(g,wood,[[.114,.061],[.172,.055],[.292,.002],[.365,.037],[.609,.018],
    [.625,-.231],[.542,-.208],[.232,-.091],[.132,-.099],[.15,-.045],[.113,-.018]],.103,.012);
  plate(g,grip,[[.613,.023],[.646,.017],[.663,-.232],[.629,-.238]],.124,.005);
  box(g,wood,0,-.139,.083,.093,.204,.101,.027,-.25);
  box(g,grip,0,-.231,.106,.096,.018,.104,.007,-.25);
  plate(g,steel,[[-.142,-.047],[-.116,-.127],[-.092,-.141],[.02,-.141],
    [.051,-.091],[.024,-.104],[.006,-.125],[-.101,-.125],[-.122,-.048]],.023,.003);
  plate(g,blue,[[-.052,-.057],[-.026,-.058],[-.039,-.093],[-.066,-.111],[-.048,-.083]],.014,.002);
  box(g,recess,0,-.067,-.248,.095,.013,.214,.005);
  box(g,steel,0,-.075,-.25,.069,.009,.176,.004);
  for(const s of [-1,1]){
    for(const z of [-.348,.092])driver(g,c,s*.073,.018,z,.01);
    box(g,steel,s*.061,-.062,-.248,.013,.019,.212,.004);
    plate(g,steel,slot(-.218,.06,.264,.07),.002,.001,s*.073);
    plate(g,recess,slot(-.217,.06,.25,.058),.002,.001,s*.076);
  }
  stamp(g,'S12   M-06','12 GA     2 3/4',-.074,.004,-.299,.09);
  // Tapered barrel, magazine tube and raised ventilated sight rib.
  turn(g,blue,.063,[[-1.331,.032],[-1.331,.044],[-1.322,.046],[-1.254,.046],
    [-1.24,.043],[-.57,.049],[-.46,.054],[-.351,.054]],36);
  cyl(g,recess,0,.063,-1.318,.032,.006,q);
  turn(g,steel,-.045,[[-1.211,0],[-1.211,.035],[-1.186,.042],[-.372,.042]],28);
  for(const z of [-1.31,-1.286,-1.263,-.413,-.389])
    cyl(g,steel,0,.063,z,z<-1?.047:.055,.006,q,0,0,32);
  for(const z of [-1.172,-.411]){
    box(g,blue,0,.009,z,.091,.102,.04,.01);
    for(const y of [.063,-.045])cyl(g,blue,0,y,z,y>0?.057:.05,.041,q,0,0,28);
    driver(g,c,-.046,.009,z,.01);
  }
  box(g,steel,0,.127,-.831,.028,.009,.94,.002);
  for(let i=0;i<10;i++)box(g,blue,0,.115,-.414-i*.096,.021,.024,.021);
  rail(g,c,.121,.064,16);
  box(g,blue,0,.136,-1.269,.042,.016,.082,.004);
  cyl(g,c.brass,0,.151,-1.273,.008,.051,q);
  cyl(g,c.red,0,.151,-1.246,.006,.005,q);
  box(g,blue,0,.145,.025,.118,.023,.082,.006);
  for(const s of [-1,1]){
    plate(g,blue,[[-.026,.149],[-.006,.178],[.059,.178],[.064,.147]],.017,.003,s*.046);
    driver(g,c,s*.057,.159,.027,.009);
  }
  const peep=group(g,0,.168,.026);
  turn(peep,steel,0,[[-.009,.013],[-.009,.022],[.009,.022],[.009,.013],[-.009,.013]],24);
  cradle(g,c);
  finish(g);

  const pump=group(g,0,-.05,-.764);pump.name='bolt';
  const grooves=[[-.201,.05],[-.195,.078],[-.175,.081]];
  for(let i=0;i<12;i++){
    const z=-.158+i*.028;
    grooves.push([z,.081],[z+.004,.076],[z+.01,.076],[z+.014,.081]);
  }
  grooves.push([.181,.081],[.193,.075],[.193,.046]);
  turn(pump,wood,0,grooves,24);
  for(const z of [-.2,.19])cyl(pump,blue,0,0,z,.073,.017,q,0,0,24);
  for(const s of [-1,1])box(pump,steel,s*.052,.025,.282,.011,.036,.271,.003);
  cyl(pump,edge,0,.11,.552,.047,.269,q,0,0,24);
  for(const s of [-1,1])plate(pump,steel,slot(.525,.11,.231,.05),.008,.002,s*.073);
  finish(pump);
  // A single round in the support hand travels through the loading port.
  const round=group(g,0,-.086,-.218);round.name='magazine';
  cartridge(round,c,true);finish(round);round.visible=false;
  return assembled(g,c);
}
