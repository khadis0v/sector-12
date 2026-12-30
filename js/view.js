import {illuminate,lightProbe,reflectionPass} from './lighting.js';
import * as T from 'three';
import {groundMap} from './surfaces.js';
import { createArena } from './arena.js';
import { makeMaterials } from './materials.js';
import { robotModel } from './models.js';
import {armorMaterial} from './plating.js';
import {haze} from './atmosphere.js';
import {createFinish} from './finish.js';

export function createView(canvas){
  // The first-person pass targets the native framebuffer, separately from the HDR scene.
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  renderer.shadowMap.needsUpdate=true;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=.98;
  renderer.outputColorSpace=T.SRGBColorSpace;
  const environment=lightProbe(renderer);
  renderer.autoClear=false;
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(63,1,.045,90);
  const materials=makeMaterials();
  materials.frame=armorMaterial(lightProbe(renderer,true));
  materials.windows.emissiveIntensity=.48;
  const {obstacles,rearrange,room}=createArena(scene,materials);
  const flash=illuminate(scene),dust=haze(scene);
  scene.environment=environment;
  const field=groundMap(obstacles);
  const reflect=reflectionPass(renderer,scene,camera,materials.floor,field);
  const finish=createFinish(renderer,camera);
  const aniso=Math.min(renderer.capabilities.getMaxAnisotropy(),16);
  for(const mat of [materials.floor,materials.wood,materials.container,materials.line,materials.wall]){
    if(mat.map)mat.map.anisotropy=aniso;
  }
  const quality={mode:'auto',pixels:0,ao:true,ssr:false,blur:0};
  const presets={fast:720000,auto:1090000,high:2100000,ultra:3686400};
  function setQuality(mode){
    quality.mode=Object.hasOwn(presets,mode)?mode:'auto';
    budget=presets[quality.mode];
    quality.ssr=quality.mode==='ultra';
    quality.ao=quality.mode!=='fast';
    quality.pixels=budget;
    seconds=frames=fast=recovery=0;
  }
  function shuffleCargo(){
    rearrange();
    groundMap(obstacles,field);
    renderer.shadowMap.needsUpdate=true;
  }
  const poster=new T.Scene(), lens=new T.PerspectiveCamera(16.35,1,.03,14);
  poster.environment=environment;poster.environmentIntensity=.77;
  const metal=materials.frame.clone();
  metal.color.set(0x93929a);metal.envMapIntensity=.68;
  metal.roughness=1.39;metal.metalness=.84;
  let actor;
  poster.add(new T.HemisphereLight(0xc4e0ff,0x887e83,1.04));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);poster.add(l);return l;
  }
  // Only refresh the menu shadow when the camera layout changes.
  const key=light(0xffe6d2,1.96,-4.25,4,2.38);
  key.castShadow=true;poster.add(key.target);
  let refreshShadow=true;
  key.shadow.mapSize.set(2048,2048);key.shadow.radius=3;
  Object.assign(key.shadow.camera,{left:-1.45,right:1.45,bottom:-1.45,top:1.45,near:.1,far:12});
  key.shadow.normalBias=.0011;key.shadow.bias=-.00007;
  light(0xa7cfff,3.54,2,2,-3);
  light(0x95c6ff,2.38,-1,2,-1.5);
  light(0xffcdac,1.82,-3,.5,-2);
  light(0xfde5cf,.93,-1.82,-.4,4);
  // Only resize the HDR buffers after sustained pressure or spare capacity.
  // The weapon, UI and projection never change size while playing.
  let native=1,budget,seconds=0,frames=0,fast=0,target=60,recovery=0;
  setQuality('auto');
  try{setQuality(localStorage.getItem('a33.graphics'))}catch{}
  // Sample the static title screen. A browser limiting callbacks to 30 Hz
  // should not cause the next round to lose detail for no benefit.
  const intervals=[];
  let last=0;
  function sampleRefresh(now){
    if(document.body.dataset.mode!=='menu')return;
    if(last)intervals.push(now-last);
    last=now;
    if(intervals.length<16){requestAnimationFrame(sampleRefresh);return}
    const period=intervals.sort((a,b)=>a-b)[4];
    target=period>30&&period<36?30:60;
  }
  requestAnimationFrame(sampleRefresh);
  function adjust(dt){
    if(!dt||quality.mode!=='auto')return;
    if(dt<(target===30?.021:.0135))fast++;
    seconds+=dt;frames++;
    if(seconds<2)return;
    const fps=frames/seconds;
    if(fast>frames*.25)target=60;
    const screen=renderer.domElement.width*renderer.domElement.height;
    const area=Math.min(screen,budget);
    if(fps<target*.88){
      recovery=0;
      budget=Math.min(budget,Math.max(560000,area*Math.max(.65,fps/target)));
    }else if(fps>=target*.975){
      recovery+=seconds;
      if(recovery>8&&budget<screen){
        budget=Math.min(screen,1950000,budget*1.15);recovery=0;
      }
    }else recovery=0;
    quality.pixels=budget;
    quality.ao=budget>740000;
    seconds=frames=fast=0;
  }
  function resize(forMenu=false){
    const a=innerWidth/innerHeight;
    const area=innerWidth*innerHeight;
    native=Math.min(devicePixelRatio,1.75,Math.sqrt(3000000/area));
    const maxPixels=quality.mode==='ultra'?3686400:quality.mode==='high'?2600000:quality.mode==='fast'?1080000:Math.min(1920000,Math.max(area,1450000));
    const scale=forMenu?native:Math.min(native,Math.sqrt(maxPixels/area));
    seconds=frames=fast=recovery=0;
    if(canvas.width!==Math.floor(innerWidth*scale)||canvas.height!==Math.floor(innerHeight*scale))
      renderer.setDrawingBufferSize(innerWidth,innerHeight,scale);
    for(const c of [camera,lens]){c.aspect=a;c.updateProjectionMatrix()}
    refreshShadow=true;
    // Shift the lens rather than the figure so the pose and perspective
    // of the portrait stay the same on different displays.
    const center=innerWidth<768?.88:.565+.046*T.MathUtils.smoothstep(a,1.41,1.8);
    lens.setViewOffset(innerWidth,innerHeight,(.5-center)*innerWidth,0,innerWidth,innerHeight);
  }
  function draw(dt=0,force=true){
    if(!force)adjust(dt);
    room.update(dust.value);
    reflect(dt,force,!quality.ao);
    finish(scene,null,null,false,quality);
  }
  function menu(){
    if(renderer.getPixelRatio()!==native)renderer.setPixelRatio(native);
    camera.fov=55;camera.position.set(1.7,1.72,14.4);camera.rotation.set(.095,.172,0,'YXZ');
    camera.updateProjectionMatrix();
    reflect(0,true);
    // The preloaded panorama normally covers the title. Defer the full
    // resolution model until the 3D fallback is actually requested.
    if(!actor){
      actor=robotModel({...materials,frame:metal},true);
      actor.position.set(.004,-1.351,-5.56);
      poster.add(actor);
    }
    if(refreshShadow){
      key.target.position.copy(actor.position);key.target.position.y+=1.38;
      key.position.set(-4.25,4,2.38).add(key.target.position);
    }
    finish(scene,poster,lens,refreshShadow);
    refreshShadow=false;
  }
  return {room,quality,setQuality,flash,dust,environment,renderer,scene,camera,materials,obstacles,resize,draw,menu,shuffleCargo};
}
