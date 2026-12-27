// Camera-only lighting. The colony clock also drives the opt-in cycle.
// Night is 0..1. Amber twilight overlaps the blue hour at the horizon.
function deepTwilight(mode,time){
  if(mode==='night')return [1,0,0,0];
  if(mode==='dusk')return [.14,.94,0,0];
  if(mode!=='cycle')return [0,0,0,0];
  const t=((time%1200)+1200)%1200;
  const ease=a=>a<=0?0:a>=1?1:a*a*(3-2*a);
  const n=ease((t-260)/200)*ease((975-t)/210);
  const sunset=ease((t-115)/165)*ease((448-t)/150);
  const dawn=ease((t-765)/155)*ease((1155-t)/200);
  return [n,sunset+.73*dawn,0,0];
}
const deepNight=`
  #ifndef TWILIGHT_UNIFORM
  #define TWILIGHT_UNIFORM
  uniform highp vec4 uTwilight;
  #endif
  uniform highp vec4 uGlow[8];
  vec3 flySpill(vec3 p,vec3 n){
    if(uTwilight.x+uTwilight.y==0.)return vec3(0.);
    float sum=0.;
    for(int i=0;i<8;i++){
      vec3 v=uGlow[i].xyz-p;
      float d2=dot(v,v);
      float face=.28+.72*max(0.,dot(n,v)*inversesqrt(max(.001,d2)));
      float radiance=1.-smoothstep(25.,1700.,d2);
      sum+=face*uGlow[i].w*radiance*67./(62.+d2);
    }
    return vec3(.73,.43,.061)*min(1.,sum);
  }
  vec3 nightHaze(){
    return mix(mix(vec3(.54,.65,.47),vec3(.48,.29,.25),uTwilight.y),
      vec3(.085,.149,.215),uTwilight.x);
  }
  vec3 nightGrade(vec3 rgb,float exposure){
    if(exposure<=0.||uTwilight.x+uTwilight.y<=0.)return rgb;
    float value=dot(max(vec3(0.),rgb),vec3(.25,.63,.12));
    vec3 amber=rgb*vec3(1.23,.79,.52)+vec3(.032,.013,.038)*value;
    vec3 blue=rgb*vec3(.34,.505,.77)+vec3(.055,.178,.264)*value;
    blue+=smoothstep(.55,1.07,value)*vec3(.071,.099,.125);
    return mix(rgb,mix(mix(rgb,amber,uTwilight.y),blue,uTwilight.x),exposure);
  }
`;
function deepNightBinding(gl,program){
  const location=gl.getUniformLocation(program,'uTwilight'),clear=[0,0,0,0];
  const spill=gl.getUniformLocation(program,'uGlow[0]'),off=new Float32Array(32);
  return values=>{
    gl.uniform4fv(location,values||clear);
    if(spill)gl.uniform4fv(spill,values?.glow||off);
  };
}
