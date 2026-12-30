import * as T from 'three';
import {box,panel,cyl} from './mesh.js';
import {paint} from './materials.js';
import {random} from './config.js';

const rng=random(657),pi=Math.PI;
function stencil(c,label,x,y,size,width){
  c.save();
  c.textAlign='center';c.textBaseline='middle';
  c.font='900 '+size+'px Impact, "Arial Narrow", sans-serif';
  c.fillStyle='#160f08';
  c.fillText(label,x,y,width);
  c.globalCompositeOperation='destination-out';
  for(let i=0;i<620;i++)c.fillRect(x+(rng()-.5)*width,y+(rng()-.5)*size,1+rng()*2,rng()*2.5);
  for(let i=x-width/2+9;i<x+width/2;i+=19)c.fillRect(i,y-size*.5,1.1,size);
  c.restore();
}
function transfer(map){
  const m=new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.89,polygonOffset:true,polygonOffsetFactor:-1});
  m.name='stamp';return m;
}
export function cratePaint(){
  const fragile=transfer(paint(512,96,c=>stencil(c,'FRAGILE',256,52,101,485)));
  const freight=transfer(paint(512,96,c=>stencil(c,'S12   ↑↑',256,52,98,460)));
  const faces=[];
  for(let n=0;n<6;n++){
    faces.push(transfer(paint(768,512,(c,w,h)=>{
      // Face-local baked occlusion, including the recess behind the diagonal brace.
      for(let d=0;d<53;d++){
        c.strokeStyle='rgba(25,11,3,'+(.074*(1-d/53)**2)+')';
        c.lineWidth=1.5;c.strokeRect(d,d,w-d*2,h-d*2);
      }
      const sides=[[0,0,w,0],[0,0,0,h],[w,0,0,0],[0,h,0,0]];
      for(const side of sides){
        const f=c.createLinearGradient(...side);
        f.addColorStop(0,'#1c0c04af');f.addColorStop(.04,'#2c140747');f.addColorStop(.16,'#2b140800');
        c.fillStyle=f;c.fillRect(0,0,w,h);
      }
      c.save();c.shadowColor='#210d03';c.shadowBlur=23;c.shadowOffsetX=8;c.shadowOffsetY=15;
      c.strokeStyle='#251307ae';c.lineWidth=78;
      if(n<4){c.beginPath();c.moveTo(0,h);c.lineTo(w,0);c.stroke()}
      c.restore();
      const id=41503+n*187;
      stencil(c,'CRATE # '+id,588,317,42,242);
      stencil(c,'LOT # '+(172+n*9),590,371,42,175);
      stencil(c,'ORDER # '+(82751+n*51),585,426,42,248);
      for(let j=0;j<68;j++){
        c.fillStyle='#38200c1a';
        c.fillRect(rng()*w,h,1+rng()*6,-(rng()**3)*108);
      }
    })));
  }
  return {fragile,freight,faces};
}
export function crate(g,m,print,style=0){
  // Normalized 1.5 × 1.25 × 1.5 m timber unit, resized to the cargo footprint.
  const banded=style>=2;
  const metal=style===3?0x303438:0x62625b;
  const board=(parent,x,y,z,w,h,d,angle=0,axis='x',tint=1)=>{
    // Reserve bevel geometry for the frame and braces. The thin slats
    // and pallet blocks mostly meet other boards edge-to-edge.
    const bevel=y>.18&&d>.05&&h>.07?.006:0;
    const part=box(parent,m.wood,x,y,z,w,h,d,bevel,0,0,angle);
    part.userData.timber={axis,tint:tint*(.84+rng()*.22)};
    return part;
  };
  for(const z of [-.61,0,.61]){
    for(const x of [-.61,0,.61])board(g,x,.053,z,.178,.106,.183,0,'y',.7);
    board(g,0,.125,z,1.485,.046,.202,0,'x',.82);
  }
  board(g,0,.173,0,1.485,.054,1.485,0,'x',.68);
  box(g,0x362012,0,.692,0,1.252,.995,1.252);
  for(let j=0;j<7;j++)board(g,(j-3)*.17,1.21,0,.168,.069,1.199,0,'z');
  for(let i=0;i<4;i++){
    const f=new T.Group();g.add(f);f.rotation.y=i*pi/2;
    for(let n=0;n<7;n++)board(f,(n-3)*.171,.71,.641,.169,.84,.05,0,'y',.83);
    for(const s of [-1,1]){
      board(f,.665*s,.709,.675,.14,.798,.143,0,'y');
      board(f,0,.71+.47*s,.679,1.488,.14,.14,0,'x');
    }
    if(banded){
      for(const s of [-1,1]){
        box(f,metal,s*.535,.71,.692,.066,.83,.056);
        for(const y of [.24,1.18]){
          box(f,metal,s*.535,y,.749,.066,.14,.012);
          box(f,0x35383b,s*.535,y,.757,.034,.044,.012);
        }
      }
      if(i<2)for(const x of [-.535,.535])box(f,metal,x,1.247,0,.066,.007,1.5);
    }else{
      board(f,0,.71,.706,1.343,.138,.074,.576,'x',1.03);
      if(style===1)board(f,0,.71,.728,1.343,.107,.04,-.576,'x',.9);
    }
    for(const sign of [-1,1]){
      const nail=(x,y,z)=>cyl(f,0x4c3929,x,y,z,.011,.006,pi/2,0,0,8);
      for(const y of [.23,.289,1.144,1.2])nail(sign*.664,y,.749);
      if(!banded)nail(sign*.488,.71+sign*.313,.743);
      if(style===1||style===3)for(const y of [.24,1.18]){
        box(f,metal,sign*.667,y,.748,.153,.143,.014);
        nail(sign*.666,y,.758);
      }
    }
    panel(f,style%2?print.freight:print.fragile,0,1.178,.751,.505,.108);
    const stamp=banded?4+Math.floor(rng()*2):Math.floor(rng()*4);
    panel(f,print.faces[stamp],0,.71,.668,1.2,.802);
  }
}
