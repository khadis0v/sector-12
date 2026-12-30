import * as T from 'three';
import {CFG,random} from './config.js';
import {clear} from './physics.js';
import {Discharge} from './discharge.js';

const steps=17;
const v=new T.Vector3();

export class Conduction {
  constructor(scene,walls){
    this.walls=walls;
    this.arcs=Array.from({length:CFG.botCount},()=>new Discharge());
    this.points=this.arcs.map(()=>new T.Vector3());
    this.rng=random(6338);
    const geo=new T.BufferGeometry();
    this.vertices=new T.BufferAttribute(new Float32Array(CFG.botCount*steps*6),3);
    geo.setAttribute('position',this.vertices.setUsage(T.DynamicDrawUsage));
    this.web=new T.LineSegments(geo,new T.LineBasicMaterial({
      color:new T.Color(1,3,7),blending:T.AdditiveBlending,transparent:true,depthWrite:false
    }));
    this.web.frustumCulled=false;this.web.raycast=()=>{};
    scene.add(this.web);
    this.reset();
  }
  start(main,position,conductors){
    this.reset();
    if(!main)return;
    const roots=this.roots=[main,...conductors.filter(o=>o!==main)];
    for(let i=0;i<roots.length;i++){
      // Long paths run only between mutually visible targets. Individual
      // branches start at the shoulder instead of crossing every other chassis.
      const contact=roots[i].localToWorld(this.points[i].set(.04,1.58,.08));
      const arc=this.arcs[i];
      arc.start(roots[i],roots.length===1?position:contact);
      arc.mesh.geometry.setDrawRange(0,roots.length===1?Infinity:4*2*14*6);
      arc.mesh.material.color.setRGB(1,1.5,2.7).multiplyScalar(roots.length===1?2.45:1);
    }
    this.web.geometry.setDrawRange(0,0);
    this.web.visible=roots.length>1;
    this.next=this.age=0;
  }
  reset(){
    this.web.visible=false;this.roots=[];
    for(const arc of this.arcs)arc.reset();
  }
  tick(dt){
    for(const arc of this.arcs)arc.tick(dt);
    if(!this.web.visible)return;
    this.age+=dt;
    this.web.visible=this.age<.39;
    this.web.material.opacity=1-this.age/.39;
  }
  upload(camera){
    for(const arc of this.arcs)arc.upload(camera);
    if(!this.web.visible||this.age<this.next)return;
    this.next=this.age+.029;
    let n=0;
    for(let i=0;i<this.roots.length;i++){
      const target=this.roots[i],p=this.points[i];
      target.localToWorld(p.set(0,1.44,.14));
      if(!target.visible)continue;
      let start=null,range=Infinity;
      for(let j=0;j<i;j++){
        const a=this.points[j],d=p.distanceToSquared(a);
        if(d<range&&this.roots[j].visible&&clear(this.walls,a,p)){range=d;start=a}
      }
      if(!start)continue;
      v.copy(start);
      for(let k=1;k<=steps;k++){
        this.vertices.setXYZ(n++,v.x,v.y,v.z);
        const t=k/steps,spread=.32*Math.sin(Math.PI*t);
        v.lerpVectors(start,p,t);
        v.x+=(this.rng()-.5)*spread;v.y+=(this.rng()-.5)*spread;v.z+=(this.rng()-.5)*spread;
        this.vertices.setXYZ(n++,v.x,v.y,v.z);
      }
    }
    this.web.geometry.setDrawRange(0,n);this.vertices.needsUpdate=true;
  }
}
