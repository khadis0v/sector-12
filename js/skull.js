import * as T from 'three';
import {group,box,cyl} from './mesh.js';
import {paint} from './materials.js';
import {sides,halfPi,iron,dark,black,finish} from './mechanics.js';

const alloy=0xdce5ee, edge=0xf5f8fc, inset=0x8694a6;
const bell=x=>Math.exp(-x*x);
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
    for(const [t,col] of [[0,'#000'],[.26,'#0e0e0e'],[.425,'#353535'],[.466,'#777'],[.476,'#fff'],
        [.524,'#fff'],[.534,'#777'],[.575,'#353535'],[.74,'#0e0e0e'],[1,'#000']])beam.addColorStop(t,col);
    ctx.fillStyle=beam;ctx.fillRect(0,0,w,h);
    const flare=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,24);
    flare.addColorStop(0,'white');flare.addColorStop(.4,'#aaa7');flare.addColorStop(1,'#fff0');
    ctx.fillStyle=flare;ctx.fillRect(0,0,w,h);
    const ends=ctx.createLinearGradient(0,0,w,0);
    for(const stop of [0,.064,.071,.11]){
      const col=stop<.071?'black':stop<.11?'#0003':'transparent';
      ends.addColorStop(stop,col);ends.addColorStop(1-stop,col);
    }
    ctx.fillStyle=ends;ctx.fillRect(0,0,w,h);
  });
  const sensor=new T.MeshStandardMaterial({name:'sensor',color:0x23232c,metalness:.73,
    emissive:0xff0600,emissiveMap:emission,emissiveIntensity:3,roughness:.93,roughnessMap:m.silver.roughnessMap,envMap:m.frame.envMap,envMapIntensity:.32,toneMapped:false});
  const core=new T.MeshBasicMaterial({name:'opticCore',color:0xffdad4,toneMapped:false});
  function strip(mat,halfAngle,height,offset){
    const geometry=new T.CylinderGeometry(1,1,height,hero?96:40,mat===core?1:10,true,-halfAngle,2*halfAngle);
    const positions=geometry.attributes.position;
    for(let i=0;i<positions.count;i++){
      const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
      const rise=-.004+.010*x*x;
      const radius=1-13*y*y;
      const flare=mat===core?1+2.55*bell(x/.018):1;
      positions.setXYZ(i,x*(.144*radius+offset),y*flare+rise,z*(.18*radius+offset));
    }
    geometry.computeVertexNormals();
    const o=new T.Mesh(geometry,mat);
    o.position.set(0,.001,.003);
    head.add(o);
  }
  strip(sensor,1.31,.119,0);
  strip(core,1.079,.00178,.0008);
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
    const seam=crown.slice(5,-1).map(([y,rx,rz,z=0],i)=>{
      const a=.87-i*.055;
      return p((rx+.001)*Math.pow(Math.sin(a),.98),y,(rz+.001)*Math.pow(Math.cos(a),.98)+z);
    });
    cable(head,iron,.00112,...seam);
    const ear=group(head,...p(.13,.006,.003));
    ear.rotation.z=-halfPi*s;
    for(const [color,r,d,h] of [[dark,.06,.001,.029],[inset,.055,.013,.012],
      [edge,.051,.02,.004],[iron,.047,.022,.004],[alloy,.041,.025,.004],
      [inset,.028,.027,.003],[alloy,.025,.029,.003]]){
      cyl(ear,color,0,d,0,r,h,0,0,0,hero?40:22);
    }
    for(const t of [-1,1])cyl(ear,dark,0,.027,t*.036,.0032,.004,0,0,0,8);
    for(let i=0;i<3;i++){
      const a=1.28+i*.062;
      const v=group(head,...p(.138*Math.sin(a),.051,.004+.168*Math.cos(a)));
      v.rotation.y=s*a;
      box(v,dark,0,0,0,.0036,.012,.002,.001,0,0,.26*s);
    }
    rod(head,iron,p(.131,-.027,-.044),p(.119,-.092,-.069),.018,.013);
    box(head,inset,...p(.122,-.031,-.052),.027,.058,.053,.008,.13,-s*.2);
  }
  for(const y of [.034,.049,.064])box(head,dark,0,y,-.162,.094,.005,.009,.002);
}

function jaw(head,kit){
  const {shell,plate,screw,rod}=kit;
  shell(head,black,[[-.186,0,0,.047],[-.18,.065,.076,.036],[-.157,.092,.098,.018],
    [-.126,.108,.118,-.003],[-.069,.12,.134,-.008],[-.045,.123,.133,-.008]],.74);
  shell(head,iron,[[-.193,0,0,.073],[-.19,.052,.069,.05],[-.183,.069,.087,.042],
    [-.162,.089,.092,.036],[-.147,.091,.086,.038]],.64);
  for(const s of sides){
    rod(head,black,[s*.088,-.049,.082],[s*.08,-.131,.103],.031,.02);
    rod(head,dark,[s*.075,-.127,.11],[s*.034,-.163,.126],.021,.021);
    const cheek=group(head,s*.073,-.103,.1);
    cheek.rotation.y=s*.54;
    const panel=(color,path,z,d,r)=>plate(cheek,color,path.map(([x,y])=>[s*x,y]),z,d,r);
    panel(iron,[[-.001,.058],[.044,.057],[.046,-.005],[.024,-.045],[-.039,-.074],[-.045,-.042],
      [-.01,-.013]],-.057,.091,.005);
    panel(alloy,[[.013,.051],[.041,.059],[.042,-.006],[.019,-.034],[-.032,-.066],[-.035,-.047],
      [-.008,-.013]],.009,.027,.004);
    panel(dark,[[.02,.04],[.03,.045],[.021,-.004],[.012,-.014],[.008,-.011]],.036,.002,.001);
    screw(cheek,s*.003,-.032,.034,.004);
    rod(head,black,[.112*s,-.056,-.033],[.09*s,-.149,-.021],.019,.014);
  }

  // The face shield tucks under the lens. Fold the two sides along a
  // shallow central ridge, with cooling slots set back towards the cheeks.
  shell(head,black,[[-.188,.033,.038,.094],[-.161,.067,.054,.078],
    [-.111,.087,.063,.077],[-.054,.102,.069,.073]],.76);
  for(const s of sides){
    const mask=group(head,0,0,.172);
    mask.rotation.y=s*.42;
    const panel=(tint,path,z,d,r)=>plate(mask,tint,path.map(([x,y])=>[s*x,y]),z,d,r);
    panel(iron,[[0,-.055],[.098,-.047],[.077,-.122],[.044,-.172],
      [.026,-.185],[0,-.185]],-.037,.031,.003);
    panel(0xb5c2d0,[[.002,-.059],[.086,-.054],[.072,-.113],[.04,-.164],
      [.028,-.176],[.002,-.176]],-.019,.019,.0022);
    panel(alloy,[[.002,-.068],[.055,-.061],[.048,-.088],[.027,-.137],
      [.023,-.166],[.002,-.168]],-.005,.009,.0018);
    for(let i=0;i<3;i++){
      const x=.056-i*.005,y=-.084-i*.012;
      panel(black,[[x,y],[x+.017,y+.008],[x+.016,y+.002],[x-.002,y-.006]],.001,.002,.00055);
    }
    screw(mask,.035*s,-.148,0,.0036);
  }
}

export function skull(root,m,kit,hero){
  const head=group(root,0,1.995,.022);
  head.name='head';head.scale.set(.97,.94,.97);
  helmet(head,kit,hero);
  jaw(head,kit);
  visor(head,m,kit,hero);
}
