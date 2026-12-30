import * as T from 'three';
import {coatedLens} from './gun-mesh.js';
import {group,box,cyl,panel,bake} from './mesh.js';
import {paint} from './materials.js';
import {plate,slot,turn,finish,driver} from './gun-mesh.js';

const q=Math.PI/2;
const sides=[-1,1];
const templates=new WeakMap();

// One soft, asymmetric flash per renderer. Rotate the pattern per shot.
export function carbineFlash(){
  const map=paint(192,192,ctx=>{
    ctx.globalCompositeOperation='lighter';
    const glow=(x,y,r,colour)=>{
      const gradient=ctx.createRadialGradient(x,y,0,x,y,r);
      gradient.addColorStop(0,colour);gradient.addColorStop(1,'#ff760000');
      ctx.fillStyle=gradient;ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    glow(96,96,94,'#ff852458');
    for(const [angle,length] of [[.28,66],[2.43,51],[3.57,35],[5.01,58]]){
      for(let j=0;j<20;j++){
        const t=j/20,r=length*t,a=angle+.072*Math.sin(j*1.3);
        glow(96+Math.cos(a)*r,96+Math.sin(a)*r,16-12*t,'#ff882433');
      }
    }
    glow(96,96,32,'#ffdb7cdc');glow(96,96,19,'#fffadaff');
  });
  return new T.SpriteMaterial({map,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false});
}

function coatings(m){
  // The receiver, optic and polymer reuse the game's existing surface maps.
  const metal=(color,roughness,metalness=.88)=>{
    const mat=m.frame.clone();
    mat.envMap=null;mat.color.setHex(color);
    mat.normalScale.set(.62,.62);
    mat.roughness=roughness*(metalness>.7?.92:1);mat.metalness=metalness;
    return mat;
  };
  return {
    shell:metal(0x9d8b72,1.48,.65),edge:metal(0x716757,1.35,.76),
    steel:metal(0x575958,1.23),machined:metal(0x939594,1.04),
    oxide:metal(0x343839,1.51,.77),grip:metal(0x363738,2.1,.12),
    recess:metal(0x121517,1.86,.34),
    glass:new T.MeshStandardMaterial({color:0x354854,metalness:.94,roughness:.145,
      vertexColors:true,envMapIntensity:.71,emissive:0x060811})
  };
}

function engraving(){
  const map=paint(768,128,c=>{
    c.fillStyle='#e3ded2';c.font='bold 54px monospace';c.fillText('S12',10,62);
    c.font='bold 38px monospace';c.fillText('AR-12C',148,59);
    c.font='29px monospace';c.fillText('C  021483',12,105);
    c.fillStyle='#b9b5a9';
    for(let i=0;i<42;i++)c.fillRect(216+3*i,78,i%5?1:3,27);
    c.beginPath();c.arc(543,50,12,0,Math.PI*2);c.lineWidth=5;c.strokeStyle='#e3ded2';c.stroke();
    c.fillStyle='#dd4c35';
    for(const x of [613,695,710,725])c.fillRect(x,32,8,31);
  });
  return new T.MeshStandardMaterial({map,transparent:true,depthWrite:false,roughness:.74});
}

function receiver(g,c,detail){
  const {shell,edge,steel,oxide,grip,recess}=c;
  const bevel=detail?.003:0;
  plate(g,shell,[[-.374,.022],[-.374,.116],[-.353,.13],[.154,.13],[.194,.101],
    [.194,.024],[.17,.003],[-.326,.003]],.119,bevel);
  plate(g,edge,[[-.351,.007],[.166,.007],[.153,-.044],[.108,-.056],[.012,-.056],
    [-.013,-.039],[-.146,-.039],[-.166,-.095],[-.346,-.074]],.111,bevel);
  plate(g,grip,[[-.018,-.042],[.1,-.04],[.088,-.079],[.147,-.28],
    [.141,-.297],[.046,-.279],[-.008,-.099],[-.031,-.084]],.078,bevel*2);
  plate(g,oxide,[[-.175,-.06],[-.15,-.056],[-.133,-.112],[-.112,-.123],
    [-.03,-.123],[.003,-.095],[.012,-.116],[-.026,-.136],[-.145,-.132]],.031,bevel*.6);
  plate(g,steel,[[-.062,-.037],[-.044,-.035],[-.054,-.076],[-.077,-.098],[-.066,-.074]],.017,bevel*.5);

  // Sloping cheek rest, stock pivot, recessed adjustment slot and rubber pad.
  box(g,oxide,0,.056,.212,.126,.144,.044,bevel*2);
  cyl(g,steel,0,.055,.238,.048,.155,q);
  plate(g,grip,[[.253,.112],[.588,.103],[.649,.073],[.65,-.135],[.612,-.137],
    [.563,-.069],[.386,-.011],[.267,.001]],.114,bevel,0,
    [[[.421,.005],[.584,.005],[.594,-.054]]]);
  plate(g,oxide,[[.291,.106],[.329,.134],[.569,.132],[.598,.106],[.578,.066],[.333,.071]],.124,bevel);
  box(g,recess,0,-.021,.661,.119,.242,.043,bevel*2,-.067);
  if(!detail)return;
  cyl(g,steel,0,.057,.21,.022,.149,0,0,0,20);
  cyl(g,recess,0,.133,.21,.015,.006,0,0,0,16);
  cyl(g,steel,0,.137,.21,.011,.003,0,0,0,8);
  box(g,oxide,0,.116,.271,.112,.02,.036,.004);
  for(let i=0;i<6;i++)box(g,steel,0,.129,.259+i*.005,.074,.002,.002);
  box(g,recess,0,.003,-.075,.122,.006,.492);
  box(g,steel,0,.097,.171,.144,.039,.037,.005);
  box(g,oxide,0,.118,.185,.161,.018,.02,.004);
  for(const s of sides){
    const side=s*.062;
    plate(g,edge,[[-.35,.102],[.129,.102],[.159,.118],[-.348,.118]],.004,.001,side);
    plate(g,recess,slot(-.119,.07,.364,.038),.002,.001,s*.063);
    plate(g,oxide,slot(-.111,.073,.336,.021),.002,.001,s*.064);
    box(g,steel,s*.065,.078,-.127,.003,.003,.316);
    plate(g,shell,[[-.35,-.061],[-.162,-.081],[-.154,-.095],[-.349,-.075]],.009,.002,s*.058);
    for(const z of [-.336,-.299,-.181,.119,.158])driver(g,c,s*.063,.024,z,.009);
    driver(g,c,s*.063,.055,.212,.017);
    cyl(g,oxide,s*.059,-.017,.041,.018,.018,0,0,q,20);
    box(g,grip,s*.07,-.024,.065,.017,.017,.062,.003,.24);
    for(let i=0;i<8;i++)box(g,oxide,s*.045,-.134-i*.019,.052+i*.005,.004,.005,.069,0,-.22);
    plate(g,steel,[[.555,-.017],[.603,.006],[.63,-.003],[.636,-.094],[.614,-.102]],.004,.002,s*.06);
    driver(g,c,s*.065,-.03,.61,.013);
    driver(g,c,s*.064,.09,.364,.01);
    box(g,recess,s*.059,.042,.431,.004,.012,.233,.002);
    for(let i=0;i<5;i++)cyl(g,steel,s*.06,.018,.364+i*.034,.005,.002,0,0,q,8);
  }
  panel(g,engraving(),-.0596,-.021,-.147,.314,.039,0,-q);
}

function foreEnd(g,c,detail){
  const {oxide,recess,steel,shell,edge}=c,bevel=detail?.002:0;
  cyl(g,oxide,0,.07,-.828,.027,.503,q,0,0,16);
  box(g,recess,0,.065,-.617,.078,.11,.493,bevel);
  const holes=[];
  if(detail)for(let i=0;i<5;i++){
    const z=-.43-i*.091;
    holes.push(slot(z,.071,.071,.031),slot(z,.112,.053,.01));
  }
  plate(g,shell,[[-.875,.02],[-.854,.131],[-.382,.131],[-.377,.003],
    [-.432,-.011],[-.836,-.011]],.113,bevel,0,holes);
  box(g,steel,0,.134,-.342,.057,.014,1.012);
  box(g,oxide,0,.002,-.627,.072,.03,.403,bevel);
  box(g,edge,0,.062,-.377,.125,.139,.017,bevel);
  if(detail){
    for(let i=0;i<42;i++){
      const z=.154-i*.024;
      // The centre portion of the rail disappears under the mount.
      if(z>-.181&&z<.02)continue;
      box(g,oxide,0,.147,z,.074,.013,.014);
      box(g,steel,0,.154,z,.064,.003,.013);
    }
    for(const s of sides){
      const x=s*.059;
      box(g,edge,x,.033,-.623,.005,.009,.451);
      for(const z of [-.844,-.398,-.454])driver(g,c,s*.061,.015,z,.009);
      for(let i=0;i<7;i++)box(g,oxide,s*.046,.003,-.468-i*.039,.023,.023,.027,0,0,0,s*.68);
    }
    // Folded backup sights, viewed along the rail from behind the stock.
    for(const z of [-.805,.119]){
      box(g,oxide,0,.161,z,.093,.027,.08,.004);
      cyl(g,steel,0,.18,z-.019,.02,.092,0,0,q,16);
      for(const s of sides){
        box(g,oxide,s*.028,.185,z+.007,.018,.025,.071,.004);
        driver(g,c,s*.047,.18,z-.019,.012);
      }
      box(g,steel,0,.176,z+.029,.062,.012,.02,.002);
    }
    turn(g,steel,.07,[[-1.064,.026],[-1.053,.033],[-1.012,.033],[-1.01,.026],[-.938,.026],
      [-.93,.038],[-.902,.038],[-.895,.049],[-.859,.049]],24);
    for(let i=0;i<5;i++)cyl(g,recess,0,.07,-1.046+i*.007,.034,.003,q,0,0,24);
  }
  // Dark muzzle with an open, recessed crown. Flash position is shared with the game.
  turn(g,oxide,.07,[[-1.265,.017],[-1.272,.017],[-1.272,.037],[-1.262,.043],
    [-1.093,.043],[-1.084,.04],[-1.078,.04],[-1.076,.029]],detail?32:10);
  if(detail){
    cyl(g,recess,0,.07,-1.254,.02,.006,q);
    for(const z of [-1.255,-1.114,-1.104])cyl(g,steel,0,.07,z,.0436,.004,q,0,0,32);
    for(let i=0;i<12;i++){
      const a=i*Math.PI/6;
      box(g,recess,.042*Math.cos(a),.07+.042*Math.sin(a),-1.189,.002,.013,.085,0,0,0,a);
    }
  }
}

function optic(g,c,detail){
  const {steel,oxide,machined,grip,recess,glass}=c,y=.27;
  const n=detail?40:12;
  box(g,oxide,0,.163,-.079,.106,.028,.236,detail?.004:0);
  plate(g,steel,[[-.183,.175],[.02,.175],[.048,.234],[-.204,.232]],.086,detail?.003:0,0,
    [[[-.15,.184],[-.02,.184],[-.012,.202],[-.159,.202]]]);
  turn(g,oxide,y,[[-.33,.038],[-.33,.064],[-.325,.072],[-.258,.072],[-.206,.058],
    [-.152,.055],[.022,.055],[.034,.061],[.081,.061],[.081,.05]],n);
  turn(g,grip,y,[[.067,.06],[.074,.069],[.082,.071],[.127,.071],[.14,.067],
    [.144,.061],[.144,.053],[.139,.05],[.092,.05]],n);
  coatedLens(glass);
  cyl(g,glass,0,y,.112,.053,.005,q,0,0,n);
  cyl(g,glass,0,y,-.319,.061,.003,q,0,0,n);
  if(!detail)return;

  // Deep shade over a convex coated lens. The reflected windows move with the view.
  const lens=new T.Mesh(new T.SphereGeometry(.138,40,9,0,2*Math.PI,0,.389),glass);
  lens.rotation.x=q;lens.position.set(0,y,-.012);g.add(lens);
  for(const z of [.128,.134,.139]){
    turn(g,recess,y,[[z+.002,.051],[z,.049],[z-.002,.051]],40);
  }
  for(const [z,r] of [[-.316,.073],[-.26,.072],[-.178,.059],[.032,.063],[.064,.063],[.084,.072],[.124,.072]]){
    turn(g,steel,y,[[z-.002,r-.002],[z-.002,r],[z+.002,r],[z+.002,r-.002]],32);
  }
  for(let i=0;i<42;i++){
    const a=2*Math.PI*i/42;
    box(g,oxide,.071*Math.cos(a),y+.071*Math.sin(a),.105,.004,.006,.035,0,0,0,a);
  }
  // Faceted prism housing, raised ribs and mounting nuts.
  plate(g,oxide,[[-.188,.226],[-.164,.313],[-.137,.333],[-.037,.333],
    [.013,.304],[.02,.229],[.003,.21],[-.172,.21]],.115,.006);
  for(const s of sides){
    box(g,steel,s*.054,.172,-.074,.019,.033,.216,.004);
    for(const z of [-.147,-.008]){
      cyl(g,recess,s*.065,.171,z,.018,.009,0,0,q,20);
      cyl(g,steel,s*.073,.171,z,.015,.013,0,0,q,6);
      cyl(g,recess,s*.08,.171,z,.008,.003,0,0,q,6);
    }
    for(const z of [-.169,.005])box(g,steel,s*.06,.264,z,.015,.098,.019,.006,-.084);
    driver(g,c,s*.062,.231,-.139,.007);
    driver(g,c,s*.062,.231,-.025,.007);
  }
  for(const a of [0,q,-q]){
    const turret=group(g,0,y,-.088);turret.rotation.z=a;
    cyl(turret,recess,0,.065,0,.037,.014,0,0,0,28);
    cyl(turret,steel,0,.077,0,.033,.019,0,0,0,32);
    cyl(turret,oxide,0,.088,0,.027,.005,0,0,0,32);
    box(turret,recess,0,.0905,0,.005,.002,.033,0,0,.54);
    for(let i=0;i<24;i++){
      const t=i*Math.PI/12;
      box(turret,oxide,.032*Math.sin(t),.077,.032*Math.cos(t),.004,.016,.005,0,0,t);
    }
    box(turret,machined,0,.079,.034,.003,.012,.003);
  }
  const scale=paint(768,128,ctx=>{
    ctx.fillStyle='#ded9cc';
    ctx.font='bold 59px monospace';ctx.fillText('PRISM',23,68);
    ctx.font='39px monospace';ctx.fillText('S12    2.5×',25,115);
    for(let j=0;j<=32;j++)ctx.fillRect(325+j*13,14,4,j%4?26:50);
    ctx.font='bold 38px monospace';ctx.fillText('0   1   2   3   4',319,111);
  });
  const print=new T.MeshStandardMaterial({map:scale,transparent:true,depthWrite:false,roughness:.65});
  panel(g,print,-.064,.239,-.082,.092,.017,0,-q);
}

// A curved silhouette with pressed ribs following the same arc as the front edge.
function magazine(parent,c,detail){
  const mag=group(parent,0,-.039,-.253);
  mag.name='magazine';
  function curve(z,width,y,end){
    const points=[];
    for(const side of [-1,1])for(let i=0;i<=6;i++){
      const t=y+(end-y)*(side<0?i:6-i)/6;
      points.push([z+side*width*.5-.53*t*t,-t]);
    }
    return points;
  }
  plate(mag,c.grip,curve(0,.172,.003,.346),.099,detail?.004:0);
  box(mag,c.oxide,0,-.349,-.065,.117,.028,.191,detail?.006:0,.35);
  if(detail){
    for(const s of sides){
      for(const z of [-.061,-.023,.015,.053]){
        plate(mag,c.recess,curve(z,.023,.072,.325),.003,.001,s*.054);
        plate(mag,c.grip,curve(z-.003,.014,.078,.319),.004,.001,s*.056);
      }
    }
    for(const t of [.093,.226,.312])box(mag,c.oxide,0,-t,-.53*t*t,.117,.009,.176,.002,t);
    finish(mag);
  }else bake(mag);
}

function build(m,detail){
  const g=group(),c=coatings(m);
  g.userData.warehouseSteel=true;
  receiver(g,c,detail);
  foreEnd(g,c,detail);
  optic(g,c,detail);
  if(detail){
    finish(g);
    const bolt=group(g,-.076,.071,-.142);
    bolt.name='bolt';
    box(bolt,c.steel,0,0,0,.024,.027,.114,.004);
    box(bolt,c.oxide,-.025,.001,.019,.05,.028,.054,.005);
    box(bolt,c.grip,-.053,0,.029,.023,.036,.078,.005);
    for(let i=-3;i<=3;i++)box(bolt,c.steel,-.065,0,.029+i*.009,.002,.027,.003);
    finish(bolt);
  }else bake(g);
  magazine(g,c,detail);
  // Tint lives in vertex colours so each moving part can share the same finish.
  if(detail)for(const mat of Object.values(c))mat.color.setHex(0xffffff);
  return g;
}

export function carbine(m,detail=true){
  if(!detail)return build(m,false);
  // The menu and player share geometry and textures, but animate independently.
  if(!templates.has(m))templates.set(m,build(m,true));
  return templates.get(m).clone();
}
