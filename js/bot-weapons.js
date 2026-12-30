import {bake,solid,box,cyl,group} from './mesh.js';
import {rifle} from './rifle.js';
import {CFG} from './config.js';
import {clear} from './physics.js';
import {shotPath} from './aim.js';

// Each guard needs one static draw call. Reuse the player's models without
// their view-only decals, muzzle lights, reload transforms or extra materials.
function geometry(model){
  const copy=model.clone();
  for(const part of [...copy.children]){
    if(part.userData.decal||(!part.isMesh&&part.name!=='magazine'&&part.name!=='bolt'))copy.remove(part);
  }
  copy.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.attributes.color)o.userData.tint=o.material.color.getHex();
    o.material=solid;
  });
  return bake(copy).children[0].geometry;
}

// Retain the open window, curved magazine and short stock in the distance.
function distantSMG(){
  const g=group(),shell=0x707880,steel=0x51575c,dark=0x333635;
  box(g,shell,0,.065,-.284,.14,.148,.844);
  box(g,steel,0,-.021,-.207,.128,.071,.582);
  cyl(g,dark,0,.07,-.758,.044,.12,Math.PI/2);
  box(g,dark,0,.15,-.184,.09,.024,.551);
  box(g,steel,0,.194,-.062,.16,.074,.24);
  for(const s of [-1,1])box(g,dark,s*.1,.302,-.123,.021,.174,.045);
  box(g,dark,0,.387,-.123,.21,.019,.045);
  box(g,dark,0,-.145,-.6,.107,.29,.12,0,.13);
  box(g,dark,0,-.18,-.17,.113,.265,.123,0,-.12);
  box(g,steel,0,-.15,-.414,.095,.257,.131,0,.19);
  box(g,steel,0,-.35,-.471,.095,.206,.131,0,.38);
  box(g,0xc89346,0,-.387,-.485,.101,.019,.135,0,.38);
  box(g,dark,0,-.447,-.512,.109,.037,.144,0,.43);
  box(g,steel,0,.04,.34,.134,.116,.44);
  box(g,dark,0,-.08,.57,.137,.312,.095,0,-.11);
  return bake(g).children[0].geometry;
}

export function guardArsenal(slots,materials){
  // Effective range governs precision and positioning, never a hard cutoff.
  const profiles=[
    {sample:'carbine',range:24,reload:2.2,damage:10,interval:.15,rest:1.15,rounds:r=>r<.45?1:r<.8?2:3},
    {sample:'compact',range:17,reload:1.7,damage:6,interval:.1,rest:1.05,rounds:r=>r<.5?3:4},
    {sample:'sidearm',range:20,reload:1.4,damage:14,rest:.88,rounds:()=>1}
  ];
  return profiles.map(profile=>{
    const {spec,model}=slots.find(slot=>slot.spec.sample===profile.sample);
    const full=geometry(model);
    const low=spec.sample==='compact'?distantSMG():spec.sample==='carbine'?geometry(rifle(materials,false,true)):full;
    return {...profile,damage:profile.damage*CFG.botDamageScale,spec,geometry:full,low};
  });
}

export function guardDetail(bot,distance,fov){
  bot.detail(distance,fov);
  const screenDistance=distance*Math.tan(fov*Math.PI/360);
  bot.gun.geometry=screenDistance>3.1?bot.weapon.low:bot.weapon.geometry;
}

export function armGuard(bot,arsenal,others,returning){
  let choices=arsenal.filter(gun=>!others.some(b=>b.weapon===gun));
  if(!choices.length)choices=arsenal;
  if(returning&&choices.length>1)choices=choices.filter(gun=>gun!==bot.weapon);
  const weapon=returning||bot.id>arsenal.length?choices[Math.floor(Math.random()*choices.length)]:arsenal[bot.id-1];
  bot.weapon=weapon;
  bot.ammo=weapon.spec.mag;bot.reload=bot.support=0;
  bot.findShelter=false;
  bot.gun.geometry=weapon.geometry;
  bot.kick=0;
}

export function guardSound(bot,g,kind){
  const {player}=g,eye=player.camera.position;
  const d=bot.source.distanceTo(eye);
  if(d>=19)return;
  const pan=Math.sin(Math.atan2(bot.pos.x-eye.x,eye.z-bot.pos.z)+player.yaw);
  const gain=(1-d/19)**2*(clear(g.view.obstacles,eye,bot.source)?1:.45);
  g.sound.play(kind,pan,gain);
}
export function reloadGuard(bot,others,g,dt){
  bot.support=Math.max(0,bot.support-dt);
  bot.heardReload=Math.max(0,bot.heardReload-dt);
  if(bot.reload){
    const prev=bot.reload;
    bot.reload=Math.max(0,prev-dt);
    if(prev>.31&&bot.reload<=.31)guardSound(bot,g,'mag');
    if(bot.reload<1e-8){
      bot.ammo=bot.weapon.spec.mag;bot.reload=0;
      bot.cool=Math.max(.08,bot.cool);
    }
    return;
  }
  if(bot.ammo>0)return;
  bot.reload=bot.weapon.reload;bot.findShelter=true;
  guardSound(bot,g,'mag');
  // Ask the nearest available partner to hold the lane. The partner still
  // has to see the player independently before firing.
  let partner,best=13;
  for(const ally of others){
    if(ally===bot||ally.ghost||ally.reload||ally.stun||!ally.ammo||!ally.tracking)continue;
    const d=bot.pos.distanceTo(ally.pos);
    if(d<best){partner=ally;best=d}
  }
  if(partner)partner.support=bot.reload;
}

export function fireGuard(bot,g,dist){
  const {spec,damage}=bot.weapon;
  const src=bot.muzzle;
  const hit=shotPath(g.view.obstacles,bot,g.player,src);
  g.effects.flash(hit.end,src,true);
  bot.kick=1;
  g.effects.light(src,0xff9634,15,.082);
  const eye=g.player.camera.position;
  const pan=Math.sin(Math.atan2(src.x-eye.x,eye.z-src.z)+g.player.yaw);
  g.sound.play('bot',pan,Math.max(.19,.74-dist*.023),spec.sample);
  if(!hit.part)return;
  const head=hit.part==='head';
  const total=damage*(head?CFG.headMultiplier:1);
  g.player.takeDamage(total,bot,g.time);
  g.sound.play('hurt');
  if(head||!g.player.hp)g.ui.record(g.time,bot.id,head,-total,head?'В голову · '+spec.name:spec.name);
}
