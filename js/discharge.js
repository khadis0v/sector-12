import * as T from 'three';
import {paint} from './materials.js';
import {random} from './config.js';

const V=T.Vector3,steps=14,life=.58;
// Terminals on the chassis in its own coordinates. Short forks branch
// from the same paths so the discharge travels with the falling robot.
const terminals=[
  [-.52,1.43,.16],[.52,1.43,.16],[-.17,1.97,.1],[.17,1.97,.1],
  [-.21,.13,.14],[.21,.13,.14],[-.46,.92,-.1],[.46,.92,-.1]
];
const count=terminals.length*2*(steps+1);

export class Discharge{
  constructor(){
    const profile=paint(128,4,(c,w,h)=>{
      const f=c.createLinearGradient(0,0,w,0);
      for(const [x,color] of [[0,'#eaffff'],[.084,'#8fdbff'],[.21,'#2d7dffe0'],
          [.49,'#133bff85'],[1,'#0c28ff00']]){
        f.addColorStop(.5-x*.5,color);f.addColorStop(.5+x*.5,color);
      }
      c.fillStyle=f;c.fillRect(0,0,w,h);
    });
    profile.wrapS=T.ClampToEdgeWrapping;
    const geometry=new T.BufferGeometry(),indices=[];
    const uv=new T.BufferAttribute(new Float32Array(count*4),2);
    for(let i=0;i<count;i++){
      const n=i*2;
      uv.setXY(n,0,.5);uv.setXY(n+1,1,.5);
      if(i%(steps+1))indices.push(n-2,n-1,n,n-1,n+1,n);
    }
    const position=new T.BufferAttribute(new Float32Array(count*6),3);
    geometry.setAttribute('position',position.setUsage(T.DynamicDrawUsage));
    geometry.setAttribute('uv',uv);geometry.setIndex(indices);
    const mat=new T.MeshBasicMaterial({map:profile,blending:T.AdditiveBlending,transparent:true,
      depthWrite:false,side:T.DoubleSide,forceSinglePass:true,color:new T.Color(3,4,8)});
    this.mesh=new T.Mesh(geometry,mat);
    this.mesh.raycast=()=>{};
    this.mesh.frustumCulled=false;
    this.points=Array.from({length:count},()=>new V());
    this.eye=new V();this.across=new V();this.target=new V();this.contact=new V();
    this.rnd=random(3287);
    this.reset();
  }
  reset(){
    this.mesh.visible=false;
    this.mesh.removeFromParent();
  }
  start(robot,point){
    robot.worldToLocal(this.contact.copy(point));
    robot.add(this.mesh);
    this.mesh.visible=true;
    this.age=0;this.next=0;
  }
  tick(dt){
    if(!this.mesh.visible)return;
    this.age+=dt;
    if(this.age>=life||!this.mesh.parent.visible)this.reset();
  }
  // Generate new kinks at 24 Hz, independently of screen refresh.
  branch(start,end,at,jitter){
    const p=this.points,r=this.rnd;
    for(let i=0;i<=steps;i++){
      const t=i/steps,u=jitter*Math.sin(Math.PI*t);
      const v=p[at+i].lerpVectors(start,end,t);
      v.x+=u*(r()-.5);v.y+=u*(r()-.5);v.z+=u*(r()-.5);
    }
  }
  upload(camera){
    if(!this.mesh.visible)return;
    const {mesh,age,contact,points,eye,across,target,rnd}=this;
    const spread=1-T.MathUtils.smoothstep(age,.035,.32);
    if(age>=this.next){
      this.next=age+1/24;
      for(let j=0;j<terminals.length;j++){
        const at=j*2*(steps+1),side=j%2?1:-1;
        target.fromArray(terminals[j]);
        target.x+=side*rnd()*.14;
        target.z+=.11*(rnd()-.5);
        this.branch(contact,target,at,.21);
        const fork=points[at+9];
        target.set(fork.x+side*(.14+spread*(.43+rnd()*.77)),
          fork.y+(rnd()-.5)*(.57+1.12*spread),fork.z+(rnd()-.5)*.81);
        this.branch(fork,target,at+steps+1,.136);
      }
    }
    mesh.material.opacity=(1-T.MathUtils.smoothstep(age,.22,life))*(.82+.18*Math.cos(38*age));
    mesh.parent.worldToLocal(eye.copy(camera.position)).sub(contact).normalize();
    const pos=mesh.geometry.attributes.position;
    for(let i=0;i<count;i++){
      const j=i%(steps+1),fork=i%(2*(steps+1))>steps;
      const width=(fork?.035:.057)*(1-(fork?.94:.48)*j/steps);
      const p=points[i];
      across.subVectors(points[j===steps?i:i+1],points[j===0?i:i-1]).cross(eye).setLength(width);
      pos.setXYZ(2*i,p.x+across.x,p.y+across.y,p.z+across.z);
      pos.setXYZ(2*i+1,p.x-across.x,p.y-across.y,p.z-across.z);
    }
    pos.needsUpdate=true;
  }
}
