import * as T from 'three';
import {CFG} from './config.js';
import {rayBox} from './physics.js';

// Normal restitution and tangential speed retained by the shell after a hit.
const concrete={bounce:.50,slide:.81,sound:'concrete'};
const metal={bounce:.61,slide:.86,sound:'metal'};
const wood={bounce:.36,slide:.69,sound:'wood'};
// The open frame catches glancing hits between the ribs. Dissipate
// tangential speed as well as the normal impulse, even at point blank.
const robot={bounce:.24,slide:.25,sound:'metal'};
const floor={bounce:.32,slide:.51,sound:'concrete'};
const radius=.065;
const axes=['x','y','z'];
const limits={x:CFG.half-radius,y:12-radius,z:CFG.half-radius};

// Sweep the centre of a sphere over one displacement. All hit distances
// are fractions of that displacement, including the reach of the throw.
export class GrenadeSweep{
  constructor(){
    this.box=new T.Box3();
    this.axis=new T.Line3();
    this.point=new T.Vector3();
    this.delta=new T.Vector3();
    this.normal=new T.Vector3();
    this.relative=new T.Vector3();
    this.surfaceVelocity=new T.Vector3();
  }
  cast(g,p,d,dt){
    this.fraction=1;this.surface=null;this.depth=0;
    this.surfaceVelocity.set(0,0,0);
    for(const axis of axes){
      if(!d[axis])continue;
      const sign=Math.sign(d[axis]);
      const wall=axis==='y'&&sign<0?radius:sign*limits[axis];
      const gap=(wall-p[axis])*sign;
      const t=Math.max(0,gap/Math.abs(d[axis]));
      if(t>this.fraction)continue;
      this.depth=Math.max(0,-gap);
      this.fraction=t;
      this.normal.set(0,0,0)[axis]=-sign;
      this.surface=axis==='y'&&sign<0?floor:concrete;
    }
    for(const o of g.view.obstacles){
      const t=rayBox(p,d,o.l-radius,o.r+radius,o.b-radius,o.t+radius,o.h+radius);
      if(t>this.fraction)continue;
      this.box.min.set(o.l,0,o.b);this.box.max.set(o.r,o.h,o.t);
      this.solid(p,d,t,radius,o.material==='wood'?wood:metal,null);
    }
    for(const bot of g.enemies.list){
      if(bot.ghost>0||bot.hp<=0||!bot.root.visible)continue;
      const {x,z}=bot.pos;
      const relative=this.relative.copy(d);
      relative.x-=bot.vx*dt;relative.z-=bot.vz*dt;
      if(rayBox(p,relative,x-1.6,x+1.6,z-1.6,z+1.6,2.4)>this.fraction)continue;
      this.chassis(p,relative,bot);
    }
    return this.surface!==null;
  }
  // Advance towards the closest supporting plane until the sphere touches
  // a face, rounded edge, corner or capsule. A separating plane rules out a hit.
  solid(p,d,t,r,surface,bot){
    const {point,delta}=this;
    for(let i=0;i<12&&t<=this.fraction;i++){
      point.copy(p).addScaledVector(d,t);
      if(bot)this.axis.closestPointToPoint(point,true,delta);
      else this.box.clampPoint(point,delta);
      delta.subVectors(point,delta);
      const distance=delta.length();
      if(distance<1e-8)return;
      delta.divideScalar(distance);
      const approach=-d.dot(delta);
      if(approach<=1e-10)return;
      const gap=distance-r;
      if(gap>1e-6){t+=gap/approach;continue}
      this.fraction=t;this.surface=surface;
      this.depth=Math.max(0,-gap);
      this.normal.copy(delta);
      if(bot)this.surfaceVelocity.set(bot.vx,0,bot.vz);
      return;
    }
  }
  // A solid core follows the animated skeleton. Small gaps between ribs
  // still let bullets through, but can't swallow a thrown canister.
  chassis(p,d,b){
    b.root.updateWorldMatrix(true,true);
    const {start,end}=this.axis;
    start.setFromMatrixPosition(b.head.matrixWorld);
    end.set(0,1.93,.035).applyMatrix4(b.body.matrixWorld);
    this.solid(p,d,0,.112+radius,robot,b);
    start.set(0,1.8,0).applyMatrix4(b.body.matrixWorld);
    end.set(0,1.43,0).applyMatrix4(b.body.matrixWorld);
    this.solid(p,d,0,.15+radius,robot,b);
    start.setFromMatrixPosition(b.left.matrixWorld);
    end.setFromMatrixPosition(b.right.matrixWorld);
    this.solid(p,d,0,.094+radius,robot,b);
    this.limb(p,d,b,b.arm,b.elbow,b.fist,.055);
    this.limb(p,d,b,b.gunArm,b.gunElbow,b.gunHand,.055);
    start.setFromMatrixPosition(b.fist.matrixWorld);
    end.setFromMatrixPosition(b.tips.matrixWorld);
    this.solid(p,d,0,.048+radius,robot,b);
    for(const leg of b.legs){
      this.limb(p,d,b,leg.upper,leg.knee,leg.foot,.069);
      start.copy(end);
      end.set(0,-.045,.21).applyMatrix4(leg.foot.matrixWorld);
      this.solid(p,d,0,.063+radius,robot,b);
    }
  }
  limb(p,d,bot,a,b,c,r){
    const {start,end}=this.axis;
    start.setFromMatrixPosition(a.matrixWorld);end.setFromMatrixPosition(b.matrixWorld);
    this.solid(p,d,0,r+radius,robot,bot);
    start.copy(end);end.setFromMatrixPosition(c.matrixWorld);
    this.solid(p,d,0,r+radius,robot,bot);
  }
}
