import * as T from 'three';
import {group,box,cyl,panel,bake} from './mesh.js';
import {paint} from './materials.js';
import {dataTexture,noise} from './surfaces.js';
import {random} from './config.js';
import {shadeJoint} from './plating.js';

const q=Math.PI/2,sides=[-1,1];

// The grain follows the length of the slide. The same marks break up both
// the width of the reflection and the direction of the reflected highlights.
function finishes(m){
  const n=256,grain=new Uint8ClampedArray(4*n*n),relief=new Uint8ClampedArray(4*n*n);
  const rng=random(827);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n,v=y/n,i=(y*n+x)*4;
    const streak=noise(u,v,8,210)-.5,pit=rng()-.5;
    const shade=230+streak*24+pit*24+24*(noise(u,v,9,12)-.5);
    grain[i]=grain[i+1]=grain[i+2]=shade;grain[i+3]=255;
    relief[i]=128+pit*14;relief[i+1]=128+streak*28+pit*11;
    relief[i+2]=relief[i+3]=255;
  }
  const map=dataTexture(new Uint8Array(grain.buffer),n);
  const normalMap=dataTexture(new Uint8Array(relief.buffer),n);
  const metal=(color,roughness,metalness=.89)=>new T.MeshStandardMaterial({
    vertexColors:true,color,metalness,roughness,map,roughnessMap:map,
    normalMap,normalScale:new T.Vector2(.29,.29)
  });
  const grip=m.rubber.clone();
  // Keep the rubber relief, but also store its dark tone on the guard mesh.
  grip.map=null;
  grip.color.setHex(0x1e1f22);
  grip.vertexColors=true;
  return {
    satin:metal(0xadb4ba,.335,.94),frame:metal(0x798089,.415,.90),
    bright:metal(0xd6dbdd,.24,.935),oxide:metal(0x454d57,.44,.72),grip,
    dot:new T.MeshBasicMaterial({color:0xe4ecdb}),
    red:new T.MeshStandardMaterial({color:0xb02916,emissive:0x661007})
  };
}

// A section along the bore or a side profile across the width of the gun.
function profile(parent,mat,path,from,to,bevel=.0015,side=false,holes=[]){
  const points=list=>list.map(([u,v])=>new T.Vector2(u,v));
  const shape=new T.Shape(points(path));
  for(const hole of holes)shape.holes.push(new T.Path(points(hole)));
  const geo=new T.ExtrudeGeometry(shape,{depth:to-from,bevelSegments:2,
    bevelEnabled:bevel>0,bevelSize:bevel,bevelThickness:bevel});
  const mesh=new T.Mesh(geo,mat);
  if(side){mesh.rotation.y=-q;mesh.position.x=to}
  else mesh.position.z=from;
  parent.add(mesh);
}

function finish(part){
  bake(part);
  for(const mesh of part.children){
    const material=mesh.material;
    if(!material.vertexColors)continue;
    const geo=mesh.geometry,{position:p,normal,uv}=geo.attributes;
    const color=new Float32Array(p.count*3),rubber=material.name==='rubber';
    const uScale=rubber?9:2.2,vScale=rubber?9:3.8;
    const polished=!rubber&&material.metalness>.9;
    for(let i=0;i<p.count;i++){
      const end=Math.abs(normal.getZ(i))>.7,top=Math.abs(normal.getY(i))>.7;
      uv.setXY(i,(end?p.getX(i):p.getZ(i))*uScale+.5,(top?p.getX(i):p.getY(i))*vScale+.2);
      // A slight crown rolls the warehouse lights over the polished flats.
      if(polished&&Math.abs(normal.getX(i))>.999){
        const slope=(p.getY(i)-.065)*1.12,k=1/Math.hypot(slope,1);
        normal.setXYZ(i,Math.sign(normal.getX(i))*k,slope*k,0);
      }
      material.color.toArray(color,i*3);
    }
    geo.setAttribute('color',new T.BufferAttribute(color,3));
    shadeJoint(geo);
  }
  return part;
}

function fixedBarrel(g,{satin,frame,bright,oxide,red}){
  // The barrel and front sight stay still when the slide cycles.
  const shroud=[[-.062,.056],[-.062,.103],[-.034,.128],[.034,.128],[.062,.103],[.062,.056]];
  profile(g,satin,shroud,-.422,-.107);
  profile(g,frame,[[-.061,.058],[-.061,.037],[-.043,.009],[.043,.009],[.061,.037],[.061,.058]],-.421,-.351);
  cyl(g,oxide,0,.082,-.424,.032,.006,q,0,0,32);
  cyl(g,bright,0,.082,-.428,.027,.004,q,0,0,32);
  cyl(g,oxide,0,.082,-.431,.022,.003,q,0,0,32);
  for(const [z,len] of [[-.366,.107],[-.256,.098],[-.155,.087]]){
    box(g,frame,0,.13,z,.059,.009,len,.0015);
  }
  profile(g,oxide,[[-.411,.133],[-.409,.141],[-.399,.156],[-.389,.156],[-.374,.134]],-.009,.009,.001,true);
  box(g,red,0,.146,-.38,.009,.012,.003,.001,-.6);
  cyl(g,bright,0,.082,-.062,.046,.09,q,0,0,40);
  cyl(g,oxide,0,.082,-.105,.0465,.004,q,0,0,40);
  cyl(g,frame,0,.082,-.025,.0465,.01,q,0,0,40);
  cyl(g,oxide,0,.082,-.016,.031,.004,q,0,0,28);
  box(g,oxide,0,.047,-.044,.101,.031,.13,.004);
}

function receiver(g,{frame,oxide,bright,grip}){
  const guard=[[-.15,-.034],[-.156,-.087],[-.146,-.106],[-.131,-.11],
    [-.053,-.11],[-.028,-.095],[-.033,-.051],[-.05,-.034]];
  profile(g,frame,[[-.349,.003],[.155,.003],[.155,-.066],[.022,-.137],[-.03,-.12],
    [-.143,-.12],[-.168,-.109],[-.172,-.033],[-.34,-.033]],-.024,.024,.002,true,[guard]);
  profile(g,oxide,[[-.071,-.034],[-.066,-.063],[-.073,-.085],[-.088,-.099],
    [-.071,-.095],[-.055,-.076],[-.048,-.034]],-.012,.012,.001,true);
  box(g,frame,0,-.013,-.092,.131,.037,.5,.006);
  box(g,oxide,0,.005,-.089,.134,.004,.499,.001);
  box(g,oxide,0,-.032,-.258,.085,.014,.171,.002);
  for(let i=0;i<8;i++)box(g,frame,0,-.044,-.19-i*.02,.085,.012,.014,.001);
  profile(g,frame,[[-.048,-.014],[.155,-.014],[.174,-.029],[.16,-.062],[.165,-.106],
    [.209,-.277],[.041,-.279],[-.012,-.103]],-.054,.054,.004,true);
  profile(g,frame,[[.128,-.009],[.184,-.005],[.225,.005],[.237,.002],[.236,-.007],
    [.2,-.019],[.173,-.032],[.154,-.058],[.135,-.058]],-.047,.047,.003,true);
  const handle=group(g,0,-.163,.095);
  handle.rotation.x=-.197;
  profile(g,grip,[[.006,-.066],[.019,-.051],[.138,-.049],[.149,-.067],
    [.158,-.129],[.189,-.235],[.193,-.271],[.047,-.271]],-.056,.056,.006,true);
  box(g,oxide,0,-.281,.12,.124,.014,.181,.003);
  for(const s of sides){
    for(let i=0;i<6;i++)box(handle,oxide,.043*s,.054-i*.024,-.083,.022,.009,.013,.003);
    for(const y of [-.088,.084]){
      cyl(handle,oxide,.062*s,y,.039,.011,.005,0,0,q);
      box(handle,frame,.065*s,y,.039,.001,.002,.013,0,.45);
    }
    cyl(handle,oxide,.062*s,.008,.003,.031,.004,0,0,q,24);
    cyl(handle,grip,.064*s,.008,.003,.027,.004,0,0,q,24);
    for(const dy of [-.006,.006])for(const a of sides)
      box(handle,frame,.067*s,.008+dy,.003+a*.008,.002,.003,.018,0,a*.5);
    cyl(g,oxide,.066*s,-.013,-.132,.012,.004,0,0,q);
    cyl(g,bright,.069*s,-.013,-.132,.009,.003,0,0,q);
    box(g,oxide,.067*s,-.013,.018,.009,.019,.106,.003);
    box(g,frame,.073*s,-.011,.019,.008,.012,.098,.002);
    for(let j=0;j<3;j++)box(g,bright,.078*s,-.015+j*.004,.049,.004,.002,.035);
  }
}

function slide(bolt,{satin,frame,bright,oxide,red,dot}){
  profile(bolt,satin,[[-.055,.007],[-.07,.02],[-.07,.043],[-.059,.057],
    [.059,.057],[.07,.043],[.07,.02],[.055,.007]],-.347,-.016);
  profile(bolt,satin,[[-.055,.007],[-.07,.02],[-.07,.096],[-.046,.124],[-.033,.128],
    [.033,.128],[.046,.124],[.07,.096],[.07,.02],[.055,.007]],-.014,.189,.002);
  for(const s of sides){
    // Slanted flats and recessed grooves catch alternating strips of light.
    for(let i=0;i<10;i++){
      const z=.002+i*.0184;
      box(bolt,frame,s*.0705,.058,z,.006,.071,.011,.0014,-.203);
      box(bolt,oxide,s*.072,.058,z+.007,.002,.07,.002,0,-.203);
    }
    const safety=group(bolt,s*.077,.08,.134);safety.rotation.x=.21;
    cyl(safety,oxide,0,0,.012,.024,.014,0,0,q,24);
    box(safety,frame,0,0,-.009,.017,.041,.067,.006);
    box(safety,bright,.006*s,-.005,-.037,.018,.036,.023,.004);
    for(let i=0;i<5;i++)box(safety,oxide,.015*s,-.015+i*.0057,-.037,.002,.002,.019);
    cyl(safety,bright,.01*s,0,.011,.014,.006,0,0,q,24);
    box(safety,oxide,.014*s,0,.011,.002,.003,.021,0,.49);
    cyl(bolt,red,s*.074,.086,.084,.005,.004,0,0,q,14);
  }
  // The rear notch is visible for most of a match.
  box(bolt,oxide,0,.128,.145,.111,.011,.057,.003);
  for(const s of sides){
    const blade=group(bolt,s*.036,.13,.145);
    profile(blade,oxide,[[-.018,-.003],[-.009,.014],[.014,.028],[.023,.024],
      [.026,-.002]],-.018,.018,.0014,true);
    cyl(blade,dot,0,.013,.027,.005,.003,q,0,0,16);
  }
  box(bolt,oxide,0,.065,.19,.057,.079,.011,.005);
  box(bolt,frame,0,.065,.196,.05,.074,.006,.004);
  for(const s of sides){
    cyl(bolt,frame,s*.047,.063,.191,.009,.006,q,0,0,20);
    cyl(bolt,oxide,s*.047,.063,.194,.005,.003,q);
  }
  profile(bolt,oxide,[[.195,.025],[.196,.08],[.207,.093],[.235,.097],[.238,.09],
    [.224,.078],[.216,.056],[.212,.032]],-.016,.016,.002,true);
  for(let i=0;i<6;i++)box(bolt,frame,0,.095+i*.0007,.208+i*.0055,.034,.002,.0025,0,-.12);
  for(let i=0;i<5;i++)box(bolt,frame,0,.04+i*.006,.215+i*.0012,.029,.002,.0025,0,.17);
}

export function pistol(m){
  const g=group(),mats=finishes(m);
  g.userData.warehouseSteel=true;
  fixedBarrel(g,mats);
  receiver(g,mats);
  finish(g);

  const stamp=paint(512,80,c=>{
    c.fillStyle='#24282b';c.font='bold 54px monospace';c.fillText('S12   /   D-50',10,59);
  });
  const ink=new T.MeshStandardMaterial({map:stamp,transparent:true,opacity:.73,depthWrite:false,roughness:.65});
  const mark=panel(g,ink,-.0637,.082,-.258,.18,.028,0,-q);
  mark.userData.decal=true;mark.castShadow=false;

  const bolt=group(g);bolt.name='bolt';
  slide(bolt,mats);finish(bolt);
  const mag=group(g,0,-.272,.122);mag.name='magazine';
  box(mag,mats.frame,0,.047,-.015,.095,.151,.13,.009,-.197);
  box(mag,mats.oxide,0,-.029,0,.124,.031,.178,.005);
  box(mag,mats.frame,0,-.042,0,.118,.007,.172,.003);
  finish(mag);
  // Tints now live on the vertices, including in the robots' single-mesh copy.
  for(const mat of Object.values(mats))if(mat.vertexColors)mat.color.setHex(0xffffff);
  return g;
}
