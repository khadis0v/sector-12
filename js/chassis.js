import {group,box,cyl} from './mesh.js';
import {sides,halfPi,iron,dark,black,steel,chrome} from './mechanics.js';

const alloy=0xd6d9db,polished=0xffeee0,slate=0x9ca5b0;
// Joint centres shared by the model builder and inverse kinematics.
export const rig=Object.freeze({
  hip:1.254,base:.121,stance:.128,upper:.436,lower:.715,
  shoulder:.207,height:1.817,bicep:.372,forearm:.409,head:2.037,neck:.062
});

// The steel components are drawn in the local reference frame of the
// breastplate. Fit the forging to the measured shoulder and pelvis pivots
// once, before merging the rigid meshes. No scale is inherited by a joint.
export function trunk(body){
  const g=group(body);
  const height=(rig.height-rig.hip)/(1.76-1.154);
  g.scale.set(rig.shoulder/.252,height,.84);
  g.position.y=rig.hip-height*1.154;
  return g;
}

export function chassis(body,kit,hero){
  const {rod,cable,loom,piston,hinge,plate,screw}=kit;
  // The head pivots above an inclined bundle of flexible conduits.
  rod(body,iron,[0,1.694,-.008],[0,1.945,.042],.086,.075);
  for(let i=0;i<6;i++)cyl(body,i%2?dark:iron,0,1.748+i*.021,.003+i*.005,.088-i*.002,.014,.21);
  cyl(body,dark,0,1.76,0,.052,.513,0,0,halfPi);
  cyl(body,slate,0,1.154,0,.06,.315,0,0,halfPi);
  rod(body,dark,[0,1.111,0],[0,1.741,0],.072,.107);
  for(const s of sides){
    const p=(x,y,z)=>[x*s,y,z];
    // Dark inner hydraulics block the background between the rib pairs.
    rod(body,dark,p(.044,1.209,.011),p(.091,1.731,.008),.047,.062);
    cable(body,0x1e2025,.035,p(.068,1.301,.054),p(.077,1.476,.075),
      p(.119,1.688,.048),p(.075,1.784,.086),p(.049,1.887,.055));
    loom(body,0x646469,.019,p(.104,1.804,.054),p(.109,1.679,.093),
      p(.069,1.544,.105),p(.05,1.422,.089),p(.062,1.305,.074),p(.018,1.229,.042));
    // Flexible trunk and neck. The outer looms pass under each rib.
    loom(body,0x605e5d,.017,p(.067,1.918,.051),p(.057,1.841,.081),
      p(.029,1.761,.11),p(.04,1.697,.112),p(.082,1.492,.071),p(.047,1.296,.063),p(.029,1.209,.057));
    loom(body,0x44464a,.021,p(.048,1.9,-.041),p(.106,1.813,.024),
      p(.148,1.728,.007),p(.126,1.529,.041),p(.114,1.405,.031),p(.057,1.223,.049));
    loom(body,0x56545a,.014,p(.066,1.87,.03),p(.14,1.794,.064),p(.126,1.685,.076),
      p(.06,1.575,.107),p(.031,1.398,.082),p(.043,1.241,.062));
    loom(body,0x656165,.014,p(.138,1.52,-.051),p(.142,1.436,.008),
      p(.114,1.363,.062),p(.064,1.315,.079),p(.036,1.232,.057));
    cable(body,dark,.034,p(.078,1.788,.027),p(.103,1.686,.017),
      p(.098,1.544,.042),p(.078,1.403,.026),p(.058,1.254,.012));
    cable(body,iron,.019,p(.078,1.867,-.007),p(.121,1.796,-.012),
      p(.164,1.744,-.02),p(.157,1.65,-.028),p(.101,1.488,-.044),p(.039,1.253,-.048));
    // Return hoses cross from the neck into the back of the pelvis.
    for(const z of sides){
      const path=(x,y,d)=>p(x,y,d*z);
      loom(body,0x666569,.02,path(.024,1.843,.067),path(.082,1.718,.096),
        path(.085,1.629,.097),path(.031,1.498,.088),path(.052,1.372,.076),path(.021,1.214,.062));
      cable(body,0x363437,.028,path(.049,1.825,.077),path(.081,1.637,.083),
        path(.087,1.51,.059),path(.051,1.402,.058),path(.045,1.204,.037));
    }
    loom(body,0x64656a,.016,p(.009,1.917,.057),p(.045,1.85,.098),
      p(.016,1.765,.128),p(.028,1.707,.119),p(.08,1.647,.085));
    const hub=group(body,...p(.247,1.756,0));
    hub.rotation.set(0,-s*.053,s*.18);
    hinge(hub,0,0,0,.071);
    cyl(hub,0xb4b2b0,s*.048,0,0,.077,.034,0,0,halfPi,hero?28:12);
    rod(hub,slate,[s*.065,0,0],[s*.079,0,0],.077,.059,hero?32:12);
    cyl(hub,0xb4b2b0,s*.08,0,0,.059,.009,0,0,halfPi,hero?32:16);
    cyl(hub,iron,s*.085,0,0,.047,.003,0,0,halfPi,hero?32:16);
    cyl(hub,chrome,s*.087,0,0,.041,.004,0,0,halfPi,hero?32:16);
    rod(hub,0x73767b,[s*.089,0,0],[s*.094,0,0],.039,.035,hero?32:16);
    // Replicate the braided feed lines in both arm sockets.
    loom(body,0x514f50,.015,p(.045,1.882,.03),p(.122,1.806,.074),
      p(.146,1.763,.061),p(.167,1.694,.006),p(.143,1.582,-.016));
    cable(body,dark,.026,p(.066,1.86,.023),p(.105,1.822,.054),
      p(.164,1.804,.019),p(.169,1.767,.008));
    cable(body,black,.029,p(.099,1.795,.022),p(.142,1.696,.03),
      p(.122,1.614,.014),p(.086,1.496,.035));
    for(const z of [-.034,.034])rod(body,steel,p(.106,1.744,z),p(.252,1.76,z*.56),.025);
    cable(body,dark,.018,p(.056,1.942,-.012),p(.075,1.865,-.024),
      p(.136,1.808,-.042),p(.17,1.731,.03));
    cable(body,iron,.011,p(.054,1.908,.06),p(.073,1.848,.04),p(.102,1.764,.02));
    // The upper trunk stays open: the ducts are individually visible through the ribs.
    for(const front of sides){
      const conduit=(x,y,z)=>p(x,y,z*front);
      cable(body,iron,.019,conduit(.031,1.787,.055),conduit(.11,1.685,.065),
        conduit(.083,1.48,.078),conduit(.053,1.313,.054),conduit(.02,1.181,.037));
      cable(body,dark,.017,conduit(.143,1.759,.04),conduit(.129,1.621,.037),
        conduit(.066,1.445,.061),conduit(.034,1.318,.074),conduit(.065,1.186,.042));
      cable(body,steel,.009,conduit(.06,1.737,.085),conduit(.053,1.582,.097),
        conduit(.074,1.431,.072),conduit(.023,1.275,.06),conduit(.037,1.175,.028));
      cable(body,black,.014,conduit(.074,1.74,.061),conduit(.041,1.589,.095),
        conduit(.04,1.48,.088),conduit(.058,1.321,.041),conduit(.061,1.188,.02));
    }
    piston(body,p(.132,1.554,-.023),p(.068,1.216,-.032),.016);
    rod(body,steel,p(.095,1.49,.008),p(.106,1.246,.014),.012,.009);
    const hip=group(body,.098*s,1.214,.016);
    hip.rotation.y=.35*s;
    plate(hip,slate,[[-.062,-.064],[.01,.035],[.045,.067],[.063,.071],[.076,.067],[.084,.055],
      [.084,.037],[.058,.01],[.018,-.033],[-.038,-.072]].map(([x,y])=>[x*s,y]),-.094,.155,.012);
    cable(body,dark,.013,p(.085,1.438,.012),p(.091,1.319,.043),p(.104,1.214,.032));
    screw(hip,.039*s,.031,.072,.005);
    const rear=group(body,s*.093,1.22,-.076);
    rear.rotation.y=Math.PI-.32*s;
    plate(rear,slate,[[-.088,.022],[-.082,.044],[-.064,.058],[-.044,.056],[-.008,.04],[.06,-.015],
      [.06,-.064],[-.031,-.003],[-.08,.001]].map(([x,y])=>[x*s,y]),-.036,.056,.006);
    screw(rear,-s*.056,.025,.025,.005);
    rod(body,steel,p(.048,1.126,-.079),p(.021,1.233,-.094),.015);
    for(const z of [-.061,-.023])cyl(body,iron,s*.154,1.154,z,.045,.069,0,0,halfPi);
  }
  plate(body,iron,[[-.093,1.21],[.093,1.21],[.066,1.098],[.024,1.056],
    [-.024,1.056],[-.066,1.098]],-.082,.168,.011);
  const tail=group(body,0,1.182,-.074);
  tail.rotation.y=Math.PI;
  plate(tail,slate,[[-.058,.039],[.058,.039],[.031,-.084],[.012,-.11],
    [-.012,-.11],[-.031,-.084]],-.03,.044,.006);
  for(const s of sides)screw(tail,s*.038,.02,.021,.005);
  plate(body,slate,[[-.065,1.221],[.065,1.221],[.033,1.089],[.012,1.06],
    [-.012,1.06],[-.033,1.089]],.079,.024,.009);
  for(const s of sides){
    const facet=group(body,0,1.198,.125);
    facet.rotation.y=s*.376;
    plate(facet,0x969493,[[0,.013],[s*.062,.013],[s*.028,-.11],
      [s*.009,-.135],[0,-.135]],-.024,.022,.002);
    screw(facet,.041*s,.001,.005,.0046);
  }
}

export function legs(root,kit,hero,seal){
  const {rod,plate,screw,piston,hinge,cable}=kit;
  for(const s of sides){
    const upper=group(root,s*rig.base,rig.hip,0);upper.name=s===1?'right':'left';
    const joint=group(upper),hip=group(joint);
    hip.scale.set(.86,rig.upper/.527,.86);
    hinge(hip,0,-.004,0,.077);
    // Open thigh with one exposed bright ram between two tapered rails.
    rod(hip,dark,[0,-.025,-.022],[0,-.488,.002],.038,.025);
    piston(hip,[.006*s,-.039,.028],[-.003*s,-.506,.064],.037);
    rod(hip,polished,[.003*s,-.26,.054],[0,-.46,.064],.019);
    cable(hip,iron,.011,[-.035*s,-.012,-.02],[-.064*s,-.154,-.024],
      [-.049*s,-.38,0],[-.029*s,-.486,.024]);
    for(const k of sides){
      const brace=group(hip,k*.043,-.055,0);
      brace.rotation.set(.036,k*halfPi,-.047*k,'YXZ');
      plate(brace,k===s?slate:iron,[[-.048,.052],[.036,.051],[.066,-.009],
        [.018,-.203],[.019,-.345],[-.018,-.37],[-.042,-.074]],-.013,.025,.005);
      plate(brace,iron,[[-.025,.032],[.019,.025],[.043,-.009],
        [.003,-.215],[-.01,-.202]],.012,.009,.003);
      screw(brace,0,.002,.023,.008);
    }
    for(const k of sides){
      const offset=k*.056;
      rod(hip,steel,[offset,-.111,.036],[offset,-.397,.062],.015,.013);
      box(hip,slate,offset,-.24,.052,.026,.28,.029,.005,-.09);
      box(hip,dark,offset,-.25,.068,.011,.16,.004,0,-.09);
    }
    for(const k of sides){
      const shoe=group(hip,k*.052,-.267,.046);
      shoe.rotation.y=k*.76;
      plate(shoe,slate,[[-.024,.163],[.011,.169],[.023,.136],[.023,-.113],
        [.011,-.146],[-.014,-.142],[-.025,-.091]],-.027,.039,.004);
      plate(shoe,iron,[[-.014,.125],[.01,.123],[.01,-.092],[-.014,-.1]],.011,.006,.002);
      screw(shoe,0,.071,.019,.005);
      rod(hip,dark,[0,-.386,.038],[k*.051,-.386,.053],.023);
    }
    for(const [y,r,d] of [[-.092,.041,.018],[-.256,.042,.053],[-.413,.034,.033]]){
      const z=.029-y*.082;
      cyl(hip,alloy,0,y,z,r,d,-.077);
      cyl(hip,iron,0,y-d/2,z,r*.97,.005,-.077);
    }
    piston(hip,[0,-.03,-.05],[0,-.467,-.045],.033);
    for(const y of [-.102,-.26,-.401])cyl(hip,chrome,0,y,-.05,.037,.037,0,0,0,12);
    seal(joint);
    const shin=group(joint,0,-rig.upper,.023);shin.name='knee';
    // The knee is above the long greave. Both hydraulic stems emerge
    // through the top fork and flank the narrower ankle pin at the heel.
    hinge(shin,0,0,0,.053);
    rod(shin,dark,[0,-.021,0],[0,-.572,-.021],.043,.032);
    for(const k of sides){
      piston(shin,[k*.027,-.058,-.03],[k*.024,-.535,-.046],.02);
      rod(shin,chrome,[k*.035,-.026,.018],[k*.03,-.466,-.006],.011);
      // A bevel along the full edge separates the side and back plates.
      const flank=group(shin,k*.043,-.313,-.01);
      flank.rotation.y=k*halfPi;
      const panel=(c,points,z,d,r)=>plate(flank,c,points.map(([x,y])=>[k*x,y]),z,d,r);
      panel(slate,[[-.059,.128],[-.045,.175],[-.027,.179],[.021,.151],
        [.057,.116],[.046,-.024],[.032,-.193],[-.034,-.2],[-.05,-.147]],-.019,.015,.006);
      panel(iron,[[-.018,.116],[.019,.13],[.021,.062],[.008,.044],
        [.001,-.125],[-.013,-.118]],-.003,.011,.002);
      panel(dark,[[-.009,.111],[.012,.12],[.012,.066],[-.008,.055]],.008,.002,.001);
      screw(flank,.001,.063,.01,.004);
      screw(flank,-.009,-.152,.004,.004);
    }
    plate(shin,slate,[[-.035,.04],[.03,.04],[.04,.013],[.032,-.039],
      [-.037,-.039],[-.041,.014]],.018,.034,.007);
    box(shin,steel,0,-.097,.018,.052,.147,.049,.008);
    for(const k of sides)screw(shin,k*.022,-.025,.06,.0038);
    for(const face of sides){
      const guard=group(shin,0,-.32,.037*face-.014);
      guard.rotation.set(-.04,face<0?Math.PI:0,0,'YXZ');
      plate(guard,0xa0a5ae,[[-.052,.163],[-.033,.136],[.033,.136],[.052,.163],
        [.046,.031],[.025,-.103],[.023,-.157],[-.023,-.157],[-.027,-.101],[-.045,.032]],-.026,.043,.005);
      plate(guard,0x939299,[[-.042,.131],[.042,.131],[.032,.008],
        [.024,-.043],[-.023,-.043],[-.036,.01]],.016,.005,.002);
      for(const k of sides)screw(guard,k*.027,.103,.024,.004);
    }
    cyl(shin,steel,0,-.514,-.021,.042,.029,0,0,0,8);
    hinge(shin,0,-.578,-.021,.052);
    rod(shin,iron,[0,-.578,-.021],[0,-rig.lower,-.021],.042,.034,8);
    box(shin,slate,0,-.638,.003,.068,.058,.06,.007,.13);
    seal(shin);

    const foot=group(shin,0,-rig.lower,-.021);foot.name='foot';
    // Split heel, overlapping instep plates and an articulated toe cap.
    box(foot,black,0,-.082,.071,.133,.038,.332,.008);
    box(foot,slate,0,-.064,-.09,.106,.066,.021,.009);
    box(foot,slate,0,-.024,-.074,.095,.037,.021,.007,-.45);
    box(foot,iron,0,-.05,-.048,.134,.078,.099,.009);
    box(foot,steel,0,.004,-.009,.085,.131,.111,.018);
    plate(foot,slate,[[-.035,.062],[.035,.062],[.044,-.029],[-.044,-.029]],-.072,.047,.005);
    box(foot,dark,0,-.028,.116,.115,.076,.184,.011,.302);
    for(const k of sides){
      const side=group(foot,k*.044,0,0);
      side.rotation.y=k*halfPi;
      const panel=(c,path,z,d,r)=>plate(side,c,path.map(([x,y])=>[-x*k,y]),z,d,r);
      panel(slate,[[-.093,-.092],[-.093,-.032],[-.018,-.003],
        [.004,-.027],[-.008,-.092]],-.021,.042,.005);
      panel(0x9ca5b0,[[.032,.078],[.09,.046],[.116,.012],[.064,-.019],
        [.04,-.054],[.023,-.046],[.004,.012]],-.02,.036,.006);
      panel(slate,[[.109,-.087],[.101,-.008],[.16,-.015],[.226,-.035],
        [.247,-.06],[.25,-.09]],-.032,.045,.006);
      screw(side,-k*.071,.011,.022,.005);
    }
    box(foot,slate,0,-.059,.208,.137,.067,.088,.012,.293);
    box(foot,steel,0,-.051,.15,.13,.062,.088,.009,.187);
    for(const k of sides)box(foot,iron,.033*k,-.079,.242,.061,.034,.025,.004);
    box(foot,iron,0,.034,.077,.111,.056,.073,.008,.51);
    box(foot,slate,0,.044,.08,.102,.044,.087,.007,.51);
    for(let j=0;j<6;j++)box(foot,steel,0,-.092,-.069+j*.06,.135,.017,.041,.002);
    seal(foot);
  }
}
