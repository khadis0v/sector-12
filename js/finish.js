import * as T from 'three';
import {warehouseLUT,contactShader,resolveShader} from './optics.js';
import { CFG } from './config.js';
import { lampRows,lampColumns } from './ceiling.js';

// Work in scene-linear light until the final pass. The first-person model and
// the HTML overlay are drawn afterwards, outside the warehouse atmosphere.
const vertexShader=`
  varying vec2 coord;
  void main(){
    coord=position.xy*.5+.5;
    gl_Position=vec4(position.xy,0.,1.);
  }`;

const scatter=`
  uniform sampler2D depth;
  uniform mat4 cameraToWorld,invProjection;
  uniform vec2 clipRange;
  const vec2 grid=vec2(${(lampColumns[1]-lampColumns[0]).toFixed(2)},${(lampRows[1]-lampRows[0]).toFixed(2)});
  const vec2 start=vec2(${lampColumns[0].toFixed(2)},${lampRows[0].toFixed(2)});
  const vec2 extent=grid*vec2(${lampColumns.length-1}.,${lampRows.length-1}.);
  const float wall=${CFG.half.toFixed(2)}-.16;
  const float bay=${(CFG.half*2/5).toFixed(3)};

  // Project the ray sample back to the glazing, including pillars and mullions.
  vec2 windows(vec3 p){
    vec2 d=p.xz+wall;
    vec2 h=p.y+d*.76;
    vec2 band=smoothstep(6.86,7.4,h)*(1.-smoothstep(8.84,9.42,h));
    vec2 pane=mod(p.zx-d*.32+bay*.5,bay);
    vec2 post=smoothstep(.15,.55,min(pane,bay-pane));
    vec2 rib=abs(fract(pane*(4./bay))-.5);
    return band*post*(1.-.83*smoothstep(.27,.5,rib))*(1.-smoothstep(1.,11.,d));
  }
  void main(){
    float z=texture2D(depth,coord).r;
    float eye=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
    vec3 ray=(invProjection*vec4(coord*2.-1.,1.,1.)).xyz;
    ray=mat3(cameraToWorld)*ray;
    float endRay=min(eye*length(ray),38.);
    ray=normalize(ray);
    float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float stepLen=endRay/18.;
    vec3 p=cameraToWorld[3].xyz+ray*(jitter*stepLen);
    vec2 facing=.6+.7*max(-ray.xz,vec2(0.));
    vec2 light=vec2(0.);
    for(int i=0;i<18;i++){
      float drop=9.-p.y;
      vec2 cell=p.xz-start;
      vec2 delta=cell-clamp(floor(cell/grid+.5)*grid,vec2(0.),extent);
      float radius=.51+.39*max(drop,0.);
      float cone=1.-smoothstep(.05,1.,dot(delta,delta)/(radius*radius));
      float lamps=cone*smoothstep(-.05,.17,drop)*(1.-.8*smoothstep(3.,7.6,drop))/(1.+.32*drop*drop);
      float shafts=dot(windows(p),facing);
      float distanceFade=1./(1.+.034*stepLen*float(i));
      light+=vec2(lamps,shafts)*distanceFade;
      p+=ray*stepLen;
    }
    vec3 color=stepLen*(vec3(.113,.077,.038)*light.x+vec3(.013,.041,.083)*light.y);
    gl_FragColor=vec4(color,min(eye/64.,1.));
  }`;

const extract=`
  uniform sampler2D source;
  uniform vec2 pixel;
  uniform float threshold;
  vec3 bright(vec2 d){
    vec3 c=texture2D(source,coord+pixel*d).rgb;
    float peak=max(c.r,max(c.g,c.b));
    float knee=clamp(peak-threshold+.35,0.,.70);
    float luminous=max(peak-threshold,knee*knee/1.4);
    return c*(min(6.,luminous)/max(peak,.0001));
  }
  void main(){
    gl_FragColor=vec4(.25*(bright(vec2(-1.,-1.))+bright(vec2(1.,-1.))+
                            bright(vec2(-1.,1.))+bright(vec2(1.,1.))),1.);
  }`;

const blur=`
  uniform sampler2D source;
  uniform vec2 radius;
  void main(){
    vec2 d=radius;
    vec3 c=texture2D(source,coord).rgb*4.;
    c+=texture2D(source,coord+d).rgb+texture2D(source,coord-d).rgb;
    d.x=-d.x;
    c+=texture2D(source,coord+d).rgb+texture2D(source,coord-d).rgb;
    gl_FragColor=vec4(c*.125,1.);
  }`;

// Reconstruct each scale with a separable Gaussian kernel folded into nine
// bilinear samples. A single bilinear lookup here produces box-shaped halos.
const bloom=`
  uniform sampler2D nearBloom,midBloom,farBloom;
  vec3 halo(sampler2D tex){
    vec2 d=1.27/vec2(textureSize(tex,0));
    vec3 c=texture2D(tex,coord).rgb*4.;
    c+=2.*(texture2D(tex,coord+vec2(d.x,0.)).rgb+texture2D(tex,coord-vec2(d.x,0.)).rgb+
           texture2D(tex,coord+vec2(0.,d.y)).rgb+texture2D(tex,coord-vec2(0.,d.y)).rgb);
    c+=texture2D(tex,coord+d).rgb+texture2D(tex,coord-d).rgb;
    d.x=-d.x;
    c+=texture2D(tex,coord+d).rgb+texture2D(tex,coord-d).rgb;
    return c/16.;
  }
  void main(){
    vec3 color=halo(nearBloom)*.084+halo(midBloom)*.126+halo(farBloom)*.16;
    gl_FragColor=vec4(color,1.);
  }`;

const combine=`
  uniform sampler2D source,depth,haze,glow;
  uniform vec2 hazePixel,clipRange;
  float luma(vec3 x){return dot(x,vec3(.25,.62,.13));}
  ${resolveShader}
  vec4 sampleFog(vec2 offset,float eye){
    vec4 s=texture2D(haze,coord+offset*hazePixel);
    float w=1./(1.+abs(s.a-eye)*210.);
    return vec4(s.rgb,1.)*w;
  }
  vec3 volume(){
    float z=texture2D(depth,coord).r;
    float eye=min(1.,clipRange.x*clipRange.y/(64.*mix(clipRange.y,clipRange.x,z)));
    vec4 v=sampleFog(vec2(-.61,-.61),eye)+sampleFog(vec2(.61,-.61),eye)
          +sampleFog(vec2(-.61,.61),eye)+sampleFog(vec2(.61,.61),eye);
    return v.rgb/max(.45,v.a);
  }
  vec3 grade(vec3 c){
    return texture(film,clamp(c,0.,1.)*(23./24.)+.5/24.).rgb;
  }
  void main(){
    vec3 color=texture2D(source,coord).rgb;
    #ifndef PORTRAIT
      color=focusLoss>0.?defocus(color):sharpen(color);
      if(useAO){
        vec4 field=texture2D(contacts,coord);
        color=color*field.a+field.rgb;
      }
      color+=volume();
      vec2 offset=coord*2.-1.;
      float corner=smoothstep(.35,1.97,dot(offset,offset));
      color*=1.-corner*(.105+.285*focusLoss);
    #endif
    gl_FragColor=vec4(color+texture2D(glow,coord).rgb,1.);
    #include <tonemapping_fragment>
    gl_FragColor.rgb=grade(gl_FragColor.rgb);
    #include <colorspace_fragment>
  }`;

export function createFinish(renderer,camera){
  const hdr=renderer.extensions.has('EXT_color_buffer_float')||renderer.extensions.has('EXT_color_buffer_half_float');
  const type=hdr?T.HalfFloatType:T.UnsignedByteType;
  const target=(name,depthBuffer=false)=>{
    const rt=new T.WebGLRenderTarget(1,1,{type,depthBuffer});
    rt.texture.name=name;
    return rt;
  };
  const scene=target('Warehouse color',true),haze=target('Scattered light');
  const gl=renderer.getContext();
  const samples=gl.getInternalformatParameter(gl.RENDERBUFFER,hdr?gl.RGBA16F:gl.RGBA8,gl.SAMPLES);
  const msaa=samples.includes(2)?2:(samples.includes(4)?4:0);
  scene.samples=msaa;
  scene.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
  const levels=[4,8,16,32].map(div=>target('Bloom 1/'+div));
  const triangle=new T.BufferGeometry();
  triangle.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const screen=new T.OrthographicCamera(-1,1,1,-1,0,1);
  function shader(fragment,inputs){
    const uniforms={};
    for(const [key,value] of Object.entries(inputs))uniforms[key]={value};
    return new T.ShaderMaterial({uniforms,vertexShader,depthTest:false,depthWrite:false,
      fragmentShader:'varying vec2 coord;\n'+fragment});
  }
  const pixel=new T.Vector2(),hazePixel=new T.Vector2(),clipRange=new T.Vector2();
  const depth=scene.depthTexture,source=scene.texture;
  const fog=shader(scatter,{cameraToWorld:camera.matrixWorld,invProjection:camera.projectionMatrixInverse,depth,clipRange});
  const bright=shader(extract,{source,pixel,threshold:hdr?1.13:.77});
  const reduce=shader(blur,{source:null,radius:new T.Vector2()});
  const halo=shader(bloom,{
    nearBloom:levels[1].texture,midBloom:levels[2].texture,farBloom:levels[3].texture});
  const film=warehouseLUT(),field=target('Contact shadows and floor reflections');
  const contact=shader(contactShader,{depth,source,pixel,invProjection:camera.projectionMatrixInverse,
    projection:camera.projectionMatrix,cameraToWorld:camera.matrixWorld,reflections:false});
  const output=shader(combine,{source,depth,clipRange,haze:haze.texture,hazePixel,glow:levels[0].texture,
    film,pixel,contacts:field.texture,useAO:false,focusLoss:0,sharpness:0,filterEdges:false});
  const mesh=new T.Mesh(triangle,output);
  mesh.frustumCulled=false;
  function pass(dest,material){
    renderer.setRenderTarget(dest);
    mesh.material=material;
    renderer.render(mesh,screen);
  }
  // Reuse the bloom buffers to defocus the warehouse behind the portrait.
  // Composite in linear light before the lens glow, exposure and colour grade.
  const background=shader(`
    uniform sampler2D source,haze;
    vec3 smoothField(sampler2D tex){
      vec2 d=.82/vec2(textureSize(tex,0));
      vec3 c=texture2D(tex,coord).rgb*4.;
      c+=texture2D(tex,coord+d).rgb+texture2D(tex,coord-d).rgb;
      d.x=-d.x;
      c+=texture2D(tex,coord+d).rgb+texture2D(tex,coord-d).rgb;
      return c*.125;
    }
    void main(){
      gl_FragColor=vec4(smoothField(source)*.78+smoothField(haze)+vec3(.008,.01,.015),1.);
    }`,{source:levels[0].texture,haze:haze.texture});
  const portrait=shader(combine,{source,film,glow:levels[0].texture});
  portrait.defines={PORTRAIT:1};
  return (world,poster,lens,refreshShadow,quality={})=>{
    const {width,height}=renderer.domElement;
    const factor=poster?1:Math.min(1,Math.sqrt((quality.pixels||Infinity)/(width*height)));
    const w=Math.round(width*factor),h=Math.round(height*factor);
    if(!w||!h)return;
    // The light preset filters high-contrast edges during the existing resolve.
    // Avoid a multisampled HDR/depth resolve in addition to the weapon's MSAA.
    const count=poster||quality.ao?msaa:0;
    if(scene.samples!==count){
      scene.dispose();
      scene.samples=count;
    }
    output.uniforms.filterEdges.value=!count;
    if(scene.width!==w||scene.height!==h){
      scene.setSize(w,h);
      field.setSize(Math.ceil(w/2),Math.ceil(h/2));
      pixel.set(1/w,1/h);
      const scale=w*h>1200000?3:4;
      haze.setSize(Math.ceil(w/scale),Math.ceil(h/scale));
      hazePixel.set(1/haze.width,1/haze.height);
      levels.forEach((rt,i)=>rt.setSize(Math.ceil(w/(4<<i)),Math.ceil(h/(4<<i))));
    }
    clipRange.set(camera.near,camera.far);
    renderer.setRenderTarget(scene);
    renderer.clear();
    renderer.render(world,camera);
    const ao=!poster&&quality.ao;
    output.uniforms.useAO.value=!!ao;
    output.uniforms.focusLoss.value=quality.blur||0;
    output.uniforms.sharpness.value=.37+(1-factor)*1.3;
    contact.uniforms.reflections.value=!!quality.ssr;
    if(ao)pass(field,contact);
    pass(haze,fog);
    if(poster){
      reduce.uniforms.source.value=source;
      reduce.uniforms.radius.value.set(1.2/w,1.2/h);
      pass(levels[0],reduce);
      pass(scene,background);
      renderer.clearDepth();
      if(refreshShadow)renderer.shadowMap.needsUpdate=true;
      renderer.render(poster,lens);
    }
    pass(levels[0],bright);
    for(let i=1;i<levels.length;i++){
      const src=levels[i-1];
      reduce.uniforms.source.value=src.texture;
      reduce.uniforms.radius.value.set(1.32/src.width,1.32/src.height);
      pass(levels[i],reduce);
    }
    pass(levels[0],halo);
    pass(null,poster?portrait:output);
  };
}
