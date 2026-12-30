import * as T from 'three';
import {clamp,random} from './config.js';
import {fbm,noise,dataTexture} from './surfaces.js';

// The oxide coat, rubbed patches, scuffs and their relief share UVs. Generate
// these three maps once for the menu model and every copy on the floor.
export function armorMaterial(envMap){
  const n=512,count=n*n,rnd=random(7061);
  const height=new Float32Array(count),cuts=new Float32Array(count);
  const color=new Uint8ClampedArray(count*4),orm=new Uint8ClampedArray(count*4);
  const normal=new Uint8ClampedArray(count*4);
  for(let i=0;i<195;i++){
    const x=rnd()*n,y=rnd()*n,a=rnd()*Math.PI,len=5+100*rnd()**4;
    const dx=Math.cos(a),dy=Math.sin(a);
    // Parallel hairlines from the same scrape, interrupted by patches of intact paint.
    const trails=1+Math.floor(rnd()**3*5);
    for(let k=0;k<trails;k++){
      const offset=k*(1+rnd()*3),strength=(.35+.65*rnd())/(1+k*.37);
      for(let j=0;j<len;j++){
        const w=offset+.45*Math.sin(j*.19);
        const u=Math.floor(x+j*dx-w*dy+n)%n,v=Math.floor(y+j*dy+w*dx+n)%n;
        cuts[u+n*v]=strength*Math.sin(Math.PI*j/len)*(.5+.5*rnd());
      }
    }
  }
  for(let i=0;i<count;i++){
    const x=i%n/n,y=Math.floor(i/n)/n,k=i*4;
    const grain=rnd()-.5,cloud=fbm(x,y,6)-.5,pore=noise(x,y,190)-.5;
    const wipe=fbm(x+.035*Math.sin(13*y+5*cloud),y+.025*Math.cos(21*x),14,37)-.5;
    const oil=clamp(2.35*cloud+1.12*wipe+.28,0,1);
    const pit=Math.max(0,pore+grain*.36-.40)*3;
    const scratch=cuts[i],bare=clamp(scratch*1.45+pit+.24*wipe,0,1);
    const tone=194+cloud*57+wipe*35+grain*21+pore*24+bare*78;
    color[k]=tone+oil*13;color[k+1]=tone;color[k+2]=tone-oil*12;color[k+3]=255;
    orm[k]=255-90*pit-40*scratch;
    orm[k+1]=clamp(65+oil*31+wipe*29+grain*21+pit*56-scratch*51,33,156);
    orm[k+2]=clamp(230-24*oil+bare*35,165,255);orm[k+3]=255;
    height[i]=grain*.045+pore*.095+cloud*.31+wipe*.12-pit*.32-scratch*.47;
  }
  for(let i=0;i<count;i++){
    const j=i*4,x=i%n,y=i-x;
    const a=height[y+(x+n-1)%n]-height[y+(x+1)%n];
    const b=height[(i+count-n)%count]-height[(i+n)%count];
    const l=127.5/Math.hypot(a,b,1);
    normal[j]=127.5+a*l;normal[j+1]=127.5+b*l;normal[j+2]=127.5+l;normal[j+3]=255;
  }
  const tex=pixels=>dataTexture(new Uint8Array(pixels.buffer),n);
  const map=tex(color),packed=tex(orm);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({name:'plating',color:0x858991,map,vertexColors:true,
    normalMap:tex(normal),normalScale:new T.Vector2(.31,.31),aoMap:packed,
    metalnessMap:packed,roughnessMap:packed,metalness:1,roughness:1,envMap,envMapIntensity:.7});
}

// Bake ambient contact into each rigid joint once. A small depth grid for
// each local axis captures nearby overhangs without shadow passes per bot.
export function shadeJoint(geometry,low){
  const pos=geometry.attributes.position;
  geometry.computeBoundingBox();
  const bounds=geometry.boundingBox,span=bounds.getSize(new T.Vector3());
  const scale=Math.min(280,192/Math.max(span.x,span.y,span.z));
  const size=span.multiplyScalar(scale).ceil().addScalar(3).toArray();
  const axes=[0,1,2],min=bounds.min.toArray();
  for(const z of axes){
    const x=(z+1)%3,y=(z+2)%3,w=size[x],h=size[y];
    const near=new Float32Array(w*h).fill(Infinity);
    const far=new Float32Array(w*h).fill(-Infinity);
    const p=pos.array;
    for(let i=0;i<p.length;i+=3){
      const u=1+Math.round((p[i+x]-min[x])*scale),v=1+Math.round((p[i+y]-min[y])*scale);
      const k=u+v*w;
      near[k]=Math.min(near[k],p[i+z]);
      far[k]=Math.max(far[k],p[i+z]);
    }
    function shade(g){
      const {position,normal,color}=g.attributes;
      const coords=position.array,normals=normal.array,tint=color.array;
      for(let i=0;i<coords.length;i+=3){
        const nz=normals[i+z];
        if(Math.abs(nz)<.26)continue;
        const u=1+Math.round((coords[i+x]-min[x])*scale);
        const v=1+Math.round((coords[i+y]-min[y])*scale);
        if(u<=0||v<=0||u>=w-1||v>=h-1)continue;
        const buffer=nz>0?far:near,sign=Math.sign(nz);
        let cover=0;
        for(let l=-w;l<=w;l+=w){
          for(let k=-1;k<=1;k++){
            const dz=(buffer[(v*w+u)+l+k]-coords[i+z])*sign;
            if(dz>.005&&dz<.13)cover+=1-dz*6;
          }
        }
        const factor=1-.069*nz*nz*cover;
        tint[i]*=factor;tint[i+1]*=factor;tint[i+2]*=factor;
      }
    }
    shade(geometry);
    if(low)shade(low);
  }
}
