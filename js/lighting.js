import * as T from 'three';
import { groundSize,puddles } from './surfaces.js';
// Linear HDR panorama of the warehouse. PMREM prefilters it for each level of roughness.
export function lightProbe(renderer,steel=false){
  const w=512,h=256,pixels=new Uint16Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h;
    const window=v>.526&&v<.605&&u*20%1<.84&&v*68%1<.86;
    const overhead=v>.688&&v<.725&&u*10%1<.31;
    const amber=v>.479&&v<.501&&u*14%1<.53;
    let c=window?[1.21,2.77,4.52]:overhead?[9,10,12]:amber?[8,3.8,1.12]:
      v<.5?[.137,.162,.188]:[.129,.194,.31];
    if(steel){
      // A higher-contrast capture for machined steel. Strip lights and dark columns
      // give curved metal readable reflections as the skeleton turns.
      const band=(u*9)%1;
      const front=(v>.48&&v<.69&&band>.14&&band<.264);
      const ceiling=(v>.718&&v<.795&&u*6%1<.435);
      const side=(v>.34&&v<.73&&band>.55&&band<.61);
      const lamp=v>.44&&v<.5&&u*7%1<.38;
      c=front?[3.8,4.6,5.4]:ceiling?[7.2,7.8,8.9]:side?[2.1,2.16,2.34]:
        lamp?[2.54,1.9,1.39]:v<.36?[.061,.072,.088]:
        v>.815?[.225,.25,.3]:[.052,.059,.074];
    }
    for(let k=0;k<4;k++)pixels[(x+y*w)*4+k]=T.DataUtils.toHalfFloat(c[k]??1);
  }
  const input=new T.DataTexture(pixels,w,h,T.RGBAFormat,T.HalfFloatType);
  input.mapping=T.EquirectangularReflectionMapping;input.needsUpdate=true;
  const gen=new T.PMREMGenerator(renderer);
  const target=gen.fromEquirectangular(input);
  gen.dispose();input.dispose();
  return target.texture;
}
export function illuminate(scene){
  scene.environmentIntensity=.29;
  scene.add(new T.HemisphereLight(0xabcbff,0x77787e,.39));
  const moon=new T.DirectionalLight(0xadceff,1.66);
  moon.position.set(-15,25,-13); moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:1,far:69});
  moon.shadow.mapSize.set(2048,2048);moon.shadow.normalBias=.021;moon.shadow.bias=-.0001;
  scene.add(moon);
  const rim=new T.DirectionalLight(0x92bff5,.28);rim.position.set(6,4,10);scene.add(rim);
  for (const [x,z] of [[-15,-16],[15,16],[17,0],[-17,0]]){
    const l=new T.PointLight(0xff993b,97,13,2);
    l.position.set(x,4.36,z);scene.add(l);
  }
  const flash=new T.PointLight(0xffa242,0,6,2);
  scene.add(flash);
  scene.background=new T.Color(0x35526c);
  scene.fog=new T.FogExp2(0x3c5a76,.023);
  return flash;
}
// The reflection render excludes the floor itself. The mirror camera is reprojected in the
// floor shader, so it remains stable when sampling a lower-rate reflection between updates.
export function reflectionPass(renderer,scene,camera,material,field){
  const floor=scene.getObjectByName('floor');
  const rt=new T.WebGLRenderTarget(512,320,{type:T.HalfFloatType,minFilter:T.LinearFilter,magFilter:T.LinearFilter});
  const mirror=new T.PerspectiveCamera(),matrix=new T.Matrix4(),dir=new T.Vector3(),clip=new T.Frustum();
  const patches=puddles.map(([x,z,r,d])=>new T.Sphere(new T.Vector3(x,0,z),Math.max(r,d)*1.48));
  const enabled={value:0};
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{groundField:{value:field},mirrorMap:{value:rt.texture},mirrorVP:{value:matrix},mirrorOn:enabled});
    shader.vertexShader='varying vec3 groundPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      groundPos=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader=`varying vec3 groundPos;
    uniform mat4 mirrorVP;
    uniform sampler2D groundField,mirrorMap;
    uniform float mirrorOn;
    `+shader.fragmentShader
    .replace('#include <map_fragment>',`#include <map_fragment>
      vec4 field=texture2D(groundField,groundPos.xz*vec2(1.,-1.)/${groundSize}+.5);
      float wet=field.g;
      diffuseColor.rgb*=field.a*1.14*mix(1.,.52,wet)*mix(vec3(1.),vec3(.56,.48,.38),field.b);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.115+.13*field.b,wet);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(mix(normal,nonPerturbedNormal,wet*.88));`)
    .replace('#include <opaque_fragment>',`
      vec2 spacing=vec2(12.,6.33);
      vec2 under=mod(groundPos.xz+.5*spacing,spacing)-.5*spacing;
      float pool=1.-smoothstep(.6,4.3,length(under));
      outgoingLight*=vec3(.69,.75,.86);
      outgoingLight+=diffuseColor.rgb*vec3(.35,.235,.12)*pool;
      if(wet>.01 && mirrorOn>.5){
        vec4 mv=mirrorVP*vec4(groundPos,1.);
        vec2 uv=mv.xy/max(mv.w,.001)*.5+.5;
        vec2 dn=(texture2D(normalMap,vNormalMapUv).xy-.5)*.064;
        vec2 border=min(uv,1.-uv);
        float mask=smoothstep(.0,.045,min(border.x,border.y));
        vec3 reflected=texture2D(mirrorMap,clamp(uv+dn,0.,1.)).rgb;
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        outgoingLight=mix(outgoingLight,reflected,wet*mask*(.16+.78*grazing)*(1.-roughnessFactor));
      }
      outgoingLight*=field.r;
      #include <opaque_fragment>`);
  };
  let elapsed=1;
  return (dt,force)=>{
    elapsed+=dt;
    if(!force&&elapsed<1/15)return;
    elapsed=0;
    camera.updateMatrixWorld();
    clip.setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    enabled.value=patches.some(s=>clip.intersectsSphere(s))?1:0;
    if(!enabled.value)return;
    mirror.copy(camera);
    mirror.position.y=-camera.position.y;
    camera.getWorldDirection(dir);dir.y*=-1;
    mirror.up.set(0,-1,0);mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    floor.visible=false;
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,mirror);
    renderer.setRenderTarget(previous);floor.visible=true;
  };
}
