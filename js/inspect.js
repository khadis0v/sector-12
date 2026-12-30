import {MathUtils} from 'three';

// Model-local inspection. The camera, ballistics and locomotion stay live.
// A brisk return allows an immediate interrupt for a shot or aiming.
export class Inspection {
  time=0;
  weight=0;
  breath=0;
  reset(){this.time=this.weight=this.breath=0}
  start(w,p){
    if(w.spec.sample&&!w.reload&&!w.drawTime&&!p.aiming&&!p.firing&&w.shotAge>.25){
      this.time=this.time?0:2.44;
    }
  }
  tick(w,p,dt){
    this.breath+=dt*(2.45+p.sprint*1.35);
    const interrupt=p.aiming||p.trigger||p.firing||w.drawTime||w.reload||p.sprint>.4;
    this.time=interrupt?0:Math.max(0,this.time-dt);
    if(p.trigger||p.firing)this.weight=0;
    const goal=MathUtils.smoothstep(this.time,0,.4);
    this.weight+=(goal-this.weight)*(1-Math.exp(-(interrupt?34:10)*dt));
    if(this.weight<.0005)this.weight=0;
  }
  pose(w,p,aim,tilt){
    const gun=w.model,side=w.spec.sample==='sidearm';
    const steady=(1-aim)*(1-tilt)*(1-w.focus);
    const mass=side?1.18:w.spec.sample==='precision'?.72:1;
    const breath=Math.sin(this.breath)*steady;
    const walk=p.moving*(1-aim);
    const roll=Math.sin(p.stride+.35)*walk;
    const land=Math.sin(Math.PI*Math.min(1,p.landing))*steady;
    gun.position.y+=.0032*breath+.012*land+.0012*walk*Math.cos(p.stride*2-.55);
    gun.position.z+=.0023*breath-.003*walk*Math.sin(2*p.stride);
    gun.rotation.z+=mass*(.0026*roll-.009*land+.005*breath);
    gun.rotation.x+=.003*breath+.013*land;
    gun.rotation.y+=mass*(p.lagX*.15+.0013*roll)*(1-aim);
    if(!this.weight)return;
    const inspect=this.weight*(1-aim)*(1-tilt),ease=MathUtils.smoothstep;
    const t=2.44-this.time,turn=ease(t,.53,1.35)-ease(t,1.63,2.24);
    const blend=(a,b)=>a+(b-a)*inspect;
    gun.position.x=blend(gun.position.x,side?.136:.262);
    gun.position.y=blend(gun.position.y,side?-.087:-.148);
    gun.position.z=blend(gun.position.z,side?-.642:-.802);
    gun.rotation.x=blend(gun.rotation.x,.16-.09*turn);
    gun.rotation.y=blend(gun.rotation.y,(side?1.29:1.04)-.17*turn);
    gun.rotation.z=blend(gun.rotation.z,-.37+.69*turn);
  }
}
