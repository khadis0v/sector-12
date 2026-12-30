import {group,box,cyl} from './mesh.js';
import {sides,halfPi,iron,dark,black} from './mechanics.js';

const alloy=0xbecbd9, rim=0xe6edf3, slate=0x5f7082;

export function chassis(body,kit,hero){
  const {oval,rod,shell,cable,piston,hinge}=kit;
  // Flexible pressure suit underneath the rigid armour. The neck turns inside the collar.
  shell(body,black,[[.961,.129,.091],[1,.201,.118],[1.121,.171,.128],
    [1.25,.182,.13],[1.384,.227,.157],[1.54,.284,.162],[1.67,.262,.134],
    [1.723,.181,.113],[1.752,.106,.091]],.78);
  cyl(body,dark,0,1.804,-.006,.096,.212);
  for(let i=0;i<5;i++){
    const y=1.739+i*.027;
    cyl(body,i%2?dark:iron,0,y,0,.115-.003*i,.021,0,0,0,hero?32:16);
    cyl(body,black,0,y+.012,0,.117-.003*i,.005,0,0,0,hero?32:16);
  }
  cyl(body,iron,0,1.024,0,.077,.376,0,0,halfPi);
  cyl(body,black,0,1.654,0,.067,.75,0,0,halfPi);
  for(const s of sides){
    const p=(x,y,z)=>[x*s,y,z];
    oval(body,dark,...p(.349,1.641,0),.099,.098,.103);
    hinge(body,...p(.356,1.639,.006),.083,'z');
    piston(body,p(.223,1.603,-.072),p(.317,1.646,-.049),.038);
    piston(body,p(.206,1.382,-.035),p(.157,1.126,-.039),.031);
    rod(body,iron,p(.131,1.659,.065),p(.293,1.698,.018),.048,.033);
    for(let i=0;i<3;i++){
      const dz=.027*i;
      cable(body,i===1?iron:black,.014,p(.101,1.747,.008+dz),
        p(.178,1.753,.01+dz),p(.263,1.718,.043+dz),p(.292,1.637,.06+dz));
    }
    cable(body,black,.012,p(.108,1.928,-.045),p(.13,1.84,-.082),p(.195,1.747,-.079),p(.227,1.641,-.123));
    if(hero)cable(body,iron,.006,p(.098,1.899,-.08),p(.102,1.84,-.11),p(.164,1.749,-.108),p(.187,1.705,-.118));
  }
}

export function legs(root,kit,hero,seal){
  const {rod,plate,screw,piston,hinge,shell}=kit;
  for(const s of sides){
    const upper=group(root,s*.159,1.021,0);upper.name=s===1?'right':'left';
    const hip=group(upper);hip.rotation.z=s*.063;
    hinge(hip,0,-.013,0,.082);
    // Each thigh has a rounded load-bearing shell and a separate service panel.
    shell(hip,dark,[[-.447,.066,.059,.013],[-.356,.085,.081,.017],
      [-.227,.097,.097],[-.09,.108,.103],[-.014,.078,.073]],.83);
    shell(hip,alloy,[[-.388,.069,.076,.009],[-.38,.083,.086,.01],
      [-.308,.094,.1,.005],[-.161,.114,.125],[-.081,.117,.125],
      [-.05,.113,.121],[-.023,.095,.105],[-.015,.082,.092]],.84);
    const guard=group(hip,s*.059,-.181,.101);
    guard.rotation.set(.113,.58*s,.068*s,'YXZ');
    plate(guard,slate,[[-.049,.101],[-.028,.138],[.029,.138],[.051,.105],[.031,-.112],
      [.012,-.148],[-.026,-.13]],-.045,.046,.006);
    plate(guard,dark,[[-.027,.058],[.029,.058],[.021,-.088],[-.014,-.108]],.002,.007,.003);
    for(let j=0;j<3;j++)box(guard,iron,0,.072+j*.014,.008,.057,.006,.007,.002);
    for(const y of [.114,-.112])screw(guard,0,y,.009,.005);
    rod(hip,iron,[-.061*s,-.098,.097],[-.045*s,-.339,.082],.008,.005);
    piston(hip,[0,-.178,-.098],[0,-.438,-.059],.026);
    seal(hip);
    const shin=group(hip,0,-.452,.023);shin.name='knee';
    hinge(shin,0,0,0,.079);
    shell(shin,iron,[[-.428,.052,.054,-.021],[-.39,.06,.067,-.018],[-.205,.09,.101,-.024],
      [-.146,.089,.105,-.027],[-.082,.079,.089,-.018],[-.051,.059,.061]],.81);
    shell(shin,alloy,[[-.37,.056,.06,-.005],[-.359,.066,.073,-.005],
      [-.231,.085,.103,-.015],[-.141,.101,.116,-.02],[-.102,.1,.107,-.017],
      [-.088,.087,.085,-.013]],.84);
    for(const side of sides)piston(shin,[side*.063,-.137,-.074],[side*.041,-.396,-.058],.016);
    plate(shin,dark,[[-.073,.03],[-.051,.07],[.051,.07],[.073,.03],[.059,-.065],
      [0,-.105],[-.059,-.065]],.038,.052,.009);
    plate(shin,alloy,[[-.068,.022],[-.045,.057],[.045,.057],[.068,.022],[.044,-.059],
      [0,-.082],[-.044,-.059]],.073,.036,.008);
    for(const x of [-.046,.046])screw(shin,x,.011,.115,.008);
    const greave=group(shin,0,-.216,.084);
    greave.rotation.x=.15;
    plate(greave,slate,[[-.051,.104],[.052,.104],[.028,-.11],[0,-.14],[-.03,-.11]],-.032,.032,.006);
    box(greave,dark,0,.017,.007,.013,.141,.005,.002);
    hinge(shin,0,-.415,-.021,.052);
    seal(shin);
    const foot=group(shin,0,-.467,-.021);foot.name='foot';
    box(foot,black,0,-.078,.041,.163,.047,.307,.022);
    box(foot,dark,0,-.036,.025,.158,.085,.245,.023);
    box(foot,slate,0,-.041,.121,.163,.06,.142,.021);
    box(foot,iron,0,.015,.037,.14,.08,.157,.021,-.32);
    for(let j=0;j<3;j++)box(foot,dark,0,.037-.014*j,.074+.028*j,.143,.014,.025,.005);
    for(let j=0;j<6;j++)box(foot,iron,0,-.092,-.069+j*.044,.16,.017,.024,.004);
    seal(foot);
  }
}
