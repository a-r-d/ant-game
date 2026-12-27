// A narrow strip of the same trampled clay on both sides of the mesh
// boundary softens the change from the wet trail to the vault floor.
const deepSill=`
  float gritAt(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float dustAt(vec2 p){
    vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
    return mix(mix(gritAt(a),gritAt(a+vec2(1,0)),b.x),
      mix(gritAt(a+vec2(0,1)),gritAt(a+1.),b.x),b.y);
  }
  vec3 threshold(vec3 rgb,vec3 p,vec3 eye){
    float gap=abs(p.z+24.);
    if(gap>24.)return rgb;
    float stone=dustAt(p.xz*.24),crumb=dustAt(p.xz*1.8),dust=dustAt(p.xz*9.);
    float edge=smoothstep(1.,9.+stone*10.+crumb*5.,gap);
    float grain=.17+.56*stone+.44*crumb+.33*dust;
    vec3 road=vec3(.34,.187,.105)*grain+smoothstep(.63,.86,crumb)*.063;
    road+=vec3(.12,.095,.077)*smoothstep(.72,.86,dust);
    road*=.74+.38*smoothstep(-40.,-3.,p.z);
    road=mix(road,vec3(.54,.65,.47),smoothstep(65.,300.,distance(p,eye)));
    return mix(road,rgb,edge);
  }`;

// A root-bound bank at the cutaway's surface. No independent scene clock,
// worker copies or transition animation. The cave opens along z = -24.
function deepMouth(gl){
  const {sin,cos,PI}=Math;
  let seed=1824;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const data=[],faces=[];
  function vertex(x,y,z,u,v,kind){
    data.push(x,y,z,u,v,kind);
    return data.length/6-1;
  }
  function quad(a,b,c,d){faces.push(a,b,c,a,c,d)}
  const arch=x=>Math.abs(x)>107?-4:32+6*cos(x*.027)+2*sin(x*.09);
  // Only the outer bank protrudes beyond the ground-plane cut. Keep the
  // full opening available to carriers using the outermost lanes.
  for(let i=-600;i<=600;i++){
    const x=i*2,h=arch(x);
    for(let j=0;j<=20;j++){
      const y=h+(130+14*sin(x*.04)-h)*j/20;
      const z=-24-1.4*rand()-(2.6+sin(x*.077+j))*(1+sin(j*.68+x*.053))
        +Math.max(0,j-6)*3;
      const k=vertex(x,y,z,x,y,0);
      if(j&&i>-600)quad(k-22,k-21,k,k-1);
    }
  }
  // Parallel transported rings give the wood a longitudinal grain even
  // on a curved root. Taper each offshoot toward the forest floor.
  const norm=a=>a.map(v=>v/Math.max(.0001,Math.hypot(...a)));
  const cross=(a,b)=>norm([a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]);
  function cord(path,radius,kind,sides=9){
    let u=[0,0,1],d=0;
    for(let j=0;j<path.length;j++){
      const p=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(path.length-1,j+1)];
      const dir=norm(b.map((x,k)=>x-a[k])),v=cross(dir,u);
      u=cross(v,dir);
      d+=Math.hypot(...p.map((x,k)=>x-a[k]));
      const r=radius*(1-.94*j/(path.length-1))*(1+.055*sin(d*.52));
      for(let i=0;i<=sides;i++){
        const t=2*PI*i/sides+.022*d;
        const q=p.map((x,k)=>x+r*(u[k]*cos(t)+v[k]*sin(t)));
        const k=vertex(...q,d,i*radius*2*PI/sides,kind);
        if(j&&i)quad(k-sides-2,k-sides-1,k,k-1);
      }
    }
  }
  for(const sign of [-1,1]){
    for(let n=0;n<9;n++){
      const path=[];
      const y0=rand()*46+68;
      for(let j=0;j<=64;j++){
        const t=j/64;
        const x=sign*(116-207*t**1.8+6*sin(t*9+n));
        path.push([x,Math.max(arch(x)+3,y0*(1-t)**3+39+5*sin(n+t*9))+n*3,
          -32+6*cos(n*5+t*14)+15*(1-t)**4]);
      }
      cord(path,5+rand()*7,1,13);
    }
    for(let n=0;n<25;n++){
      const x=sign*(125+rand()**2*365),extent=22+rand()*95;
      const path=[];
      for(let j=0;j<=28;j++){
        const t=j/28;
        path.push([x+sign*(sin(t*9+n)*7+extent*t*t*.6),90*(1-t)**2-2,
          -16-18*t-extent*t**3+5*cos(t*14+n)]);
      }
      cord(path,3+rand()*12,1,11);
    }
  }
  for(let i=0;i<115;i++){
    const x=rand()*206-103,z=-25-rand()*10;
    const l=7+rand()*14,top=arch(x)+6;
    const path=[];
    for(let j=0;j<=14;j++){
      const t=j/14;
      const p=[x+2.6*sin(t*4+i)+sin(t*13),top-t*l,z+1.5*sin(i+t*9)];
      path.push(p);
      if(j===7||j===10)cord([p,[p[0]+1,p[1]-1,p[2]-.4],[p[0]+3,p[1]-4,p[2]-1]],.16,2,5);
    }
    cord(path,.21+rand()**3*1.6,2,6);
  }
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
    layout(location=0)in vec3 pos;
    layout(location=1)in vec3 uvk;
    uniform mat4 vp;
    uniform bool sky;
    out vec3 p;
    out vec3 coord;
    void main(){
      if(sky){
        vec2 s=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
        gl_Position=vec4(s,1.,1.);
        mat4 m=transpose(vp);
        p=m[3].xyz+s.x*m[0].xyz/dot(m[0].xyz,m[0].xyz)+s.y*m[1].xyz/dot(m[1].xyz,m[1].xyz);
        coord=vec3(0.);
      }else{
        gl_Position=vp*vec4(pos,1.);
        p=pos;coord=uvk;
      }
    }`],[gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec3 p;
    in vec3 coord;
    uniform vec3 eye;
    uniform bool sky;
    out vec4 col;
    float hash(vec2 v){
      vec3 q=fract(v.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    float noise(vec2 p){
      vec2 a=floor(p),b=fract(p);b=b*b*(3.-2.*b);
      return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),
        mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
    }
    void main(){
      vec3 haze=vec3(.54,.65,.47),sun=normalize(vec3(-.43,.83,-.25));
      if(sky){
        vec3 ray=normalize(p);
        float light=pow(max(0.,dot(ray,sun)),9.);
        vec3 c=mix(haze,vec3(.76,.89,.92),smoothstep(0.,.68,ray.y));
        c+=light*vec3(.62,.46,.18);
        // Beyond the cave's tile radius is darkness, even when the eye
        // is still outside and looking into a long, straight passage.
        float inBank=smoothstep(-36.,-20.,eye.z+ray.z*230.);
        float opening=1.-smoothstep(-235.,-60.,eye.z);
        c=mix(c,mix(vec3(.066,.038,.029),haze,opening),inBank);
        col=vec4(c,1.);
        return;
      }
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      vec2 v=coord.xy;
      bool wood=coord.z>.5;
      vec2 grain=wood?vec2(v.x*.34,v.y*4.+.44*sin(v.x*.7)):v*1.32;
      float a=noise(grain),b=noise(grain*4.2),c=noise(v*.19);
      float strata=sin(.88*p.y+.12*p.x+c*3.);
      vec3 clay=mix(vec3(.28,.115,.061),vec3(.67,.4,.205),.5+.18*strata+.5*(c-.5));
      vec3 bark=mix(vec3(.19,.073,.035),vec3(.79,.503,.27),a*.55+c*.38);
      vec3 rgb=wood?bark:clay;
      if(coord.z>1.5)rgb+=vec3(.25,.18,.11);
      float moss=smoothstep(.43,.9,noise(p.xy*.042)+.22*(a-.5)+.12*N.y);
      rgb=mix(rgb,vec3(.24,.37,.09)*(.7+b),moss*smoothstep(21.,47.,p.y));
      rgb*=.56+.43*a+.44*b;
      rgb*=.49+.73*max(dot(sun,N),0.)+.17*N.y;
      rgb*=.56+.44*smoothstep(0.,24.,p.y);
      rgb+=.08*pow(1.-max(0.,dot(N,normalize(eye-p))),3.);
      col=vec4(mix(rgb,haze,smoothstep(72.,300.,distance(eye,p))),1.);
    }`]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=k=>gl.getUniformLocation(program,k);
  const camera=loc('eye'),matrix=loc('vp'),sky=loc('sky'),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(faces),gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
  }
  gl.bindVertexArray(null);
  const count=faces.length;
  return ({vp,eye})=>{
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.useProgram(program);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.bindVertexArray(vao);
    gl.disable(gl.DEPTH_TEST);gl.uniform1i(sky,1);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);gl.uniform1i(sky,0);
    if(eye[2]>-410&&eye[2]<205)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
