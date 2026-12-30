import * as T from 'three';
import {random} from './config.js';
import {paint} from './materials.js';
import {panel,bake,group} from './mesh.js';

const vertex=`
  varying vec2 coord;
  varying float distanceToEye;
  void main(){
    coord=uv;
    vec4 p=modelViewMatrix*vec4(position,1.);
    distanceToEye=-p.z;
    gl_Position=projectionMatrix*p;
  }`;
function scatter(color,intensity,cone=false){
  return new T.ShaderMaterial({
    uniforms:{tint:{value:new T.Color(color)},opacityScale:{value:intensity}},
    transparent:true,depthTest:true,depthWrite:false,side:cone?T.FrontSide:T.DoubleSide,
    blending:T.AdditiveBlending,vertexShader:vertex,fragmentShader:`
    varying vec2 coord;
    varying float distanceToEye;
    uniform vec3 tint;
    uniform float opacityScale;
    void main(){
      float t=coord.y;
      float edge=${cone?'1.':'smoothstep(0.,.09,coord.x)*smoothstep(0.,.09,1.-coord.x)'};
      float power=pow(t,1.58)*smoothstep(.2,2.2,distanceToEye);
      gl_FragColor=vec4(tint,opacityScale*power*edge);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
}
export function haze(scene){
  const g=group(scene),rnd=random(623);
  const beam=scatter(0x9bd5ff,.115),cone=scatter(0xffcc94,.098,true);
  // Bands start just inside the glazing. End above the tallest cover, with normal depth testing.
  for(let side of [0,1]){
    const wall=group(g);
    wall.rotation.y=side*Math.PI/2;
    for(let i=-2;i<=2;i++)for(let j=0;j<4;j++){
      panel(wall,beam,i*7.6-2.65+j*1.78,5.785,-15.86,1.724,7.86,-.82);
    }
  }
  for(const z of [-12.67,-6.34,0,6.32,12.65])for(const x of [-12,0,12]){
    const volume=new T.Mesh(new T.CylinderGeometry(.42,2.58,5.89,20,1,true),cone);
    volume.position.set(x,5.998,z);g.add(volume);
  }
  bake(g);
  for(const o of g.children)o.castShadow=o.receiveShadow=false;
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
