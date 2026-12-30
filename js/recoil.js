const rad=Math.PI/180;

// A fast impulse settles onto the slower climb shared by successive shots.
class Axis{
  value=0;
  climb=0;
  pulse=0;
  reset(){this.value=this.climb=this.pulse=0}
  tick(decay,damping,response){
    this.climb*=decay;
    this.pulse*=damping;
    this.value+=(this.climb+this.pulse-this.value)*response;
  }
  // Mouse input against the kick cancels it first. Only the remainder moves
  // the resting aim, so recovering will not pull a compensated shot below it.
  compensate(delta){
    if(delta*this.value>=0)return delta;
    const used=Math.min(1,Math.abs(delta/this.value));
    const remaining=delta+this.value*used;
    this.value*=1-used;
    this.climb*=1-used;
    this.pulse*=1-used;
    return remaining;
  }
}

export class Recoil{
  pitch=new Axis();
  yaw=new Axis();
  constructor(){this.reset()}
  reset(){
    this.pitch.reset();this.yaw.reset();
    this.series=this.age=this.grace=0;
    this.active=this.switching=false;
  }
  switchWeapon(){
    this.switching=true;
    this.age=this.grace=this.series=0;
  }
  shot(spec,zoom,crouch){
    const fraction=Math.min(1,this.series/(spec.mag-1));
    const ramp=fraction**1.25;
    const stance=(1-.31*zoom)*(1-.18*crouch);
    const kick=spec.lift*rad*stance*(1+spec.growth*ramp);
    const side=kick*(.075+.31*fraction)*
      (.78*Math.cos(this.series*.55+.9)+.22*Math.sin(this.series*1.43));
    this.pitch.climb=Math.min(.35,this.pitch.climb+kick*.51);
    this.pitch.pulse+=kick;
    this.yaw.climb+=side;
    this.yaw.pulse+=side*.55;
    this.active=true;this.switching=false;
    this.series++;this.age=0;
    this.grace=Math.min(.28,spec.delay+.035);
    // Keep view-model travel bounded separately from the world-space angle.
    return spec.kick*(1+.64*ramp)*stance;
  }
  tick(dt){
    if(!this.active)return;
    this.age+=dt;
    if(this.age>=this.grace+(this.switching?.18:.6)){this.reset();return}
    const idle=Math.min(dt,Math.max(0,this.age-this.grace));
    const decay=Math.exp(-(this.switching?33:10)*idle);
    this.series*=decay;
    const damping=Math.exp(-22*dt),response=1-Math.exp(-68*dt);
    this.pitch.tick(decay,damping,response);
    this.yaw.tick(decay,damping,response);
  }
}
