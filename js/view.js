import {illuminate,lightProbe,reflectionPass} from './lighting.js';
import * as T from 'three';
import {groundMap} from './surfaces.js';
import { createArena } from './arena.js';
import { makeMaterials } from './materials.js';
import { robotModel } from './models.js';
import {armorMaterial} from './plating.js';
import {haze} from './atmosphere.js';

export function createView(canvas){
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
  const {obstacles,rearrange}=createArena(scene,materials);
  const flash=illuminate(scene),dust=haze(scene);
  scene.environment=environment;
  const field=groundMap(obstacles);
  const reflect=reflectionPass(renderer,scene,camera,materials.floor,field);
  function shuffleCargo(){
    rearrange();
    groundMap(obstacles,field);
    renderer.shadowMap.needsUpdate=true;
  }
  const poster=new T.Scene(), lens=new T.PerspectiveCamera(41,1,.03,10);
  poster.environment=environment;poster.environmentIntensity=.77;
  const actor=robotModel(materials,true);
  const face=actor.getObjectByName('head');
  actor.getObjectByName('right').rotation.x=-.174;
  actor.getObjectByName('left').rotation.x=.232;
  poster.add(actor);
  poster.add(new T.HemisphereLight(0xc4e0ff,0x505664,.56));
  function light(color,power,x,y,z){
    const l=new T.DirectionalLight(color,power);
    l.position.set(x,y,z);poster.add(l);return l;
  }
  // Only refresh the menu shadow when the camera layout changes.
  const key=light(0xffe6c6,1.36,-5,4,2);
  key.castShadow=true;poster.add(key.target);
  let refreshShadow=true;
  key.shadow.mapSize.set(1024,1024);key.shadow.radius=3;
  Object.assign(key.shadow.camera,{left:-1.45,right:1.45,bottom:-1.45,top:1.45,near:.1,far:12});
  key.shadow.normalBias=.0025;key.shadow.bias=-.00015;
  light(0x89c4ff,5.7,2,2,-3);
  light(0xffa756,2.8,-3,-1,-2);
  // Adapt just the WebGL buffer. The crosshair and HUD remain at native CSS resolution.
  // Wait for sustained load and use a longer recovery window to avoid visible oscillation.
  let native=1,minimum=1,seconds=0,frames=0;
  function adjust(dt){
    if(!dt)return;
    seconds+=dt;frames++;
    if(seconds<1.1)return;
    const fps=frames/seconds;
    const current=renderer.getPixelRatio();
    let next=current;
    if(fps<34)next=Math.max(minimum,current*(fps<26?.65:.84));
    else if(fps>=54&&current<native){
      if(seconds<5)return;
      next=Math.min(native,current*1.1);
    }
    if(Math.abs(next-current)>.01)renderer.setPixelRatio(next);
    seconds=frames=0;
  }
  function resize(){
    const a=innerWidth/innerHeight;
    const area=innerWidth*innerHeight;
    native=Math.min(devicePixelRatio,1.75,Math.sqrt(3000000/area));
    minimum=Math.min(native,Math.sqrt(525000/area));
    seconds=frames=0;
    renderer.setPixelRatio(native);
    renderer.setSize(innerWidth,innerHeight,false);
    for(const c of [camera,lens]){c.aspect=a;c.updateProjectionMatrix()}
    refreshShadow=true;
    const portrait=a<.92&&a>.575;
    actor.rotation.y=portrait?.58:-.625;
    face.rotation.set(.16,portrait?-.717:.199,-.048);
    // Keep the visor in the gap between the title and the top-right leaderboard.
    const wide=innerWidth>=768;
    const offset=.154+.118*T.MathUtils.smoothstep(innerWidth,805,1400);
    actor.position.set((wide?offset:.431)*a,-1.594,-2.275);
    if(a<1.28)actor.position.set((wide?offset+.032:.409)*a,-1.42,-2.68);
    if(a<.92){
      const shift=wide?.175:.21+.345*T.MathUtils.smoothstep(a,.51,.73);
      actor.position.set(shift*a,-1.22,-3.22);
    }
  }
  function draw(dt=0,force=true){
    if(!force)adjust(dt);
    reflect(dt,force);
    renderer.clear();
    renderer.render(scene,camera);
  }
  function menu(){
    if(renderer.getPixelRatio()!==native)renderer.setPixelRatio(native);
    camera.fov=55;camera.position.set(1.7,1.72,14.4);camera.rotation.set(.103,.329,0,'YXZ');
    camera.updateProjectionMatrix();
    draw();renderer.clearDepth();
    if(refreshShadow){
      key.target.position.copy(actor.position);key.target.position.y+=1.38;
      key.position.set(-5,4,2).add(key.target.position);
      renderer.shadowMap.needsUpdate=true;
      refreshShadow=false;
    }
    renderer.render(poster,lens);
  }
  resize();menu();
  return {flash,dust,environment,renderer,scene,camera,materials,obstacles,resize,draw,menu,shuffleCargo};
}
