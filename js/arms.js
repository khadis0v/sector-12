import * as T from 'three';
import {group,bake,box,cyl,panel} from './mesh.js';
import {paint,sign} from './materials.js';

const q=Math.PI/2;
function ink(){
  const map=paint(768,144,(c,w,h)=>{
    c.fillStyle='#edf0f3';c.fillRect(0,0,w,h);
    c.fillStyle='#b8bec7';c.fillRect(0,99,w,45);
    c.fillStyle='#151623';c.fillRect(0,0,w,9);
    c.lineWidth=14;c.strokeStyle='#151623';
    for(let x of [126,214,302,390]){
      if(x>214)c.lineWidth=2;
      c.beginPath();c.moveTo(x,24);c.lineTo(x+66,89);c.moveTo(x+66,24);c.lineTo(x,89);c.stroke();
    }
    for(let x=112;x<=326;x+=5)c.fillRect(x,104,x%3===0?3:2,24);
    for(let x of [54,457,584,704])for(let i=0;i<8;i++){
      c.fillRect(x+i%3*12,32+Math.floor(i/3)*12,8,8);
    }
    for(const x of [19,510,640])for(let y of [83,118]){
      c.fillRect(x,y,21,3);c.fillRect(x+9,y-9,3,21);
    }
    c.fillStyle='#171822';c.font='bold 22px monospace';c.fillText('S12',350,124);
    ['#56d8e6','#695cb3','#b7f5ea','#edbada'].forEach((a,i)=>{
      c.fillStyle=a;c.fillRect(474,95+i*8,80,5);c.fillRect(554,99+i*8,67,5);
    });
  });
  return new T.MeshPhysicalMaterial({map,metalness:.24,roughness:.34,clearcoat:.6,iridescence:.24});
}

export function pistol(m){
  const g=group(),k=m.graphite,black=m.rubber;
  const white=new T.MeshPhysicalMaterial({color:0xf9fbff,metalness:.26,roughness:.29,clearcoat:.56});
  box(g,k,0,-.01,-.086,.126,.055,.504,.011);
  box(g,black,0,-.163,.095,.113,.285,.171,.026,-.197);
  box(g,k,0,-.117,-.092,.039,.017,.155,.006);
  box(g,k,0,-.068,-.173,.039,.107,.026,.008);
  box(g,k,0,-.076,-.049,.021,.063,.023,.006,-.44);
  box(g,k,0,.007,.188,.09,.028,.129,.01,-.17);
  for(let i=0;i<8;i++)box(g,k,0,-.045,-.192-i*.018,.085,.014,.013,.003);
  const pattern=ink();
  for(const s of [-1,1]){
    for(let j=0;j<10;j++)box(g,k,.054*s,-.104-j*.013,.055+j*.003,.012,.007,.064,.002);
    for(const [i,color] of [0x9bdedf,0xf5c1f3,0x64becd].entries())
      box(g,color,.057*s,-.246-i*.008,.107,.004,.004,.089);
  }
  bake(g);
  const bolt=group(g,0,.064,0);
  bolt.name='bolt';
  box(bolt,white,0,0,-.098,.151,.117,.601,.016);
  box(bolt,k,0,.053,-.148,.075,.009,.449,.004);
  box(bolt,m.silver,0,.054,-.073,.092,.012,.13,.004);
  cyl(bolt,k,0,.008,-.397,.029,.016,q);
  box(bolt,white,0,.073,-.355,.02,.031,.034,.003);
  box(bolt,0xfa6e35,0,.078,-.337,.011,.017,.006);
  for(const s of [-1,1]){
    panel(bolt,pattern,.076*s,0,-.205,.371,.095,0,s*q);
    box(bolt,k,.044*s,.068,.134,.043,.039,.069,.004);
    box(bolt,white,.044*s,.07,.17,.011,.012,.004);
    for(let i=0;i<10;i++)box(bolt,m.silver,.076*s,-.006,.002+i*.018,.009,.081,.008,.001,-.216);
    box(bolt,m.silver,.081*s,.023,.133,.023,.038,.108,.009,.18);
    cyl(bolt,k,.094*s,.023,.155,.014,.009,0,0,q,12);
    cyl(bolt,white,.1*s,.023,.155,.009,.005,0,0,q,12);
  }
  panel(bolt,pattern,0,0,.203,.124,.063);
  box(bolt,k,0,.002,.22,.034,.062,.047,.007,-.45);
  bake(bolt);
  const mag=group(g,0,-.272,.122);mag.name='magazine';
  box(mag,k,0,.047,-.015,.095,.151,.13,.009,-.197);
  box(mag,m.black,0,-.029,0,.124,.031,.178,.005);
  bake(mag);return g;
}

export function shotgun(m){
  const g=group(),k=m.graphite,stock=m.steel(0x76452c);
  stock.roughness=.47;stock.metalness=.22;
  box(g,k,0,.018,-.095,.177,.177,.556,.028);
  box(g,stock,0,.045,.36,.117,.138,.395,.034,.15);
  box(g,m.rubber,0,.02,.558,.13,.231,.061,.013);
  box(g,k,0,-.102,.074,.11,.223,.126,.02,-.25);
  box(g,m.black,0,-.108,-.056,.045,.027,.194,.006);
  for(const y of [.065,-.047])cyl(g,m.black,0,y,-.793,.052,y>0?1.03:.903,q,0,0,24);
  for(const z of [-1.22,-.428]){
    box(g,k,0,.007,z,.119,.232,.053,.024);
    cyl(g,k,0,.065,z,.066,.059,q);
  }
  box(g,k,0,.122,-.55,.036,.023,1.375,.005);
  box(g,0xf99225,0,.146,-1.2,.018,.024,.021);
  box(g,m.black,0,.118,.089,.147,.044,.127,.009);
  for(const s of [-1,1])box(g,k,s*.048,.152,.106,.034,.057,.086,.007);
  for(let i=0;i<4;i++){
    const z=-.174+i*.078;
    cyl(g,0xb53521,-.105,.036,z,.032,.141,0,0,.095);
    cyl(g,m.bronze,-.111,.108,z,.034,.031);
    cyl(g,0x8e6134,-.111,.125,z,.015,.004);
    box(g,k,-.106,.02,z,.079,.04,.063,.006);
  }
  panel(g,sign('P 06','#eeeadd','',148),-.09,.021,-.305,.084,.047,0,-q);
  bake(g);
  const pump=group(g,0,-.05,-.764);pump.name='bolt';
  box(pump,stock,0,0,0,.181,.159,.39,.043);
  for(let i=0;i<11;i++)box(pump,k,0,-.011,-.163+i*.032,.186,.149,.01,.004);
  bake(pump);
  const mag=group(g,0,-.074,-.241);mag.name='magazine';
  box(mag,k,0,-.073,0,.139,.174,.198,.015);
  for(let i=0;i<4;i++)box(mag,m.black,0,-.083,-.065+.043*i,.15,.117,.013,.003);
  box(mag,m.black,0,-.164,0,.157,.025,.211,.008);
  bake(mag);return g;
}
