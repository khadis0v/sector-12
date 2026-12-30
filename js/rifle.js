import * as T from 'three';
import {group,box as beveled,cyl,link,panel,bake} from './mesh.js';
import {sign,paint} from './materials.js';
const q=Math.PI/2,coal=0x14191c,iron=0x384043;
function scope(g,m,accent,detail,sniper){
  const box=beveled,y=.274;
  const tube=(mat,z,r,d)=>cyl(g,mat,0,y,z,r,d,q,0,0,detail?32:12);
  box(g,m.black,0,.165,-.062,.129,.038,.324,.008);
  tube(m.graphite,-.059,.054,.368);
  for(const z of [-.169,.043]){
    box(g,accent,0,.195,z,.096,.073,.043,.009);
    tube(accent,z,.068,.039);
    if(detail)for(const s of [-1,1]){
      box(g,m.black,.067*s,y,z,.026,.057,.036,.006);
      cyl(g,m.silver,.082*s,y,z,.009,.009,0,0,q,6);
      cyl(g,m.black,.068*s,.17,z,.019,.018,0,0,q,8);
    }
  }
  if(sniper){
    tube(m.graphite,-.354,.091,.265);
    tube(m.black,-.498,.12,.17);
    for(const z of [-.56,-.52,-.303])tube(m.silver,z,z<-.4?.122:.093,.014);
    tube(m.graphite,.173,.108,.073);
    tube(m.silver,.194,.11,.015);
  }
  tube(m.black,-.293,.082,.138);
  tube(iron,-.363,.084,.013);
  tube(m.black,.121,.078,.115);
  tube(accent,.097,.079,.011);
  tube(m.graphite,.177,.084,.039);
  tube(0x0d1218,.199,.073,.011);
  if(!detail)return;
  // Tinted ocular with a curved studio reflection and a recessed black gasket.
  const glass=paint(192,192,c=>{
    const f=c.createRadialGradient(64,43,9,91,96,109);
    f.addColorStop(0,'#83c6c7');f.addColorStop(.24,'#2d626b');
    f.addColorStop(.57,'#102537');f.addColorStop(1,'#080e15');
    c.fillStyle=f;c.fillRect(0,0,192,192);
    c.strokeStyle='#c9f8ff79';c.lineWidth=3;
    c.beginPath();c.arc(103,95,82,3.54,5.13);c.stroke();
  });
  const lens=new T.MeshPhysicalMaterial({color:0x6799ae,emissive:0xffffff,emissiveMap:glass,emissiveIntensity:.46,
    metalness:.64,roughness:.141,clearcoat:1,clearcoatRoughness:.082});
  tube(lens,.205,.061,.003);
  for(let i=0;i<34;i++){
    const t=i*Math.PI/17;
    box(g,m.rubber,Math.cos(t)*.077,y+Math.sin(t)*.077,.141,.009,.008,.045,.002,0,0,t);
  }
  for(const t of [0,q,-q]){
    const knob=group(g,0,y,-.066);knob.rotation.z=t;
    cyl(knob,m.graphite,0,.072,0,.039,.068);
    cyl(knob,accent,0,.084,0,.041,.009);
    cyl(knob,m.rubber,0,.11,0,.046,.039);
    cyl(knob,iron,0,.132,0,.033,.005);
    for(let i=0;i<18;i++){
      const a=i*Math.PI/9;
      box(knob,iron,Math.sin(a)*.045,.112,Math.cos(a)*.045,.005,.033,.005,0,0,a);
    }
    box(knob,0xe9e3ce,0,.134,.019,.003,.004,.018);
  }
}
// Graphite service model for the guards and a sand-coloured first-person model.
export function rifle(m,detail=true,player=false,sniper=false){
  // At opponent scale the smallest rail bevels project to a fraction of a pixel.
  const box=detail?beveled:(p,mat,x,y,z,w,h,d,r,rx,ry,rz)=>beveled(p,mat,x,y,z,w,h,d,0,rx,ry,rz);
  const g=group(),painted=sniper?m.armor:player?m.sand:m.armor,trim=sniper?m.silver:m.bronze,k=m.graphite;
  box(g,painted,0,-.013,-.092,.131,.126,.52,.021);
  box(g,painted,0,.065,-.093,.144,.123,.601,.028);
  box(g,k,0,.066,-.584,.108,.122,.45,.023);
  box(g,painted,0,.07,-.584,.126,.124,.431,.027);
  box(g,m.rubber,0,-.168,.059,.089,.256,.108,.019,-.296);
  box(g,trim,0,-.292,.099,.098,.021,.124,.006,-.29);
  box(g,k,0,-.121,-.09,.038,.017,.19,.007);
  box(g,k,0,-.08,-.174,.036,.09,.015,.006,-.13);
  box(g,trim,0,-.078,-.059,.022,.066,.016,.005,-.32);
  // Skeleton stock and adjustable comb.
  cyl(g,k,0,.06,.36,.049,.336,q);
  for(const z of [.222,.264])cyl(g,trim,0,.06,z,.061,.021,q);
  box(g,painted,0,.065,.492,.105,.103,.313,.018);
  box(g,k,0,.117,.508,.095,.032,.257,.012);
  box(g,painted,0,-.022,.628,.111,.275,.081,.017,-.09);
  box(g,m.rubber,0,-.029,.674,.119,.297,.038,.013,-.09);
  link(g,painted,[0,-.126,.603],[0,.026,.405],.039,.056);
  box(g,k,0,.136,-.291,.07,.022,.979,.004);
  cyl(g,k,0,.07,-.961,.026,.384,q);
  for(const z of [-.803,-.874,-1.035])cyl(g,trim,0,.07,z,.035,.022,q);
  cyl(g,m.black,0,.07,-1.137,.044,.194,q);
  cyl(g,coal,0,.07,-1.235,.027,.005,q);
  for(const s of [-1,1]){
    box(g,trim,.071*s,.035,-.338,.013,.067,.039,.004);
    box(g,k,.064*s,.07,-.571,.009,.043,.339,.004);
    for(let i=0;i<5;i++)box(g,painted,.068*s,.071,-.431-i*.07,.012,.048,.019,.002,-.19);
    box(g,trim,.069*s,.083,-.048,.014,.024,.293,.005);
    box(g,k,.074*s,.068,-.066,.014,.048,.247,.006);
    box(g,trim,.069*s,-.027,-.241,.009,.051,.082,.004);
  }
  if(sniper){
    cyl(g,k,0,.07,-1.34,.033,.32,q);
    cyl(g,m.black,0,.07,-1.54,.065,.201,q);
    for(let i=0;i<5;i++)cyl(g,iron,0,.07,-1.46-i*.033,.069,.01,q);
    for(const s of [-1,1])link(g,k,[s*.044,.018,-.72],[s*.079,-.084,-1.17],.016);
  }
  scope(g,m,trim,detail,sniper);
  if(detail){
    for(let i=0;i<37;i++)box(g,i<18?iron:trim,0,.149,.182-i*.026,.085,.014,.014,.002);
    for(const s of [-1,1]){
      for(let j=0;j<12;j++)box(g,trim,.064*s,.024,-.437-j*.026,.021,.023,.013,.003);
      for(const z of [-.305,-.18,.08,.142]){
        cyl(g,k,.074*s,.012,z,.012,.013,0,0,q,12);
        cyl(g,trim,.081*s,.012,z,.007,.004,0,0,q,6);
        cyl(g,coal,.085*s,.012,z,.003,.004,0,0,q,6);
      }
      for(let j=0;j<4;j++)box(g,coal,.043*s,.07,-1.104-j*.033,.005,.026,.018,.002,.22);
      link(g,k,[s*.042,.003,-.499],[s*.042,-.086,-.56],.024,.024);
      link(g,k,[s*.042,-.086,-.56],[s*.042,.006,-.723],.027,.023);
      for(let j=0;j<7;j++)box(g,iron,.043*s,-.139-j*.019,.041+j*.006,.009,.009,.089,.003,-.14);
    }
    cyl(g,iron,0,.078,.21,.062,.025,q);
    box(g,k,0,.128,.194,.179,.023,.032,.006);
    box(g,trim,0,.128,.213,.112,.014,.01,.004);
    panel(g,sign(sniper?'SR   5':'AR   12','#f5e9d1','',119),-.077,-.019,-.058,.136,.047,0,-q);
    panel(g,sign('S12','#261b0c','',157),-.077,-.026,-.241,.068,.035,0,-q);
  }
  bake(g);
  if(detail){
    const bolt=group(g,-.085,.066,.028);
    box(bolt,trim,0,0,0,.029,.029,.163,.006);
    box(bolt,k,-.027,0,0,.025,.042,.063,.003);
    for(let i=-2;i<=2;i++)box(bolt,m.silver,-.04,0,i*.011,.004,.032,.004);
    bake(bolt);bolt.name='bolt';
  }
  const magazine=group(g,0,-.039,-.253);
  box(magazine,k,0,-.119,-.011,.101,.239,.174,.011,.096);
  box(magazine,k,0,-.274,-.048,.103,.136,.177,.011,.34);
  box(magazine,player?m.black:trim,0,-.346,-.072,.115,.029,.189,.006,.34);
  for(let i=0;i<4;i++){
    box(magazine,iron,0,-.143,.047-i*.039,.109,.177,.011,.004,.096);
    box(magazine,iron,0,-.272,.011-i*.039,.109,.118,.011,.004,.34);
  }
  bake(magazine);magazine.name='magazine';
  if(sniper)magazine.scale.y=.5;
  return g;
}
