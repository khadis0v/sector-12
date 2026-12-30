import * as T from 'three';
import {group,box,cyl,panel,bake} from './mesh.js';
import {paint} from './materials.js';
import {turn} from './gun-mesh.js';

export const q=Math.PI/2;

// Use the same warehouse reflection and wear maps as the carbine. finish()
// bakes the tints into vertices before the materials are shared across joints.
export function finishes(m){
  const coat=(tint,roughness,metalness=.88)=>{
    const mat=m.frame.clone();
    mat.envMap=null;mat.color.setHex(tint);
    mat.normalScale.set(.33,.33);
    mat.roughness=roughness;mat.metalness=metalness;
    return mat;
  };
  return {
    shell:coat(0x887f68,1.52,.62),steel:coat(0x535960,1.09),
    edge:coat(0xa6a7a4,.97),blue:coat(0x323d49,1.25,.84),
    grip:coat(0x303334,1.89,.16),recess:coat(0x10151a,1.8,.22),
    brass:coat(0xd39b50,.9,.83),red:coat(0xa52617,1.6,.15)
  };
}

export function assembled(root,c){
  for(const mat of Object.values(c))mat.color.setHex(0xffffff);
  root.userData.warehouseSteel=true;
  return root;
}

export function stamp(g,title,serial,x,y,z,width){
  const map=paint(512,100,ctx=>{
    ctx.fillStyle='#ded9ca';ctx.font='bold 54px monospace';ctx.fillText(title,5,45);
    ctx.font='25px monospace';ctx.fillText(serial,7,85);
    for(let i=0;i<34;i++)ctx.fillRect(364+4*i,15,i%3?1:3,44);
  });
  const mat=new T.MeshStandardMaterial({map,transparent:true,opacity:.8,depthWrite:false,roughness:.65});
  panel(g,mat,x,y,z,width,width*.195,0,-q);
}

// Both types are modelled along Z, with an open mouth and recessed primer.
export function cartridge(g,c,shell){
  if(shell){
    turn(g,c.red,0,[[-.064,.024],[-.064,.029],[.052,.029],[.053,.026]],20);
    cyl(g,c.recess,0,0,-.058,.026,.002,q,0,0,20);
    for(const z of [-.059,-.054,-.049,.037])cyl(g,c.red,0,0,z,.0298,.002,q,0,0,20);
    cyl(g,c.brass,0,0,.052,.03,.032,q,0,0,20);
    cyl(g,c.brass,0,0,.07,.033,.005,q,0,0,24);
    cyl(g,c.steel,0,0,.073,.012,.002,q,0,0,16);
    cyl(g,c.edge,0,0,.074,.009,.002,q,0,0,16);
  }else{
    turn(g,c.brass,0,[[-.092,.009],[-.092,.012],[-.073,.012],[-.062,.018],
      [.069,.02],[.071,.016],[.076,.016],[.076,.02],[.082,.02],[.082,0]],20);
    cyl(g,c.recess,0,0,-.087,.01,.002,q);
    cyl(g,c.edge,0,0,.083,.008,.002,q);
  }
}

export function caseGeometry(shell){
  const spent=group();
  const c={red:0xb52719,steel:0x705238,edge:0xa49168,brass:0xe2af56,recess:0x241815};
  // turn() needs a material, so bake its colour alongside the cap pieces.
  for(const [key,color] of Object.entries(c))c[key]=new T.MeshStandardMaterial({color});
  cartridge(spent,c,shell);
  const material=c.steel;
  for(const part of spent.children){
    part.userData.tint=part.material.color.getHex();
    part.material=material;
  }
  const geometry=bake(spent).children[0].geometry.rotateX(q);
  for(const mat of Object.values(c))mat.dispose();
  return geometry;
}

export function rail(g,c,y,end,count){
  const length=count*.027,mid=end-length/2;
  box(g,c.blue,0,y,mid,.074,.011,length,.002);
  for(let i=0;i<count;i++)box(g,c.steel,0,y+.01,end-.014-i*.027,.082,.014,.017,.002);
}
