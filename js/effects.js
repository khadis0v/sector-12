import * as T from 'three';
import { CFG } from './config.js';
import {impactMaterials} from './impacts.js';

export class Effects {
  constructor(scene,m,flash){
    this.lamp=flash;
    this.marks=[];this.index=0;this.flashes=[];
    const plane=new T.PlaneGeometry(.097,.097);
    this.substrates=impactMaterials();
    const bullet=this.substrates.metal;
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
  mark(at,normal,type='metal'){
    const o=this.marks[this.index++%CFG.marks];
    o.material=this.substrates[type]||this.substrates.metal;
    o.scale.setScalar(type==='glass'?3.26:type==='wood'?1.43:type==='concrete'?1.22:1);
    o.visible=true;o.position.copy(at).addScaledVector(normal,.008);
    o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
    o.rotateZ((Math.random()-.5)*(type==='wood'?.38:6.28));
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
