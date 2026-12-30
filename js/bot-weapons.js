import * as T from 'three';
import {bake,solid,box,cyl,group} from './mesh.js';
import {rifle} from './rifle.js';
import {CFG} from './config.js';
import {shotPath} from './aim.js';
import {pelletPower} from './buckshot.js';

// Each guard needs one static draw call. Reuse the player's models without
// their view-only decals, muzzle lights, reload transforms or extra materials.
function geometry(model){
  const copy=model.clone();
  for(const part of [...copy.children]){
    if(!part.isMesh&&part.name!=='magazine'&&part.name!=='bolt')copy.remove(part);
  }
  copy.traverse(o=>{
    if(!o.isMesh)return;
    if(!o.geometry.attributes.color)o.userData.tint=o.material.color.getHex();
    o.material=solid;
  });
  return bake(copy).children[0].geometry;
}

// Beyond a few metres the magazine, grips and folding stock identify the SMG.
// Skip its engraved panels, internal bolt and individually bevelled fasteners.
function distantSMG(){
  const g=group(),silver=0x969da4,steel=0x515663;
  box(g,silver,0,.074,-.303,.151,.174,.86);
  box(g,steel,0,.04,-.125,.16,.073,.51);
  box(g,0x191b21,0,.17,-.265,.08,.019,.61);
  for(const z of [-.61,.06])box(g,steel,0,.192,z,.068,.036,.059);
  cyl(g,steel,0,.07,-.761,.04,.14,Math.PI/2);
  box(g,silver,0,-.17,-.6,.107,.33,.13,0,.13);
  box(g,silver,0,-.18,-.17,.124,.35,.167,0,-.06);
  box(g,0xc93222,0,-.503,-.17,.107,.315,.115);
  box(g,0x701515,0,-.666,-.17,.122,.022,.13);
  box(g,steel,0,-.106,-.326,.054,.021,.212);
  box(g,steel,0,-.066,-.421,.054,.096,.022,0,.42);
  for(const s of [-1,1])box(g,steel,.053*s,.046,.528,.032,.048,.826);
  box(g,silver,0,-.06,.936,.094,.36,.076,0,-.14);
  return bake(g).children[0].geometry;
}

export function guardArsenal(slots,materials){
  // Effective range governs precision and positioning, never a hard cutoff.
  const profiles=[
    {sample:'carbine',range:24,damage:CFG.damage,interval:.15,rest:1.15,rounds:r=>r<.45?1:r<.8?2:3},
    {sample:'compact',range:17,damage:6,interval:.1,rest:1.05,rounds:r=>r<.5?3:4},
    {sample:'pump',range:13,damage:4,rest:1.45,rounds:()=>1},
    {sample:'sidearm',range:20,damage:14,rest:.88,rounds:()=>1}
  ];
  return profiles.map(profile=>{
    const {spec,model}=slots.find(slot=>slot.spec.sample===profile.sample);
    const full=geometry(model);
    const low=spec.sample==='compact'?distantSMG():spec.sample==='carbine'?geometry(rifle(materials,false,true)):full;
    return {...profile,spec,geometry:full,low};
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
  bot.gun.geometry=weapon.geometry;
  bot.kick=0;
}

// Guards keep their wider distribution inside the same cone. Tightening
// the player's centre group must not also increase incoming damage.
const guardBuckshot=[[0,0],[-.47,0],[.47,0],[-1,0],[1,0],[-.55,-.73],[.55,-.73],[0,.88]];
const singleRound=[[0,0]];
export function fireGuard(bot,g,dist){
  const {spec,damage}=bot.weapon;
  const src=bot.muzzle;
  const center=bot.aim.clone().sub(src).normalize();
  const right=new T.Vector3(-center.z,0,center.x).normalize();
  const up=right.clone().cross(center);
  const dir=new T.Vector3();
  let total=0,head=false;
  for(const [x,y] of spec.pellets?guardBuckshot:singleRound){
    dir.copy(center);
    if(spec.pellets)dir.addScaledVector(right,x*spec.spread).addScaledVector(up,y*spec.spread).normalize();
    const hit=shotPath(g.view.obstacles,bot,g.player,src,dir);
    g.effects.flash(hit.end,src,true,x===0&&y===0);
    if(!hit.part)continue;
    const critical=hit.part==='head';
    head||=critical;
    total+=damage*(critical?CFG.headMultiplier:1);
  }
  if(spec.pellets&&total)total=Math.max(1,Math.round(total*pelletPower(dist)));
  bot.kick=1;
  g.effects.light(src,0xff9634,15,.082);
  const eye=g.player.camera.position;
  const pan=Math.sin(Math.atan2(src.x-eye.x,eye.z-src.z)+g.player.yaw);
  g.sound.play('bot',pan,Math.max(.19,.74-dist*.023),spec.sample);
  if(!total)return;
  g.player.takeDamage(total,bot,g.time);
  g.sound.play('hurt');
  if(head||!g.player.hp)g.ui.record(g.time,bot.id,head,-total,head?'В голову · '+spec.name:spec.name);
}
