import * as T from 'three';
import {group,box,cyl,solid} from './mesh.js';
import {sides,halfPi,iron,dark,black} from './mechanics.js';

const alloy=0xd6e0ea, bright=0xf3f6fa, gunmetal=0x8394a7, graphite=0x313a47;

function shoulder(body,kit,s,hero){
  const {shell,rod,plate,screw}=kit;
  const cap=group(body,.365*s,1.649,.004);
  cap.rotation.z=-s*.18;
  // Nested pauldrons leave a narrow reveal at the lower edge.
  shell(cap,graphite,[[-.128,.074,.081],[-.115,.11,.119],[-.09,.124,.135],
    [-.02,.135,.146],[.063,.118,.128],[.102,.079,.086]],.9);
  shell(cap,gunmetal,[[-.11,.104,.118],[-.104,.119,.13],[-.061,.132,.14],
    [-.056,.129,.134]],.92);
  shell(cap,alloy,[[-.05,.128,.139],[-.044,.138,.152],[.007,.14,.154],[.04,.136,.147],
    [.076,.123,.134],[.11,.098,.107],[.131,.064,.078],[.143,.031,.042],[.146,0,0]],.95);
  shell(cap,iron,[[-.041,.139,.1525],[-.036,.14,.154]],.95);
  const pivot=group(cap,s*.102,.036,.088);
  pivot.rotation.set(-.29,s*.82,0,'YXZ');
  for(const [color,r,d,h] of [[iron,.071,0,.03],[bright,.065,.016,.005],[gunmetal,.061,.021,.006],
    [dark,.042,.026,.004],[alloy,.031,.028,.004],[iron,.022,.03,.004]]){
    cyl(pivot,color,0,0,d,r,h,halfPi,0,0,hero?32:16);
  }
  for(const side of sides)screw(pivot,side*.052,0,.025,.004);
  const outer=group(cap,.119*s,-.067,.01);
  outer.rotation.y=s*halfPi;
  plate(outer,gunmetal,[[-.083,.019],[.084,.019],[.062,-.058],[0,-.077],[-.062,-.058]],-.04,.044,.006);
  box(outer,dark,0,-.024,.012,.093,.017,.007,.003);
  rod(cap,iron,[-.063*s,.108,.073],[-.058*s,-.04,.138],.0024);
}

// Sweep rounded contours over the convex breastplate, including its rolled edge.
const depth=(x,y)=>.059-1.11*(x-.132)**2-.94*(y-.045)**2;
function breastplate(parent,side,outline,hero){
  const ring=[];
  for(const [i,[x,y]] of outline.entries()){
    const [px,py]=outline.at(i-1),[nx,ny]=outline[(i+1)%outline.length];
    for(let j=0;j<=(hero?4:2);j++){
      const t=j/(hero?4:2),a=.22*(1-t)**2,b=.22*t*t;
      ring.push([x+(px-x)*a+(nx-x)*b,y+(py-y)*a+(ny-y)*b]);
    }
  }
  if(side<0)ring.reverse();
  const shift=side>0?.382:0;
  const positions=[.132*side,.045,depth(.132,.045)],indices=[],uv=[.4364+shift,.37375];
  const profile=[[.44,0],[.78,0],[.93,0],[.975,-.002],[1,-.008],[1,-.016],[.98,-.055]];
  for(const [i,[scale,inset]] of profile.entries()){
    for(const [j,[u,v]] of ring.entries()){
      const x=.132+(u-.132)*scale,y=.045+(v-.045)*scale;
      positions.push(x*side,y,depth(x,y)+inset);
      uv.push(.08+shift+2.7*x,.25+2.75*y);
      const n=ring.length,k=1+i*n+j,l=1+i*n+(j+1)%n;
      if(i===0)indices.push(0,l,k);
      else indices.push(k-n,l,k,k-n,l-n,l);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(indices);geo.computeVertexNormals();
  // Use the surface derivative across the broad face to keep highlights continuous.
  const {normal,position}=geo.attributes;
  for(let i=0;i<1+2*ring.length;i++){
    normal.setXYZ(i,2.22*(position.getX(i)-side*.132),1.88*(position.getY(i)-.045),1);
  }
  geo.normalizeNormals();
  // A rubbed lip catches the light while the return below it stays in shadow.
  const tint=new T.Color(alloy),colors=new Float32Array(position.count*3);
  const polish=[1,1,1.04,1.35,1.14,.72,.44];
  for(let i=0;i<position.count;i++){
    const factor=i===0?1:polish[Math.floor((i-1)/ring.length)];
    colors.set([tint.r*factor,tint.g*factor,tint.b*factor],i*3);
  }
  geo.setAttribute('color',new T.BufferAttribute(colors,3));
  const plate=new T.Mesh(geo,solid);
  parent.add(plate);
}

function chest(body,kit,s,hero){
  const {plate,screw}=kit;
  const pec=group(body,0,1.539,.223);
  pec.rotation.set(-.148,s*.318,.024*s,'YXZ');
  const panel=(obj,mat,path,z,d,r)=>plate(obj,mat,path.map(([x,y])=>[s*x,y]),z,d,r);
  const front=[[.005,.095],[.047,.118],[.119,.18],[.206,.173],[.251,.134],[.28,.077],
    [.274,.015],[.235,-.053],[.103,-.065],[.058,-.05],[.006,-.015]];
  panel(pec,dark,front,-.115,.11,.009);
  breastplate(pec,s,front,hero);
  // Fine inset fasteners and cooling slots face outwards with the breastplate.
  for(const [x,y] of [[.031,.076],[.109,.147],[.225,.115],[.223,-.025],[.086,-.035]]){
    screw(pec,s*x,y,depth(x,y)-.001,.005);
  }
  const vent=group(pec,s*.167,.103,depth(.167,.103)+.001);
  vent.rotation.set(-.108,s*.077,s*.148);
  box(vent,0x9ca9be,0,0,-.001,.081,.063,.004,.002);
  for(let i=0;i<5;i++){
    box(vent,dark,(i-2)*.013,0,.002,.007,.043,.004,.002,0,0,s*.14);
  }
  for(let i=0;i<3;i++){
    const slot=group(pec,s*(.114+i*.026),-.058+i*.002,.025);
    slot.rotation.z=.13*s;
    box(slot,iron,0,-.016,0,.013,.047,.015,.003);
    box(slot,black,0,-.014,.009,.006,.038,.003,.001);
  }
  // The lower edge follows the arch of the rib cage.
  panel(pec,gunmetal,[[.008,-.022],[.116,-.053],[.226,-.025],[.258,.018],[.28,-.057],
    [.208,-.178],[.099,-.145],[.048,-.099],[.009,-.092]],-.12,.122,.009);
  panel(pec,iron,[[.067,-.124],[.1,-.15],[.21,-.183],[.247,-.14],[.21,-.16],
    [.128,-.142]],-.011,.021,.004);
  const port=group(pec,s*.209,-.104,.013);
  cyl(port,iron,0,0,0,.031,.007,halfPi,0,0,18);
  cyl(port,dark,0,0,.004,.024,.004,halfPi,0,0,18);
  for(let i=-1;i<=1;i++)box(port,gunmetal,.011*i,0,.008,.004,.031,.004,.001,0,0,-.21*s);

  const back=group(body,s*.105,1.538,-.141);
  back.rotation.y=Math.PI-.32*s;
  panel(back,gunmetal,[[-.046,.164],[.065,.155],[.115,.104],[.105,-.039],
    [.026,-.148],[-.081,-.099],[-.133,.06]],-.096,.057,.014);
  for(let i=0;i<4;i++)box(back,dark,0,.048-i*.026,-.022,.126,.012,.018,.003,0,0,-.25*s);
}

export function armor(body,kit,hero){
  const {shell,plate,screw}=kit;
  shell(body,gunmetal,[[1.319,.182,.128],[1.35,.24,.155],[1.462,.292,.191],
    [1.587,.319,.189],[1.659,.295,.168],[1.706,.243,.151],[1.732,.16,.13]],.78);
  shell(body,graphite,[[1.683,.186,.157],[1.692,.215,.16],[1.741,.15,.128],[1.765,.128,.112]]);
  shell(body,gunmetal,[[1.743,.158,.147],[1.762,.156,.141],[1.777,.124,.119]]);
  for(const s of sides){
    shoulder(body,kit,s,hero);
    chest(body,kit,s,hero);
  }
  // Rubber bellows, floating abdominal armour and a belt with a recessed latch.
  for(let i=0;i<5;i++){
    const y=1.124+i*.055,w=.186+.011*i,d=.138+.009*i;
    shell(body,graphite,[[y,w-.014,d-.01],[y+.008,w,d],[y+.042,w+.009,d+.004],[y+.05,w-.008,d]],.69);
    plate(body,i===4?iron:dark,[[-.12,y+.046],[-.089,y+.007],[-.055,y],
      [.055,y],[.089,y+.007],[.12,y+.046]],d-.023,.042,.004);
    for(const s of sides)box(body,iron,s*.094,y+.036,d+.02,.024,.006,.004,.001);
  }
  plate(body,graphite,[[-.087,1.688],[.087,1.688],[.035,1.611],[.03,1.504],[-.03,1.504],[-.035,1.611]],.153,.056,.006);
  for(let j=0;j<3;j++)box(body,iron,0,1.675-j*.014,.216,.121-j*.026,.006,.006,.002);
  box(body,gunmetal,0,1.573,.221,.018,.12,.021,.004);
  plate(body,alloy,[[-.066,1.421],[-.021,1.517],[.021,1.517],[.066,1.421],
    [.024,1.443],[-.024,1.443]],.139,.081,.006);
  screw(body,0,1.475,.226,.007);
  shell(body,iron,[[.931,.083,.086],[.959,.158,.121],[1.006,.207,.142],[1.065,.21,.139]],.77);
  shell(body,dark,[[1.031,.208,.15],[1.037,.222,.155],[1.119,.22,.155],[1.126,.21,.146]],.63);
  plate(body,gunmetal,[[-.095,1.065],[.095,1.065],[.061,.948],[.028,.914],
    [-.028,.914],[-.061,.948]],.101,.049,.008);
  box(body,alloy,0,1.079,.163,.136,.076,.027,.008);
  box(body,dark,0,1.08,.177,.09,.04,.011,.005);
  box(body,gunmetal,0,1.08,.183,.068,.025,.004,.001);
  for(const s of sides){
    for(let i=0;i<3;i++){
      const a=s*(.57+i*.51);
      const pouch=group(body,.221*Math.sin(a),1.081,.16*Math.cos(a));
      pouch.rotation.y=a;
      box(pouch,graphite,0,0,0,.081,.112,.064,.01);
      box(pouch,iron,0,.02,.031,.079,.051,.014,.005);
      box(pouch,dark,0,-.008,.038,.024,.026,.006,.002);
    }
    const back=group(body,s*.077,1.524,-.183);
    box(back,graphite,0,0,0,.128,.284,.078,.021);
    for(let j=0;j<6;j++)box(back,iron,0,.093-.032*j,-.041,.104,.013,.014,.002);
  }
}

export function armCover(parent,kit,shoulder,elbow,wrist,side){
  const {shell,plate,screw}=kit;
  for(const [start,end,upper] of [[shoulder,elbow,true],[elbow,wrist,false]]){
    const wrap=group(parent,...start);
    const dir=wrap.position.clone().set(...end).sub(wrap.position),length=dir.length();
    wrap.quaternion.setFromUnitVectors(dir.clone().set(0,-1,0),dir.normalize());
    wrap.rotateY(.25*side);
    const sleeve=(mat,profile)=>shell(wrap,mat,profile.map(([t,r])=>[-length*t,r,r*.99]),.86);
    sleeve(dark,[[.96,.041],[.91,.056],[.79,.069],[.4,.085],[.14,.074],[.05,.05]]);
    sleeve(upper?gunmetal:graphite,[[.846,.061],[.8,.077],[.52,.092],[.365,.098],[.2,.091],[.164,.07]]);
    sleeve(upper?iron:alloy,[[.31,.094],[.283,.101],[.204,.095],[.19,.088]]);
    sleeve(iron,[[.93,.048],[.898,.061],[.847,.062],[.823,.059]]);
    const pad=group(wrap,0,-.51*length,.084);
    pad.rotation.x=.112;
    plate(pad,upper?graphite:gunmetal,[[-.059,.19*length],[.055,.19*length],[.067,.09*length],
      [.036,-.268*length],[0,-.31*length],[-.04,-.249*length]],-.028,.035,.005);
    for(let j=-1;j<=1;j++)box(pad,dark,j*.022,.075*length,.013,.009,.092*length,.003,.001);
    screw(pad,0,-.182*length,.014,.005);
  }
}
