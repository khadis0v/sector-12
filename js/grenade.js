import {ElectricBlast} from './blast.js';
import * as T from 'three';
import {CFG} from './config.js';
import {group,box,cyl,link,bake,unlit} from './mesh.js';
import {paint} from './materials.js';
import {trace} from './physics.js';

export function grenadeModel(m){
  const body=group();
  const ice=unlit(0x86faff),amber=unlit(0xffcf48);
  const glass=new T.MeshStandardMaterial({color:0x9feaff,roughness:.08,transparent:true,opacity:.22,depthWrite:false});
  const depth=paint(64,128,(c,w,h)=>{
    const fill=c.createLinearGradient(0,0,0,h);
    fill.addColorStop(0,'#83ffff');fill.addColorStop(.21,'#00b3eb');
    fill.addColorStop(.7,'#004681');fill.addColorStop(1,'#00949e');
    c.fillStyle=fill;c.fillRect(0,0,w,h);
  });
  const water=new T.MeshStandardMaterial({map:depth,emissiveMap:depth,emissive:0x77bbff,roughness:.16,metalness:.26});
  const band=(mat,y,r,h)=>cyl(body,mat,0,y,0,r,h,0,0,0,32);
  band(glass,0,.087,.2);
  band(water,-.015,.082,.166);
  band(ice,.068,.082,.003);
  band(m.silver,.082,.025,.038);
  for(let i=0;i<24;i++){
    const bubble=new T.Mesh(new T.SphereGeometry(.0015+.003*(i%4)/3,8,6),ice);
    bubble.position.set(.082*Math.sin(i*2.4),.06-.136*((i*7)%24)/24,.082*Math.cos(i*2.4));
    body.add(bubble);
  }
  for(const s of [-1,1]){
    band(m.graphite,s*.109,.099,.044);
    band(m.silver,s*.089,.096,.008);
    band(ice,s*.103,.1,.005);
    band(m.black,s*.135,.088,.012);
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8;
      box(body,m.black,Math.sin(a)*.098,s*.12,Math.cos(a)*.098,.023,.018,.009,.002,0,a);
    }
    for(const z of [-1,1]){
      box(body,m.graphite,s*.076,0,z*.045,.02,.2,.018,.005,0,s*z*.9);
    }
  }
  band(ice,-.142,.067,.006);
  band(m.graphite,-.146,.054,.005);
  band(ice,-.149,.018,.004);
  // Front shield with a lightning symbol.
  cyl(body,m.silver,0,0,.083,.045,.013,Math.PI/2,0,0,8);
  cyl(body,m.graphite,0,0,.091,.04,.008,Math.PI/2,0,0,8);
  const bolt=new T.Shape();
  bolt.moveTo(.002,.029);bolt.lineTo(-.017,-.004);bolt.lineTo(-.002,-.004);
  bolt.lineTo(-.008,-.031);bolt.lineTo(.018,.006);bolt.lineTo(.004,.006);
  bolt.lineTo(.017,.029);bolt.closePath();
  const icon=new T.Mesh(new T.ShapeGeometry(bolt),amber);
  icon.position.z=.096;body.add(icon);
  band(m.silver,.148,.056,.02);
  band(m.gold,.157,.058,.007);
  box(body,m.graphite,0,.177,0,.084,.047,.061,.008);
  box(body,m.silver,.026,.203,0,.138,.014,.049,.004);
  link(body,m.silver,[.087,.201,0],[.116,.143,0],.014,.049);
  box(body,m.silver,.114,.046,0,.014,.204,.049,.004,0,0,-.045);
  cyl(body,m.gold,-.025,.18,.034,.012,.02,Math.PI/2);
  const pin=new T.Mesh(new T.TorusGeometry(.04,.005,8,32),m.bronze);
  pin.position.set(-.061,.193,.046);body.add(pin);
  return bake(body);
}

// One capsule per player. The projectile shares the held model's geometry.
export class WaterGrenade{
  constructor(scene,model,materials){
    this.shell=group(scene);
    this.capsule=model.clone();
    this.capsule.visible=true;
    this.capsule.scale.setScalar(.68);
    const halo=this.halo=new T.Sprite(materials.glow(0x20ddff,.72));
    halo.scale.setScalar(.83);
    this.capsule.add(halo);
    this.shell.add(this.capsule);
    this.velocity=new T.Vector3();
    this.direction=new T.Vector3();
    this.blast=new ElectricBlast(scene,this);
    this.reset();
  }
  reset(){this.blast.reset();this.flying=this.shell.visible=false}
  launch(g){
    const {camera}=g.view;
    this.flying=true;this.age=0;this.halo.material.opacity=.72;
    this.shell.position.copy(camera.position);
    this.shell.position.y-=.1;
    this.shell.quaternion.copy(camera.quaternion);
    this.capsule.rotation.set(.12,-.25,.28);
    camera.getWorldDirection(this.velocity).multiplyScalar(23);
    this.velocity.y+=3.1;
    g.sound.play('swing');
  }
  tick(dt,g){
    this.blast.tick(dt,g);
    if(!this.flying)return;
    const p=this.shell.position,d=this.direction.copy(this.velocity);
    d.y-=CFG.gravity*dt*.5;
    this.velocity.y-=CFG.gravity*dt;
    const step=d.length()*dt;
    d.normalize();
    // Test the whole swept segment, up to the first solid surface even for wood.
    const wall=trace(g.view.obstacles,p,d,null,.057);
    const hit=g.enemies.closest(p,d,Math.min(wall,step));
    p.addScaledVector(d,hit?.dist??Math.min(step,wall));
    this.age+=dt;
    this.shell.visible=this.age>=.025;
    // Bring the visible capsule in from the throwing hand without shifting the aim.
    const release=1-T.MathUtils.smoothstep(this.age,.025,.115);
    this.capsule.position.set(.32*release,-.16*release,0);
    this.capsule.rotateX(-10*dt);
    this.capsule.rotateZ(5*dt);
    if(!hit&&wall>step)return;
    this.flying=false;
    this.capsule.position.set(0,0,0);
    this.blast.impact(g,hit?.bot);
  }
}
