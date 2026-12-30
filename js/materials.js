import {palette} from './surfaces.js';
import {solid} from './mesh.js';
import * as T from 'three';
import {random} from './config.js';
const rnd=random(753);
export function paint(w,h,draw) {
  const canvas=document.createElement('canvas');
  canvas.width=w; canvas.height=h;
  const c=canvas.getContext('2d');
  draw(c,w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  return tex;
}
function noise(c,w,h,strength){
  const d=c.getImageData(0,0,w,h);
  for(let i=0;i<d.data.length;i+=4){
    const n=(rnd()-.5)*strength;
    for(let k=0;k<3;k++) d.data[i+k]+=n;
  }
  c.putImageData(d,0,0);
}
export function sign(txt,ink='#ecede7',bg='',size=160) {
  return new T.MeshBasicMaterial({map:paint(512,256,(c,w,h)=>{
    if(bg){c.fillStyle=bg;c.fillRect(0,0,w,h)}
    c.fillStyle=ink;c.font='900 '+size+'px Arial, sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(txt,256,140,485);
    c.globalCompositeOperation='destination-out';
    for(let i=0;i<1850;i++)c.fillRect(rnd()*512,rnd()*256,rnd()*6,rnd()*2);
  }),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
}
export function makeMaterials(){
  const pbr=palette();
  const steel=color=>pbr('steel',color);
  const trim=pbr('rust',0xffffff,{vertexColors:true});
  solid.copy(trim);
  const floor=pbr('floor'),wall=pbr('wall');
  const gradient=paint(128,128,c=>{
    const f=c.createRadialGradient(64,64,0,64,64,64);
    for (const [a,b] of [[0,1],[.12,.74],[.45,.21],[1,0]])f.addColorStop(a,'rgba(255,255,255,'+b+')');
    c.fillStyle=f;c.fillRect(0,0,128,128);
  });
  gradient.wrapS=gradient.wrapT=T.ClampToEdgeWrapping;
  const glow=(color,opacity)=>new T.MeshBasicMaterial({color,map:gradient,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
  const stripe=paint(256,64,c=>{
    c.fillStyle='#222729';c.fillRect(0,0,256,64);
    c.fillStyle='#f6b535';c.transform(1,0,-.55,1,0,0);
    for(let x=0;x<360;x+=64)c.fillRect(x,0,32,64);
    noise(c,256,64,50);
  });
  const windowTex=paint(512,256,c=>{
    c.fillStyle='#263c50';c.fillRect(0,0,512,256);
    for(let y=0;y<256;y+=64)for(let x=0;x<512;x+=64){
      const n=Math.floor(45*rnd())+60;
      c.fillStyle='rgb('+n+','+(n+64)+','+(n+102)+')'; c.fillRect(x+2,y+2,59,59);
    }
    for(let i=0;i<300;i++){
      c.fillStyle='#122e4b22'; c.fillRect(rnd()*512,0,rnd()*3,rnd()*256);
    }
    noise(c,512,256,22);
  });
  return {floor,wall,wood:pbr('wood',0xe0b28a,{vertexColors:true}),rubber:pbr('rubber'),line:pbr('paint',0xffffff,{alphaTest:.47}),container:pbr('coat',0xffffff,{vertexColors:true}),
    sand:pbr('coat',0xe8c38b),bronze:steel(0xfac06b),graphite:steel(0x313236),
    steel,armor:pbr('coat',0x596777),black:steel(0x414951),gold:pbr('coat',0xffb12d),silver:steel(0x9aa7ad),
    stripe:new T.MeshStandardMaterial({map:stripe,roughness:.64}),windows:new T.MeshStandardMaterial({map:windowTex,emissiveMap:windowTex,emissive:0xffffff,emissiveIntensity:1.55,roughness:.3}),
    shadow:new T.MeshBasicMaterial({map:gradient,transparent:true,color:0x030916,depthWrite:false,opacity:.88}),
    glow,gradient};
}
