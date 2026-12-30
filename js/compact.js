import * as T from 'three';
import {group,box,cyl,panel} from './mesh.js';
import {paint} from './materials.js';
import {plate,slot,turn,finish,driver} from './gun-mesh.js';

const q=Math.PI/2,sides=[-1,1];
const eyeHeight=.307,eyeZ=-.123;

function finishes(m){
  const coat=(color,roughness,metalness=.78)=>{
    const mat=m.frame.clone();
    mat.envMap=null;mat.color.setHex(color);
    mat.normalScale.set(.35,.35);
    mat.roughness=roughness;mat.metalness=metalness;
    return mat;
  };
  return {
    shell:coat(0x707880,1.3),steel:coat(0x51575c,1.26,.86),
    edge:coat(0x9a9d9a,1.06,.92),oxide:coat(0x373d42,1.55),
    grip:coat(0x333635,2.1,.14),recess:coat(0x11151a,1.74,.35),
    brass:coat(0xc89346,1.22,.7)
  };
}

function stencil(width,height,draw){
  return new T.MeshStandardMaterial({map:paint(width,height,draw),transparent:true,
    depthWrite:false,roughness:.72});
}

// The window follows the same curved profile as the stepped metal bezel.
// Keep the middle of the coating clear so targets retain their contrast.
function windowShape(rx,ry){
  const s=new T.Shape();
  s.moveTo(-.64*rx,-ry);s.lineTo(.64*rx,-ry);
  s.bezierCurveTo(.845*rx,-ry,rx,-.69*ry,rx,.02*ry);
  s.bezierCurveTo(rx,.97*ry,.84*rx,ry,0,ry);
  s.bezierCurveTo(-.84*rx,ry,-rx,.97*ry,-rx,.02*ry);
  s.bezierCurveTo(-rx,-.69*ry,-.845*rx,-ry,-.64*rx,-ry);
  return s;
}

function reflex(g,c){
  const {oxide,recess,steel,shell,grip,brass}=c;
  const optic=group(g,0,eyeHeight,eyeZ);
  function frame(mat,w,h,u,v,z,d,bevel){
    const s=windowShape(w,h);
    s.holes.push(windowShape(u,v));
    const geo=new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:true,
      bevelSize:bevel,bevelThickness:bevel,bevelSegments:1,curveSegments:9});
    const mesh=new T.Mesh(geo,mat);mesh.position.z=z;optic.add(mesh);
  }
  frame(oxide,.109,.089,.098,.078,-.021,.042,.0018);
  frame(steel,.107,.087,.102,.082,.021,.002,.00065);
  frame(recess,.099,.079,.095,.075,-.011,.023,.0007);
  frame(steel,.096,.076,.0945,.0745,.011,.001,.00025);
  const lens=new T.ShapeGeometry(windowShape(.096,.076),12);
  const {position:p,uv}=lens.attributes;
  for(let i=0;i<p.count;i++)uv.setXY(i,.5+p.getX(i)/.192,.5+p.getY(i)/.152);
  const coating=paint(512,512,ctx=>{
    const tint=ctx.createRadialGradient(256,260,45,256,258,300);
    tint.addColorStop(0,'rgba(76,166,181,.018)');
    tint.addColorStop(.58,'rgba(43,126,150,.065)');
    tint.addColorStop(.78,'rgba(15,77,115,.21)');
    tint.addColorStop(1,'rgba(10,26,47,.65)');
    ctx.fillStyle=tint;ctx.fillRect(0,0,512,512);
    const glare=ctx.createLinearGradient(0,0,152,196);
    glare.addColorStop(0,'rgba(209,255,255,.35)');
    glare.addColorStop(.68,'rgba(190,234,255,.08)');
    glare.addColorStop(.7,'rgba(159,222,255,.01)');
    glare.addColorStop(1,'rgba(190,234,255,0)');
    ctx.fillStyle=glare;ctx.fillRect(0,0,512,512);
  });
  const glass=new T.Mesh(lens,new T.MeshBasicMaterial({map:coating,transparent:true,
    depthWrite:false,toneMapped:false,side:T.DoubleSide,forceSinglePass:true}));
  optic.add(glass);

  // Contoured feet straddle a recessed emitter, with a notched elevation wheel.
  box(g,oxide,0,.175,-.06,.147,.038,.249,.005);
  box(g,recess,0,.195,-.06,.153,.008,.237,.002);
  plate(g,grip,[[-.169,.199],[.058,.199],[.058,.219],[.041,.232],[-.16,.232]],.155,.004);
  for(const s of sides){
    plate(g,grip,[[-.157,.19],[.048,.19],[.039,.225],[-.047,.232],
      [-.1,.258],[-.149,.258]],.021,.003,s*.077);
    driver(g,c,s*.089,.228,-.118,.012);
    box(g,steel,s*.075,.167,-.055,.022,.031,.208,.004);
    for(const z of [-.133,.02]){
      cyl(g,recess,s*.087,.17,z,.019,.009,0,0,q,16);
      cyl(g,shell,s*.095,.17,z,.015,.013,0,0,q,6);
      cyl(g,recess,s*.102,.17,z,.007,.002,0,0,q,6);
    }
    for(let i=0;i<5;i++)box(g,recess,s*.09,.213,-.069+.013*i,.003,.021,.005,0,-.27);
    cyl(g,recess,s*.062,.211,.059,.009,.006,q,0,0,16);
    cyl(g,shell,s*.062,.211,.063,.006,.003,q,0,0,12);
    cyl(g,recess,s*.062,.211,.065,.003,.001,q,0,0,6);
  }
  box(g,recess,0,.228,-.084,.089,.019,.062,.007);
  box(g,oxide,0,.233,-.082,.071,.011,.047,.004);
  box(g,recess,0,.239,-.082,.026,.002,.012,.001);
  const z=-.008;
  cyl(g,recess,0,.234,z,.042,.006,0,0,0,36);
  cyl(g,oxide,0,.238,z,.036,.006,0,0,0,40);
  cyl(g,steel,0,.242,z,.029,.003,0,0,0,32);
  box(g,recess,0,.2435,z,.006,.001,.047,0,0,-.79);
  for(let i=0;i<26;i++){
    const a=2*Math.PI*i/26;
    box(g,i===0?brass:shell,.033*Math.sin(a),.242,z+.033*Math.cos(a),
      .002,.002,i%2?.003:.006,0,0,a);
  }
  const print=stencil(512,96,ctx=>{
    ctx.fillStyle='#efeadd';ctx.font='bold 59px monospace';ctx.fillText('S12',29,69);
    ctx.fillStyle='#d5a967';ctx.fillRect(171,21,6,53);
    ctx.fillStyle='#d7d9d4';ctx.font='54px monospace';ctx.fillText('RFX-9',213,69);
    for(let i=0;i<3;i++)ctx.fillRect(406+i*17,29,7,31);
  });
  panel(g,print,0,.209,.0624,.09,.017);
  return glass.material;
}

function body(g,c){
  const {shell,steel,oxide,recess,grip,brass,edge}=c;
  // S12 compact receiver, tapered lower and a slim telescoping shoulder stock.
  plate(g,shell,[[-.492,.017],[-.492,.099],[-.456,.134],[.095,.134],[.134,.099],
    [.134,.023],[.083,-.006],[-.198,-.006],[-.231,.008]],.128,.006);
  cyl(g,steel,0,.108,-.163,.041,.533,q,0,0,24);
  plate(g,oxide,[[-.479,.019],[.11,.019],[.078,-.027],[-.124,-.027],[-.201,-.072],
    [-.232,-.069],[-.276,-.045],[-.327,-.045],[-.341,-.102],[-.478,-.087]],.113,.004);
  plate(g,steel,[[-.489,-.06],[-.325,-.076],[-.335,-.106],[-.49,-.091]],.129,.003);
  plate(g,grip,[[-.226,-.046],[-.114,-.033],[-.094,-.073],[-.119,-.107],[-.087,-.277],
    [-.075,-.308],[-.194,-.319],[-.215,-.183],[-.225,-.12]],.103,.006);
  plate(g,steel,[[-.334,-.057],[-.327,-.052],[-.31,-.123],[-.231,-.123],
    [-.207,-.093],[-.198,-.114],[-.222,-.137],[-.321,-.137]],.03,.002);
  plate(g,recess,[[-.27,-.042],[-.248,-.045],[-.246,-.086],[-.267,-.11],
    [-.278,-.107],[-.263,-.087]],.018,.001);
  for(let i=0;i<8;i++)box(g,oxide,0,-.157-i*.018,-.165+i*.002,.114,.008,.105,.002,-.095);
  // Raised rail with profiled teeth and chamfered end cap.
  box(g,recess,0,.133,-.184,.086,.036,.555,.003);
  for(let i=0;i<18;i++)box(g,steel,0,.151,-.446+i*.031,.096,.014,.021,.0015);
  box(g,oxide,0,.072,.126,.154,.122,.048,.009);
  box(g,recess,0,.077,.152,.106,.066,.013,.004);
  box(g,steel,0,.078,.159,.079,.049,.008,.003);
  for(let j=0;j<4;j++)box(g,oxide,0,.064+j*.009,.164,.063,.004,.004);
  box(g,oxide,0,.123,.105,.141,.044,.062,.007,-.17);
  box(g,grip,0,.138,.087,.108,.031,.065,.005);
  for(let i=-3;i<=3;i++)box(g,steel,i*.013,.142,.118,.007,.024,.007,0,-.17);
  for(const s of sides){
    cyl(g,recess,s*.05,.118,.123,.012,.025,q,0,0,16);
    cyl(g,edge,s*.05,.118,.136,.007,.004,q,0,0,12);
    cyl(g,recess,s*.05,.118,.139,.004,.003,q,0,0,6);
    // Sliding channel, fire selector and registration marks.
    box(g,recess,s*.069,.053,-.207,.006,.029,.384,.002);
    box(g,steel,s*.073,.054,-.218,.004,.014,.338,.001);
    for(const z of [-.445,-.371,-.11,.084])driver(g,c,s*.07,.029,z,.009);
    driver(g,c,s*.063,-.045,-.445,.012);
    cyl(g,recess,s*.063,-.014,-.154,.02,.012,0,0,q,18);
    box(g,steel,s*.074,-.005,-.135,.018,.016,.06,.003,-.44);
    for(let i=0;i<3;i++)box(g,brass,s*.065,-.015,-.09+i*.009,.003,.012,.004);
    box(g,steel,s*.062,.008,.302,.027,.049,.436,.004);
    box(g,recess,s*.076,.006,.313,.003,.012,.36);
    box(g,edge,s*.077,.026,.296,.002,.003,.367);
  }
  plate(g,grip,[[.146,.09],[.196,.107],[.4,.107],[.44,.073],[.438,.021],
    [.369,-.016],[.164,-.016]],.112,.008);
  plate(g,oxide,[[.408,.08],[.567,.074],[.587,.051],[.611,-.232],[.561,-.234],
    [.509,-.079],[.458,-.039],[.405,-.013]],.119,.005,0,
    [[[.453,.046],[.536,.046],[.539,-.052],[.51,-.029],[.453,-.004]]]);
  box(g,grip,0,-.078,.604,.143,.312,.046,.006,-.08);
  for(let i=0;i<12;i++)box(g,oxide,0,.054-i*.024,.611+i*.002,.148,.009,.033);
  for(const s of sides){
    box(g,steel,s*.059,.044,.299,.004,.032,.17,.002);
    driver(g,c,s*.061,.044,.217,.012);
    driver(g,c,s*.063,.024,.559,.01);
    plate(g,steel,[[.154,.057],[.184,.078],[.198,.076],[.177,.033],[.153,.032]],.004,.002,s*.063);
  }
  const print=stencil(1024,128,ctx=>{
    ctx.fillStyle='#deded5';ctx.font='bold 76px monospace';ctx.fillText('S12',22,93);
    ctx.fillStyle='#deb267';ctx.fillRect(191,31,9,65);
    ctx.fillStyle='#d9dad8';ctx.font='bold 64px monospace';ctx.fillText('PD-36',241,87);
    ctx.font='44px monospace';ctx.fillText('C  02197',632,91);
    for(let j=0;j<39;j++)ctx.fillRect(630+6*j,19,j%4?2:5,27);
  });
  panel(g,print,-.0705,.096,-.287,.27,.034,0,-q);
}

function front(g,c){
  const {grip,steel,oxide,recess,edge,brass}=c;
  turn(g,oxide,.07,[[-.818,.019],[-.818,.038],[-.81,.045],[-.746,.045],
    [-.74,.043],[-.739,.033],[-.705,.033],[-.705,.053],[-.687,.053],[-.687,.036],[-.435,.036]],24);
  cyl(g,recess,0,.07,-.807,.021,.004,q,0,0,20);
  for(const z of [-.808,-.751,-.747])cyl(g,steel,0,.07,z,.0455,.003,q,0,0,24);
  for(let i=0;i<8;i++){
    const a=i*Math.PI/4;
    box(g,recess,.045*Math.cos(a),.07+.045*Math.sin(a),-.779,.002,.014,.034,0,0,0,a);
  }
  // The barrel and heat shield show through machined vents.
  const shape=[[-.704,.007],[-.707,.101],[-.684,.125],[-.471,.125],[-.456,.098],
    [-.456,-.029],[-.501,-.045],[-.675,-.032]];
  const vents=[];
  for(let i=0;i<3;i++)vents.push(slot(-.652+i*.066,.078,.048,.023));
  plate(g,steel,shape,.134,.003,0,vents);
  cyl(g,recess,0,.07,-.584,.04,.226,q);
  for(let i=0;i<7;i++)box(g,oxide,0,.126,-.672+i*.029,.085,.014,.019,.001);
  box(g,recess,0,.007,-.585,.149,.061,.214,.007);
  for(const s of sides){
    for(let i=0;i<10;i++)box(g,grip,s*.076,.006,-.675+i*.02,.008,.057,.013,.002,-.18);
    for(const z of [-.69,-.473])driver(g,c,s*.07,.049,z,.009);
  }
  // Low folding post stays well under the sight picture.
  box(g,oxide,0,.135,-.697,.102,.024,.054,.004);
  cyl(g,steel,0,.15,-.693,.016,.104,0,0,q,16);
  box(g,brass,0,.16,-.694,.019,.01,.021,.001);
  plate(g,grip,[[-.667,-.02],[-.52,-.02],[-.55,-.094],[-.577,-.291],
    [-.675,-.28],[-.643,-.092]],.092,.007);
  for(let i=0;i<8;i++)box(g,oxide,0,-.135-i*.019,-.603-.0026*i,.108,.009,.1,.002,.13);
  box(g,steel,0,-.059,-.596,.111,.048,.122,.005);
  for(const s of sides)cyl(g,edge,s*.057,-.054,-.6,.01,.005,0,0,q,6);
}

function movingParts(g,c){
  const bolt=group(g,-.08,.054,-.323);
  bolt.name='bolt';
  box(bolt,c.steel,0,0,0,.026,.032,.109,.003);
  box(bolt,c.oxide,-.025,0,-.013,.071,.023,.05,.004);
  box(bolt,c.grip,-.063,.002,-.008,.031,.041,.086,.005);
  for(let i=0;i<6;i++)box(bolt,c.steel,-.079,.004,-.04+i*.012,.003,.035,.005);
  finish(bolt);

  const mag=group(g,0,-.077,-.403);
  mag.name='magazine';
  const arc=y=>-.12*y-.46*y*y;
  function strip(z,width,start,end){
    const points=[];
    for(const s of sides)for(let i=0;i<=7;i++){
      const y=start+(end-start)*(s<0?i:7-i)/7;
      const offset=z+s*width*.5;
      points.push([arc(y)+offset,-y-offset*(.12+.92*y)]);
    }
    return points;
  }
  plate(mag,c.steel,strip(0,.122,-.022,.376),.085,.003);
  for(const s of sides){
    for(const z of [-.034,0,.034]){
      plate(mag,c.oxide,strip(z,.019,.046,.342),.002,.0008,s*.046);
      plate(mag,c.steel,strip(z-.003,.011,.053,.337),.002,.0008,s*.048);
    }
    for(let i=0;i<6;i++){
      const y=.083+i*.041;
      cyl(mag,c.recess,s*.048,-y,arc(y)+.034,.006,.007,0,0,q,10);
    }
  }
  box(mag,c.brass,0,-.311,arc(.311),.1,.018,.129,.003,.38);
  box(mag,c.grip,0,-.372,arc(.372),.111,.036,.145,.005,.435);
  finish(mag);
}

export function compact(m){
  const g=group(),c=finishes(m);
  g.userData.warehouseSteel=true;
  g.userData.eyeHeight=eyeHeight;
  body(g,c);
  front(g,c);
  const lens=reflex(g,c);
  finish(g);
  g.children.find(mesh=>mesh.material===lens).name='reflexLens';
  movingParts(g,c);
  for(const mat of Object.values(c))mat.color.setHex(0xffffff);
  return g;
}
