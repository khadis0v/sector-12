import * as T from 'three';
import {box,cyl,group,panel,link,bake,unlit} from './mesh.js';
import {paint,sign} from './materials.js';
import {CFG,random} from './config.js';

const iron=0x263645,alloy=0x677684,black=0x111921,amber=0xe7a33c,q=Math.PI*.5;
const amberStrip=unlit(0xffcb74),cyan=unlit(0x9ce5ff),work=unlit(0xfff0cc);
const rng=random(8421),sides=[-1,1];
const routes=[
  ['A','ДОК','#8bd9ff'],['B','РЕМОНТ','#ffc069'],
  ['C','КОНТРОЛЬ','#b0e5dc'],['D','ХРАНЕНИЕ','#e5dbbe']
];

// The perimeter stays at the same collision plane. Recessed rooms are behind
// safety glazing. Detail can have real parallax without blocking an aisle.
function bayShell(w,m,side){
  const [id,title,ink]=routes[side];
  const signMat=sign(title,ink,'#162a34',116);
  box(w,black,0,3.8,-1.7,6.1,.19,4);
  box(w,iron,0,-.116,-2.5,6.3,.22,5.4);
  if(side)box(w,iron,0,2,-4.25,6.2,4.55,.18);
  for(const s of sides){
    box(w,iron,s*3,1.94,-2,.2,3.88,4.15);
    box(w,black,s*2.9,1.88,.039,.12,3.75,.12);
    box(w,side===1?amber:alloy,s*2.88,1.93,.115,.07,3.7,.04);
    box(w,side===1?amberStrip:cyan,s*2.86,3,.144,.035,1.03,.024);
    box(w,iron,s*1.5,.51,.034,.064,1.02,.08);
    box(w,iron,s*2.18,.065,.037,1.58,.13,.12);
  }
  box(w,iron,0,.06,.02,5.94,.12,.15);
  for(const x of [-1.46,1.46])box(w,alloy,x,1.85,.02,.055,3.7,.062);
  box(w,iron,0,1.04,.05,5.89,.062,.1);
  box(w,amber,0,1.08,.054,5.86,.022,.097);
  panel(w,signMat,0,4.18,.285,3.84,1.15);
  for(const x of [-2.49,2.49])panel(w,m.stripe,x,4.16,.27,.87,.31);
  for(let i=0;i<3;i++){
    box(w,black,0,3.62,-.52-i*1.45,3.7,.088,.32);
    box(w,side===1?amberStrip:work,0,3.56,-.52-i*1.45,3.52,.045,.27);
  }
  const numbers=sign(id,ink,'',231);
  const bay=CFG.half*2/5;
  for(const s of sides){
    const x=s*2*bay;
    panel(w,numbers,x-1.85,3.25,.214,2.14,1.98);
    panel(w,sign(id+'-0'+(s<0?1:2),ink,'#20313c',145),x+1.54,1.62,.212,1.72,.68);
    box(w,iron,x+2.35,.49,.21,.58,.98,.11);
    for(let i=0;i<5;i++)box(w,black,x+2.35,.38+i*.085,.28,.435,.032,.024);
    for(let i=0;i<3;i++)box(w,side===1?amberStrip:cyan,x+2.24+i*.098,.845,.28,.05,.05,.021);
    for(let j=0;j<2;j++){
      box(w,black,x+s*(2.61-j*.21),1.44,.22,.077,2.79,.05);
      box(w,alloy,x+s*(2.61-j*.21),1.2,.25,.115,.12,.08);
    }
    // A three-dimensional service riser beside each numbered gate.
    const u=s*12.01;
    for(let i=0;i<3;i++){
      cyl(w,i===0?0xaa6837:alloy,u-s*i*.19,2.5,.124,.063,5);
      for(const y of [.29,1.9,3.7,4.88])cyl(w,iron,u-s*i*.19,y,.124,.086,.084);
    }
    box(w,iron,u-s*.24,1.45,.214,.74,1.25,.138);
    box(w,0x596875,u-s*.24,1.45,.29,.69,1.16,.05);
    panel(w,m.stripe,u-s*.24,1.08,.317,.56,.14);
    box(w,black,u-s*.24,1.72,.32,.49,.19,.014);
    box(w,cyan,u-s*.29,1.72,.335,.16,.031,.011);
  }
}

function loading(w,m){
  // Wet apron, receding floodlights and the silhouette of the industrial port.
  box(w,0x1d303e,0,-.165,-10,28,.26,20);
  box(w,unlit(0x162c42),0,4,-21,45,19,.4);
  for(let i=0;i<20;i++){
    const x=(i-10)*1.59,h=1.5+rng()*6;
    box(w,0x0d1822,x,h/2,-16-rng()*3,1.62,h,2);
    for(let j=1;j<h*2;j++)if(rng()>.57)box(w,j%3?cyan:amberStrip,x,.45*j,-14.85,.37,.11,.08);
  }
  for(const x of [-4,3.6]){
    cyl(w,black,x,2.8,-8,.072,5.6);
    box(w,cyan,x,5.48,-8,1.4,.15,.46);
    panel(w,m.glow(0x87ceff,.63),x,5.4,-7.72,7,5);
    for(let i=0;i<10;i++)box(w,0x86939b,x,.003,-i*1.2,.074,.006,.75);
  }
  // Parked electric forklift, forks, carriage, cage and counterweight.
  const g=group(w,-.54,0,-2.13);g.rotation.y=.96;
  box(g,black,0,.37,0,1.29,.34,2.19);
  box(g,0xd18c26,0,.66,-.59,1.43,.67,1.35,.095);
  box(g,iron,0,.84,-.61,1.45,.16,1.4);
  box(g,amber,0,.59,.56,1.36,.24,1.07);
  box(g,black,0,1.059,-.336,.596,.21,.6,.04);
  box(g,black,0,1.31,-.58,.606,.57,.17,.025,.13);
  box(g,amber,0,2.22,-.03,1.37,.1,1.45);
  cyl(g,amberStrip,.38,2.38,-.55,.094,.18);
  for(const s of sides){
    for(const z of [-.69,.67]){
      cyl(g,black,s*.626,.358,z,.35,.271,0,0,q,18);
      cyl(g,alloy,s*.768,.358,z,.177,.029,0,0,q,15);
      box(g,black,s*.547,1.47,z*.857,.078,1.49,.083);
    }
    box(g,iron,s*.466,1.34,.98,.15,2.48,.142);
    box(g,alloy,s*.45,1.57,1.054,.043,2.09,.078);
    box(g,black,s*.362,.386,1.68,.17,.084,1.23);
    box(g,work,s*.56,2.052,.73,.147,.093,.076);
  }
  for(let i=0;i<5;i++)box(g,iron,0,.38+i*.27,1.133,1.18,.081,.079);
}

function workshop(w,m){
  box(w,0x87411d,0,1.47,-4.13,5.9,2.92,.17);
  for(let i=0;i<14;i++)box(w,iron,-2.6+i*.4,2.53,-3.95,.072,2.12,.1);
  for(const s of sides){
    box(w,amber,1.97*s,.51,-1.92,1.62,1.02,1.23);
    box(w,iron,1.97*s,1.07,-1.92,1.74,.11,1.28);
    for(let j=0;j<4;j++){
      box(w,black,1.97*s,.28+j*.2,-1.29,1.18,.149,.046);
      box(w,alloy,1.97*s,.31+j*.2,-1.258,.54,.028,.032);
    }
    const a=group(w,s*2.1,1.14,-1.9);
    cyl(a,black,0,.14,0,.27,.27);
    const chain=[[0,.25,0],[.44*s,1.27,0],[-.44*s,1.77,.16],[-1.11*s,1.31,.4]];
    for(let j=0;j<3;j++){
      link(a,amber,chain[j],chain[j+1],.244,.31);
      const [x,y,z]=chain[j];
      cyl(a,black,x,y,z,.226,.389,q);
      cyl(a,alloy,x,y,z+.21,.122,.069,q);
    }
    for(const d of sides)link(a,iron,[-1.11*s,1.31,.4],[-1.37*s,1.27+d*.112,.45],.055);
    box(w,amberStrip,s*2.68,1.96,-1,.052,2.58,.067);
    panel(w,m.glow(0xff8226,.52),s*2.38,1.87,-.57,3.7,4.9);
  }
  // A suspended spare chassis with its power loom disconnected.
  for(let j=0;j<4;j++)cyl(w,black,.066*j,2.36,-1.53,.031,2.66);
  for(const s of sides){
    box(w,alloy,s*.227,2.26,-1.45,.46,.23,.33,.041,0,0,s*.32);
    cyl(w,iron,s*.478,2.21,-1.4,.158,.17,q);
    for(let j=0;j<3;j++)box(w,alloy,s*.179,2.067-j*.159,-1.334,.32,.072,.134,.016,0,0,.19*s);
    link(w,iron,[s*.49,2.14,-1.52],[s*.55,1.58,-1.39],.083);
    link(w,alloy,[s*.55,1.58,-1.39],[s*.43,1.14,-1.25],.065);
  }
  box(w,black,0,.354,-1.46,1.87,.69,1.27);
  panel(w,m.stripe,0,.61,-.819,1.74,.093);
}

function control(w,m){
  // Glazed operations cabin overlooking the catwalk.
  box(w,iron,0,6.84,.49,9.12,3.37,2.53);
  const screen=unlit(0x78bfc1,{map:paint(256,128,c=>{
    c.fillStyle='#15394b';c.fillRect(0,0,256,128);
    c.fillStyle='#c2fbf9';c.fillRect(17,11,101,6);
    for(let i=0;i<44;i++)c.fillRect(17+i*5,94-rng()*37,3,7+rng()*24);
    for(let j=0;j<4;j++)c.fillRect(17,24+j*6,211*rng(),2);
  })});
  // Three different feeds on the workstations. The large centre panel
  // is a service plan with the same four landmarks as the arena.
  const plan=unlit(0xffffff,{map:paint(256,224,c=>{
    c.fillStyle='#0a1a21';c.fillRect(0,0,256,224);
    c.strokeStyle='#255258';c.lineWidth=1;
    for(let i=0;i<17;i++){
      c.beginPath();c.moveTo(i*16,0);c.lineTo(i*16,224);c.moveTo(0,i*16);c.lineTo(256,i*16);c.stroke();
    }
    c.strokeStyle='#9ac5ca';c.lineWidth=3;c.strokeRect(46,27,164,164);
    c.fillStyle='#467982';
    for(const x of [57,118,180])for(const y of [44,110,146])c.fillRect(x,y,16,31);
    c.fillStyle='#ffbcc1';c.font='bold 18px monospace';c.textAlign='center';
    for(const [letter,x,y] of [['C',128,20],['D',25,115],['A',128,214],['B',231,115]])c.fillText(letter,x,y);
    c.strokeStyle='#ffab44';c.beginPath();c.arc(104,95,24,0,Math.PI*2);c.stroke();
    c.fillStyle='#ffba61';c.fillRect(101,92,6,6);
  })});
  const alarms=unlit(0xffffff,{map:paint(256,128,c=>{
    c.fillStyle='#101b23';c.fillRect(0,0,256,128);
    c.fillStyle='#f4a044';c.fillRect(8,7,9,13);
    c.font='bold 14px monospace';c.fillText('S12    //    03:17',24,19);
    for(let i=0;i<5;i++){
      c.fillStyle=i===1?'#de6a34':'#487788';
      c.fillRect(10,30+i*18,16,9);c.fillRect(30,30+i*18,58+rng()*137,9);
    }
    c.strokeStyle='#aecacc';c.lineWidth=1;
    for(let j=0;j<8;j++){
      c.beginPath();c.moveTo(203,32);c.lineTo(198+rng()*31,21+rng()*42);
      c.lineTo(133+rng()*157,-64+rng()*164);c.stroke();
    }
  })});
  const blue=unlit(0x285062);
  for(let i=-3;i<=3;i++){
    box(w,blue,i*1.237,6.97,1.768,1.144,1.86,.02);
    box(w,work,i*1.237,7.66,1.79,1.093,.046,.09);
    box(w,black,i*1.237,6.29,1.803,.865,.475,.031);
    if(i!==-2&&i!==1)panel(w,i===2?alarms:screen,i*1.237,6.29,1.822,.801,.428);
    box(w,iron,i*1.237,6.27,1.84,.989,.047,.119);
    if(i%2===0)box(w,iron,i*1.237,7.383,1.809,1.144,.116,.048);
    box(w,iron,i*1.237+.53,6.98,1.815,.052,1.86,.088);
  }
  box(w,amber,0,5.441,1.864,9.23,.155,.21);
  box(w,iron,0,8.35,1.793,9.49,.31,.66);
  panel(w,sign('ANTHROPIC','#cde9e9','',101),0,5.73,1.92,4.677,1.03);
  for(let i=-2;i<=2;i++){
    box(w,black,i*1.019,1.64,-2.36,.939,.61,.104);
    if(i!==1)panel(w,i===-1?alarms:screen,i*1.019,1.64,-2.3,.86,.54);
    box(w,i===1?amberStrip:cyan,i*1.019+.35,1.354,-2.298,.064,.012,.014);
    box(w,black,i*1.019,1.013,-2.067,.498,.054,.226,.018);
    box(w,iron,i*1.019,1.167,-2.35,.053,.5,.092);
    box(w,cyan,i*1.019,.72,-1.81,.599,.029,.035);
  }
  box(w,iron,0,.46,-2.35,5.44,.915,1.053);
  box(w,alloy,0,.94,-2.35,5.6,.107,1.21);
  for(let i=0;i<3;i++){
    const x=1.65*(i-1);
    box(w,black,x,2.48,-4.112,1.62,1.464,.093);
    panel(w,[alarms,plan,screen][i],x,2.48,-4.058,1.52,1.314);
    box(w,black,(i-1)*1.27,.667,-1.24,.64,.842,.132,.055,.17);
  }
}
function storage(w,m){
  for(const x of [-2.035,0,2.035]){
    for(const s of sides)box(w,amber,x+s*.916,1.8,-1.21,.087,3.6,.129);
    for(let j=0;j<3;j++){
      box(w,alloy,x,j*1.14+.15,-1.93,2.01,.108,1.69);
      box(w,amber,x,j*1.14+.168,-1.09,1.91,.094,.053);
      if(j===2&&!x)continue;
      for(const s of sides){
        const t=group(w,x+.416*s,j*1.14+.21,-1.94);
        box(t,j===2?0x65727b:0x455362,0,.46,0,.76,.898,1.39,.039);
        box(t,black,0,.464,.705,.57,.694,.017);
        for(let i=0;i<4;i++)box(t,alloy,0,.226+i*.138,.724,.512,.041,.046);
        box(t,rng()>.3?cyan:amberStrip,-.15,.742,.728,.147,.026,.032);
        box(t,alloy,.144,.737,.728,.11,.053,.032);
        if(rng()<.37){
          for(let k=0;k<2;k++)link(t,black,[.22-.21*k,.78,.738],[.041-.21*k,.293,.893],.016);
          link(t,black,[.041,.293,.893],[-.17,.293,.893],.016);
        }
      }
    }
  }
  panel(w,m.stripe,0,2.23,-1.03,1.85,.16);
  // A pair of exposed cells in the open charging bay.
  for(const s of sides){
    const t=group(w,.34*s,2.497,-1.68);
    cyl(t,black,0,.458,0,.238,.864,0,0,0,18);
    for(const y of [.11,.758])cyl(t,alloy,0,y,0,.257,.105,0,0,0,18);
    cyl(t,s<0?cyan:amberStrip,0,.653,0,.24,.055,0,0,0,18);
    for(let j=0;j<3;j++)box(t,alloy,j*.08-.08,.37,.229,.035,.23,.025);
  }
}
export function district(w,m,side){
  bayShell(w,m,side);
  [loading,workshop,control,storage][side](w,m);
}

// Time is the game's clock, so rain, relays and loose objects freeze on pause.
export function atmosphere(scene,building){
  const glazing=unlit(0x709eaf,{transparent:true,opacity:.115,depthWrite:false,name:'glass'});
  const wire=group(scene),loose=[],scraps=[],bulbs=new T.MeshStandardMaterial({emissive:0xffdeb5,color:0x423e38});
  const prng=random(889);
  const rain=new Float32Array(400*6);
  for(let i=0;i<rain.length;i+=6){
    const x=prng()*9-4.5,y=prng()*7,z=-24-prng()*4.6;
    rain.set([x,y,z,x+.029,y+.219,z],i);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(rain,3));
  const drops=new T.LineSegments(geo,new T.ShaderMaterial({
    uniforms:{clock:{value:0}},transparent:true,depthWrite:false,
    vertexShader:`attribute float tip; uniform float clock;
    void main(){vec3 p=position;p.y-=7.*floor((p.y-tip-clock*6.4)/7.)+clock*6.4;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:'void main(){gl_FragColor=vec4(.49,.74,.98,.23);}'
  }));
  // Wrap both endpoints together or a streak would span the door on reset.
  const ends=new Float32Array(800);
  for(let i=1;i<800;i+=2)ends[i]=.219;
  geo.setAttribute('tip',new T.BufferAttribute(ends,1));
  scene.add(drops);
  for(let s=0;s<4;s++){
    const wall=group(building);wall.rotation.y=s*q;
    const glass=panel(wall,glazing,0,1.91,-CFG.half,5.94,3.81);
    glass.name='safety-glass';
    for(const sign of sides){
      const hanging=group(scene);
      hanging.position.set(6.7*sign,6.38,-19.58).applyQuaternion(wall.quaternion);
      hanging.rotation.order='YXZ';hanging.rotation.y=s*q;
      const length=sign<0?2.45:1.75;
      for(let j=0;j<6;j++)link(hanging,black,[.047*Math.sin(j),-j*length/6,0],
        [.047*Math.sin(j+1),-(j+1)*length/6,0],.024);
      cyl(hanging,alloy,0,-length,0,.064,.23);
      cyl(hanging,amber,0,-length+.068,0,.069,.061);
      bake(hanging);
      loose.push({hanging,length,sign,angle:0,speed:0});
    }
  }
  for(const x of [-12,12])cyl(wire,bulbs,x,9,-6.34,.54,.054,0,0,0,28);
  bake(wire);
  // Packing slips along the service lane, lifted by nearby impulses.
  const slip=new T.MeshStandardMaterial({color:0x9e9783,roughness:.92,side:T.DoubleSide});
  for(let i=0;i<12;i++){
    const x=(i%2?1:-1)*(19+prng()*1.42),z=prng()*35-17.5;
    const piece=panel(scene,slip,x,.013,z,.107+prng()*.12,.105,-q,0,prng()*6);
    scraps.push({piece,x,z,yaw:piece.rotation.z,dx:0,dz:0,dy:0});
  }
  let last=0;
  return {
    disturb(point,force=1){
      for(const s of scraps){
        const pos=s.piece.position,d=pos.distanceTo(point);
        if(d>2.65)continue;
        const impulse=(1-d/2.65)*force;
        s.dy=1.84*impulse;
        s.dx=(pos.x-point.x)*impulse;s.dz=(pos.z-point.z)*impulse;
      }
      for(const item of loose){
        const distance=item.hanging.position.distanceTo(point);
        if(distance<6.2)item.speed+=force*item.sign*(1-distance/6.2)*.74;
      }
    },
    update(time){
      const dt=T.MathUtils.clamp(time-last,0,.1);
      const cycle=time%9.7;
      bulbs.emissiveIntensity=cycle>8.85&&cycle<9.21?1.7+1.4*Math.cos(23*cycle):4.3;
      drops.material.uniforms.clock.value=time;
      for(const item of loose){
        if(time<last)item.speed=item.angle=0;
        item.speed-=dt*(item.angle*10/item.length+item.speed*1.55);
        item.angle+=item.speed*dt;
        item.hanging.rotation.z=.019*Math.sin(time*1.7+item.length)+item.angle;
      }
      for(const s of scraps){
        const p=s.piece.position;
        if(time<last){p.set(s.x,.013,s.z);s.dy=0;s.piece.rotation.set(-q,0,s.yaw)}
        if(p.y<=.013&&s.dy<=0)continue;
        s.dy-=8.8*dt;
        p.y=Math.max(.013,p.y+s.dy*dt);
        p.x=Math.sign(s.x)*T.MathUtils.clamp(Math.abs(p.x+dt*s.dx),18.86,20.56);
        p.z=T.MathUtils.clamp(p.z+dt*s.dz,-20.4,20.4);
        s.piece.rotation.x=-q+Math.sin((p.y-.013)*6)*.66;
        s.piece.rotation.z+=dt*s.dy*3.1;
      }
      last=time;
    }
  };
}
