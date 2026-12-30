import * as T from 'three';
import { CFG } from './config.js';
import { paint } from './materials.js';

export class Effects {
  constructor(scene,m,flash){
    this.lamp=flash;
    this.marks=[];this.index=0;this.flashes=[];
    const plane=new T.PlaneGeometry(.097,.097);
    const bullet=new T.MeshBasicMaterial({map:paint(64,64,c=>{
      c.lineWidth=2;c.strokeStyle='#191e22';
      for(let i=0;i<13;i++){
        c.beginPath();c.moveTo(32,32);c.lineTo(32+Math.cos(i*.483)*31,32+Math.sin(i*.483)*31);c.stroke();
      }
      c.fillStyle='#b8a78d';c.beginPath();c.arc(32,32,21,0,Math.PI*2);c.fill();
      c.fillStyle='#1f1815';c.beginPath();c.arc(31,32,17,0,Math.PI*2);c.fill();
    }),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2});
    for(let i=0;i<CFG.marks;i++){
      const dot=new T.Mesh(plane,bullet);
      this.marks.push(dot);scene.add(dot);
    }
    const beam=new T.CylinderGeometry(.012,.012,1,6);
    for(let i=0;i<16;i++){
      const ray=new T.Mesh(beam,new T.MeshBasicMaterial({color:0xff9f35,transparent:true,depthWrite:false}));
      const flare=new T.Sprite(new T.SpriteMaterial({map:m.gradient,color:0xffae46,blending:T.AdditiveBlending,depthWrite:false}));
      scene.add(ray,flare);
      this.flashes.push({ray,flare,life:0});
    }
    this.reset();
  }
  light(pos,color,strength,life){
    this.lamp.position.copy(pos);this.lamp.color.set(color);
    this.lamp.intensity=this.max=strength;this.age=this.duration=life;
  }
  mark(at,normal){
    const o=this.marks[this.index++%CFG.marks];
    o.visible=true;o.position.copy(at).addScaledVector(normal,.008);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
    o.rotateZ(Math.random()*6.28);
  }
  flash(start,end,enemy=false,showFlare=true){
    const e=this.flashes.find(f=>f.life<=0)??this.flashes[0];
    e.life=.104;
    e.flare.visible=showFlare;e.flare.position.copy(end);e.flare.scale.setScalar(enemy?.93:.42);
    e.ray.visible=enemy;
    if(enemy){
      const axis=end.clone().sub(start);
      e.ray.position.copy(start).lerp(end,.5);e.ray.scale.y=axis.length();
      e.ray.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis.normalize());
    }
  }
  tick(dt){
    if(this.age>0){this.age-=dt;this.lamp.intensity=this.max*Math.max(0,this.age/this.duration)**2}
    for(const e of this.flashes){
      if(e.life<=0)continue;
      e.life-=dt;e.ray.material.opacity=e.flare.material.opacity=Math.max(0,e.life/.104);
      if(e.life<=0)e.ray.visible=e.flare.visible=false;
    }
  }
  reset(){
    this.age=0;this.lamp.intensity=0;this.index=0;for(const m of this.marks)m.visible=false;
    for(const e of this.flashes){e.ray.visible=e.flare.visible=false;e.life=0}
  }
}
