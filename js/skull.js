import * as T from 'three';
import {group,box,cyl} from './mesh.js';
import {paint} from './materials.js';
import {sides,halfPi,iron,dark,black,finish} from './mechanics.js';

const alloy=0x87919e, inset=0x686f79;
const crown=[
  [.021,.135,.164,.003],[.026,.138,.169,.003],[.068,.137,.166,.003],
  [.074,.136,.164,.003],[.078,.134,.162,.003],[.082,.134,.16,.003],
  [.104,.131,.153,.002],[.128,.123,.143,.001],[.152,.109,.127],
  [.17,.09,.105],[.184,.069,.081],[.194,.045,.054],[.199,.023,.027],[.201,0,0]
];

// Follow the curvature of the black lens with a continuous two-layer light strip.
function visor(head,m,kit,hero){
  const {shell}=kit;
  shell(head,0x080c14,[[-.032,.129,.15,.003],[-.021,.133,.161,.003],
    [.002,.134,.164,.003],[.023,.133,.16,.003],[.03,.129,.154,.003]],.98);
  // Keep the red falloff on the glass even when seen from the side.
  const emission=m.visorLight??=paint(512,256,(ctx,w,h)=>{
    const beam=ctx.createLinearGradient(0,0,0,h);
    for(const [t,col] of [[0,'#000'],[.26,'#0e0e0e'],[.425,'#2d2d2d'],[.475,'#6d6d6d'],[.487,'#fff'],
        [.513,'#fff'],[.525,'#6d6d6d'],[.575,'#2d2d2d'],[.74,'#0e0e0e'],[1,'#000']])beam.addColorStop(t,col);
    ctx.fillStyle=beam;ctx.fillRect(0,0,w,h);
    const ends=ctx.createLinearGradient(0,0,w,0);
    for(const stop of [0,.051,.081,.15]){
      const col=stop<.081?'black':stop<.15?'#0009':'transparent';
      ends.addColorStop(stop,col);ends.addColorStop(1-stop,col);
    }
    ctx.fillStyle=ends;ctx.fillRect(0,0,w,h);
  });
  const sensor=new T.MeshStandardMaterial({name:'sensor',color:0x202127,metalness:.64,
    emissive:0xff0600,emissiveMap:emission,emissiveIntensity:3,roughness:.49,envMap:m.frame.envMap,envMapIntensity:.21,toneMapped:false});
  const core=new T.MeshBasicMaterial({name:'opticCore',color:0xffb3a9,toneMapped:false});
  function strip(mat,halfAngle,height,offset){
    const geometry=new T.CylinderGeometry(1,1,height,hero?96:40,mat===core?1:10,true,-halfAngle,2*halfAngle);
    const positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const rise=-.013+.022*x*x;
      const taper=mat===core?1-T.MathUtils.smoothstep(Math.abs(x),.725,.864):1;
      const radius=1-13*y*y;
      positions.setXYZ(i,x*(.144*radius+offset),y*taper+rise,z*(.18*radius+offset));
    }
    geometry.computeVertexNormals();
    const o=new T.Mesh(geometry,mat);
    o.position.set(0,.001,.003);
    head.add(o);
  }
  strip(sensor,1.393,.123,0);
  strip(core,1.042,.00124,.0008);
  finish(head,m,hero);
  head.children.find(o=>o.material===core).name='opticCore';

  const aura=group(head);aura.name='aura';
  const glow=new T.SpriteMaterial({map:m.gradient,color:0xff0500,transparent:true,opacity:.17,
    depthWrite:false,blending:T.AdditiveBlending});
  for(const s of sides){
    const light=new T.Sprite(glow);
    light.position.set(s*.053,-.005,.161);light.scale.set(.144,.062,1);
    aura.add(light);
  }
}

function helmet(head,kit,hero){
  const {shell,rod,cable}=kit;
  shell(head,alloy,crown,.98);
  shell(head,alloy,[[-.063,.119,.14,.007],[-.061,.132,.151,.006],[-.058,.136,.16,.005],
    [-.026,.138,.17,.003],[-.021,.136,.168,.003],[-.019,.131,.158,.003]],.98);
  shell(head,dark,[[-.064,.116,.141,.006],[-.059,.128,.153,.006],[-.052,.132,.158,.006]]);
  shell(head,0x374150,[[.074,.1365,.1646,.003],[.077,.135,.163,.003]],.98);
  // Thin pressed joints on the dome, interrupted at the ear bearings.
  for(const s of sides){
    const p=(x,y,z)=>[x*s,y,z];
    const seam=crown.slice(4,-1).map(([y,rx,rz,z=0],i)=>{
      const a=.93-i*.015;
      return p((rx+.001)*Math.pow(Math.sin(a),.98),y,(rz+.001)*Math.pow(Math.cos(a),.98)+z);
    });
    seam.push(p(.001,.201,0));
    cable(head,dark,.00104,...seam);
    const ear=group(head,...p(.129,.006,.003));
    ear.rotation.z=-halfPi*s;
    const n=hero?40:22;
    cyl(ear,dark,0,.003,0,.056,.03,0,0,0,n);
    shell(ear,0x787777,[[.006,.055,.055],[.015,.057,.057],[.022,.052,.052],
      [.025,.042,.042],[.025,.039,.039],[.021,.034,.034]],1,n);
    cyl(ear,black,0,.021,0,.036,.004,0,0,0,n);
    shell(ear,0x98908b,[[.019,.029,.029],[.025,.028,.028],[.028,.026,.026],
      [.029,.019,.019],[.03,0,0]],1,n);
    for(const t of [-1,1])cyl(ear,dark,0,.022,t*.045,.003,.006,0,0,0,8);
    for(let i=0;i<3;i++){
      const a=1.28+i*.062;
      const v=group(head,...p(.138*Math.sin(a),.051,.004+.168*Math.cos(a)));
      v.rotation.y=s*a;
      box(v,dark,0,0,0,.0036,.012,.002,.001,0,0,.26*s);
    }
    rod(head,iron,p(.123,-.027,-.044),p(.084,-.086,-.043),.016,.01);
    box(head,inset,...p(.116,-.031,-.052),.027,.058,.053,.008,.13,-s*.2);
  }
  box(head,iron,0,.033,-.169,.003,.069,.004,.001);
}

function jaw(head,kit){
  const {shell,plate,screw,rod}=kit;
  // Taper the whole housing, including the rear of the jaw. Retract the
  // cheek pivots along the same contour below the ends of the visor.
  shell(head,0x353439,[[-.19,0,0,.091],[-.186,.032,.039,.096],
    [-.167,.052,.064,.071],[-.136,.076,.087,.047],[-.097,.097,.113,.025],
    [-.062,.116,.135,.009],[-.037,.123,.143,.003]],.84);
  for(const s of sides){
    rod(head,dark,[s*.113,-.043,.033],[s*.078,-.119,.066],.014,.011);
    rod(head,iron,[s*.078,-.119,.066],[s*.039,-.175,.095],.011,.008);
    // Flat steel cheek strap under the ear. Its bevel ends well above the chin.
    const cheek=group(head,s*.091,-.093,.054);
    cheek.rotation.set(-.04,s*.895,-s*.105,'YXZ');
    plate(cheek,0xb7afac,[[.036,.058],[.057,.042],[.037,-.004],
      [-.046,-.06],[-.055,-.042],[.008,.034]].map(([x,y])=>[x*s,y]),-.013,.021,.002);
    screw(cheek,.026*s,.026,.01,.004);
    // Two broad facets meet at one ridge. No seams across the front.
    const mask=group(head,0,-.064,.168);
    mask.rotation.set(.149,s*.334,0,'XYZ');
    const panel=(tint,path,z,d,r)=>plate(mask,tint,path.map(([x,y])=>[s*x,y]),z,d,r);
    panel(0x424143,[[0,.009],[.081,.013],[.057,-.054],[.023,-.122],[0,-.123]],-.038,.032,.002);
    panel(0xd0c8c0,[[0,.003],[.052,.005],[.032,-.082],[.023,-.117],
      [0,-.117]],-.018,.018,.0014);
    screw(mask,.039*s,-.091,-.009,.004);
  }
}

export function skull(root,m,kit,hero){
  const head=group(root,0,1.995,.022);
  head.name='head';
  // Isolate the helmet finish so the warehouse lights can still glint
  // on the piston rods without blowing out the graphite crown.
  const graphite=m.frame.clone();
  const lighting=m.frame.onBeforeCompile.bind(m.frame);
  graphite.onBeforeCompile=shader=>{
    lighting(shader);
    // The matte black oxide scatters reflected floor light and attenuates
    // peak reflections directly below a lamp. Keep the red strip independent.
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float peak=max(outgoingLight.r,max(outgoingLight.g,outgoingLight.b));
      outgoingLight*=.94/(1.+1.39*peak);
      outgoingLight+=diffuseColor.rgb*vec3(.184,.172,.158);
      // A grazing reflection of the overhead glazing on the crown.
      float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
      vec3 worldN=inverseTransformDirection(normal,viewMatrix);
      outgoingLight+=vec3(.26,.41,.62)*edge*smoothstep(.035,.78,worldN.y);
      #include <opaque_fragment>`);
  };
  graphite.customProgramCacheKey=()=>hero?'graphite-portrait':'graphite-warehouse';
  graphite.color.set(0x898b92);graphite.envMapIntensity=.8;
  graphite.metalness=.936;graphite.roughness=1.39;
  graphite.normalScale.set(.225,.225);
  helmet(head,kit,hero);
  jaw(head,kit);
  visor(head,{...m,frame:graphite},kit,hero);
}
