import * as T from 'three';
import {coatedLens} from './gun-mesh.js';
import {group,box,cyl,link} from './mesh.js';
import {paint} from './materials.js';
import {carbine} from './carbine.js';
import {plate,slot,turn,driver,finish} from './gun-mesh.js';
import {q,finishes,assembled,stamp,rail} from './long-gun.js';

function chassis(g,c){
  const {blue,steel,grip,shell,recess}=c;
  plate(g,shell,[[-.38,.074],[.13,.074],[.17,.047],[.152,-.041],[.023,-.057],
    [-.021,-.039],[-.139,-.04],[-.157,-.093],[-.354,-.089]],.133,.006);
  cyl(g,blue,0,.074,-.117,.063,.563,q,0,0,32);
  box(g,steel,0,.124,-.123,.111,.031,.529,.005);
  rail(g,c,.144,.139,20);
  for(const s of [-1,1]){
    plate(g,steel,slot(-.098,.083,.32,.067),.008,.002,s*.06);
    plate(g,recess,slot(-.098,.083,.301,.056),.006,.002,s*.065);
    plate(g,blue,slot(-.252,-.044,.162,.046),.006,.002,s*.074);
    plate(g,shell,slot(-.252,-.044,.146,.033),.005,.002,s*.078);
    for(const z of [-.333,-.16,.093])driver(g,c,s*.073,.012,z,.012);
    for(let i=0;i<5;i++)box(g,steel,s*.068,.082,-.293-i*.015,.009,.054,.008,0,-.21);
  }
  stamp(g,'S12   M-5','NR  023711    SR',-.074,.013,-.024,.178);
  plate(g,grip,[[-.024,-.045],[.104,-.041],[.082,-.084],[.143,-.279],
    [.059,-.278],[-.003,-.123]],.073,.007);
  plate(g,blue,[[-.152,-.041],[-.133,-.118],[-.108,-.13],[.008,-.13],[.02,-.099],
    [-.014,-.114],[-.115,-.114],[-.135,-.045]],.029);
  plate(g,steel,[[-.064,-.037],[-.047,-.036],[-.048,-.072],[-.074,-.099],[-.058,-.068]],.015);
  // Hinge and adjustable cheek piece, with daylight between the supports.
  box(g,blue,0,.013,.177,.125,.117,.037,.006);
  cyl(g,steel,-.059,.018,.174,.022,.132,0,0,0,20);
  plate(g,shell,[[.193,.047],[.465,.048],[.585,.067],[.632,.034],[.629,-.124],
    [.566,-.124],[.401,-.036],[.194,-.036]],.096,.005,0,[slot(.338,.007,.176,.041),
      [[.465,-.031],[.57,-.031],[.57,-.081]]]);
  for(const z of [.397,.546])cyl(g,steel,0,.066,z,.016,.081);
  box(g,grip,0,.115,.475,.119,.054,.233,.017);
  box(g,grip,0,-.029,.652,.125,.271,.044,.014,-.06);
  for(const z of [.239,.571])driver(g,c,-.054,-.008,z,.017);
}

function foreEnd(g,c){
  const {blue,steel,edge,shell,recess}=c;
  turn(g,blue,.071,[[-1.533,.026],[-1.29,.029],[-1.209,.033],[-.812,.037],[-.426,.046],[-.377,.054]],32);
  for(const z of [-.989,-.965,-.943,-.398])cyl(g,steel,0,.071,z,z<-.8?.041:.055,.013,q,0,0,32);
  const cuts=Array.from({length:6},(_,i)=>slot(-.43-i*.083,.069,.061,.033));
  for(const s of [-1,1]){
    plate(g,shell,[[-.925,.041],[-.904,.111],[-.383,.111],[-.37,.015],
      [-.459,-.017],[-.857,.001]],.013,.003,s*.061,cuts);
    for(const z of [-.885,-.412])driver(g,c,s*.069,.026,z,.009);
    // Folded bipod legs taper toward the muzzle.
    cyl(g,steel,s*.078,.017,-.843,.031,.04,0,0,q,20);
    link(g,blue,[s*.077,.012,-.85],[s*.078,-.048,-1.167],.017);
    link(g,steel,[s*.078,-.045,-1.16],[s*.078,-.067,-1.267],.012);
    cyl(g,c.grip,s*.078,-.067,-1.266,.021,.042,q+.17);
  }
  box(g,blue,0,.011,-.644,.107,.026,.478,.005);
  box(g,shell,0,.111,-.644,.112,.018,.522,.004);
  rail(g,c,.125,-.398,19);
  // Muzzle brake with recessed ports and a narrow bright crown.
  turn(g,steel,.071,[[-1.667,.018],[-1.667,.044],[-1.656,.053],[-1.495,.053],
    [-1.474,.044],[-1.461,.044],[-1.459,.026]],28);
  cyl(g,recess,0,.071,-1.661,.021,.004,q);
  for(const z of [-1.644,-1.606,-1.568,-1.53]){
    cyl(g,blue,0,.071,z,.054,.024,q,0,0,28);
    for(const s of [-1,1])box(g,recess,s*.053,.071,z,.003,.041,.021,.001);
    box(g,recess,0,.124,z,.034,.003,.015);
  }
  cyl(g,edge,0,.071,-1.47,.045,.005,q,0,0,24);
}

function turret(g,c,y,z,angle){
  const t=group(g,0,y,z);t.rotation.z=angle;
  for(const [mat,h,r,d] of [[c.blue,.061,.048,.045],[c.steel,.082,.046,.023],
    [c.grip,.109,.049,.034],[c.blue,.129,.045,.007],[c.steel,.134,.033,.005]]){
    cyl(t,mat,0,h,0,r,d,0,0,0,36);
  }
  for(let i=0;i<36;i++){
    const a=2*Math.PI*i/36,x=Math.sin(a),z=Math.cos(a);
    box(t,c.steel,x*.049,.109,z*.049,.004,.028,.003,0,0,a);
    box(t,c.edge,x*.046,.083,z*.046,.0019,i%3?.006:.014,.001,0,0,a);
  }
  box(t,c.recess,0,.136,0,.006,.003,.038,0,0,.42);
}

function optic(g,c){
  const {blue,steel,edge,grip,recess,brass}=c,y=.276;
  const sleeve=(m,z,r,d)=>cyl(g,m,0,y,z,r,d,q,0,0,48);
  turn(g,blue,y,[[-.635,.086],[-.635,.103],[-.623,.107],[-.45,.107],[-.414,.102],
    [-.302,.061],[-.278,.053],[.006,.053],[.062,.081],[.141,.088],[.141,.068]],48);
  for(const z of [-.247,-.021]){
    box(g,steel,0,.176,z,.132,.029,.052,.004);
    box(g,blue,0,.201,z,.101,.046,.052,.004);
    sleeve(steel,z,.066,.049);
    for(const s of [-1,1]){
      box(g,blue,s*.066,y,z,.021,.032,.049,.005);
      for(const dz of [-.012,.012])driver(g,c,s*.075,y,z+dz,.006);
      driver(g,c,s*.068,.176,z,.012);
    }
  }
  for(const a of [0,q,-q])turret(g,c,y,-.132,a);
  for(const [z,r] of [[-.62,.108],[-.54,.108],[-.473,.108],[-.314,.068],[.036,.075],[.111,.087]])
    sleeve(steel,z,r,.008);
  sleeve(brass,-.59,.108,.004);sleeve(brass,.118,.089,.004);
  sleeve(grip,.077,.089,.064);
  turn(g,grip,y,[[.121,.08],[.125,.089],[.137,.093],[.193,.093],[.202,.09],
    [.204,.077],[.196,.073],[.161,.073],[.157,.068]],56);
  for(let i=0;i<60;i++){
    const a=i*Math.PI/30,x=Math.cos(a),v=Math.sin(a);
    box(g,blue,x*.089,y+v*.089,.077,.004,.006,.055,0,0,0,a);
    box(g,i%5?steel:edge,x*.093,y+v*.093,.151,.002,.003,i%5?.011:.022,0,0,0,a);
  }
  for(const z of [.173,.183,.193]){
    turn(g,recess,y,[[z-.002,.075],[z,.071],[z+.002,.075]],48);
  }
  sleeve(recess,.155,.077,.006);
  sleeve(recess,-.614,.09,.005);
}

function ocular(g){
  // A convex coated lens picks up highlights from the warehouse as the view rotates.
  const map=paint(256,256,ctx=>{
    const f=ctx.createRadialGradient(73,52,4,125,133,145);
    for(const [p,col] of [[0,'#83adc5'],[.27,'#385776'],[.59,'#111f35'],[.83,'#202733'],[1,'#080d15']])
      f.addColorStop(p,col);
    ctx.fillStyle=f;ctx.fillRect(0,0,256,256);
    ctx.strokeStyle='#97ddfc80';ctx.lineWidth=2;ctx.beginPath();ctx.arc(126,127,111,3.54,5.25);ctx.stroke();
    ctx.strokeStyle='#ffad584b';ctx.lineWidth=6;ctx.beginPath();ctx.arc(127,122,108,.8,1.67);ctx.stroke();
  });
  const mat=new T.MeshStandardMaterial({color:0x577da5,emissive:0xffffff,
    emissiveMap:map,emissiveIntensity:.47,roughness:.146,metalness:.86,envMapIntensity:.5});
  const geo=new T.SphereGeometry(.205,48,10,0,Math.PI*2,0,.37);
  const {position,uv}=geo.attributes;
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/.151,.5-position.getZ(i)/.151);
  const lens=new T.Mesh(geo,coatedLens(mat));
  lens.rotation.x=q;lens.position.set(0,.276,-.027);g.add(lens);
}

export function rifle(m,detail=true,player=false,sniper=false){
  if(!sniper)return carbine(m,detail);
  const g=group(),c=finishes(m);
  chassis(g,c);foreEnd(g,c);optic(g,c);
  finish(g);ocular(g);
  // The axis is concentric with the bore so the handle can lift before withdrawal.
  const bolt=group(g,0,.077,.105);bolt.name='bolt';
  cyl(bolt,c.edge,0,0,-.142,.048,.405,q,0,0,28);
  cyl(bolt,c.steel,0,0,.016,.053,.077,q,0,0,28);
  cyl(bolt,c.blue,0,0,.063,.042,.026,q,0,0,24);
  cyl(bolt,c.recess,0,0,.077,.027,.005,q,0,0,24);
  cyl(bolt,c.red,0,0,.08,.011,.003,q);
  link(bolt,c.steel,[.035,.001,.025],[.142,-.081,.067],.016);
  const knob=group(bolt,.152,-.089,.072);knob.rotation.z=.92;
  cyl(knob,c.grip,0,0,0,.034,.082,0,0,0,24);
  for(let j=-2;j<=2;j++)cyl(knob,c.steel,0,j*.014,0,.035,.005,0,0,0,24);
  finish(bolt);
  const mag=group(g,0,-.041,-.245);mag.name='magazine';
  box(mag,c.steel,0,-.102,0,.104,.219,.183,.009);
  for(let i=-1;i<=1;i++)box(mag,c.blue,0,-.119,i*.047,.112,.152,.027,.005);
  box(mag,c.grip,0,-.209,0,.118,.027,.193,.006);
  finish(mag);
  return assembled(g,c);
}
