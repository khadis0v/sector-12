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
  scene.add(new T.HemisphereLight(0xb6d6ff,0x88868a,.33));
  const moon=new T.DirectionalLight(0xa8ceff,1.86);
  moon.position.set(-15,25,-13); moon.castShadow=true;
  Object.assign(moon.shadow.camera,{left:-31,right:31,top:31,bottom:-31,near:1,far:69});
  moon.shadow.mapSize.set(2048,2048);moon.shadow.normalBias=.021;moon.shadow.bias=-.0001;
  scene.add(moon);
  const rim=new T.DirectionalLight(0xb3d6ff,.51);rim.position.set(6,4,10);scene.add(rim);
  for (const [x,z] of [[-15,-16],[15,16],[17,0],[-17,0]]){
    const l=new T.PointLight(0xffaa57,113,12,2);
    if(z===-16)l.color.setHex(0x84cdff);
    l.position.set(x,4.36,z);scene.add(l);
  }
  const flash=new T.PointLight(0xffa242,0,6,2);
  scene.add(flash);
  scene.background=new T.Color(0x35526c);
  scene.fog=new T.FogExp2(0x304f6b,.0215);
  return flash;
}
// The reflection render excludes the floor itself. The mirror camera is reprojected in the
// floor shader, so it remains stable when sampling a lower-rate reflection between updates.
export function reflectionPass(renderer,scene,camera,material,field){
  const floor=scene.getObjectByName('floor');
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const rt=new T.WebGLRenderTarget(1,1,{type:hdr?T.HalfFloatType:T.UnsignedByteType,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  rt.texture.name='Wet concrete reflection';
  const mirror=new T.PerspectiveCamera(),matrix=new T.Matrix4(),dir=new T.Vector3(),clip=new T.Frustum();
  const vp=new T.Matrix4(),plane=new T.Plane(),up=new T.Vector3(0,1,0);
  const bound=new T.Vector4(),q=new T.Vector4();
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
      diffuseColor.rgb*=field.a*1.14*mix(1.,.57,wet)*mix(vec3(1.),vec3(.64,.56,.47),field.b);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.078+.1*field.b,wet);`)
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(mix(normal,nonPerturbedNormal,wet*.88));`)
    .replace('#include <opaque_fragment>',`
      vec2 spacing=vec2(12.,6.33);
      vec2 under=mod(groundPos.xz+.5*spacing,spacing)-.5*spacing;
      float pool=1.-smoothstep(.6,4.3,length(under));
      outgoingLight*=vec3(.69,.75,.86);
      outgoingLight+=diffuseColor.rgb*vec3(.56,.341,.15)*pool;
      if(wet>.01 && mirrorOn>.5){
        vec4 mv=mirrorVP*vec4(groundPos,1.);
        vec2 uv=mv.xy/max(mv.w,.001)*.5+.5;
        vec2 ripple=texture2D(normalMap,vNormalMapUv).xy-.5;
        vec2 dn=ripple*vec2(.022,.048)*(.58+roughnessFactor);
        vec2 border=min(uv,1.-uv);
        float mask=smoothstep(.0,.045,min(border.x,border.y));
        float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
        float lod=clamp(roughnessFactor*5.2+.22-grazing*.74,0.,4.);
        vec3 reflected=textureLod(mirrorMap,clamp(uv+dn,0.,1.),lod).rgb;
        outgoingLight=mix(outgoingLight,reflected,wet*mask*(.21+.76*grazing)*(1.-.7*roughnessFactor));
      }
      outgoingLight*=field.r;
      #include <opaque_fragment>`);
  };
  let elapsed=1;
  return (dt,force,low=false)=>{
    const interval=low?.1:1/15;
    elapsed+=dt;
    if(!force&&elapsed<interval)return;
    elapsed%=interval;
    camera.updateMatrixWorld();
    clip.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    enabled.value=patches.some(s=>clip.intersectsSphere(s))?1:0;
    if(!enabled.value)return;
    const {width,height}=renderer.domElement;
    const fraction=low?Math.min(.375,416/width,262/height):width*height>1200000?Math.min(.5,720/width,464/height):Math.min(.375,512/width,320/height);
    rt.setSize(Math.max(1,Math.round(width*fraction)),Math.max(1,Math.round(height*fraction)));
    mirror.copy(camera);
    mirror.position.y=-camera.position.y;
    camera.getWorldDirection(dir);dir.y*=-1;
    mirror.up.copy(up).applyQuaternion(camera.quaternion);mirror.up.y*=-1;
    mirror.lookAt(dir.add(mirror.position));mirror.updateMatrixWorld();
    // Clip the reflected scene at the water plane, including during camera roll.
    plane.set(up,-.003).applyMatrix4(mirror.matrixWorldInverse);
    bound.set(...plane.normal,plane.constant);
    q.set(Math.sign(bound.x),Math.sign(bound.y),1,1).applyMatrix4(mirror.projectionMatrixInverse);
    const dot=bound.dot(q);
    if(dot<=.0001){enabled.value=0;return}
    bound.multiplyScalar(2/dot);
    const e=mirror.projectionMatrix.elements;
    e[2]=bound.x;e[6]=bound.y;e[10]=bound.z+1;e[14]=bound.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    matrix.multiplyMatrices(mirror.projectionMatrix,mirror.matrixWorldInverse);
    const previous=renderer.getRenderTarget(),visible=floor.visible;
    try{
      floor.visible=false;
      renderer.setRenderTarget(rt);renderer.clear();renderer.render(scene,mirror);
    }finally{
      renderer.setRenderTarget(previous);floor.visible=visible;
    }
  };
}
