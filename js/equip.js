import {Euler,MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;
// Time from the bottom of the frame to a stable grip, in seconds.
const liftTime={carbine:.31,precision:.34,pump:.32,compact:.27,sidearm:.171};
const pivot=new Vector3(.23,-.33,-.77);

export class EquipMotion{
  from=new Vector3();
  angles=new Euler(0,0,0,'YXZ');
  offset=new Vector3();
  reset(){
    this.lift=0;this.lower=0;this.reach=0;
  }
  start(w,next){
    // Redirect a switch already in progress without snapping back to the hip.
    const remaining=w.drawTime-this.lift;
    if(w.stowing&&remaining>0){
      this.lift=liftTime[next.sample]??.22;
      return remaining+this.lift;
    }
    this.lift=liftTime[next.sample]??.22;
    w.stowing=w.held;
    this.lower=w.held?(w.index<4?.165:.135)*(1-.66*w.drop):0;
    this.from.copy(w.hands.position);
    this.angles.setFromQuaternion(w.hands.quaternion,'YXZ');
    this.startDrop=w.drop;
    this.long=w.index<4;
    w.grip.startSwitch();
    return this.lower+this.lift;
  }
  pose(w){
    const group=w.hands;
    const lowering=w.stowing&&w.drawTime>this.lift;
    if(w.stowing)w.stowing.visible=!!lowering;
    w.held=lowering?w.stowing:w.model;
    w.model.visible=w.model===w.held;
    if(!lowering)w.stowing=null;
    if(!w.drawTime){
      group.position.set(0,0,0);group.rotation.set(0,0,0,'YXZ');
      w.drop=this.reach=0;
      return;
    }
    if(lowering){
      const t=MathUtils.clamp(1-(w.drawTime-this.lift)/this.lower,0,1);
      const down=t**2.6,turn=ease(t,0,.91);
      this.reach=ease(t,.06,.86);
      w.drop=this.startDrop+(1-this.startDrop)*down;
      const a=this.angles,side=this.long?-1:1;
      // The wrist rolls first, then the barrel sweeps out below the camera.
      group.rotation.set(a.x*(1-down)-.66*down,a.y*(1-turn)-side*.19*turn,
        a.z*(1-turn)+side*.45*turn,'YXZ');
      group.position.set(side*.13*turn,-.59*down,.093*turn);
      group.position.addScaledVector(this.from,1-turn);
      this.pivot(group,turn);
      return;
    }
    const t=MathUtils.clamp(1-w.drawTime/this.lift,0,1);
    const gun=w.spec.sample,pistol=gun==='sidearm',short=pistol||!gun;
    const down=(1-t)**4;
    const lift=ease(t,0,.44)*(1-ease(t,.44,.88));
    const settle=ease(t,.61,.8)*(1-ease(t,.8,1));
    const roll=1-ease(t,.31,.89);
    this.reach=1-ease(t,.22,.71);
    w.drop=down;
    // Bring the grip in from the right. The muzzle leads, the support hand
    // catches the fore-end, and the stock settles into the shoulder.
    const pitch=pistol?.43:!gun?.085:gun==='compact'?.25:.26;
    group.rotation.set(-.56*down+pitch*lift-.027*settle,
      -.16*down+(short?.15:.19)*lift-.015*settle,
      (short?.43:-.52)*roll+(short?-.04:.05)*settle,'YXZ');
    group.position.set(.245*down+.061*lift,-.71*down+(pistol?.04:.014)*lift-.009*settle,
      .064*down+.105*lift-.012*settle);
    this.pivot(group,1);
  }
  pivot(group,weight){
    // Rotating at the camera origin makes the whole gun orbit the crosshair.
    this.offset.copy(pivot).applyQuaternion(group.quaternion);
    group.position.addScaledVector(this.offset.subVectors(pivot,this.offset),weight);
  }
}
