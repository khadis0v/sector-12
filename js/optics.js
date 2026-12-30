import * as T from 'three';

// A small linear RGB lookup keeps the same steel / amber split at all resolutions.
// Give dark metal some separation without lifting the absolute black of a visor.
export function warehouseLUT(){
  const n=24,data=new Uint8Array(n**3*4);
  let i=0;
  for(let b=0;b<n;b++)for(let g=0;g<n;g++)for(let r=0;r<n;r++){
    const c=[r/(n-1),g/(n-1),b/(n-1)],y=c[0]*.24+c[1]*.65+c[2]*.11;
    const dark=1-T.MathUtils.smoothstep(y,.018,.29),hot=T.MathUtils.smoothstep(y,.32,.94);
    const tint=[1-.079*dark+.048*hot,1+.023*dark+.004*hot,1+.115*dark-.065*hot];
    for(let k=0;k<3;k++){
      const channel=y+(c[k]-y)*(1.03+.048*dark);
      data[i++]=Math.round(255*T.MathUtils.clamp(channel*tint[k]*(1.035+.035*hot)+.002*dark,0,1));
    }
    data[i++]=255;
  }
  const lut=new T.Data3DTexture(data,n,n,n);
  lut.magFilter=lut.minFilter=T.LinearFilter;
  lut.needsUpdate=true;
  return lut;
}

// Half-resolution, view-space obscurance. Opposite depth gradients select
// the local plane on each side of a silhouette rather than bridging a gap.
export const contactShader=`
  uniform sampler2D depth,source;
  uniform mat4 projection,invProjection,cameraToWorld;
  uniform vec2 pixel;
  uniform bool reflections;
  vec3 positionAt(vec2 uv){
    vec4 p=invProjection*vec4(uv*2.-1.,texture2D(depth,uv).r*2.-1.,1.);
    return p.xyz/p.w;
  }
  vec3 derivative(vec2 d,vec3 p){
    vec3 a=p-positionAt(coord-d),b=positionAt(coord+d)-p;
    return abs(a.z)<abs(b.z)?a:b;
  }
  vec3 reflected(vec3 p,vec3 n){
    vec3 ray=reflect(normalize(p),n);
    vec3 q=p+n*.053;
    float stride=.15;
    for(int i=0;i<14;i++){
      q+=ray*stride;stride*=1.24;
      vec4 c=projection*vec4(q,1.);
      if(c.w<.1)break;
      vec2 uv=.5+.5*c.xy/c.w;
      vec2 edge=min(uv,1.-uv);
      if(min(edge.x,edge.y)<.008)break;
      float gap=positionAt(uv).z-q.z;
      if(gap>0.&&gap<min(.5,stride*.9)){
        float fade=smoothstep(.01,.14,min(edge.x,edge.y))*(1.-float(i)/15.);
        return min(texture2D(source,uv).rgb,vec3(1.7))*fade;
      }
    }
    return vec3(0.);
  }
  void main(){
    vec3 p=positionAt(coord);
    vec3 n=normalize(cross(derivative(vec2(pixel.x*2.,0.),p),derivative(vec2(0.,pixel.y*2.),p))+vec3(0.,0.,1.e-9));
    vec2 d=vec2(.799,.601);
    vec2 radius=min(vec2(.08),.34*vec2(projection[0][0],projection[1][1])/max(.45,-p.z));
    float ao=0.;
    for(int i=0;i<8;i++){
      vec3 v=positionAt(coord+radius*d*(.12+float(i)*.12))-p;
      float r=length(v);
      ao+=max(0.,dot(n,v)/max(r,.001)-.14)*(1.-smoothstep(.06,.68,r));
      d=mat2(-.737,.676,-.676,-.737)*d;
    }
    vec3 light=vec3(0.);
    if(reflections && abs((cameraToWorld*vec4(p,1.)).y)<.034 && (mat3(cameraToWorld)*n).y>.91)
      light=reflected(p,n)*.078*pow(1.-clamp(dot(n,-normalize(p)),0.,1.),1.4);
    gl_FragColor=vec4(light,1.-min(.36,ao*.149));
  }`;

export const resolveShader=`
  uniform sampler2D contacts;
  uniform bool useAO,filterEdges;
  uniform highp sampler3D film;
  uniform float focusLoss,sharpness;
  uniform vec2 pixel;
  vec3 sharpen(vec3 c){
    vec3 a=texture2D(source,coord-vec2(pixel.x,0.)).rgb;
    vec3 b=texture2D(source,coord+vec2(pixel.x,0.)).rgb;
    vec3 d=texture2D(source,coord-vec2(0.,pixel.y)).rgb;
    vec3 e=texture2D(source,coord+vec2(0.,pixel.y)).rgb;
    vec3 lo=min(c,min(min(a,b),min(d,e))),hi=max(c,max(max(a,b),max(d,e)));
    float contrast=luma(hi-lo)/(.05+luma(hi));
    vec3 detail=c-(a+b+d+e)*.25;
    if(filterEdges && contrast>.22){
      float hor=abs(luma(a-b)),vert=abs(luma(d-e));
      vec3 along=hor>vert?(d+e)*.5:(a+b)*.5;
      float edge=smoothstep(.22,.9,contrast);
      return mix(c,along,.3*edge);
    }
    return clamp(c+detail*sharpness*(1.-.84*contrast),lo*.94,hi*1.04);
  }
  vec3 defocus(vec3 c){
    float z=texture2D(depth,coord).r;
    float dist=clipRange.x*clipRange.y/mix(clipRange.y,clipRange.x,z);
    vec2 spread=pixel*focusLoss*(1.3+4.*smoothstep(.4,6.,abs(dist-1.6)));
    vec3 sum=c;
    vec2 d=vec2(1.,0.);
    for(int i=0;i<12;i++){
      sum+=texture2D(source,coord+spread*d*sqrt((float(i)+1.)/12.)).rgb;
      d=mat2(-.737,.676,-.676,-.737)*d;
    }
    return sum/13.;
  }`;
