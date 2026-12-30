import {assignSquad} from './squad.js';
import {blockedByAlly} from './tactics.js';
import {Radio} from './radio.js';
import {observe} from './aim.js';
import {guardArsenal,armGuard,fireGuard,guardDetail} from './bot-weapons.js';
import {lampAt,warehouseSteel} from './ceiling.js';
import {endPunch,punch,posePunch} from './melee.js';
import {search,sees,navigate,hearShot} from './search.js';
import {botPoint} from './spawn.js';
import { Wrecks } from './wrecks.js';
import {bootShadow,contactMaterial} from './atmosphere.js';
import * as T from 'three';
import { CFG } from './config.js';
import { moveActor,clear,rayBox } from './physics.js';
import { Routes,botRadius } from './navigation.js';
import {levels} from './detail.js';
import { gait,robotModel } from './models.js';
import { panel } from './mesh.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
function disengage(bot){
  bot.warning=0;bot.remaining=0;bot.locked=false;
}
function prepareRound(bot,player,delay){
  bot.warning=delay;bot.locked=false;
  bot.commit=Math.min(delay,.07+Math.random()*.1);
  // Aim near the visor occasionally. Spread and movement still determine
  // whether the shot intersects the head, body or neither.
  bot.aimDrop=Math.random()<.14?0:(.24+Math.random()*.68)*(1-.45*player.crouch);
}

export class Robots{
  constructor(view,slots){
    this.walls=view.obstacles;
    this.routes=new Routes(this.walls);
    this.ray=new T.Raycaster();
    this.pool=[];this.list=[];
    const shade=contactMaterial();
    const template=robotModel({...view.materials,frame:warehouseSteel(view.materials.frame)});
    this.arsenal=guardArsenal(slots,view.materials);
    const gunMetal=new T.MeshStandardMaterial({vertexColors:true,metalness:.48,roughness:.37});
    const weapon=new T.Mesh(this.arsenal[0].geometry,warehouseSteel(gunMetal));
    weapon.name='guardGun';
    template.getObjectByName('weaponMount').add(weapon);
    this.lampDir=new T.Vector3();
    this.phaseMaterial=new T.MeshBasicMaterial({color:0x91e2ff,transparent:true,opacity:.32,depthWrite:true});
    const original=template.getObjectByName('head').children.find(o=>o.material?.name==='sensor').material;
    this.wrecks=new Wrecks(view.scene,template,original,this.walls);
    for(let i=0;i<CFG.botCount;i++){
      const root=template.clone();
      const gun=root.getObjectByName('guardGun');
      gun.raycast=()=>{};
      const eye=original.clone();
      root.traverse(o=>{if(o.material===original)o.material=eye});
      const parts=[];
      root.traverse(o=>{if(o.isMesh)parts.push([o,o.material])});
      const soles=[new T.Vector3(),new T.Vector3()];
      const shadow=panel(root,bootShadow(view.materials.shadow,soles),0,.014,0,2.4,1.66,-Math.PI/2);
      const cast=panel(root,shade,0,.018,0,1.7,2.55,-Math.PI/2);
      cast.raycast=()=>{};
      const aura=root.getObjectByName('aura');
      // Cosmetic sprites have no collision volume. Sprite.raycast would require a camera.
      const halo=aura.children[0].material.clone();
      for(const light of aura.children){light.material=halo;light.raycast=()=>{}}
      shadow.raycast=()=>{};

      const left=root.getObjectByName('left'),right=root.getObjectByName('right');
      const legs=[left,right].map((upper,i)=>({
        upper,knee:upper.getObjectByName('knee'),foot:upper.getObjectByName('foot'),side:i?1:-1,sole:soles[i]
      }));
      this.pool.push({id:i+1,gun,muzzle:new T.Vector3(),detail:levels(root),parts,aim:new T.Vector3(),head:root.getObjectByName('head'),
        root,cast,shadow,eye,aura,halo,arm:root.getObjectByName('arm'),pos:root.position,
        source:new T.Vector3(),legs,left,right,body:root.getObjectByName('body')});
      root.visible=false;view.scene.add(root);
    }
    this.radio=new Radio();
    this.reset();
  }
  reset(g){
    this.radio.reset(Boolean(g));
    this.wrecks.reset();this.list.length=0;
    for(const bot of this.pool){
      bot.root.visible=false;bot.pending=null;bot.lastSpawn=null;bot.duty=bot.post=null;
      this.phase(bot,0);
      if(g&&!this.spawn(g,bot))bot.pending=.2;
    }
    this.attackCount=g?assignSquad(this.pool):0;
  }
  phase(bot,seconds){
    bot.ghost=seconds;
    for(const [part,material] of bot.parts)part.material=seconds?this.phaseMaterial:material;
    bot.aura.visible=bot.shadow.visible=bot.cast.visible=!seconds;
  }
  returns(dt,g){
    for(const bot of this.pool){
      if(bot.pending===null)continue;
      bot.pending-=dt;
      if(bot.pending<1e-8&&!this.spawn(g,bot))bot.pending=.2;
    }
  }
  spawn(g,bot=this.pool.find(b=>!b.root.visible)){
    if(!bot||bot.root.visible||this.list.length>=CFG.botCount||this.pool[bot.id-1]!==bot)return false;
    const player=g.player.feet,returning=!!bot.lastSpawn;
    const location=botPoint(this.walls,player,this.list,returning?bot.pos:null,bot.lastSpawn);
    if(!location)return false;
    const {x,z}=location;
    Object.assign(bot,{hp:CFG.botHp,cool:0,windup:CFG.warning,
      flash:0,walk:0,stride:0,pivot:0,goal:null,pending:null,lastSpawn:location});
    this.wrecks.retire(bot);
    armGuard(bot,this.arsenal,this.list,returning);
    this.phase(bot,returning?CFG.ghost:0);
    bot.pos.set(x,0,z);bot.root.visible=true;
    endPunch(bot);
    disengage(bot);search(bot,this.list,this.routes,true);
    gait(bot,0,0);
    bot.source.set(x,1.61,z);
    guardDetail(bot,distance(player,bot.pos),g.view.camera.fov);
    this.style(bot);this.list.push(bot);
    return true;
  }
  resumeSearch(g,exposed){
    this.radio.reset();
    this.attackCount=assignSquad(this.pool,this.attackCount);
    // If the whole perimeter is guarded, move only guards that compromise
    // the best shelter, during the black-out. Preserve their identity and HP.
    for(const bot of exposed){
      const other=this.list.filter(b=>b!==bot);
      const p=botPoint(this.walls,g.player.feet,other);
      if(!p)continue;
      bot.pos.set(p.x,0,p.z);bot.source.set(p.x,1.61,p.z);
      bot.lastSpawn=p;
    }
    for(const bot of this.list){
      endPunch(bot);disengage(bot);
      bot.aim.set(0,0,0);bot.flash=0;bot.cool=0;
      bot.destination=null;
    }
    for(const bot of this.list){
      search(bot,this.list,this.routes,true);this.style(bot);
    }
  }
  closest(p,d,limit){
    let victim=null;
    this.ray.set(p,d);
    for(const bot of this.list){
      if(bot.ghost>0)continue;
      const {x,z}=bot.pos;
      if(rayBox(p,d,x-1.6,x+1.6,z-1.6,z+1.6,2.32)>=limit)continue;
      bot.root.updateWorldMatrix(true,true);
      this.ray.far=limit;
      const hit=this.ray.intersectObject(bot.root,true).find(h=>h.object!==bot.shadow&&!h.object.isSprite);
      if(hit&&hit.distance<limit){limit=hit.distance;victim={bot,dist:limit,head:hit.object.parent===bot.head}}
    }
    return victim;
  }
  damage(bot,g,head=false,amount=head?CFG.headMultiplier:1,source=g.weapon.spec.sample){
    if(bot.ghost>0||!bot.root.visible||bot.hp<=0)return;
    bot.hp=Math.max(0,bot.hp-amount);bot.flash=.095;
    if(bot.hp>0){bot.underFire=.65;g.sound.play('impact');return}
    endPunch(bot);disengage(bot);
    this.wrecks.drop(bot);
    g.fx.burst(bot.source,new T.Vector3(0,1,0),'metal',true);
    g.effects.light(bot.source,0x68caff,12,.31);
    bot.pending=CFG.botRespawn;bot.root.visible=false;this.list.splice(this.list.indexOf(bot),1);
    // The projectile keeps its identity even after switching weapons.
    const grenade=source==='grenade',headshot=!grenade&&head;
    const rewards=CFG.points;
    const points=grenade?rewards.grenade:
      source==='sidearm'?(headshot?rewards.sidearmHead:rewards.sidearmBody):
      (headshot?rewards.head:rewards.body);
    g.kills++;
    if(headshot)g.headshots++;
    g.score+=points;g.sound.play('down');
    g.ui.record(g.time,bot.id,headshot,points,grenade?'Разряд':'');
  }
  style(bot){
    const winding=bot.melee!=null&&bot.melee<CFG.punchWindup;
    const warning=bot.warning>0||winding,hit=bot.flash>0;
    for(const {sole,foot} of bot.legs){
      sole.set(0,-.101,.043);
      for(let part=foot;part!==bot.root;part=part.parent){
        sole.applyQuaternion(part.quaternion).add(part.position);
      }
    }
    const dir=this.lampDir,lit=lampAt(bot.pos,dir);
    const dx=.425*(1-lit)-.19*lit*dir.x,dz=.365*(1-lit)-.19*lit*dir.z;
    const turn=Math.atan2(dx,dz)-bot.root.rotation.y;
    const length=Math.hypot(dx,dz);
    bot.cast.position.set(length*Math.sin(turn),.018,length*Math.cos(turn));
    bot.cast.scale.y=.74+1.25*length;
    bot.cast.rotation.z=turn+Math.PI;
    const power=winding?.35+.65*bot.melee/CFG.punchWindup:warning?.25+.75*(1-bot.warning/bot.windup):0;
    bot.eye.emissive.set(hit?0xffffff:warning?0xff2305:0xff0600);
    bot.eye.emissiveIntensity=hit?7:3+power*15;
    bot.halo.color.set(hit?0xffe6c6:warning?0xff3d04:0xff0700);
    const radius=hit?.26:.137+power*.4;
    for(const light of bot.aura.children){
      light.position.z=(hit||warning) ? .187 : .161;
      light.scale.set(1.34*radius,(.4+.46*power)*radius,1);
    }
    bot.halo.opacity=hit?.7:.17+power*.68;
    bot.body.rotation.x=hit?-.075:0;
    bot.body.position.z=hit?.087:0;
    bot.head.rotation.x=hit?-.08:0;
    bot.gun.rotation.x=bot.kick*.095;
    bot.gun.position.z=(bot.weapon.sample==='compact'?.24:0)+bot.kick*.061;
  }
  move(bot,dt,g,dist,visible){
    const p=bot.pos;
    const goal=bot.goal??p;
    const len=distance(goal,p);
    let dx=0,dz=0;
    // At a corner the visor can see past cover before the gun clears it.
    // Keep stepping into the lane during the warning until both fit.
    const peeking=bot.warning>0&&!clear(this.walls,bot.source,g.player.camera.position,.38);
    const takingCover=bot.plan?.kind==='cover'||bot.plan?.kind==='peek';
    const movingToPost=bot.plan?.kind==='post';
    // A teammate advancing towards the target can narrow a just-opened lane.
    // Finish the sidestep while aiming instead of resetting the warning in a loop.
    const clearingLane=bot.warning>0&&(bot.plan?.kind==='flank'||bot.plan?.kind==='strafe')&&
      blockedByAlly(bot,this.list,bot.source,g.player.camera.position,.38);
    if((!bot.warning||peeking||takingCover||movingToPost||clearingLane)&&(!visible||dist>1.08)&&len>.01){
      const speed=takingCover?3.15:bot.plan?.kind==='press'?2.98:
        bot.plan?.kind==='flank'?2.7:visible?2.16:bot.alert?2.4:1.86;
      const stride=Math.min(len,speed*dt*bot.walkScale);
      dx=(goal.x-p.x)*stride/len;dz=(goal.z-p.z)*stride/len;
    }
    const avoid=(other,range)=>{
      const d=distance(other,p);
      if(d<range&&d>.0001){
        const force=Math.min(3,(range-d)*5)*dt/d;
        dx+=(p.x-other.x)*force;dz+=(p.z-other.z)*force;
      }
    };
    for(const b of this.list)if(b!==bot)avoid(b.pos,visible?2.3:3.1);
    const x=p.x,z=p.z;
    if(dx||dz)moveActor(this.walls,p,botRadius,dx,dz,this.list,g.player.feet);
    gait(bot,dt,Math.hypot(p.x-x,p.z-z));
    bot.source.set(p.x,1.61,p.z);
  }
  hearShot(origin,shooter){
    hearShot(this.list,this.walls,origin,shooter);
  }
  shoot(bot,g,dist){
    if(g.shield>0||g.revive||!g.player.hp||bot.ghost>0||bot.melee!=null||!bot.root.visible||
      !clear(this.walls,bot.source,g.player.camera.position))return;
    bot.gun.localToWorld(bot.muzzle.set(0,.07,bot.weapon.spec.tip));
    if(!clear(this.walls,bot.source,bot.muzzle)||blockedByAlly(bot,this.list,bot.muzzle,bot.aim))return;
    this.hearShot(bot.source,bot);
    fireGuard(bot,g,dist);
  }
  tick(dt,g){
    this.wrecks.tick(dt);
    const player=g.player,eye=player.camera.position;
    for(const bot of this.list){
      const p=bot.pos;
      bot.flash=Math.max(0,bot.flash-dt);
      bot.kick=Math.max(0,bot.kick-dt*10);
      const dist=distance(player.feet,p);
      guardDetail(bot,dist,g.view.camera.fov);
      if(bot.ghost>0){
        bot.ghost-=dt;
        if(bot.ghost>1e-8)continue;
        this.phase(bot,0);
      }
      const visible=!g.shield&&player.hp>0&&sees(bot,eye,dist,this.walls);
      navigate(bot,this.list,this.routes,dt,eye,visible,visible&&g.weapon.reload>0);
      bot.cool=Math.max(0,bot.cool-dt);
      if(punch(bot,g,dt,dist,visible,this.walls)){
        disengage(bot);
        gait(bot,dt,0);
        this.style(bot);
        posePunch(bot);
        if(!player.hp)break;
        continue;
      }
      if(!visible||bot.plan?.kind==='cover'||blockedByAlly(bot,this.list,bot.source,eye,bot.warning?0:.18)){
        // Keep moving until the lane opens, then start a fresh warning.
        disengage(bot);
      }else if(bot.warning>0){
        // The visor lights up on contact. A turn and the warning can overlap,
        // but the gun must be facing the player before it can fire.
        const yaw=bot.root.rotation.y+bot.body.rotation.y;
        const forward=(player.feet.x-p.x)*Math.sin(yaw)+(player.feet.z-p.z)*Math.cos(yaw);
        bot.warning-=dt;
        if(forward<dist*.985)bot.warning=Math.max(dt,bot.warning);
        // Commit during the last part of the turn, so a sprint can still dodge.
        if(forward<dist*.5)bot.locked=false;
        else if(!bot.locked&&bot.warning<=bot.commit)observe(bot,player,dist);
        if(bot.warning<1e-8){
          bot.warning=0;
          this.shoot(bot,g,dist);
          if(bot.remaining>0&&player.hp>0){
            bot.remaining--;
            prepareRound(bot,player,bot.weapon.interval);
          }else{
            disengage(bot);bot.cool=bot.weapon.rest+Math.random()*.32;
          }
        }
      }else if(bot.cool===0){
        bot.remaining=bot.weapon.rounds(Math.random())-1;
        bot.windup=CFG.warning+Math.random()*CFG.warningJitter;
        prepareRound(bot,player,bot.windup);
      }
      this.move(bot,dt,g,dist,visible);this.style(bot);
      if(!player.hp)break;
    }
    this.returns(dt,g);
    this.radio.tick(dt,this.list,g);
  }
}
