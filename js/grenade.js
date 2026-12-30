import * as T from 'three';
import {CFG,random} from './config.js';
import {group,box,cyl,panel,bake,unlit} from './mesh.js';
import {paint} from './materials.js';
import {finish,plate,slot} from './gun-mesh.js';
import {GrenadeSweep} from './ricochet.js';
import {ElectricBlast} from './blast.js';

const half=Math.PI/2,tau=2*Math.PI;
const ease=T.MathUtils.smoothstep;

// The etched markings and the ceramic isolators are part of the casing.
// The column behind them is a separate, slowly turning discharge.
function chamber(parent){
  const cell=group(parent),rnd=random(477);
  const texture=paint(1024,160,(c,w,h)=>{
    const fill=c.createLinearGradient(0,0,0,h);
    for(const [f,color] of [[0,'#021025'],[.08,'#327fc2'],[.19,'#003572'],
      [.5,'#030d25'],[.81,'#003572'],[.92,'#327fc2'],[1,'#021025']])fill.addColorStop(f,color);
    c.fillStyle=fill;c.fillRect(0,0,w,h);
    for(let i=0;i<640;i++){
      c.fillStyle=i%4?'#5ea2ff36':'#91ebffaa';
      c.fillRect(rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*3);
    }
    for(let i=0;i<9;i++){
      const origin=57+i*w/9;
      let x=origin,y=0;
      c.beginPath();c.moveTo(x,y);
      for(let j=1;j<=16;j++){
        x+=(rnd()-.5)*35+(origin-x)*.24;y=j*10;
        c.lineTo(x,y);
        if(j===6||j===11){
          const sign=rnd()<.5?1:-1;
          c.lineTo(x+20*sign,y+4);c.lineTo(x+16*sign,y+9);
          c.lineTo(x+30*sign,y+19);c.moveTo(x,y);
        }
      }
      for(const [size,color] of [[34,'#0e71ff30'],[16,'#1197ff77'],[8,'#34d9ffab'],[3.5,'#d7ffff']]){
        c.lineWidth=size;c.strokeStyle=color;c.lineJoin='round';c.stroke();
      }
    }
  });
  const charge=unlit(0xffffff,{map:texture,toneMapped:false});
  cyl(cell,charge,0,.048,0,.070,.095,0,0,0,48);
  const glass=new T.MeshStandardMaterial({color:0x26abde,roughness:.13,metalness:.34,
    transparent:true,opacity:.18,depthWrite:false});
  cyl(cell,glass,0,.048,0,.075,.096,0,0,0,48);
  const light=unlit(0x80eaff,{toneMapped:false});
  for(const y of [.01,.085,.118])cyl(cell,light,0,y,0,y>.1?.093:.08,.003,0,0,0,40);
  for(let i=0;i<4;i++)box(cell,light,.051,.031+i*.011,.088,.012,.005,.002,0,0,tau/12);
  bake(cell);
  for(const part of cell.children){
    part.castShadow=part.receiveShadow=false;
    if(part.material===charge)part.name='electrolyte';
  }
}

function casing(root,m){
  const coat=(color,roughness,metalness=.78)=>{
    const mat=m.frame.clone();
    mat.envMap=null;mat.color.setHex(color);
    mat.normalScale.set(.38,.38);
    mat.roughness=roughness;mat.metalness=metalness;
    return mat;
  };
  const oxide=coat(0x393e43,1.52),steel=coat(0x737e87,1.29),
    lip=coat(0xb2b7b9,1.14,.91),rubber=coat(0x181d22,1.96,.28),
    yellow=coat(0xffa51e,1.48,.31),copper=coat(0xd28141,1.19,.84);
  const band=(mat,y,r,h,n=32)=>cyl(root,mat,0,y,0,r,h,0,0,0,n);
  const face=(mat,y,profile,n=40)=>{
    const geo=new T.LatheGeometry(profile.map(([r,d])=>new T.Vector2(r,d)),n);
    const shell=new T.Mesh(geo,mat);
    shell.position.y=y;root.add(shell);
  };
  // Ribbed insulation below the palm, two machined shoulders around the reservoir.
  band(rubber,-.075,.082,.14);
  for(let i=0;i<6;i++)band(oxide,-.129+.017*i,.085,.01,16);
  band(steel,-.143,.085,.009,16);
  band(rubber,-.151,.079,.009,16);
  band(copper,-.156,.042,.003,20);
  face(steel,0,[[.076,-.049],[.09,-.036],[.09,-.008],[.082,.002],[.069,.002]],16);
  band(rubber,-.011,.092,.008);
  band(oxide,.001,.087,.01);
  for(const y of [.005,.091])band(copper,y,.082,.005);
  for(const y of [.016,.079])band(steel,y,.077,.004);
  for(const y of [.022,.073])band(oxide,y,.076,.003);
  band(rubber,.103,.096,.018,16);
  band(lip,.096,.096,.004,16);
  band(steel,.114,.094,.005,16);
  face(oxide,.12,[[.089,0],[.099,.003],[.099,.016],[.087,.026],[.052,.026]],16);
  band(yellow,.145,.081,.006,16);
  band(steel,.152,.064,.008);
  band(rubber,.157,.058,.005);
  for(let i=0;i<16;i++){
    const rib=group(root);
    rib.rotation.y=(i+.5)*tau/16;
    box(rib,steel,0,.13,.098,.024,.021,.009,.002);
    box(rib,oxide,0,.132,.102,.008,.014,.002);
    box(rib,rubber,0,.106,.094,.026,.008,.003);
    if(i%2===0)cyl(rib,lip,0,.147,.084,.004,.003,0,0,0,6);
  }
  // Armoured rails bridge the recessed windows. The chamfers catch side light.
  for(let i=0;i<6;i++){
    const rail=group(root);
    rail.rotation.y=(i+.5)*tau/6;
    plate(rail,oxide,[[.076,-.025],[.094,-.025],[.101,-.012],[.093,.025],
      [.093,.072],[.102,.097],[.102,.109],[.079,.109],[.076,.084]],.031,.002);
    box(rail,steel,0,.048,.094,.022,.066,.005,.002);
    for(const y of [.003,.091]){
      cyl(rail,rubber,0,y,.098,.009,.009,half,0,0,16);
      cyl(rail,lip,0,y,.103,.006,.003,half,0,0,12);
      cyl(rail,rubber,0,y,.105,.003,.001,half,0,0,6);
    }
    if(i!==0)for(let j=0;j<3;j++)box(rail,rubber,0,.035+j*.011,.097,.015,.006,.002,0,0,0,.21);
  }
  const gauge=group(root);
  gauge.rotation.y=tau/12;
  box(gauge,rubber,0,.048,.098,.019,.053,.005,.002);
  box(root,oxide,0,-.009,.09,.093,.058,.017,.007);
  box(root,rubber,0,-.007,.1,.082,.041,.005,.003);
  const stamp=paint(512,224,(c,w,h)=>{
    c.fillStyle='#ffb229';c.beginPath();c.moveTo(6,154);c.lineTo(86,12);c.lineTo(169,154);c.fill();
    c.fillStyle='#101317';c.beginPath();c.moveTo(89,52);c.lineTo(57,106);c.lineTo(84,106);
    c.lineTo(73,147);c.lineTo(116,86);c.lineTo(88,86);c.lineTo(110,52);c.fill();
    c.font='900 119px Arial';c.fillStyle='#f0eee3';c.fillText('ЭГ-4',194,143);
    c.fillStyle='#ffb229';c.fillRect(4,174,484,22);
    c.globalCompositeOperation='destination-out';
    const rnd=random(576);
    for(let i=0;i<600;i++)c.fillRect(rnd()*w,rnd()*h,rnd()*6,1+rnd()*3);
  });
  panel(root,new T.MeshStandardMaterial({map:stamp,transparent:true,depthWrite:false}),0,-.006,.103,.077,.035);
  // Raised safety bridge and the folded lever are one piece, with a real slot.
  const lever=group(root);lever.rotation.y=half;
  plate(lever,oxide,[[-.055,.159],[.057,.159],[.036,.189],[-.045,.189]],.069,.004);
  plate(lever,steel,[[-.047,.186],[.068,.186],[.11,.138],[.109,.021],[.128,.01],
    [.129,.144],[.08,.201],[-.047,.201]],.043,.002,0,[slot(.019,.193,.063,.008)]);
  plate(lever,yellow,[[.11,.067],[.11,.123],[.13,.123],[.13,.061]],.046,.001);
  for(let i=0;i<3;i++)box(root,rubber,.121,.078+.014*i,.024,.02,.005,.002,0,0,0,-.39);
  for(const x of [-.03,.024]){
    cyl(root,rubber,x,.177,.034,.014,.008,half,0,0,20);
    cyl(root,lip,x,.177,.04,.01,.006,half,0,0,16);
    cyl(root,oxide,x,.177,.044,.005,.003,half,0,0,6);
  }
  const loop=group(root,-.034,.177,.049);
  loop.rotation.set(-.31,.53,-.14);
  const wire=new T.Mesh(new T.TorusGeometry(.037,.0042,8,40),lip);
  wire.position.x=-.036;loop.add(wire);
  const tab=new T.Mesh(new T.TorusGeometry(.037,.007,8,24,Math.PI*.83),yellow);
  tab.position.x=-.036;tab.rotation.z=Math.PI*.585;loop.add(tab);
  finish(root);
  for(const mat of [steel,oxide,rubber,lip,yellow,copper])mat.color.setHex(0xffffff);
}

export function grenadeModel(m){
  const root=group(),body=group(root);
  root.userData.warehouseSteel=true;
  body.name='housing';
  casing(body,m);
  chamber(body);
  const spill=new T.Sprite(new T.SpriteMaterial({map:m.gradient,color:0x168cff,
    transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.37}));
  spill.position.set(-.006,.047,.096);spill.scale.set(.184,.135,1);
  body.add(spill);
  return root;
}

const holdAt=.1,swingAt=.11,releaseAt=.225,handOpen=.262,followThrough=.565;
const modelScale=.6,throwSpeed=17.6,drag=.13;
const spinAxis=new T.Vector3(-1,-.28,.39).normalize();

// Sample the same motion for the glove and the launch, even between renders.
function throwPose(t,player,aspect,ready,low,position,rotation){
  const load=ease(t,0,.129),reach=ease(t,swingAt,.267);
  const lift=ease(t,.01,.208),roll=ease(t,.14,.302),drop=ease(t,.275,followThrough);
  const rest=1-load,side=Math.min(1,aspect*.63);
  const bob=Math.sin(player.stride*2)*player.moving*.003;
  // Extend through release. Only the empty hand breaks down at the wrist.
  position.set((Math.min(.34,aspect*.245)-player.lagX*.4)*rest+side*(.431*load-.32*reach+.21*drop),
    -.197+(bob+player.lagY*.4-.04*ready)*rest+.153*lift-.141*ease(t,releaseAt,.326)-.63*drop-.54*low,
    -.862+.132*load-.637*reach+.405*drop);
  rotation.set(.12+player.lagY*rest+.54*load-1.42*roll-.24*drop,
    -.25+player.lagX*rest+.24*load-.78*roll+.43*drop,
    .28+.13*ready*rest-.51*load+.84*roll-.56*drop+.37*low,'ZYX');
}

// One capsule per player. The projectile shares the held model's geometry.
export class WaterGrenade{
  constructor(scene,model,materials){
    this.housing=model.getObjectByName('housing');
    this.charge=model.getObjectByName('electrolyte');
    this.shell=group(scene);
    this.capsule=model.clone();
    this.capsule.visible=true;
    this.capsule.scale.setScalar(modelScale);
    this.flyingCharge=this.capsule.getObjectByName('electrolyte');
    const halo=this.halo=new T.Sprite(new T.SpriteMaterial({map:materials.gradient,color:0x27aaff,
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.85}));
    halo.material.color.multiplyScalar(3);
    halo.scale.setScalar(.62);
    this.capsule.add(halo);
    this.shell.add(this.capsule);
    this.velocity=new T.Vector3();
    this.direction=new T.Vector3();
    this.contact=new GrenadeSweep();
    this.displacement=new T.Vector3();
    this.angular=new T.Vector3();
    this.axis=new T.Vector3();
    this.spin=new T.Quaternion();
    this.blast=new ElectricBlast(scene,this);
    this.reset();
  }
  reset(){
    this.blast.reset();
    this.velocity.set(0,0,0);
    this.angular.set(0,0,0);
    this.settled=false;this.quiet=0;
    this.windup=0;this.time=Infinity;
    this.flying=this.shell.visible=false;
    this.housing.visible=true;
  }
  get throwing(){return this.time<handOpen}
  start(g){
    if(!this.windup)g.sound.play('uncap',0,.32);
    this.time=this.windup;
    this.windup=0;
  }
  // The hand follows through independently of the projectile, even at point blank.
  pose(w,player,aspect){
    const returning=this.time>followThrough;
    if(returning&&w.cool>.27)return false;
    const t=returning?this.windup:this.time;
    this.housing.visible=returning||t<releaseAt;
    w.grip.throwing.children[0].morphTargetInfluences[0]=ease(t,.192,handOpen)*(1-.67*ease(t,.32,followThrough));
    throwPose(t,player,aspect,w.ready,returning?ease(w.cool,0,.27):0,w.model.position,w.model.rotation);
    return true;
  }
  launch(g){
    const {camera}=g.view,{player,weapon}=g;
    const offset=this.displacement,v=this.velocity;
    throwPose(releaseAt,player,camera.aspect,0,0,offset,this.capsule.rotation);
    // The hand and the warehouse use different fields of view. Match their
    // projected positions at release, then stay entirely in world space.
    offset.z*=camera.projectionMatrix.elements[5]/weapon.camera.projectionMatrix.elements[5];
    offset.multiplyScalar(modelScale).applyQuaternion(camera.quaternion);
    this.flyingCharge.rotation.y=this.charge.rotation.y;
    this.shell.position.copy(camera.position);
    this.capsule.quaternion.premultiply(camera.quaternion);
    this.angular.copy(spinAxis).applyQuaternion(camera.quaternion).multiplyScalar(12.6);
    this.settled=false;this.quiet=0;
    this.halo.material.opacity=.035;
    this.housing.visible=false;
    this.flying=this.shell.visible=true;

    // Zero the arc at a fixed distance, without tracking a target. Carry
    // more of a running start forward than sideways across the sight line.
    camera.getWorldDirection(v);
    const run=player.velocity.dot(v);
    v.multiplyScalar(7.5).sub(offset);
    const travel=v.length()/throwSpeed;
    const duration=-Math.log1p(-drag*travel)/drag;
    v.divideScalar(travel);
    v.y+=CFG.gravity*(duration-travel)/(drag*travel);
    // Keep launch energy consistent when aiming high or low. The horizontal
    // shot retains its original zero and the wrist imparts some run/jump speed.
    v.setLength(Math.hypot(throwSpeed,.5*CFG.gravity*duration)+.28*run);
    v.addScaledVector(player.velocity,.32);
    v.y+=player.vy*.5;
    // A close wall may lie between the eyes and the outstretched hand.
    this.direction.copy(v).normalize();
    if(this.contact.cast(g,this.shell.position,offset,0)){
      this.shell.position.addScaledVector(offset,this.contact.fraction);
      this.bounce(g);
    }else this.shell.position.add(offset);
  }
  tick(dt,g){
    if(!this.flying)this.blast.tick(dt,g);
    if(g.weapon.spec.grenade)this.charge.rotation.y=.57*g.time+.091*Math.sin(g.time*3.2);
    if(this.time>followThrough&&!this.flying){
      // Stop just before the forward swing. No projectile or fuse exists yet.
      const w=g.weapon;
      if(w.spec.grenade&&w.ammo&&!w.drawTime&&g.player.firing&&g.player.hp>0){
        if(!this.windup)g.sound.play('uncap',0,.32);
        this.windup=Math.min(holdAt,this.windup+dt);
      }else if(!g.player.trigger)this.windup=Math.max(0,this.windup-dt);
      return;
    }
    const before=this.time;
    this.time+=dt;
    if(before<releaseAt){
      if(g.player.hp<=0)return this.reset();
      if(before<swingAt&&this.time>=swingAt)g.sound.play('swing');
      if(this.time+1e-9<releaseAt)return;
      this.time=Math.max(releaseAt,this.time);
      this.launch(g);
      dt=this.time-releaseAt;
      if(dt<1e-9)return;
    }
    if(!this.flying)return;
    if(!this.blast.remaining)this.halo.material.opacity=.035+.69*ease(this.time-releaseAt,0,.13);
    // Resolve the unused portion of a step after contact. Even a close
    // corner may involve several different surfaces in one frame.
    while(dt>1e-9&&this.flying){
      const step=Math.min(dt,CFG.step,this.blast.remaining||Infinity);
      this.advance(step,g);
      dt-=step;
    }
  }
  advance(dt,g){
    const p=this.shell.position,v=this.velocity,d=this.displacement;
    for(let i=0;i<5&&dt>1e-9&&!this.settled;i++){
      const travel=-Math.expm1(-drag*dt)/drag;
      d.copy(v).multiplyScalar(travel);
      d.y-=CFG.gravity*(dt-travel)/drag;
      const hit=this.contact.cast(g,p,d,dt);
      const elapsed=dt*this.contact.fraction;
      p.addScaledVector(d,this.contact.fraction);
      const integral=hit?-Math.expm1(-drag*elapsed)/drag:travel;
      v.multiplyScalar(1-drag*integral);
      v.y-=CFG.gravity*integral;
      if(v.lengthSq()>1e-8)this.direction.copy(v).normalize();
      const speed=this.angular.length();
      if(speed>1e-6){
        this.axis.copy(this.angular).divideScalar(speed);
        this.capsule.quaternion.premultiply(this.spin.setFromAxisAngle(this.axis,speed*elapsed));
      }
      this.quiet-=elapsed;
      if(this.blast.remaining)this.blast.tick(elapsed,g);
      if(!hit||!this.flying)return;
      dt-=elapsed;
      this.bounce(g);
    }
    // A settled grenade or one wedged in a tight corner still discharges.
    if(dt>0)this.blast.tick(dt,g);
  }
  bounce(g){
    const {normal:n,surface,surfaceVelocity,depth}=this.contact;
    const v=this.velocity;
    this.shell.position.addScaledVector(n,depth+.0005);
    this.blast.arm();
    // Work in the moving robot's frame. Only the normal component reverses.
    v.sub(surfaceVelocity);
    const impact=Math.max(0,-v.dot(n));
    v.addScaledVector(n,impact);
    const soft=impact<.78&&n.y>.95;
    v.multiplyScalar(soft?.91:surface.slide);
    this.angular.multiplyScalar(.52).addScaledVector(this.axis.crossVectors(n,v),2.2).clampLength(0,24);
    if(!soft)v.addScaledVector(n,impact*surface.bounce);
    v.add(surfaceVelocity);
    if(soft&&v.lengthSq()<.12){
      this.settled=true;
      v.set(0,0,0);this.angular.set(0,0,0);
    }
    if(impact>.9&&this.quiet<=0){
      const delta=this.axis.subVectors(this.shell.position,g.view.camera.position);
      const distance=delta.length();
      const pan=(delta.x*Math.cos(g.player.yaw)-delta.z*Math.sin(g.player.yaw))/Math.max(1,distance);
      const gain=Math.min(.68,.16+.04*impact)/(1+.055*distance);
      g.sound.play(surface.sound,pan,gain);
      this.quiet=.05;
    }
  }
}
