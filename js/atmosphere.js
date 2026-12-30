import * as T from 'three';
import {random} from './config.js';
import {paint} from './materials.js';

// Scattering is integrated up to the visible surface in finish.js.
export function haze(scene){
  const rnd=random(623);
  const dust=new Float32Array(1260*3);
  for(let i=0;i<dust.length;i+=3){
    dust[i]=rnd()*36-18;dust[i+1]=rnd()*7.8+.4;dust[i+2]=rnd()*36-18;
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(dust,3));
  const time={value:0};
  const mat=new T.ShaderMaterial({
    uniforms:{time},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float time;
      varying float brightness;
      void main(){
        vec3 p=position;
        p.x+=.23*sin(.46*time+position.z);
        p.y+=.43*sin(.37*time+position.x);
        p.z+=.28*cos(.32*time+position.y);
        float radius=length(mod(p.xz+vec2(6.,3.165),vec2(12.,6.33))-vec2(6.,3.165));
        brightness=.06+.35*(1.-smoothstep(.1,2.7,radius))+.19*smoothstep(13.,18.,max(abs(p.x),abs(p.z)));
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_PointSize=clamp(16./max(.1,-mv.z),1.,3.);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying float brightness;
      void main(){
        gl_FragColor=vec4(.8,.9,1.,brightness*(1.-smoothstep(.06,.5,length(gl_PointCoord-.5))));
      }`
  });
  const points=new T.Points(geo,mat);points.raycast=()=>{};scene.add(points);
  return time;
}
// Both soles share the original floor quad. As a foot lifts, its penumbra
// widens and fades. Boot centres and height above the ground are in metres.
export function bootShadow(base,soles){
  const material=base.clone();
  material.onBeforeCompile=shader=>{
    shader.uniforms.soles={value:soles};
    shader.fragmentShader=`
      uniform vec3 soles[2];
      float footprint(vec2 point,vec3 sole){
        float lift=max(0.,sole.y);
        vec2 d=max(abs(point-sole.xz)-vec2(.058,.118),0.);
        float blur=.044+lift*.62;
        return .88*exp(-dot(d,d)/(blur*blur))/(1.+lift*13.);
      }
    `+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 p=(vMapUv-.5)*vec2(2.4,-1.66);
      float contact=max(footprint(p,soles[0]),footprint(p,soles[1]));
      float body=.64*texture2D(map,vMapUv).a;
      diffuseColor.a*=body+contact*(1.-body);`);
  };
  return material;
}

export function contactMaterial(){
  const map=paint(192,256,c=>{
    c.fillStyle='#fff';
    // Soften the projected silhouette more as it gets further from the floor.
    for(const [x,y,w,h,blur] of [[96,56,17,18,11],[96,88,44,29,10],[96,119,30,30,9],
        [61,113,11,30,8],[131,113,11,30,8],[79,158,10,46,5],[113,158,10,46,5]]){
      c.filter='blur('+blur+'px)';
      c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
    }
  });
  return new T.MeshBasicMaterial({map,transparent:true,color:0x091221,depthWrite:false,opacity:.34});
}
