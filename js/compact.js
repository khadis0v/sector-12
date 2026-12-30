import * as T from 'three';
import {box,cyl,group,bake,panel} from './mesh.js';
import {paint} from './materials.js';

const halfPi=Math.PI/2,unit=.00126;
// Dimensions in the side elevation. The muzzle centre is (170,212).
const height=y=>.07+(212-y)*unit;
const depth=x=>(x-820)*unit;
function drawing(parent,x=0,y=0){
  const g=group(parent,0,height(y)-parent.position.y,depth(x)-parent.position.z);
  g.scale.setScalar(unit);
  return g;
}

// Bevel a closed silhouette, then turn its thickness across the receiver.
function plate(g,material,points,width,bevel=2,side=0){
  const outline=new T.Shape(points.map(([x,y])=>new T.Vector2(x,-y)));
  const geo=new T.ExtrudeGeometry(outline,{depth:width,bevelSegments:2,
    bevelEnabled:bevel>0,bevelThickness:bevel,bevelSize:bevel,curveSegments:2});
  const piece=new T.Mesh(geo,material);
  piece.rotation.y=-halfPi;piece.position.x=side+width*.5;g.add(piece);
}
function block(g,mat,x,y,length,h,w,r=1,side=0,tilt=0){
  return box(g,mat,side,-y,x,w,h,length,r,tilt);
}
function pin(g,mat,x,y,r,w,side=0){
  cyl(g,mat,side,-y,x,r,w,0,0,halfPi,12);
}
// Project each face along its dominant axis. A single scale keeps the scratches
// the same size across angled extrusions, tiny latches and the long stock.
function finish(part){
  bake(part);
  for(const mesh of part.children){
    if(mesh.material.transparent)continue;
    const {position:p,normal:n,uv}=mesh.geometry.attributes;
    for(let i=0;i<p.count;i+=3){
      let x=0,y=0,z=0;
      for(let j=i;j<i+3;j++){x+=n.getX(j);y+=n.getY(j);z+=n.getZ(j)}
      const end=Math.abs(z)>Math.max(Math.abs(x),Math.abs(y));
      const top=!end&&Math.abs(y)>Math.abs(x);
      for(let j=i;j<i+3;j++){
        const u=end?p.getX(j):p.getZ(j),v=top?p.getX(j):p.getY(j);
        uv.setXY(j,u*2.15,v*2.15);
      }
    }
  }
}
function markings(){
  const map=paint(1024,84,c=>{
    c.fillStyle='#d3cfc6';c.font='bold 30px monospace';
    c.fillText('N',26,48);
    c.fillStyle='#e94527';c.fillRect(51,26,10,10);c.fillRect(51,41,10,10);
    c.font='bold 17px monospace';c.fillText('S12  //  PD-36',82,43);
    for(let i=0;i<3;i++){
      const x=366+46*i;
      c.strokeStyle='#cbc3b4';c.lineWidth=3;c.strokeRect(x,21,32,32);
      c.fillStyle=['#ee4f2e','#d1a353','#ccc9c2'][i];c.fillRect(x+8,29,16,16);
    }
    c.fillStyle='#cfcbc4';c.fillText('S12-036-0048',655,44);
    for(let i=0;i<36;i++)c.fillRect(655+3*i,48,i%4?1:3,11);
  });
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.65});
}

export function compact(m){
  const gun=group(),g=drawing(gun);
  gun.userData.warehouseSteel=true;
  // Share the arena's packed roughness, scuff and normal maps. The camera-space
  // scene supplies the moving reflections, independently of the robot material.
  const steel=(color,roughness,metalness=.89)=>{
    const mat=m.frame.clone();
    mat.color.setHex(color);mat.vertexColors=false;mat.envMap=null;
    mat.normalScale.set(.66,.66);mat.roughness=roughness;mat.metalness=metalness;
    return mat;
  };
  const shell=steel(0x969da4,1.14),edge=steel(0x737982,1.07),shade=steel(0x353942,1.43);
  const charcoal=steel(0x393e47,1.38,.68),red=steel(0xc93222,1.32,.42),wine=steel(0x761b11,1.12,.62);
  const silver=steel(0xbcc0c3,.84),graphite=steel(0x494e56,1.14),black=steel(0x181b1e,1.58,.53);
  const {rubber}=m;
  const label=markings();

  // Short barrel, sloped front shroud and integral hand stop.
  for(const [x,r,l,mat] of [[225,27,105,graphite],[196,32,42,charcoal],[216,35,7,rubber],
    [233,33,12,graphite],[247,35,9,rubber],[174,30,7,charcoal],[170,21,2,rubber]]){
    cyl(g,mat,0,-212,x,r,l,halfPi,0,0,24);
  }
  plate(g,charcoal,[[245,266],[282,274],[257,302],[244,331],[225,325]],56,3);
  plate(g,graphite,[[270,173],[905,173],[947,216],[944,284],[683,292],[317,273],[241,260]],96,4);
  plate(g,shell,[[275,146],[916,146],[925,164],[925,207],[432,207],[407,198],[260,192]],119,5);
  plate(g,edge,[[242,258],[463,251],[504,263],[658,262],[720,279],[926,277],[926,289],[711,301],
    [653,282],[480,282],[454,307],[370,297],[235,272]],126,3);
  plate(g,shell,[[276,148],[352,149],[429,209],[459,209],[536,257],[481,260],[452,302],
    [373,296],[233,266]],130,4);
  // Low open sights and a notched top rail.
  block(g,rubber,604,140,461,10,56,2);
  for(let i=0;i<13;i++)block(g,charcoal,384+i*35,133,23,10,75,2);
  plate(g,graphite,[[294,139],[315,127],[343,127],[367,139]],51,2);
  block(g,rubber,326,126,10,14,9,1);
  plate(g,charcoal,[[794,141],[842,100],[858,142]],40,2);
  block(g,charcoal,881,136,68,24,62,4);
  for(const side of [-1,1])block(g,rubber,901,138,39,34,21,4,side*43);

  // Exposed linkage, moving bolt channel and the machined top strip.
  block(g,charcoal,727,232,330,49,103,4);
  block(g,black,708,197,404,9,124,1);
  block(g,edge,683,186,321,7,125,1);
  block(g,graphite,792,237,222,39,108,3);
  block(g,shell,930,241,53,60,126,3);
  block(g,shell,951,212,63,12,132,2);
  for(const s of [-1,1]){
    const at=v=>s*v;
    for(let i=0;i<11;i++){
      const y=159+i*12;
      const left=Math.max(242,273-i*3.9);
      const right=[324,349,375,398,424,452,479,504,481,470,457][i];
      const rib=(a,b)=>{
        block(g,shade,(a+b)/2,y,b-a,5,3,1,at(68));
        block(g,shell,(a+b)/2,y+2,b-a,4,5,1.8,at(69));
      };
      if(y>230){rib(left,355);rib(390,right)}else rib(left,right);
    }
    block(g,edge,372,265,24,62,8,3,at(68));
    block(g,rubber,372,265,10,45,7,3,at(71));
    block(g,shade,555,179,2,298,2,0,at(66),halfPi);
    for(const x of [423,627,834])block(g,shade,x,178,2,45,2,0,at(65));
    panel(g,label,at(66.5),-165,635,498,40,0,s*halfPi);
    block(g,black,655,190,355,4,7,1,at(66));
    for(const x of [489,785,809]){
      block(g,shade,x,177,24,24,6,2,at(65));
      pin(g,graphite,x,177,9,7,at(69));pin(g,silver,x,177,5,4,at(73));
      block(g,rubber,x,177,7,2,2,0,at(75),-.67);
    }
    for(const x of [698,726,795,825,862,891]){
      block(g,black,x,242,14,44,8,1,at(55));
      pin(g,graphite,x,237,8,5,at(60));pin(g,silver,x,237,3,4,at(63));
    }
    block(g,shade,750,264,83,4,6,1,at(60));
    block(g,black,819,236,64,10,11,2,at(66),-.59);
    block(g,silver,817,232,43,3,6,1,at(72),-.59);
    pin(g,graphite,746,254,13,9,at(64));pin(g,black,746,254,9,5,at(71));
    block(g,edge,930,244,23,25,3,1,at(67));
    block(g,red,930,244,18,19,3,1,at(69));
    block(g,shell,930,244,13,14,3,1,at(71));
    block(g,graphite,930,244,4,10,2,0,at(73),.52);
    plate(g,red,[[864,201],[875,201],[870,206]],2,0,at(65));
  }

  // Twin grips and open trigger guard.
  plate(g,shell,[[337,281],[403,289],[393,331],[374,549],[277,536],[306,385]],88,6);
  plate(g,shell,[[588,286],[718,297],[742,316],[735,333],[768,470],[768,550],[627,550],
    [625,439],[608,354]],99,5);
  plate(g,edge,[[433,301],[481,289],[470,321],[509,357],[581,357],[613,339],[618,351],
    [586,368],[505,368]],47,2);
  plate(g,charcoal,[[532,282],[556,282],[568,317],[561,340],[547,351],[538,346],[548,326],[548,306]],22,2);
  for(const s of [-1,1]){
    for(let i=0;i<10;i++){
      const y=386+i*11;
      block(g,edge,349-i*1.53,y,86,7,7,2,s*46,.14);
      block(g,shade,349-i*1.53,y-3,85,2,5,0,s*49,.14);
      const left=622+Math.min(i*2,9),right=746+Math.min(i*2.7,21);
      block(g,edge,(left+654)/2,y+12,654-left,7,7,2,s*52);
      block(g,edge,(709+right)/2,y+12,right-709,7,7,2,s*52);
    }
    for(let i=0;i<7;i++)block(g,shade,678,404+i*16,31,2,3,0,s*55);
    for(const x of [659,699])block(g,shade,x,451,2,129,3,0,s*55);
    block(g,shade,676,351,133,2,3,0,s*55);
    block(g,red,662,356,54,3,3,0,s*55);
    pin(g,graphite,347,357,5,4,s*50);pin(g,charcoal,612,345,8,6,s*54);
    for(const a of [-1,1])plate(g,red,[[348+a*11,357],[348+a*23,348],[348+a*23,366]],2,0,s*51);
    for(const x of [289,307,325,343,361,635,731,749,762]){
      block(g,charcoal,x,x<400?528+(x-288)*.14:540,8,21,3,0,s*(x<400?51:56),-.56);
    }
  }

  for(let i=0;i<10;i++){
    block(g,edge,390-i*.97,392+i*11,9,7,80,2);
    block(g,edge,750+Math.min(i*2.7,18),398+i*11,11,7,96,2);
  }

  // Telescoping stock with a scalloped shoulder and ribbed butt pad.
  block(g,edge,1202,245,488,40,53,9);
  block(g,shell,1203,232,486,17,60,6);
  block(g,shade,1203,246,485,8,56,3);
  block(g,graphite,978,244,30,48,74,5);
  block(g,silver,993,242,5,45,68,2);
  block(g,black,1208,225,393,5,26,2);
  for(let i=0;i<7;i++)block(g,edge,1049+i*53,222,21,3,17,1);
  for(const side of [-1,1]){
    block(g,silver,1196,236,394,3,3,1,side*30);
    block(g,black,1202,251,385,6,3,1,side*27);
    for(const [x,y,t] of [[307,259,71],[409,270,71],[454,230,71],[710,288,66],[908,284,66],[979,243,38]]){
      pin(g,black,x,y,6,4,side*t);
      pin(g,silver,x,y,4.2,3,side*(t+2));
      block(g,black,x,y,5,1.6,1,0,side*(t+4),x*.5);
    }
    for(let i=0;i<4;i++)block(g,black,853+i*13,170,7,23,4,1,side*65,-.25);
    block(g,edge,795,283,117,6,3,1,side*66,-.02);
  }
  block(g,graphite,929,182,6,34,101,2);
  for(let i=0;i<4;i++)block(g,black,933,171+i*7,4,3,85,1);
  plate(g,shell,[[1409,228],[1455,222],[1577,222],[1589,299],[1544,314],[1518,288],[1474,269],[1409,264]],60,5);
  plate(g,edge,[[1477,270],[1554,288],[1587,298],[1606,520],[1558,523],[1515,347],
    [1522,322],[1506,299]],68,4);
  block(g,shell,1563,404,34,231,77,5,0,-.17);
  block(g,charcoal,1591,413,19,215,70,4,0,-.083);
  for(let i=0;i<12;i++)block(g,charcoal,1583+i*1.46,308+i*18,27,7,79,1,0,.52);
  for(const s of [-1,1]){
    pin(g,graphite,1538,366,7,6,s*38);
    for(let i=0;i<3;i++)plate(g,red,[[1559,244+i*10],[1569,244+i*10],[1564,250+i*10]],3,0,s*36);
  }
  finish(gun);

  const bolt=group(gun);bolt.name='bolt';
  const slider=drawing(bolt);
  block(slider,graphite,609,232,97,46,141,5);
  block(slider,charcoal,683,222,29,51,144,5);
  for(const s of [-1,1]){
    block(slider,black,683,222,17,24,5,2,s*74);
    block(slider,silver,683,218,10,3,3,1,s*77);
    for(let i=0;i<12;i++)block(slider,charcoal,572+6.6*i,232,2,31,3,0,s*72);
  }
  finish(bolt);

  const mag=group(gun,0,height(530),depth(684));mag.name='magazine';
  const insert=drawing(mag);
  block(insert,wine,684,647,93,260,86,6);
  block(insert,red,684,652,86,249,92,3);
  block(insert,wine,684,776,97,10,98,2);
  for(const s of [-1,1]){
    block(insert,wine,679,650,21,156,3,1,s*47);
    for(let i=0;i<4;i++)block(insert,red,679,577+i*48,20,5,5,1,s*49);
    for(let i=0;i<8;i++)block(insert,silver,711,560+i*20,6,25,3,0,s*48,-.68);
  }
  finish(mag);
  return gun;
}
