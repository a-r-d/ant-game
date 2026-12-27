// The Mango spur in the 2027 city ends on a living buttress. Keep the
// entire 30-unit moving lane and the final .72-radius scatter on wood.
function deepRootWidth(z){
  const t=Math.min(1,Math.max(0,(-z-1210)/60));
  return 24+32*t*t*(3-2*t);
}
function deepButtress(x,z){
  if(z>=-1010||z< -1364||Math.abs(x-610-.055*(z+1290))>deepRootWidth(z))return 0;
  const t=Math.min(1,(-z-1010)/210);
  return 68*t*t*(3-2*t);
}
function deepButtressSlope(x,z){
  if(z>=-1010||z<=-1220||Math.abs(x-610-.055*(z+1290))>deepRootWidth(z))return 0;
  const t=(-z-1010)/210;
  return -68*6/210*t*(1-t);
}
const deepButtressShader=`
  float buttress(vec2 xz){
    if(xz.y>=-1010.||xz.y< -1364.||abs(xz.x-610.-.055*(xz.y+1290.))>
       24.+32.*smoothstep(1210.,1270.,-xz.y))return 0.;
    return 68.*smoothstep(1010.,1220.,-xz.y);
  }
  float buttressSlope(vec2 xz){
    if(abs(xz.x-610.-.055*(xz.y+1290.))>24.+32.*smoothstep(1210.,1270.,-xz.y))return 0.;
    float t=clamp((-xz.y-1010.)/210.,0.,1.);
    return -68.*6./210.*t*(1.-t);
  }`;

function deepRoot(gl,rooms){
  const mango=rooms.find(r=>r.name==='Mango');
  if(!mango)return ()=>{};
  const program=gl.createProgram();
  function shader(type,source){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,source);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 grain;
    uniform mat4 vp;
    out vec3 p,st;
    void main(){p=point;st=grain;gl_Position=vp*vec4(point,1.);}`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepCanopyLight()}
    ${deepNight}
    ${deepSun}
    uniform vec3 eye;
    in vec3 p,st;
    out vec4 color;
    float hash(vec2 q){
      vec3 v=fract(q.xyx*vec3(.1031,.103,.0973));
      v+=dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 q){
      vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
        mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 view=eye-p,L=sunDirection();
      float d=length(view);
      vec3 V=normalize(view),dx=dFdx(p),dy=dFdy(p),N=normalize(cross(dx,dy));
      if(dot(N,V)<0.)N=-N;
      vec2 uv=st.xy;
      // Fibres split around the raised rings of a buried branch scar.
      vec2 knot=vec2(uv.x-8.2,uv.y-1161.)*vec2(.23,.127);
      float ring=length(knot);
      float heart=exp(-ring*ring*.74);
      float stain=noise(uv*.183);
      float warp=uv.x+4.6*noise(uv*vec2(.073,.053))+.48*stain+heart*knot.x*7.;
      vec2 q=vec2(warp,uv.y);
      float seam=noise(q*vec2(.69,.061))+.41*noise(q*vec2(1.7,.13));
      float fibre=noise(q*vec2(4.,.41))-.5;
      float thread=noise(q*vec2(21.,1.65))-.5;
      float splinter=sin(12.*q.x+3.*stain+1.4*sin(3.*q.y));
      float pores=noise(uv*3.24)-.5;
      float crack=smoothstep(.81,1.03,seam+.18*fibre+.12*thread);
      float growth=cos(32.*ring+4.*stain)*heart;
      float edge=smoothstep(.52,1.,abs(st.z))*(1.-.47*smoothstep(1.,1.6,abs(st.z)));
      float moss=smoothstep(.65,.83,.51*edge+.28*pores+.43*stain+.39*noise(uv*.069));
      float relief=.35*seam+.12*fibre+.032*thread-.38*crack+.084*growth+(.104+.25*moss)*pores;
      vec3 tangent=cross(dy,N),bitangent=cross(N,dx);
      vec3 grad=tangent*dFdx(relief)+bitangent*dFdy(relief);
      N=normalize(N-.64*grad/max(.0001,dot(dx,tangent)));
      float gap=sunGap(p);
      float key=max(0.,dot(N,L)),glint=max(0.,dot(normalize(V+L),N));
      vec3 bark=mix(vec3(.245,.113,.061),vec3(.704,.389,.163),.26+.48*stain+.39*fibre+.21*growth);
      bark+=vec3(.21,.153,.05)*heart;
      bark*=1.+.27*pores+.14*growth-.54*crack+.29*thread+.059*splinter;
      vec3 lichen=mix(vec3(.118,.212,.048),vec3(.53,.704,.112),.22+.82*pores+.24*stain);
      vec3 rgb=mix(bark,lichen,moss)*(.94-.12*edge+.13*N.y);
      rgb*=sunTint(gap)*(.51+.29*gap+key*(.36+.53*gap));
      rgb+=vec3(.82,.89,.76)*(.16+.44*uSunlight.y)*(.31+.69*gap)*(1.-moss)*pow(glint,19.);
      rgb*=mix(.62,1.,smoothstep(0.,6.,p.y));
      rgb=nightGrade(rgb,1.)+flySpill(p,N)*(.27+rgb);
      vec3 haze=nightHaze();
      if(d>140.)haze=mix(haze,canopyLight(-V,eye),smoothstep(140.,260.,d));
      color=vec4(mix(rgb,haze,smoothstep(22.,300.,d)),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const verts=[],indices=[],{sin,cos,PI}=Math;
  function strip(rows,cols,vertex){
    for(let i=0;i<=rows;i++)for(let j=0;j<=cols;j++){
      const n=verts.length/6;
      verts.push(...vertex(i/rows,j/cols));
      if(i&&j)indices.push(n-1,n,n-cols-1,n-cols-1,n-cols-2,n-1);
    }
  }
  // The soft shoulders curl into fluted side walls. Keep heel contacts
  // smooth on the central worn surface, right down to the soil.
  const mid=z=>610+.055*(z+1290);
  function section(z,u){
    const x=mid(z),w=deepRootWidth(z),y=deepButtress(x,z);
    const side=Math.sign(u),t=Math.max(0,Math.abs(u)-1);
    const flute=sin(z*.128+side)+.67*sin(z*.46+side);
    const lip=(1-Math.exp(-y*.07))*(1.77+flute)*Math.max(0,Math.abs(u)-.84);
    const v=1-Math.cos(t*PI*.5);
    const dx=side*(w*Math.min(1,Math.abs(u))+(5.6+flute+v*9)*sin(t*PI*.5));
    return [x+dx,(y+lip)*(1-v)-v*2+(y>0?.018:0),z,
      u*24,-z,u];
  }
  strip(177,48,(a,b)=>section(-1010-354*a,4*b-2));
  strip(9,48,(a,b)=>{
    const p=section(-1364,4*b-2);
    p[1]-=a*(p[1]+2);p[2]-=19*a;p[4]+=a*69;
    return p;
  });
  // Sloping buttress fins merge the crop stem into its high landing.
  const yaw=deepStand(rooms.filter(r=>r.type==='patch'),mango).yaw;
  const x=mango.x+56*cos(yaw),z=mango.y+56*sin(yaw);
  for(let i=0;i<8;i++){
    const a=yaw+i*PI/4,l=16+9*sin(7*i+2);
    strip(16,12,(t,s)=>{
      const span=2+t*l,side=(5+3*t)*cos(PI*s)+2*sin(t*7+i);
      const h=(30+13*cos(i*4))*(1-t)**2*sin(PI*s);
      return [x+span*cos(a)-side*sin(a),66+h,z+span*sin(a)+side*cos(a),s*13,t*34,i%2];
    });
  }
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  const loc=name=>gl.getUniformLocation(program,name);
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),illuminate=deepSunBinding(gl,program);
  gl.useProgram(program);gl.uniform1i(loc('skyline'),5);gl.useProgram(null);
  return ({vp,eye,sunlight})=>{
    if(eye[2]>-702||eye[2]<-1690||Math.abs(eye[0]-610)>402)return;
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.useProgram(program);illuminate(sunlight);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
    gl.bindVertexArray(vao);gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
