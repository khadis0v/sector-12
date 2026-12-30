import {grenadeModel} from './grenade.js';
import {syringeModel} from './syringe.js';
import {pistol,shotgun} from './arms.js';
import { CFG } from './config.js';
import { rifle } from './rifle.js';
import {compact} from './compact.js';

// Offsets in units of the reticle radius. Five pellets group near the
// dot, three cover the outer circle for shots between two opponents.
const buckshot=[[0,0],[-.09,.04],[.09,.04],[-.074,-.105],[.074,-.105],[-1,0],[1,0],[0,.88]];

// lift is in degrees, growth controls the additional kick over a continuous burst.
// A null zoom disables alternate aiming, including its movement and recoil modifiers.
export const weapons=[
  {name:'Винтовка',mag:CFG.mag,reload:CFG.reload,delay:CFG.shot,auto:true,damage:1,zoom:28,scope:true,kick:1,lift:.43,growth:2.45,sample:"carbine",tip:-1.30},
  {name:'Снайперская',mag:5,reload:2.3,delay:1.04,auto:false,damage:3,zoom:14,scope:true,kick:1.75,lift:2.2,growth:0,sample:"precision",tip:-1.69},
  {name:'ПП',mag:36,reload:1.35,delay:1/12,auto:true,damage:.6,zoom:49,reflex:true,kick:.64,lift:.275,growth:2.1,sample:"compact",tip:-.82},
  {name:'Дробовик',mag:6,reload:2.1,delay:.9,auto:false,damage:.625,pellets:buckshot,spread:.084,zoom:44,kick:1.55,lift:1.85,growth:0,sample:'pump',tip:-1.35},
  {name:'Пистолет',mag:12,reload:1.15,delay:.225,auto:false,damage:1.5,zoom:null,kick:1.13,lift:.84,growth:1.15,sample:"sidearm",tip:-.44},
  {name:'Электрограната',grenade:true,mag:1,delay:4,zoom:null,tip:0},
  {name:'Шприц',syringe:true,mag:1,delay:12,heal:.35,zoom:null,tip:0}
];
export const SIDEARM=4, GRENADE=5, SYRINGE=6;
export function weaponModel(m,id){
  if(id===SYRINGE)return syringeModel(m);
  if(id===GRENADE)return grenadeModel(m);
  if(id===SIDEARM)return pistol(m);
  if(id===3)return shotgun(m);
  if(id===2)return compact(m);
  return rifle(m,true,true,id===1);
}
