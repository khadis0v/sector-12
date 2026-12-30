import {CFG} from './config.js';
import * as T from 'three';
import {weapons,weaponModel,SIDEARM,GRENADE,SYRINGE} from './arsenal.js';
import {WaterGrenade} from './grenade.js';
import {group,box,bake} from './mesh.js';
import {gunLighting} from './ceiling.js';
import {FirstPersonHands} from './gloves.js';

import {buckshot,cast,pelletMultiplier} from './buckshot.js';

const stowTime=.105,raiseTime=.16;

export class Weapon{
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
    this.grip.root.visible=false;
    this.lastGun=index<=SIDEARM?index:this.primary;
    this.healNotice=0;
    this.held=null;this.drop=0;
    this.stowing=null;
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
    this.cancelReload();
    this.injection=null;
    if(index<=SIDEARM)this.lastGun=index;
    this.index=index;
    if(this.model)this.model.visible=false;
    const slot=this.slot=this.slots[index];
    this.spec=slot.spec;this.model=slot.model;this.magazine=slot.magazine;this.bolt=slot.bolt;
    this.model.visible=true;
    this.model.add(this.light,this.burst,this.core);
    this.light.position.z=this.burst.position.z=this.spec.tip;
    this.core.position.z=this.spec.tip+.044;
    this.windup=0;
    this.velocity=this.ready=this.kick=this.hit=this.flash=0;
  }
  switchTo(index,g){
    if(index===this.index||!this.slots[index])return;
    // Keep the last actually displayed pose, including when keys change rapidly.
    const old=this.held;
    const lowering=this.drawTime>raiseTime;
    this.stowing=old&&old!==this.slots[index].model?old:null;
    this.startDrop=Math.max(0,this.drop);
    this.select(index);
    this.drawTime=this.stowing?stowTime+raiseTime:lowering?raiseTime*this.startDrop:raiseTime;
    const p=g.player;
    p.recoil.switchWeapon();
    p.trigger=p.firing=p.aiming=false;p.zoom=0;
    g.sound.play('reload',0,.42);
  }
  startReload(g){
    if(!this.spec.reload||this.drawTime>0||this.reload>0||this.ammo===this.spec.mag)return false;
    this.reload=this.spec.reload;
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
    // Local gun movement is independent of the player's sight-line recoil.
    this.velocity+=(-950*this.kick-49*this.velocity)*dt;
    this.kick+=this.velocity*dt;
    this.ready+=((g.player.firing?0:g.player.sprint)-this.ready)*(1-Math.exp(-15*dt));
    this.hit=Math.max(0,this.hit-dt);this.flash=Math.max(0,this.flash-dt);
    this.drawTime=Math.max(0,this.drawTime-dt);
    if(this.spec.grenade){
      const holding=g.player.firing&&this.ammo&&!this.drawTime;
      this.windup=T.MathUtils.clamp(this.windup+(holding?dt:-dt),0,.14);
    }
    this.healNotice=Math.max(0,this.healNotice-dt);
    for(const slot of this.slots)slot.cool=Math.max(0,slot.cool-dt);
    if(this.slots[GRENADE].cool<1e-8)this.slots[GRENADE].ammo=1;
    if(this.slots[SYRINGE].cool<1e-8)this.slots[SYRINGE].ammo=1;
    this.inject(dt,g);
    this.grenade.tick(dt,g);
    if(this.reload>0){
      this.reload-=dt;
      if(this.reload<1e-8){
        this.reload=0;this.ammo=this.spec.mag;
        // A full reload clip includes the closing click. Keep it for synth-only weapons.
        if(!this.stopReloadSound)g.sound.play('reload');
        this.stopReloadSound=null;
      }
    }
    if(this.drawTime===0){
      // Only a new press counts, including one queued while drawing the gun.
      if(g.player.trigger&&!this.ammo&&this.startReload(g))g.sound.play('empty');
      if(((this.spec.auto&&g.player.firing)||g.player.trigger)&&this.cool<1e-8&&!this.reload&&this.ammo>0)this.fire(g);
      g.player.trigger=false;
    }
  }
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
      this.grenade.launch(g);
      // The thrown grenade is already in the world. Skip stowing a duplicate.
      this.held=null;
      this.switchTo(this.primary,g);
      return;
    }
    this.flash=.052;this.core.rotation.z=Math.random()*Math.PI;
    g.enemies.hearShot(g.player.feet);
    g.sound.play('shot',0,Math.min(1,this.spec.kick),this.spec.sample);
    const {camera}=g.view;
    const muzzle=new T.Vector3(.117,-.177,this.spec.tip-.17);
    if(this.spec.pellets&&this.held===this.model){
      // Project the visible muzzle into the arena camera for the smoke.
      // The weapon camera keeps a fixed field of view even during zoom.
      const screen=this.burst.getWorldPosition(new T.Vector3()).project(this.camera);
      muzzle.x=-muzzle.z*screen.x/camera.projectionMatrix.elements[0];
      muzzle.y=-muzzle.z*screen.y/camera.projectionMatrix.elements[5];
    }
    camera.localToWorld(muzzle);
    g.effects.light(muzzle,0xffb661,11,.078);
    g.fx.fire(camera,muzzle);
    const rays=this.spec.pellets?buckshot(g,this.spec):[cast(g,camera.getWorldDirection(new T.Vector3()))];
    const hits=new Map();
    for(const [i,ray] of rays.entries())this.traceShot(g,ray,hits,i===0);
    for(const [bot,h] of hits)g.enemies.damage(bot,g,h.head,this.spec.damage*h.units);
    // Apply the impulse only after all rays have left the barrel.
    const kick=g.player.recoil.shot(this.spec,g.player.zoom,g.player.crouch);
    this.kick=.48*kick;this.velocity=47*kick;
  }
  traceShot(g,{dir,limit,victim,layers},hits,primary){
    const origin=g.view.camera.position;
    if(layers||!victim)this.surfaceImpact(g,dir,limit,primary,layers>0);
    if(victim){
      this.hit=.13;
      const hit=origin.clone().addScaledVector(dir,victim.dist);
      const entry=hits.get(victim.bot)||{units:0,head:false};
      if(!entry.units){
        g.fx.burst(hit,dir.clone().negate(),'metal');
        g.effects.flash(origin,hit);
      }
      entry.head||=victim.head;
      const multiplier=this.spec.pellets?pelletMultiplier(victim,primary):
        victim.head?CFG.headMultiplier:victim.multiplier??1;
      entry.units+=multiplier*CFG.woodRetention**layers;
      hits.set(victim.bot,entry);
    }
  }
  surfaceImpact(g,dir,limit,primary,wood){
    const {camera,scene}=g.view;
    const origin=camera.position;
    if(!primary){
      // Secondary pellets use the collision surface to avoid seven extra full-scene raycasts.
      g.effects.mark(origin.clone().addScaledVector(dir,limit),dir.clone().negate());
      return;
    }
    // Place decals on the rendered surface, including protruding door and crate trim.
    this.ray.set(origin,dir);this.ray.far=limit+.22;
    const surface=this.ray.intersectObject(scene.getObjectByName('building'),true)
      .find(h=>!h.object.material.transparent);
    const point=origin.clone().addScaledVector(dir,surface?.distance??limit);
    const normal=surface?surface.face.normal.clone().transformDirection(surface.object.matrixWorld):
      new T.Vector3(0,dir.y>0?-1:1,0);
    const kind=surface?.object.material.name;
    const type=wood||kind==='wood'?'wood':!surface||kind==='wall'?'concrete':'metal';
    g.effects.mark(point,normal);g.effects.flash(origin,point);
    g.fx.burst(point,normal,type);
    g.sound.play(type,0,Math.max(.15,1-limit/29));
  }
  renderHeld(view){
    this.grip.pose(this);
    this.illuminate(view,this.held,this.held.userData.warehouseSteel);
    view.renderer.clearDepth();view.renderer.render(this.scene,this.camera);
  }
  draw(view,player){
    const aspect=view.camera.aspect;
    if(this.camera.aspect!==aspect){this.camera.aspect=aspect;this.camera.updateProjectionMatrix()}
    const stow=this.drawTime>raiseTime&&this.stowing;
    if(this.stowing)this.stowing.visible=!!stow;
    this.model.visible=!stow;
    if(!stow)this.stowing=null;
    // Rotate around the viewer's hands, lower the outgoing item, then raise its replacement.
    const ease=T.MathUtils.smoothstep;
    const t=this.drawTime/raiseTime;
    this.drop=stow?this.startDrop+(1-this.startDrop)*ease(stowTime+raiseTime-this.drawTime,0,stowTime)
      :ease(t,0,1)-.047*Math.sin(2*Math.PI*t);
    this.hands.position.set(-.08*this.drop,-.19*this.drop,.045*this.drop);
    this.hands.rotation.set(-.32*this.drop,.13*this.drop,-.24*this.drop,'YXZ');
    this.held=stow||this.model;
    if(stow)return this.renderHeld(view);
    if((this.spec.scope&&player.zoom>.72)||(this.spec.grenade&&this.cool>.24)){
      this.grip.root.visible=false;
      this.held=null;return;
    }
    if(this.spec.syringe){
      this.model.pose(this.injection?.time||0,!this.ammo,player,aspect);
      this.light.intensity=0;this.burst.visible=this.core.visible=false;
      return this.renderHeld(view);
    }
    if(this.spec.grenade){
      const bob=Math.sin(player.stride*2)*player.moving*.0018;
      const lower=this.cool*1.6,hold=ease(this.windup,0,.14);
      this.model.position.set(Math.min(.34+.054*hold,aspect*(.245+.025*hold))-player.lagX*.4,
        -.197+bob-lower+player.lagY*.4-.04*this.ready+.077*hold,-.862+.088*hold);
      this.model.rotation.set(.12+player.lagY+.36*hold,-.25+player.lagX+.19*hold,
        .28+lower+.13*this.ready-.43*hold,'ZYX');
      this.light.intensity=0;this.burst.visible=this.core.visible=false;
      return this.renderHeld(view);
    }
    const progress=1-this.reload/this.spec.reload;
    const tilt=ease(progress,0,.27)-ease(progress,.72,1);
    const pull=ease(progress,.16,.42)-ease(progress,.5,.71);
    const rack=ease(progress,.68,.77)-ease(progress,.77,.85);
    const run=this.ready*(1-tilt);
    const bob=player.moving*.00173;
    const px=player.lagX,py=player.lagY;
    this.model.position.set(Math.min(.271,aspect*.257)+Math.cos(player.stride)*bob-.057*tilt-px*.58-.031*run,
      -.311+Math.sin(player.stride*2)*bob*.5-.046*tilt-.057*run+py*.43-.063*player.impact,
      -.797+this.kick*.061+.112*tilt+.046*run);
    this.model.rotation.set(.103+this.kick*.075+.255*tilt-.12*run+py-.084*player.impact,
      .204+.44*tilt+.315*run+px,-.047-1.11*tilt-.24*run-px*.8+Math.cos(player.stride)*bob,'YXZ');
    const aim=this.spec.zoom==null?0:T.MathUtils.smoothstep(player.zoom,0,.79);
    const rest=this.rest??=new T.Vector3();
    // Keep the shotgun below the projected cone throughout the zoom.
    // The world camera and centre ray stay aligned with the dot.
    if(this.spec.pellets){
      this.model.position.y-=.029;
      this.model.rotation.x-=.085;
      rest.set(0,-.365,-.69);
    }else rest.set(0,-.214,this.spec.scope?-.452:-.61);
    this.model.position.lerp(rest,aim);
    if(this.index===SIDEARM){
      this.model.position.x-=.014;
      this.model.position.y+=.072;
      this.model.position.z-=.18;
      this.model.rotation.y+=.17;
    }else if(this.spec.sample==='compact'){
      this.model.position.x+=.114;
      this.model.position.y+=.103;
      this.model.position.z-=.268;
      this.model.rotation.y+=.239;
      this.model.rotation.x-=.081;
      this.model.rotation.z+=.12*(1-tilt);
    }
    this.model.rotation.x*=1-aim;
    this.model.rotation.y*=1-aim;
    this.model.rotation.z*=1-aim;
    this.model.scale.setScalar(this.spec.sample==='compact' ? .744 : .792);
    const pump=this.spec.pellets&&this.cool>0?.173*Math.max(0,1-Math.abs(this.cool-.42)/.21):0;
    this.bolt.position.z=this.slot.boltZ+.105*rack+.071*this.kick+pump;
    const start=this.slot.magStart;
    this.magazine.position.set(-pull*.147,start.y-.526*pull,start.z+.087*pull);
    this.magazine.rotation.z=-.42*pull;
    this.burst.visible=this.core.visible=this.flash>0;
    this.light.intensity=this.flash*38;
    this.renderHeld(view);
  }
}
