import {CFG,clamp} from './config.js';

// Speed multiplier, time to shoulder after sprinting, physical reach in metres,
// and angular spread (tangent of the half angle). The last field is wood retention.
const profiles={
  carbine:   {speed:1,   raise:.136,reach:.86, hip:.003, move:.016,bloom:.019,wood:CFG.woodRetention},
  precision: {speed:.88, raise:.206,reach:1.04,hip:.021, move:.038,bloom:.028,wood:.86},
  compact:   {speed:1.04,raise:.085,reach:.59, hip:.0025,move:.012,bloom:.024,wood:.46},
  pump:      {speed:.94, raise:.152,reach:.91, hip:0,move:.021,bloom:.023,wood:.38},
  sidearm:   {speed:1.07,raise:.066,reach:.43, hip:.004,move:.014,bloom:.022,wood:.51}
};
export const handling=spec=>profiles[spec?.sample];

// Never roll a hit probability. The angular cone is projected by the HUD and
// sampled by the projectile. A stationary, settled, aimed shot has no error.
export function spreadFor(spec,p,heat){
  const h=handling(spec);
  if(!h)return 0;
  const speed=p.velocity.length()/h.speed;
  const walk=clamp(speed/4,0,1),run=clamp((speed-4)/1.7,0,1);
  const ads=p.zoom,brace=1-.28*p.crouch;
  const motion=h.move*(walk+1.85*run)*(1-.55*ads);
  const jump=p.grounded?p.landing*.045:.078;
  const pattern=spec.spread?spec.spread*(1-.18*ads-.07*p.crouch):0;
  return pattern+brace*(h.hip*(1-ads)+motion+heat*h.bloom*(1-.61*ads))+
    jump*(1-.2*ads)+(p.slideTime>0?.028:0);
}
export function shotDirection(camera,spread){
  const angle=2*Math.PI*Math.random(),r=spread*Math.sqrt(Math.random());
  return camera.position.clone().set(Math.sin(angle)*r,Math.cos(angle)*r,-1)
    .normalize().applyQuaternion(camera.quaternion);
}
