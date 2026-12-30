import * as T from 'three';
import {group,box,cyl,solid,bake} from './mesh.js';
import {sides,halfPi,iron,dark} from './mechanics.js';

const nickel=0xe0d4c7,slate=0x848893;

// A flat forged strip with rolled edges, from sternum to shoulder blade.
// Reverse the sweep on the other side so the outward normal stays outward.
function rib(body,s,i,hero){
  const w=.205-.016*i,z=.155-.013*i,y=1.605-.091*i;
  const points=[[.042,y,z],[w*.53,y+.005,z*.924],[w*.87,y+.031,z*.55],
    [w,y+.071,.006],[w*.85,y+.114,-z*.52],[w*.51,y+.144,-z*.832],[.04,y+.152,-z*.888]];
  if(s<0)points.reverse();
  const path=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(s*x,y,z)));
  const section=[[1,-.85,.85],[1,-.72,.89],[1,.71,.99],[1,.85,1.68],[.75,1,2.1],[-.76,1,1.24],
    [-1,.76,.58],[-1,-.76,.49],[-.74,-1,.56],[.74,-1,1.35]];
  const steps=hero?42:16,n=section.length;
  const vertices=[],colors=[],uv=[],indices=[];
  const base=new T.Color(0xbbbab9);
  for(let j=0;j<=steps;j++){
    const t=j/steps,p=path.getPoint(t),axis=path.getTangent(t);
    const out=new T.Vector3(-axis.z,0,axis.x).normalize();
    const up=out.clone().cross(axis);
    const half=.013+.005*Math.sin(Math.PI*t)-i*.00075;
    for(const [k,[a,b,light]] of section.entries()){
      const point=p.clone().addScaledVector(out,a*.01).addScaledVector(up,b*half);
      vertices.push(...point);uv.push(t*1.35,.27+i*.21+b*.052);
      colors.push(base.r*light,base.g*light,base.b*light);
      if(!j)continue;
      const l=j*n+k,r=j*n+(k+1)%n;
      indices.push(l-n,l,r,r,r-n,l-n);
    }
  }
  addBand(body,vertices,colors,uv,indices);
}

function addBand(body,vertices,colors,uv,indices){
  const geo=new T.BufferGeometry();
  for(const [name,data,size] of [['position',vertices,3],['uv',uv,2],['color',colors,3]])
    geo.setAttribute(name,new T.Float32BufferAttribute(data,size));
  geo.setIndex(indices);geo.computeVertexNormals();
  body.add(new T.Mesh(geo,solid));
}

// A curved shoulder bridge follows two rails, from the chest plate
// around the side of the neck to the rear shoulder blade.
function yoke(body,s,hero){
  const rail=points=>new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x*s,y,z)));
  const inner=rail([[.148,1.826,.139],[.112,1.878,.07],[.095,1.889,-.013],
    [.088,1.85,-.094],[.06,1.795,-.12]]);
  const outer=rail([[.234,1.826,.104],[.246,1.852,.073],[.242,1.864,.041],[.207,1.876,-.063],
    [.168,1.834,-.113],[.145,1.778,-.121]]);
  const section=[[0,-.006,1.25],[.04,0,1.74],[.09,0,1],[.91,0,.91],[.96,-.001,1.74],
    [1,-.005,1.31],[1,-.031,.7],[.96,-.034,.44],[.04,-.032,.38],[0,-.028,.45]];
  const steps=hero?28:12,n=section.length;
  const vertices=[],colors=[],uv=[],indices=[];
  const base=new T.Color(slate);
  for(let i=0;i<=steps;i++){
    const t=i/steps,a=inner.getPoint(t),b=outer.getPoint(t);
    for(const [k,[u,y,shine]] of section.entries()){
      const point=a.clone().lerp(b,u);point.y+=y;
      vertices.push(...point);uv.push(t*.74,u*.21+y);
      colors.push(base.r*shine,base.g*shine,base.b*shine);
      if(!i)continue;
      const l=i*n+k,r=i*n+(k+1)%n;
      if(s>0)indices.push(l-n,r-n,l,l,r-n,r);
      else indices.push(l-n,l,r-n,l,r,r-n);
    }
  }
  addBand(body,vertices,colors,uv,indices);
}

// Stencilled cut-outs in the same vertex-colour batch as the collar.
// Splitting the zero lets a thin dark bridge show through the middle.
function serial(parent){
  const ink=0xffecd1;
  for(const s of sides){
    box(parent,ink,-.016,.021*s,.024,.019,.006,.001);
    for(const x of [-.027,-.005])
      box(parent,ink,x,.011*s,.024,.007,.017,.001);
  }
  box(parent,ink,.017,0,.024,.008,.047,.001);
  box(parent,ink,.011,.017,.024,.013,.007,.001,0,0,.56);
  box(parent,ink,.017,-.021,.024,.021,.006,.001);
  // Keep the entire stencil together when detail drops at a distance.
  for(const stroke of parent.children)stroke.userData.tint=new T.Color(ink).multiplyScalar(5);
  bake(parent);
}

export function armor(body,kit,hero){
  const {plate,screw,rod}=kit;
  for(const s of sides){
    for(let i=0;i<3;i++){
      rib(body,s,i,hero);
      const y=1.605-.091*i,z=.155-.013*i;
      box(body,slate,s*.043,y,z,.017,.025-.001*i,.019,.004);
      screw(body,.051*s,y,z+.01,.006);
      rod(body,iron,[s*.04,y,z-.007],[.019*s,y,z-.024],.009);
      const clasp=group(body,s*.042,y+.152,-z*.888);
      clasp.rotation.y=Math.PI;
      box(clasp,slate,0,0,0,.03,.026-.001*i,.019,.004);
      screw(clasp,-s*.008,0,.011,.0056);
    }
    const collar=group(body,.126*s,1.803,.132);
    collar.rotation.set(-.091,s*.355,-s*.05,'YXZ');
    const outline=[[.063,.059],[.099,.054],[.11,.039],[.078,-.004],[.074,-.068],[.059,-.075],
      [-.029,-.075],[-.081,-.103],[-.11,-.109],[-.111,-.072],[-.035,.001]];
    const panel=(c,shape,z,d,b)=>plate(collar,c,shape.map(([x,y])=>[x*s,y]),z,d,b);
    panel(iron,outline,-.061,.059,.006);
    panel(0x9d9da2,outline,-.012,.025,.005);
    for(const [x,y,r] of [[.056,.018,.009],[.055,-.059,.004],[-.056,-.069,.006],[-.09,-.088,.006]]){
      screw(collar,x*s,y,.018,r);
    }
    if(s<0&&hero){
      const label=group(collar,-.015,-.041,-.002);
      label.scale.set(1.13,1.08,1);serial(label);
    }
    // Rolled shoulder yoke, rising behind the neck and tapering into the chest.
    yoke(body,s,hero);
    kit.cable(body,iron,.016,[s*.157,1.843,.117],[s*.128,1.875,.038],
      [s*.103,1.871,-.049],[s*.096,1.81,-.101]);
    kit.loom(body,0x444549,.018,[s*.041,1.9,.065],[s*.107,1.821,.103],
      [s*.132,1.767,.089],[s*.148,1.702,.043]);
    const back=group(body,.131*s,1.808,-.091);
    back.rotation.y=Math.PI-.29*s;
    plate(back,slate,[[.117,.02],[.049,.052],[-.016,.046],[-.079,.024],[-.106,-.02],
      [-.084,-.037],[-.028,-.002],[.01,.003],[.094,-.028]].map(([x,y])=>[s*x,y]),-.029,.065,.005);
    for(const x of [-.066,.089])screw(back,x*s,.004,.043,.005);
    kit.loom(body,0x686667,.017,[s*.042,1.9,-.058],[s*.093,1.771,-.084],
      [s*.073,1.668,-.097],[s*.094,1.531,-.086],[s*.05,1.386,-.072],[s*.024,1.247,-.053]);
    kit.loom(body,0x67636a,.014,[s*.123,1.771,-.046],[s*.12,1.661,-.084],
      [s*.098,1.503,-.061],[s*.043,1.394,-.084],[s*.04,1.221,-.067]);
    rod(body,iron,[.19*s,1.769,.057],[.115*s,1.691,.089],.021);
  }
  // Individually bevelled vertebrae follow both sides of the cable trunk.
  for(const front of sides){
    const chain=group(body);if(front<0)chain.rotation.y=Math.PI;
    const count=front>0?7:10;
    for(let i=0;i<count;i++){
      const h=i/(count-1),y=1.248+i*(front>0?.074:.068);
      const z=front>0?.096+.064*Math.sin(1.72*h):.081+.058*Math.sin(h*2.08)-.024*h**8;
      const width=.038+.013*h;
      const link=group(chain,0,y,z);
      link.rotation.x=front>0?.21*(1-h):.16*Math.cos(h*2.08)-.327*h**8;
      box(link,dark,0,0,-.023,width+.008,.078,.05,.008);
      box(link,0xb6b0a7,0,0,.002,width,.061,.033,.005);
      box(link,0xbab6b0,0,-.004,.016,width-.005,.048,.009,.002);
      box(link,nickel,0,.021,.018,width-.006,.003,.006);
      cyl(link,slate,0,-.037,-.006,.012,width*.92,0,0,halfPi);
    }
  }
}
