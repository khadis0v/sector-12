import * as T from 'three';
import {box,cyl,panel,group} from './mesh.js';
import {paint} from './materials.js';
import {enamelMaps} from './surfaces.js';
import {random} from './config.js';

const rng=random(80341),pi=Math.PI;
function lettering(c,msg,x,y,height,width,color){
  c.font='900 '+height+'px "Arial Narrow", sans-serif';
  c.fillStyle=color;c.fillText(msg,x,y,width);
}
// Patina is continuous over all the corrugations. Scuffs collect near the ground and welds.
function sheetTexture(base,ink,index){
  const mask=document.createElement('canvas').getContext('2d');
  mask.canvas.width=768;mask.canvas.height=384;
  mask.scale(.5,.5);mask.fillRect(0,0,1536,768);
  const marks=paint(1536,768,(c,w,h)=>{
    c.fillStyle=base;c.fillRect(0,0,w,h);
    const f=c.createLinearGradient(0,0,0,h);
    for(const [t,col] of [[0,'#32180288'],[.067,'#452e141f'],[.44,'#efcb9132'],[.8,'#54342211'],[1,'#291c128f']])f.addColorStop(t,col);
    c.fillStyle=f;c.fillRect(0,0,w,h);
    for(let i=0;i<320;i++){
      c.fillStyle=rng()>.5?'#381b0509':'#fbe7c408';c.fillRect(rng()*w,0,rng()*21,h);
    }
    for(let i=0;i<6;i++){
      c.fillStyle=i%2?'#49281035':'#fff4bf14';
      c.fillRect(rng()*w,rng()*h,62+rng()*110,40+rng()*148);
    }
    lettering(c,'S12',64,185,119,252,ink);
    c.save();c.translate(146,465);c.rotate(-.048);
    c.fillStyle='#d5d3c4';c.fillRect(0,0,171,94);
    lettering(c,'ANTHROPIC',11,23,17,145,'#282e33');
    for(let i=0;i<38;i++){
      c.fillStyle='#383736';c.fillRect(11+3.89*i,30,1+i%3,34);
    }
    lettering(c,'AX3    /    '+(11397+index*1843),11,84,16,143,'#353734');
    c.restore();
    lettering(c,'SCTU  '+(724631+index*247)+'  8',1180,91,46,298,ink);
    lettering(c,'22G1',1180,148,45,128,ink);
    c.fillStyle='#edb62f';c.fillRect(1220,220,49,60);c.strokeStyle='#271f18';c.lineWidth=3;c.strokeRect(1220,220,49,60);
    lettering(c,'2.9',1227,247,23,36,'#1b140c');lettering(c,'9’6',1227,272,23,36,'#1b140c');
    for(let i=0;i<420;i++){
      const x=rng()*w,y=i<100?rng()*h:i<300?h-rng()**3*240:rng()**3*166;
      const r=1+rng()**3*12;
      const fade=c.createLinearGradient(x,y,x,y+11+r*10);
      fade.addColorStop(0,'#71331595');fade.addColorStop(1,'#6b321400');
      c.fillStyle=fade;c.fillRect(x,y,r*.54,11+r*10);
      mask.fillStyle='#ff00004d';mask.fillRect(x,y,r*.54,11+r*10);
      mask.fillStyle='#ff0000cc';
      for(let j=0;j<20;j++){
        c.fillStyle=j%3?'#582a10aa':'#a0551ea0';
        const dx=x+(rng()-.5)*r*1.35,dy=y+(rng()-.5)*r*2,dw=rng()*r*.62,dh=rng()*r*.51;
        c.fillRect(dx,dy,dw,dh);mask.fillRect(dx,dy,dw,dh);
      }
    }
    for(let i=0;i<9500;i++){
      const x=rng()*w,y=rng()*h,dw=1+rng()**7*11,dh=rng()*2.2;
      c.fillStyle=i%3?'#28140b4a':'#d5d5c682';
      mask.fillStyle=i%3?'#ff000075':'#00ff00';
      c.fillRect(x,y,dw,dh);mask.fillRect(x,y,dw,dh);
    }
  });
  return {map:marks,...enamelMaps(mask,index)};
}
function decal(map){
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.72});
}
export function containerPaint(m){
  return [['#d58752',0xc9743b,0x904321,'#fffae7'],['#e1b848',0xd1a43b,0x936722,'#201812']].map(([base,color,edge,ink],index)=>{
    const sheet=m.container.clone();
    sheet.vertexColors=false;sheet.name='corrugated';
    Object.assign(sheet,sheetTexture(base,ink,index));
    const table=decal(paint(384,576,(c,w,h)=>{
      const rows=['SCTU '+(724631+index*247)+' 8','22G1','','MAX GROSS     30 480 KG','                         67 200 LB','TARE                2 240 KG','NET                 28 240 KG','','CU. CAP.         33.2 CU.M.'];
      rows.forEach((s,i)=>lettering(c,s,8,66+i*59,i<2?59:39,360,ink));
      c.globalCompositeOperation='destination-out';
      for(let i=0;i<7400;i++)c.fillRect(rng()*w,rng()*h,1+rng()*4,1+rng()*2);
    }));
    const badge=decal(paint(256,176,c=>{
      c.fillStyle='#682b17';c.fillRect(0,0,256,176);
      c.strokeStyle='#ffeaca';c.lineWidth=6;c.strokeRect(8,8,240,160);
      lettering(c,'S12',31,104,96,189,'#fff7dd');lettering(c,'LOGISTICS',36,145,30,185,'#f8e9be');
    }));
    return {sheet,table,color,edge,badge};
  });
}
function corrugated(g,mat,width,height){
  const vertices=[],uv=[];
  const folds=Math.round(width/.29),pitch=width/folds;
  const profile=[[0,1.207],[.24,1.207],[.39,1.294],[.83,1.294],[1,1.207]];
  for(let i=0;i<folds;i++)for(let j=0;j<profile.length-1;j++){
    for(const [col,top] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      const [phase,z]=profile[j+col],u=(i+phase)/folds;
      // A press into the lower corrugations leaves the structural frame intact.
      const dent=.049*Math.max(0,1-Math.abs(u-.756)*12);
      vertices.push(-width/2+(i+phase)*pitch,.117+top*height,z-dent*(1-top));uv.push(u,top);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.computeVertexNormals();
  g.add(new T.Mesh(geo,mat));
}
export function container(g,m,w,h,coat){
  const {color,edge,table,badge,sheet}=coat;
  box(g,edge,0,h/2,0,w-.4,h-.09,2.4);
  for(const s of [-1,1]){
    const f=group(g);f.rotation.y=s===1?0:pi;
    corrugated(f,sheet,w-.26,h-.228);
    for(const j of [-1,1]){
      const x=j*(w/2-.077);
      box(f,edge,x,h/2,1.214,.143,h,.19,.012);
      box(f,edge,0,h/2+j*(h/2-.056),1.241,w-.145,.118,.144,.012);
      box(f,0x281e17,j*1.16,.061,1.317,.33,.079,.011);
      for(const y of [.087,h-.087]){
        box(f,0x70462c,x,y,1.219,.17,.181,.22,.025);
        cyl(f,0x201c16,x,y,1.332,.042,.012,pi/2,0,0,9);
        cyl(f,0x211c13,j*(w*.5+.011),y,1.225,.045,.009,0,0,pi/2,9);
      }
    }
    const end=group(g,s*(w*.5-.154),0,0);end.rotation.y=s*pi/2;
    box(end,0x302a22,0,h/2,-.062,2.48,h-.17,.13);
    for(const side of [-1,1]){
      const door=group(end,.594*side,0,.022);
      box(door,color,0,h/2,.016,1.146,h-.301,.077,.016);
      for(const y of [.23,.89,1.24,1.99,2.766])box(door,edge,0,y,.067,1.13,.061,.041,.012);
      for(const y of [.38,1.01,2.13,2.68]){
        box(door,edge,side*.553,y,.098,.159,.119,.052);
        cyl(door,0x73523c,side*.588,y,.119,.042,.158);
      }
      for(const k of [-1,1]){
        const x=k*.366;
        cyl(door,m.silver,x,1.502,.105,.023,2.834);
        for(const y of [.19,.76,1.23,2.06,2.84]){
          cyl(door,0x897562,x,y,.105,.042,.091,0,0,0,8);
          box(door,edge,x,y,.064,.125,.061,.075);
        }
        box(door,m.silver,x-.109*k,.768,.145,.252,.035,.038,.007,0,0,k*.093);
        box(door,0x554435,x-.206*k,.77,.145,.053,.136,.065,.008);
      }
      if(side===1)panel(door,table,0,2.019,.094,.711,1.254);
      else{
        panel(door,badge,-.027,2.338,.084,.463,.293);
        box(door,0x9a8d75,-.126,.507,.064,.387,.229,.011);
      }
    }
  }
}
