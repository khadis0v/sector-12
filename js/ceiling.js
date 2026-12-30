import * as T from 'three';

// Keep the visible fixtures, light footprints and specular highlights on one grid.
const spacing=6.33,first=-19;
export const lampRows=Array.from({length:7},(_,i)=>first+spacing*i);
export const lampColumns=[-12,0,12];
const radius=spacing*.5;

// Direction towards the nearest lamp. Fade out at the meeting of two cones.
export function lampAt(pos,dir){
  const row=lampRows[T.MathUtils.clamp(Math.round((pos.z-first)/spacing),0,6)];
  const col=lampColumns[T.MathUtils.clamp(Math.round(pos.x/12)+1,0,2)];
  dir.set(col-pos.x,9-pos.y,row-pos.z);
  return 1-T.MathUtils.smoothstep(Math.hypot(dir.x,dir.z),.56,radius);
}

// Evaluate only one broad lamp at a fragment, including in the reflection pass.
// The avatar in the menu uses its own studio lights and keeps the original material.
export function warehouseSteel(source){
  const mat=source.clone();
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 warehousePoint;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',`
      warehousePoint=(modelMatrix*vec4(transformed,1.)).xyz;
      #include <project_vertex>`);
    shader.fragmentShader='varying vec3 warehousePoint;\n'+shader.fragmentShader.replace(
      '#include <lights_fragment_begin>',`
      #include <lights_fragment_begin>
      vec2 grid=vec2(12.,${spacing});
      vec2 offset=vec2(0.,${first.toFixed(1)});
      vec2 cell=clamp(floor((warehousePoint.xz-offset)/grid+.5),vec2(-1.,0.),vec2(1.,6.));
      vec2 toLamp=cell*grid+offset-warehousePoint.xz;
      float pool=1.-smoothstep(.56,${radius},length(toLamp));
      if(pool>.001){
        float rise=9.-warehousePoint.y;
        IncidentLight lamp;
        lamp.direction=normalize(mat3(viewMatrix)*vec3(toLamp.x,rise,toLamp.y));
        lamp.visible=true;
        lamp.color=vec3(1.,.843,.65)*pool*(510./(rise*rise+dot(toLamp,toLamp)));
        // A wide reflector produces a soft highlight across the curved crown.
        float originalRoughness=material.roughness;
        material.roughness=min(1.,originalRoughness+.14);
        RE_Direct(lamp,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
        material.roughness=originalRoughness;
        float facing=max(0.,dot(geometryNormal,lamp.direction));
        reflectedLight.directDiffuse+=lamp.color*diffuseColor.rgb*facing*.12;
      }
      // A restrained grazing reflection separates a dark chassis from warm timber.
      float warehouseRim=pow(1.-abs(dot(geometryNormal,geometryViewDir)),3.);
      reflectedLight.indirectSpecular+=vec3(.108,.177,.246)*warehouseRim*(.5+.5*geometryNormal.y);`);
  };
  return mat;
}

// A first-person weapon is rendered in camera space. Convert the light and
// the warehouse reflections to that space so they stay anchored when looking up.
export function gunLighting(scene,key,rim,sky,plated){
  const standard=scene.environment;
  const dir=new T.Vector3(),inverse=new T.Quaternion(),pos=new T.Vector3();
  const shadow=key.shadow;
  shadow.mapSize.set(768,768);
  Object.assign(shadow.camera,{left:-.87,right:.87,bottom:-.87,top:.87,near:1,far:16});
  shadow.normalBias=.0011;shadow.bias=-.00009;
  scene.add(key.target);
  const lastDirection=new T.Vector3(),lastPosition=new T.Vector3(),lastPose=new T.Quaternion();
  let active=false,previousModel=null,updated=-1;
  return (view,model,compact)=>{
    if(!compact){
      if(!active)return;
      active=false;previousModel=null;key.castShadow=false;key.target.position.set(0,0,0);
      key.position.set(-5,6,1);key.intensity=2.1;rim.position.set(6,5,-4);rim.intensity=2;
      sky.position.set(0,1,0);sky.intensity=1.56;
      scene.environment=standard;scene.environmentIntensity=.82;scene.environmentRotation.set(0,0,0);
      return;
    }
    active=true;
    const camera=view.camera;
    inverse.copy(camera.quaternion).invert();
    model.getWorldPosition(key.target.position);
    pos.copy(key.target.position).applyQuaternion(camera.quaternion).add(camera.position);
    const weight=lampAt(pos,dir);
    // At the edge of a pool transition to the warehouse's cool upper fill.
    dir.x=dir.x*weight-3*(1-weight);dir.z=dir.z*weight-2*(1-weight);
    key.position.copy(dir).normalize().multiplyScalar(7).applyQuaternion(inverse).add(key.target.position);
    key.intensity=1.15+weight*8.8;
    key.castShadow=true;
    // The weapon has its own isolated shadow map. Reuse it for tiny idle
    // movements, but immediately refresh on handling, camera turns and recoil.
    const time=view.dust.value,age=time-updated;
    if(previousModel!==model||age<=0||age>=(view.quality.ao?1/30:1/20)||
      lastDirection.distanceToSquared(key.position)>.0009||
      lastPosition.distanceToSquared(key.target.position)>.000006||
      Math.abs(lastPose.dot(model.quaternion))<.999998){
      lastDirection.copy(key.position);lastPosition.copy(key.target.position);lastPose.copy(model.quaternion);
      updated=time;previousModel=model;
      view.renderer.shadowMap.needsUpdate=true;
    }
    rim.position.set(6,5,-4).applyQuaternion(inverse);rim.intensity=2.9;
    sky.position.set(0,1,0).applyQuaternion(inverse);sky.intensity=.72+weight*.61;
    scene.environment=plated;scene.environmentIntensity=.54+.53*weight;
    scene.environmentRotation.setFromQuaternion(inverse);
  };
}
