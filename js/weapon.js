import {CFG} from './config.js';
import * as T from 'three';
import {weapons,weaponModel,SIDEARM,GRENADE,SYRINGE} from './arsenal.js';
import {WaterGrenade} from './grenade.js';
import {group,box,bake} from './mesh.js';
import {gunLighting} from './ceiling.js';
import {FirstPersonHands} from './gloves.js';
import {secondaryImpact} from './impacts.js';
import {Inspection} from './inspect.js';
import {EquipMotion} from './equip.js';
import {carbineFlash} from './carbine.js';

import {barrel,buckshot,cast,pelletMultiplier} from './buckshot.js';
import {handling,spreadFor,shotDirection} from './handling.js';

// Time to peak muzzle rise, pitch, rearward travel and wrist roll.
// The sight-line recoil and hit direction are handled separately by Player.
const motionByGun={
  carbine:  {rise:.031, pitch:.079, travel:.071, roll:.024},
  precision:{rise:.044, pitch:.077, travel:.065, roll:.019},
  compact:  {rise:.024, pitch:.086, travel:.064, roll:.032},
  pump:     {rise:.046, pitch:.092, travel:.068, roll:.026},
  sidearm:  {rise:.042, pitch:.185, travel:.059, roll:.049}
};
const manualActions={
  pump:{start:.312,eject:.431,sound:'fore-end'},
  precision:{start:.201,eject:.426,sound:'lock'}
};

// One cycle per missing shell. Both hand animation and ammo use this clock.
function shellPhase(progress,rounds){
  const span=Math.min(.566,.292*rounds);
  return ((progress-.46)/span+.5)*rounds;
}

export class Weapon{
  motion=new EquipMotion();
  inspection=new Inspection();
  inspect(player){this.inspection.start(this,player)}
  stock=new T.Vector3();
  forward=new T.Vector3();
  constructor(m,environment,world){
    this.scene=new T.Scene();
    this.scene.environment=environment;
    this.scene.environmentIntensity=.82;
    this.camera=new T.PerspectiveCamera(54,1,.025,5);
    this.primary=0;
    this.hands=group(this.scene);
    this.slots=weapons.map((spec,i)=>{
      const model=weaponModel(m,i);
      const bolt=model.getObjectByName('bolt'),magazine=model.getObjectByName('magazine');
      model.visible=false;
      this.hands.add(model);
      return {spec,model,bolt,magazine,boltZ:bolt?.position.z,magStart:magazine?.position.clone()};
    });
    this.grenade=new WaterGrenade(world,this.slots[GRENADE].model,m);
    this.grip=new FirstPersonHands(this.scene);
    const sky=new T.HemisphereLight(0xdeedff,0x8292ae,1.56);
    this.scene.add(sky);
    const key=new T.DirectionalLight(0xffe6c6,2.1);
    key.position.set(-5,6,1);this.scene.add(key);
    const rim=new T.DirectionalLight(0x74c9ff,2);
    rim.position.set(6,5,-4);this.scene.add(rim);
    this.illuminate=gunLighting(this.scene,key,rim,sky,m.frame.envMap);
    this.light=new T.PointLight(0xffad43,0,2);
    this.light.position.set(0,.15,0);
    const flash=new T.Sprite(new T.SpriteMaterial({map:m.gradient,color:0xffb539,blending:T.AdditiveBlending,depthWrite:false}));
    flash.scale.setScalar(.75);flash.position.set(0,.07,0);
    this.burst=flash;
    this.defaultFlash=flash.material;
    this.carbineFlash=carbineFlash();
    const core=group(null,0,.07,0);
    const white=new T.MeshBasicMaterial({color:0xfff1b1});
    for(let i=0;i<5;i++)box(core,white,0,0,-.045,.025,.21,.041,0,0,0,i*Math.PI/5);
    this.core=bake(core);
    this.ray=new T.Raycaster();
    this.reset();
  }
  get number(){return this.index===GRENADE?4:this.index===SYRINGE?3:this.index===SIDEARM?2:1}
  equip(number,g){this.switchTo([this.primary,SIDEARM,SYRINGE,GRENADE][number-1],g)}
  reset(index=this.primary){
    this.grenade.reset();
    this.queuedSlot=null;
    this.grip.root.visible=false;
    this.lastGun=index<=SIDEARM?index:this.primary;
    this.healNotice=0;
    this.held=null;this.drop=0;
    this.stowing=null;
    this.motion.reset();
    this.hands.position.set(0,0,0);this.hands.rotation.set(0,0,0);
    for(const slot of this.slots){slot.model.visible=false;slot.ammo=slot.spec.mag;slot.cool=0}
    this.select(index);
    this.drawTime=0;
  }
  get ammo(){return this.slot.ammo}
  set ammo(value){this.slot.ammo=value}
  get cool(){return this.slot.cool}
  set cool(value){this.slot.cool=value}
  select(index){
    this.inspection.reset();
    this.cancelReload();
    this.injection=null;
    if(index<=SIDEARM)this.lastGun=index;
    this.index=index;
    if(this.model)this.model.visible=false;
    const slot=this.slot=this.slots[index];
    this.spec=slot.spec;this.model=slot.model;this.magazine=slot.magazine;this.bolt=slot.bolt;
    this.stopAction?.();this.stopAction=null;
    this.action=manualActions[this.spec.sample];
    this.model.visible=true;
    this.burst.material=this.action||this.spec.sample==='carbine'||this.spec.reflex||index===SIDEARM?this.carbineFlash:this.defaultFlash;
    this.burst.scale.setScalar(.75);
    this.model.add(this.light,this.burst,this.core);
    this.light.position.z=this.burst.position.z=this.spec.tip;
    this.core.position.z=this.spec.tip+.044;
    this.ready=this.kick=this.hit=this.flash=this.focus=0;
    this.heat=this.tuck=this.raiseTime=0;
    this.buffered=false;
    this.shotAge=1;
  }
  switchTo(index,g){
    if(!this.slots[index])return;
    if(this.spec.grenade&&this.grenade.throwing){
      this.queuedSlot=index===this.index?null:index;
      return;
    }
    if(index===this.index)return;
    this.drawTime=this.motion.start(this,this.slots[index].spec);
    this.select(index);
    const p=g.player;
    p.recoil.switchWeapon();
    p.trigger=p.firing=p.aiming=false;p.zoom=0;
    g.sound.play('swing',0,.24);
  }
  startReload(g){
    if(!this.spec.reload||this.drawTime>0||this.reload>0||this.ammo===this.spec.mag)return false;
    g.player.aiming=false;
    this.reload=this.spec.reload;
    this.buffered=false;this.raiseTime=0;
    g.enemies.hearNoise(g.player.camera.position,'reload');
    if(this.spec.pellets){
      this.toLoad=this.spec.mag-this.ammo;
      this.inserted=0;
      return true;
    }
    this.stopReloadSound=g.sound.play('reload',0,1,this.spec.sample);
    return true;
  }
  cancelReload(){
    this.stopReloadSound?.();
    this.stopReloadSound=null;
    this.reload=0;
  }
  inject(dt,g){
    const action=this.injection;
    if(!action)return;
    const before=action.time;
    action.time+=dt;
    if(before<.18&&action.time>=.18)g.sound.play('uncap');
    if(before<.4&&action.time>=.4)g.sound.play('inject');
    if(before<.8-1e-8&&action.time>=.8-1e-8&&g.player.hp>0){
      const gain=Math.min(CFG.hp-g.player.hp,Math.round(CFG.hp*this.spec.heal));
      if(gain>0){
        g.player.hp+=gain;
        this.healed=gain;this.healNotice=1.25;
        this.ammo=0;this.cool=this.spec.delay;
      }
    }
    if(action.time>=1.15-1e-8)this.switchTo(this.lastGun,g);
  }
  tick(dt,g){
    this.inspection.tick(this,g.player,dt);
    const age=this.shotAge;
    const h=handling(this.spec),p=g.player;
    if(h){
      this.heat=Math.max(0,this.heat-dt*(age<.135?.42:3.75));
      const gap=barrel(g,this.stock,this.forward);
      const tuck=1-T.MathUtils.smoothstep(gap,h.reach*.42,h.reach+.19);
      this.tuck+=(tuck-this.tuck)*(1-Math.exp(-22*dt));
    }
    this.shotAge=Math.min(1,this.shotAge+dt);
    if(this.action&&age<this.action.eject){
      if(age<this.action.start&&this.shotAge>=this.action.start)
        this.stopAction=g.sound.play(this.action.sound,.09);
      if(this.shotAge>=this.action.eject)
        g.fx.eject(g.view.camera,g.player.velocity,false,this.spec.sample);
    }
    if(this.shotAge>=.35)this.kick=0;
    // Keep the gun up between taps, including clicks released inside one frame.
    const braced=p.firing||p.trigger||this.buffered||this.shotAge<(this.index===SIDEARM?.39:.24);
    this.focus+=((braced&&!this.reload?1:0)-this.focus)*(1-Math.exp(-(braced?26:9)*dt));
    const speed=braced?28:this.index===SIDEARM?10:15;
    this.ready+=((braced||p.aiming?0:p.sprint)-this.ready)*(1-Math.exp(-speed*dt));
    this.hit=Math.max(0,this.hit-dt);this.flash=Math.max(0,this.flash-dt);
    if(this.drawTime>0){
      const catchTime=this.motion.lift*.3;
      const before=this.drawTime;
      this.drawTime=Math.max(0,before-dt);
      if(before>catchTime&&this.drawTime<=catchTime)g.sound.play('reload',0,.42);
    }
    this.healNotice=Math.max(0,this.healNotice-dt);
    for(const slot of this.slots)slot.cool=Math.max(0,slot.cool-dt);
    if(this.slots[GRENADE].cool<1e-8)this.slots[GRENADE].ammo=1;
    if(this.slots[SYRINGE].cool<1e-8)this.slots[SYRINGE].ammo=1;
    this.inject(dt,g);
    this.grenade.tick(dt,g);
    if(this.queuedSlot!==null&&!this.grenade.throwing){
      if(g.player.hp>0)this.switchTo(this.queuedSlot,g);
      this.queuedSlot=null;
    }
    if(this.reload>0){
      this.reload-=dt;
      if(this.spec.pellets&&this.inserted<this.toLoad){
        const phase=shellPhase(1-this.reload/this.spec.reload,this.toLoad);
        if(phase>=this.inserted+.68){
          this.stopReloadSound=g.sound.play('shell',-.12);
          this.inserted++;
          this.ammo++;
          g.enemies.hearNoise(p.camera.position,'reload');
        }
      }
      if(this.reload<1e-8){
        this.reload=0;this.ammo=this.spec.mag;
        // A full reload clip includes the closing click. Keep it for synth-only weapons.
        if(!this.stopReloadSound)g.sound.play('reload');
        this.stopReloadSound=null;
      }
    }
    if(this.drawTime===0){
      if(p.trigger&&this.spec.pellets&&this.reload&&this.ammo){
        this.cancelReload();
        this.buffered=true;this.raiseTime=.115;
      }
      // Keep one early tap for the last part of the pistol slide's return.
      // Raising the gun from a sprint must not swallow a well-timed second tap.
      if(this.index===SIDEARM&&p.trigger&&this.ammo&&!this.reload&&this.cool>0&&this.cool<=.067)
        this.buffered=true;
      const wants=(this.spec.auto&&p.firing)||p.trigger;
      if(h&&wants&&!this.reload&&!this.buffered&&this.ammo&&this.ready>.28&&this.cool<1e-8){
        this.buffered=true;this.raiseTime=h.raise*this.ready;
      }
      this.raiseTime=Math.max(0,this.raiseTime-dt);
      if((wants||this.buffered)&&!this.raiseTime&&this.cool<1e-8&&!this.reload&&this.ammo>0){
        this.buffered=false;this.fire(g);
      }
      // Start on the last shot, or when drawing a gun stowed with an empty magazine.
      if(!this.ammo&&this.spec.reload&&!this.reload)this.startReload(g);
      p.trigger=false;
    }
  }
  spread(player){return spreadFor(this.spec,player,this.heat)}
  fire(g){
    if(this.spec.syringe){
      if(!this.injection&&this.ammo&&g.player.hp>0&&g.player.hp<CFG.hp){
        this.injection={time:0};
        g.sound.play('swing',0,.52);
      }
      return;
    }
    if(this.spec.grenade&&!this.ammo)return;
    this.cool=this.spec.delay;
    this.ammo--;
    if(this.spec.grenade){
      this.grenade.start(g);
      // Draw the primary as soon as the hand opens. A manual selection
      // during the throw can still replace this queued switch.
      this.queuedSlot=this.primary;
      return;
    }
    this.flash=.052;this.core.rotation.z=Math.random()*Math.PI;
    g.enemies.hearShot(g.player.camera.position,null,this.spec.sample);
    g.sound.play('shot',0,Math.min(1,this.spec.kick),this.spec.sample);
    const {camera}=g.view;
    const h=handling(this.spec),gap=barrel(g,this.stock,this.forward);
    const muzzle=new T.Vector3(.117,-.177,this.spec.tip-.17);
    if((this.spec.pellets||this.burst.material===this.carbineFlash)&&this.held===this.model){
      // Project the visible muzzle into the arena camera for the smoke.
      // The weapon camera keeps a fixed field of view even during zoom.
      const screen=this.burst.getWorldPosition(new T.Vector3()).project(this.camera);
      muzzle.x=-muzzle.z*screen.x/camera.projectionMatrix.elements[0];
      muzzle.y=-muzzle.z*screen.y/camera.projectionMatrix.elements[5];
    }
    camera.localToWorld(muzzle);
    if(gap<h.reach+.25)muzzle.copy(this.stock).addScaledVector(this.forward,Math.max(0,gap-.045));
    g.effects.light(muzzle,0xffb661,11,.078);
    g.fx.fire(camera,muzzle,g.player.velocity,this.index===SIDEARM||this.spec.reflex,!!this.action);
    const spread=this.spread(g.player);
    const rays=this.spec.pellets?buckshot(g,this.spec,spread):[cast(g,shotDirection(camera,spread))];
    this.heat=Math.min(1,this.heat+(this.spec.auto?.22:.39));
    const hits=new Map();
    for(const [i,ray] of rays.entries())this.traceShot(g,ray,hits,i===0);
    for(const [bot,h] of hits)g.enemies.damage(bot,g,h.head,this.spec.damage*h.units,this.spec.sample,h.impact);
    // Apply the impulse only after all rays have left the barrel.
    const kick=g.player.recoil.shot(this.spec,g.player.zoom,g.player.crouch);
    this.kick=Math.min(kick,this.spec.kick*1.35);
    this.shotAge=0;
  }
  traceShot(g,ray,hits,primary){
    const {flight:dir,from:origin,limit,victim,layers,end,exit}=ray;
    if(primary||exit||ray.power)g.enemies.suppress(origin,dir,end,victim?.bot);
    if((layers||!victim)&&!ray.power)this.surfaceImpact(g,origin,dir,limit,primary,layers>0);
    if(victim){
      this.hit=.13;
      const hit=origin.clone().addScaledVector(dir,end);
      const entry=hits.get(victim.bot)||{units:0,head:false};
      if(!entry.units){
        g.fx.burst(hit,dir.clone().negate(),'metal');
        g.effects.flash(origin,hit);
      }
      if(!entry.impact||victim.head)entry.impact={...victim,point:hit,dir};
      entry.head||=victim.head;
      const multiplier=this.spec.pellets?pelletMultiplier(victim,primary):
        victim.head?CFG.headMultiplier:victim.multiplier??1;
      const retention=handling(this.spec).wood**layers;
      entry.units+=multiplier*retention*(ray.power??1);
      hits.set(victim.bot,entry);
    }
    if(exit)this.traceShot(g,exit,hits,false);
  }
  surfaceImpact(g,origin,dir,limit,primary,wood){
    const {scene}=g.view;
    if(!primary){
      // Secondary pellets use the collision surface to avoid seven extra full-scene raycasts.
      secondaryImpact(g,origin.clone().addScaledVector(dir,limit),wood);
      return;
    }
    // Place decals on the rendered surface, including protruding door and crate trim.
    this.ray.set(origin,dir);this.ray.far=limit+.22;
    const surface=this.ray.intersectObject(scene.getObjectByName('building'),true)
      .find(h=>!h.object.material.transparent||h.object.name==='safety-glass');
    const point=origin.clone().addScaledVector(dir,surface?.distance??limit);
    const normal=surface?surface.face.normal.clone().transformDirection(surface.object.matrixWorld):
      new T.Vector3(0,dir.y>0?-1:1,0);
    const kind=surface?.object.material.name;
    const type=wood||kind==='wood'?'wood':kind==='glass'?'glass':
      !surface||kind==='wall'||kind==='paint'?'concrete':'metal';
    g.view.room.disturb(point);
    g.effects.mark(point,normal,type);g.effects.flash(origin,point);
    g.fx.burst(point,normal,type);
    g.sound.play(type==='glass'?'concrete':type,0,Math.max(.15,1-limit/29));
  }
  renderHeld(view){
    // Keep the light count constant while the new model is still hidden.
    // Losing the point light would compile another shader for every material.
    if(this.light.parent!==this.held)this.held.add(this.light);
    if(this.stowing)this.light.intensity=0;
    this.grip.pose(this);
    this.illuminate(view,this.held,this.held.userData.warehouseSteel);
    view.renderer.clearDepth();view.renderer.render(this.scene,this.camera);
  }
  draw(view,player){
    const aspect=view.camera.aspect;
    if(this.camera.aspect!==aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}
    this.motion.pose(this);
    if(this.stowing)return this.renderHeld(view);
    const ease=T.MathUtils.smoothstep;
    if((this.spec.scope&&player.zoom>.72)||
      (this.spec.grenade&&!this.grenade.pose(this,player,aspect))){
      this.grip.root.visible=false;
      this.held=null;return;
    }
    if(this.spec.syringe||this.spec.grenade){
      if(this.spec.syringe)this.model.pose(this.injection?.time||0,!this.ammo,player,aspect);
      this.light.intensity=0;this.burst.visible=this.core.visible=false;
      return this.renderHeld(view);
    }
    const progress=1-this.reload/this.spec.reload;
    const tilt=ease(progress,0,.27)-ease(progress,.72,1);
    const pull=ease(progress,.16,.42)-ease(progress,.5,.71);
    const rack=ease(progress,.68,.77)-ease(progress,.77,.85);
    const run=this.ready*(1-tilt);
    const pistol=this.index===SIDEARM;
    const bob=player.moving*.00173*(1-.65*this.focus);
    const px=player.lagX,py=player.lagY;
    const sway=Math.cos(player.stride)*bob,step=Math.sin(player.stride*2)*bob;
    const longRun=pistol?0:run;
    this.model.position.set(Math.min(.271,aspect*.257)+sway-.057*tilt-px*.58-.031*longRun,
      -.311+step*.5-.046*tilt-.057*longRun+py*.43-.063*player.impact,
      -.797+.112*tilt+.046*longRun);
    this.model.rotation.set(.103+.255*tilt-.12*longRun+py-.084*player.impact,
      .204+.44*tilt+.315*longRun+px,-.047-1.11*tilt-.24*longRun-px*.8+sway,'YXZ');
    const carbine=this.spec.sample==='carbine';
    const reflex=this.spec.reflex;
    this.model.scale.setScalar(reflex?.744:.792);
    const aim=this.spec.zoom==null?0:T.MathUtils.smoothstep(player.zoom,0,carbine?.705:.79);
    const rest=this.rest??=new T.Vector3();
    // Keep the shotgun below the projected cone throughout the zoom.
    // The world camera and centre ray stay aligned with the dot.
    if(this.spec.pellets){
      this.model.position.y-=.029;
      this.model.rotation.x-=.085;
      rest.set(0,-.365,-.69);
    }else if(reflex){
      this.model.position.x+=.053;
      this.model.position.y-=.036;
      this.model.position.z-=.072;
      this.model.rotation.y+=.074;
      this.model.rotation.x-=.036;
      // Centre the physical window on the camera ray, including at a different aspect ratio.
      rest.set(0,-this.model.userData.eyeHeight*this.model.scale.y,-.425);
    }else rest.set(0,-.214,this.spec.scope?-.452:-.61);
    if(!pistol){
      this.model.position.y-=this.spec.scope?.032:.012;
      this.model.position.z-=this.spec.scope?.041:.016;
    }
    this.model.position.lerp(rest,aim);
    if(pistol){
      // Short arc about the wrist. The muzzle still faces downrange on the
      // first sprint shot, before the hand has finished lifting.
      const brace=this.focus*(1-tilt);
      this.model.position.x+=-.014-.047*brace+(.013+.72*sway)*run;
      this.model.position.y+=.072+.019*brace+(-.038+.57*step)*run;
      this.model.position.z+=-.18-.037*brace+(.042+.65*step)*run;
      this.model.rotation.x+=.018-.057*run+.68*step;
      this.model.rotation.y+=.142-.062*brace+.028*run+.5*sway;
      this.model.rotation.z+=-.096*run+.037*brace+1.6*sway;
    }
    this.model.rotation.x*=1-aim;
    this.model.rotation.y*=1-aim;
    this.model.rotation.z*=1-aim;
    this.inspection.pose(this,player,aim,tilt);
    const cycle=this.recoilPose(aim,pistol);
    // On the last shot, hold the slide back until the reload reaches the release.
    const locked=!this.ammo&&this.shotAge>=.019?1-(this.reload?ease(progress,.77,.85):0):0;
    const slide=pistol?.112*Math.max(cycle,locked,rack):.105*rack+.071*cycle;
    this.bolt.position.z=this.slot.boltZ+slide;
    const start=this.slot.magStart;
    this.magazine.position.set(-pull*.147,start.y-.526*pull,start.z+.087*pull);
    this.magazine.rotation.z=-.42*pull;
    if(this.action)this.manualPose(progress,tilt,cycle,aim);
    const tuck=this.tuck*(1-.82*aim)*(1-tilt);
    this.model.position.z+=.17*tuck;
    this.model.position.y-=.056*tuck;
    this.model.rotation.x-=.33*tuck;
    this.model.rotation.y+=.36*tuck;
    this.model.rotation.z-=.18*tuck+.12*player.slideDip;
    this.burst.visible=this.core.visible=this.flash>0;
    if(this.burst.material===this.carbineFlash){
      this.core.visible=false;
      this.carbineFlash.rotation=this.core.rotation.z*2;
      this.carbineFlash.opacity=Math.min(1,this.flash*34);
      const size=this.action?1.42:pistol?.61:reflex?.72:1;
      this.burst.scale.setScalar(size*(.41+.13*Math.sin(this.core.rotation.z*5)));
    }
    this.light.intensity=this.flash*38;
    this.renderHeld(view);
  }
  manualPose(progress,tilt,cycle,aim){
    const ease=T.MathUtils.smoothstep,t=this.shotAge;
    const pump=!!this.spec.pellets;
    // The bolt remains locked at peak recoil. The hand then unlocks,
    // extracts and seats the next round in three distinct movements.
    const lift=ease(t,.18,.296)-ease(t,.682,.798);
    const draw=pump?ease(t,.272,.463)-ease(t,.506,.629):
      ease(t,.297,.468)-ease(t,.526,.685);
    this.bolt.position.z=this.slot.boltZ+.004*cycle+draw*(pump?.178:.187);
    this.bolt.rotation.z=pump?0:lift*1.04;
    const rock=(pump?draw:lift)*(1-aim)*(1-tilt);
    this.model.rotation.z+=rock*(pump?.066:.185);
    this.model.rotation.x-=.049*rock;
    this.model.position.x-=rock*(pump?.026:.078);
    this.model.position.z-=.033*rock;
    if(!pump)return;
    this.model.rotation.z-=.19*tilt;
    this.model.position.y+=.145*tilt;
    const phase=this.reload?shellPhase(progress,this.toLoad):0;
    const u=phase-Math.floor(phase);
    const push=ease(u,.12,.76)-ease(u,.8,1);
    const carried=this.reload>0&&phase>=0&&phase<this.toLoad;
    const mag=this.magazine;
    mag.visible=carried&&u<.8;
    const distance=carried?1-push:1;
    mag.position.set(0,-.05-.238*distance,-.383+.26*distance);
    mag.rotation.set(-.23*distance,0,0);
  }
  recoilPose(aim,pistol){
    if(!this.kick)return 0;
    const profile=motionByGun[this.spec.sample];
    // The slide moves first. The wrist follows and settles just past neutral.
    const age=this.shotAge,t=age/profile.rise;
    const cycle=.45+.55*T.MathUtils.smoothstep(age,0,.019);
    const slide=cycle*(1-T.MathUtils.smoothstep(age,.021,pistol?.093:.071));
    const back=this.kick*(.58+1.68*t)*Math.exp(-1.72*t);
    const lift=this.kick*(.14+2.6*t)*Math.exp(-t)*Math.cos(.34*t);
    const pitch=profile.pitch*lift*(1-.76*aim);
    this.model.position.z+=profile.travel*back*(1-.55*aim);
    this.model.position.y+=pistol?.087*pitch:.006*back;
    this.model.rotation.x+=pitch;
    this.model.rotation.z+=profile.roll*lift*(1-aim);
    return slide;
  }
}
