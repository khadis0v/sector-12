import * as T from 'three';
import {paint} from './materials.js';
import {floorHeight,slide} from './physics.js';
import {clamp} from './config.js';

const up=new T.Vector3(0,1,0),tmp=new T.Object3D(),direction=new T.Vector3(),rgb=new T.Color();
const rand=(a,b)=>a+(b-a)*Math.random();
const drift=()=>rand(-1,1);
class Batch{
  constructor(scene,n,geometry,mat){
    const mesh=this.mesh=new T.InstancedMesh(geometry,mat,n);
    mesh.frustumCulled=false;mesh.count=0;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);this.index=0;
    this.items=Array.from({length:n},()=>({t:0,p:new T.Vector3(),v:new T.Vector3(),c:new T.Color()}));
  }
  emit(pos,color,size,life,gravity){
    const s=this.items[this.index++%this.items.length];
    s.p.copy(pos);s.c.set(color);s.size=size;s.t=s.life=life;s.gravity=gravity;
    s.angle=rand(-3,3);s.spin=rand(7,21);s.rest=false;
    return s;
  }
  clear(){this.index=0;this.mesh.count=0;for(const s of this.items)s.t=0}
}
export class Particles{
  constructor(scene,walls,sound){
    this.sound=sound;
    this.walls=walls;
    this.brass=new Batch(scene,36,new T.CylinderGeometry(.012,.012,.07,10),
      new T.MeshStandardMaterial({roughness:.27,metalness:.78}));
    this.chip=new Batch(scene,136,new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial({roughness:.7}));
    this.water=new Batch(scene,80,new T.SphereGeometry(1,6,5),
      new T.MeshStandardMaterial({roughness:.1,emissive:0x004877}));
    this.spark=new Batch(scene,224,new T.BoxGeometry(1,1,1),
      new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false}));
    const smoke=paint(96,96,c=>{
      for(let i=0;i<80;i++){
        const x=48+drift()*21,y=48+drift()*21;
        const f=c.createRadialGradient(x,y,0,x,y,23);
        f.addColorStop(0,'#ffffff27');f.addColorStop(1,'#ffffff00');
        c.fillStyle=f;c.fillRect(x-23,y-23,46,46);
      }
    });
    this.smoke=new Batch(scene,75,new T.PlaneGeometry(),
      new T.MeshBasicMaterial({map:smoke,transparent:true,opacity:.36,depthWrite:false,side:T.DoubleSide}));
    this.batches=[this.brass,this.spark,this.chip,this.smoke,this.water];
    this.arcBuffer=new T.BufferAttribute(new Float32Array(2*9*5*3),3).setUsage(T.DynamicDrawUsage);
    const geo=new T.BufferGeometry();geo.setAttribute('position',this.arcBuffer);
    this.arc=new T.LineSegments(geo,new T.LineBasicMaterial({color:0x9feaff,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
    this.arc.frustumCulled=false;scene.add(this.arc);
    this.arcCenter=new T.Vector3();this.reset();
  }
  reset(){
    for(const b of this.batches)b.clear();
    this.arc.visible=false;this.arcTime=this.arcPhase=0;
  }
  fire(camera,muzzle){
    const shell=this.brass.emit(camera.localToWorld(new T.Vector3(.13,-.116,-.42)),0xfac168,1,3.8,9.81);
    shell.v.set(rand(1.63,2.52),rand(1.42,2.35),rand(-.6,.1)).applyQuaternion(camera.quaternion);
    for(let i=0;i<3;i++){
      const s=this.smoke.emit(muzzle,0xc3bfb1,.26,rand(.28,.65),-.43);
      s.v.set(drift()*.165,rand(.16,.42),-.63).applyQuaternion(camera.quaternion);
    }
  }
  burst(position,normal,kind,death=false){
    const metal=kind==='metal',wood=kind==='wood';
    const count=death?42:metal?15:9;
    for(let i=0;i<count;i++){
      const bright=metal&&(i%4!==0);
      const color=bright?(death&&i%3?0x83dcff:0xffae38):metal?0x637787:wood?0xbb844c:0x90969c;
      const s=(bright?this.spark:this.chip).emit(position,color,
        bright?rand(.006,.018):rand(.013,death?.09:.044),rand(.18,bright?.65:1.04),9.81);
      s.v.set(drift(),drift(),drift()).addScaledVector(normal,death?.46:1.08).normalize();
      s.v.multiplyScalar(rand(1.5,bright?9:4));s.v.y+=death?2.36:.68;
      if(s.v.dot(normal)<0)s.v.reflect(normal);
      s.splinter=wood;
    }
    for(let i=0;i<(death?9:metal?1:4);i++){
      const s=this.smoke.emit(position,wood?0xcba77b:death?0x536573:0xb8bec3,death?1:.43,death?rand(.6,1.8):rand(.26,.64),-.51);
      s.v.set(drift()*.35,rand(.1,.77),drift()*.35).addScaledVector(normal,.25);
    }
    if(death){this.arcTime=.34;this.arcCenter.copy(position);this.arcPhase=0;this.charged=false}
  }
  splash(position,dir,charged){
    for(let i=0;i<80;i++){
      const drop=this.water.emit(position,i%3?0x2ecbff:0xb0f9ff,rand(.009,.036),rand(.29,.72),16);
      drop.v.set(drift(),drift(),drift()).normalize().multiplyScalar(rand(1.7,6.1));
      drop.v.addScaledVector(dir,-1.7);drop.v.y+=1.35;
    }
    this.sound.play('splash');
    if(!charged)return;
    this.sound.play('discharge');
    this.charged=true;this.arcTime=.55;this.arcPhase=0;
    this.arcCenter.copy(position);
  }
  tick(dt){
    if(this.arcTime>0){
      this.arcTime-=dt;this.arcPhase-=dt;
      this.arc.visible=this.arcTime>0;
      this.arc.material.opacity=clamp(this.arcTime*5,0,1);
      if(this.arcPhase<=0){
        this.arcPhase=.035;
        let n=0;
        const c=this.arcCenter;
        for(let i=0;i<5;i++){
          let x=c.x,y=c.y,z=c.z;
          const dx=drift()*(this.charged?1.38:.86),dz=drift()*(this.charged?1.1:.61);
          const dy=this.charged?rand(-1.6,1.15):drift()*.85;
          for(let j=1;j<=9;j++){
            this.arcBuffer.setXYZ(n++,x,y,z);
            x=c.x+dx*j/9+drift()*.081;y=c.y+dy*j/9+drift()*.071;z=c.z+dz*j/9+drift()*.088;
            this.arcBuffer.setXYZ(n++,x,y,z);
          }
        }
        this.arcBuffer.needsUpdate=true;
      }
    }
    for(const batch of this.batches)for(const s of batch.items){
      if(s.t<=0)continue;
      s.t-=dt;
      if(s.rest)continue;
      s.v.y-=s.gravity*dt;s.angle+=s.spin*dt;
      let y=.016;
      if(batch===this.brass){
        slide(this.walls,s.p,.015,s.v.x*dt,s.v.z*dt);
        y+=floorHeight(this.walls,s.p,.013);
      }else{
        s.p.x+=s.v.x*dt;s.p.z+=s.v.z*dt;
      }
      s.p.y+=s.v.y*dt;
      if(s.p.y<y){
        s.p.y=y;
        if(batch===this.brass&&s.v.y< -1.5)this.sound.play('brass',.63);
        s.v.y*=-.37;s.v.x*=.57;s.v.z*=.57;
        if(Math.abs(s.v.y)<.31)s.rest=true;
      }
    }
  }
  // Update GPU buffers once per rendered frame, irrespective of simulation substeps.
  upload(camera){
    for(const batch of this.batches){
      const o=batch.mesh;let idx=0;
      for(const s of batch.items){
        if(s.t<=0)continue;
        const f=s.t/s.life;
        tmp.position.copy(s.p);rgb.copy(s.c);
        if(batch===this.water){
          const r=s.size*Math.min(1,f*4);
          tmp.quaternion.setFromUnitVectors(up,direction.copy(s.v).normalize());
          tmp.scale.set(r,r*(1+s.v.length()*.28),r);
        }else if(batch===this.spark){
          tmp.quaternion.setFromUnitVectors(up,direction.copy(s.v).normalize());
          tmp.scale.set(s.size,f*.026*s.v.length()+.01,s.size);
          rgb.multiplyScalar(2.5*f);
        }else if(batch===this.smoke){
          tmp.quaternion.copy(camera.quaternion);
          tmp.rotateZ(s.angle*.1);
          tmp.scale.setScalar(s.size*(.4+1.4*(1-f))*Math.min(1,f*4));
        }else{
          tmp.rotation.set(s.rest?Math.PI/2:s.angle,s.angle*.63,s.rest?0:s.angle*.65);
          tmp.scale.setScalar(s.size*Math.min(1,f*8));if(s.splinter)tmp.scale.y*=3.1;
        }
        tmp.updateMatrix();o.setMatrixAt(idx,tmp.matrix);o.setColorAt(idx++,rgb);
      }
      o.count=idx;
      if(idx){o.instanceMatrix.needsUpdate=true;o.instanceColor.needsUpdate=true}
    }
  }
}
