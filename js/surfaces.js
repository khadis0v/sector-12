// Seamless fBm heightfields. All surface maps share one coordinate system.
import * as T from 'three';
import { CFG,clamp,random } from './config.js';
const smooth=x=>x*x*(3-2*x);
const sat=x=>clamp(x,0,1);
const N=256,noiseTable=new Float32Array(N*N);
const seed=random(49603);
for(let i=0;i<noiseTable.length;i++)noiseTable[i]=seed();
function sample(i,j,n,m){return noiseTable[((j%m)&255)*N+((i%n)&255)]}
export function noise(x,y,n,m=n){
  x=(x+2)*n;y=(y+2)*m;
  const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j);
  const a=sample(i,j,n,m),b=sample(i+1,j,n,m),c=sample(i,j+1,n,m),d=sample(i+1,j+1,n,m);
  return a+(b-a)*u+v*(c-a+u*(a-b-c+d));
}
export function fbm(x,y,n=4,m=n){
  return noise(x,y,n,m)*.48+noise(x,y,n*2,m*2)*.27+noise(x,y,n*4,m*4)*.16+noise(x,y,n*8,m*8)*.09;
}
export function dataTexture(data,n,repeatX=1,repeatY=repeatX){
  const t=new T.DataTexture(data,n,data.length/(4*n),T.RGBAFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeatX,repeatY);
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;
  return t;
}
const profiles={
  floor:[512,9,9,.84,.0,1.3],
  wall:[512,8,2,.86,.0,1.22],
  wood:[768,1,1,.71,.0,1.15],
  steel:[256,1,1,.32,.88,.55],
  coat:[256,1,1,.51,.19,.56],
  rust:[256,1,1,.57,.53,.77],
  rubber:[128,1,1,.87,.01,.64],
  paint:[256,1,1,.77,.0,.67]
};
function textureSet(kind){
  const [n,rx,ry,r0,metal0,intensity]=profiles[kind],rng=random(511+kind.charCodeAt(1));
  const size=n*n, color=new Uint8ClampedArray(size*4), orm=new Uint8ClampedArray(size*4);
  const height=new Float32Array(size);
  const isMetal=['steel','coat','rust'].includes(kind);
  const wear=new Float32Array(size);
  for(let i=0;i<(isMetal?156:kind==='floor'?13:5);i++){
    let x=rng()*n,y=rng()*n,theta=rng()*6.28;
    const steps=kind==='floor'?rng()*136:rng()**4*55+3;
    for(let s=0;s<steps;s++){
      wear[(Math.floor(y+n)%n)*n+Math.floor(x+n)%n]=.42+rng()*.58;
      theta+=(rng()-.5)*(isMetal?.06:.81);
      x+=Math.sin(theta);y+=Math.cos(theta);
    }
  }
  for(let j=0;j<size;j++){
    const u=j%n/n,v=Math.floor(j/n)/n,i=j*4;
    const grain=rng()-.5, blotch=fbm(u,v)-.5,fine=noise(u,v,128)-.5;
    const edge=Math.min(u,v,1-u,1-v),cut=wear[j];
    let h=grain*.058+fine*.082+blotch*.21;
    let c=220+blotch*55+grain*21+fine*17;
    let red=1,green=1,blue=1,ao=1,rough=r0+blotch*.22+grain*.07,metal=metal0;
    switch(kind){
      case 'floor':
      case 'wall': {
        const seam=sat(1-edge*230);
        const pits=sat((fine-.32)*8)*sat(.1+grain*3);
        h+=grain*.06+blotch*.24-pits*.22-cut*.36-seam*.37;
        c=141+blotch*85+grain*24+fine*29-seam*52-pits*38-cut*76;
        if(kind==='wall'){
          const row=Math.floor(v*20);
          const brick=sat((.026-Math.min(Math.abs(((u*8+(row%2)*.5)%1)-.5),Math.abs(((v*20+.5)%1)-.5)))*44);
          const exposed=sat((blotch-.09)*10+grain*.34);
          h-=brick*exposed*.32;c-=(brick*41+24)*exposed;green-=.12*exposed;blue-=.18*exposed;
          c-=22*noise(u,v,118,3);
        }
        const polish=kind==='floor'?sat(.28+blotch*2.7+fine*.48):0;
        rough=clamp(rough-.29*polish+.18*(cut+pits+seam),.45,.96);
        ao-=cut*.28+pits*.22+seam*.31;
        break;
      }
      case 'wood':{
        const knot=Math.hypot((u-.61)*2.5,(v-.32)*.78);
        const f=u+fbm(u,v,6,3)*.026+Math.exp(-knot*15)*.024;
        const line=fbm(f,v,113,6)-.5;
        const fibre=noise(f,v,227,8)-.5;
        const rings=Math.cos(knot*181)*Math.exp(-knot*27);
        const vein=Math.sin(f*725+line*4.6+blotch*2.7)*.5;
        h+=line*.395+fibre*.164+rings*.22+vein*.054+grain*.096;
        c=182+line*119+blotch*64+grain*36+fibre*49+vein*15+rings*63-cut*55;
        green=.763;blue=.565;ao-=cut*.16;rough=clamp(rough+line*.14,.55,.85);break;
      }
      case 'rubber':
        c=66+grain*26+blotch*33;h+=grain*.16;blue=1.09;rough=clamp(rough,.7,.95);break;
      case 'paint':
        c=215+grain*53+blotch*85;
        green=.713;blue=.269;
        color[i+3]=255*sat((blotch+.21+grain*.22-cut)*6);break;
      default:{
        const edgeWear=sat((.024-edge)*49+fine*.56+grain*.55);
        const scratch=sat(cut+edgeWear);
        const rust=sat((blotch+fine*.2-(kind==='rust'?.135:.337))*9);
        const weld=kind==='rust'?sat(1-Math.abs(u-.08)*67)*(.62+.16*Math.cos(v*365)):0;
        h+=weld*.62+rust*.15-cut*.39+edgeWear*.1;
        c=207+grain*16+blotch*36+fine*12+scratch*46-rust*24;
        green=1-.46*rust;blue=1-.69*rust;
        rough=clamp(r0+blotch*.155+grain*.12-scratch*.19+rust*.33,.19,.92);
        metal=sat(metal0+scratch*.78-rust*.7);ao-=cut*.17+rust*.16;break;
      }
    }
    color[i]=c*red;color[i+1]=c*green;color[i+2]=c*blue;
    if(kind!=='paint')color[i+3]=255;
    height[j]=h;orm[i]=ao*255;orm[i+1]=rough*255;orm[i+2]=metal*255;orm[i+3]=255;
  }
  const tex=bytes=>dataTexture(new Uint8Array(bytes.buffer),n,rx,ry);
  const map=tex(color),normalMap=heightNormals(height,n,rx,ry),packed=tex(orm);
  map.colorSpace=T.SRGBColorSpace;
  return {map,normalMap,normalScale:new T.Vector2(intensity,intensity),
    aoMap:packed,roughnessMap:packed,metalnessMap:packed,metalness:1,roughness:1};
}
function heightNormals(height,n,rx=1,ry=1){
  const size=height.length,normals=new Uint8ClampedArray(size*4);
  for(let j=0;j<size;j++){
    const i=j*4,x=j%n,y=j-x;
    const a=height[y+(x+n-1)%n]-height[y+(x+1)%n];
    const b=height[(j+size-n)%size]-height[(j+n)%size];
    const length=127.5/Math.sqrt(a*a+b*b+1);
    normals[i]=127.5+a*length;normals[i+1]=127.5+b*length;
    normals[i+2]=127.5+length;normals[i+3]=255;
  }
  return dataTexture(new Uint8Array(normals.buffer),n,rx,ry);
}
// Mask drawn with the paint artwork. Red is porous oxide, green exposed steel.
export function enamelMaps(mask,index){
  const {width:w,height:h}=mask.canvas,rng=random(592+index);
  const marks=mask.getImageData(0,0,w,h).data;
  const relief=new Float32Array(w*h),orm=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const j=y*w+x,i=j*4,k=((h-y-1)*w+x)*4;
    const oxide=marks[k]/255,steel=marks[k+1]/255;
    const grain=rng()-.5,flow=noise(x/w,y/h,113,8)-.5;
    relief[j]=grain*(.06+.31*oxide)+.09*flow+.21*oxide-.26*steel;
    orm[i]=255-oxide*71-steel*26;
    orm[i+1]=112+flow*37+grain*21+oxide*112-steel*63;
    orm[i+2]=20*(1-oxide)+235*steel;orm[i+3]=255;
  }
  const packed=dataTexture(new Uint8Array(orm.buffer),w);
  return {normalMap:heightNormals(relief,w),normalScale:new T.Vector2(.92,.92),
    aoMap:packed,roughnessMap:packed,metalnessMap:packed};
}
export function palette(){
  const cache={};
  return (kind,color=0xffffff,extra={})=>{
    cache[kind]??=textureSet(kind);
    const mat=new T.MeshStandardMaterial({...cache[kind],color,...extra});
    mat.name=kind;
    return mat;
  }
}
// World-space baked contact, wetness, grease and large-scale variation in one RGBA map.
export const puddles=[[.37,-19.45,3.285,1.215],[-2.35,-18.483,.94,.624],[-1.85,10.36,2.4,1.12],[2.65,11.91,1.74,.61],[-7.4,6.6,2.53,1.2],
 [9,1,1.87,2.2],[11,8,1.81,.78],[-10,-9,3.8,1.18],[4,-9,2.54,.8],[-1,-15,2.48,1],[3,4,1.96,.89],
 [-.32,10.18,1.76,.69],[-13.2,1.68,3.4,.93],[14.5,-11.2,1.1,3.1],[-6.3,15.2,2.87,.63],
 [-16.7,-13.6,1.17,3.2],[.8,-4.5,2.89,1.07],[.1,16.9,3.12,.96],[16.65,4.81,1.36,3.4]];
export const groundSize=2*CFG.half+.2;
export function groundMap(obstacles,existing){
  const n=768,bytes=new Uint8ClampedArray(existing?existing.image.data.buffer:n*n*4);
  for(let i=0;i<n*n;i++){
    const u=(i%n+.5)/n,v=(Math.floor(i/n)+.5)/n,x=(u-.5)*groundSize,z=(.5-v)*groundSize;
    const f=fbm(u,v,14)-.5, dust=fbm(u,v,52)-.5;
    let dist=CFG.half-Math.max(Math.abs(x),Math.abs(z)),wet=0,oil=0;
    for(const o of obstacles){
      const dx=Math.abs(x-o.x)-o.w/2,dz=Math.abs(z-o.z)-o.d/2;
      if(dx<2&&dz<2)dist=Math.min(dist,Math.sqrt(Math.max(0,dx)**2+Math.max(0,dz)**2));
    }
    for(const [a,b,w,h] of puddles){
      if(Math.abs(x-a)>2*w||Math.abs(z-b)>2*h)continue;
      const d=((x-a)/w)**2+((z-b)/h)**2;
      const bank=1-d+f*2.7+dust*1.04;
      wet=Math.max(wet,.72*smooth(sat(bank*4.5))+.28*smooth(sat(bank+.83)));
      oil=Math.max(oil,sat((.86-d+f*2+dust*1.2)*3));
    }
    const contact=1-.56*Math.exp(-Math.max(0,dist)*5)-.21*Math.exp(-Math.max(0,dist)*1.36);
        const axle=z<-9?Math.abs(Math.hypot(x-5.76,z+16.2)-5.76):Math.abs(x-5.76);
    const treads=sat((.14-Math.abs(axle-.61))*21)*(z<-9&&x>5.8?0:1);
    const tracks=sat((.11-Math.abs(Math.abs(x+z*.073)-5.8))*18)*(1+f)
      +treads*sat(.89+f*2.7+.23*Math.cos((x*.52+z)*46)+dust);
    bytes[i*4]=contact*255;bytes[i*4+1]=wet*255;bytes[i*4+2]=oil*180;
    bytes[i*4+3]=199+f*77+dust*28-tracks*39-(dist<1?(1-dist)*(29+dust*115):0);
  }
  if(existing){existing.needsUpdate=true;return existing}
  const map=dataTexture(new Uint8Array(bytes.buffer),n);
  map.wrapS=map.wrapT=T.ClampToEdgeWrapping;return map;
}
