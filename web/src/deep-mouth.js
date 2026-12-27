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
    // The shared sill is applied after both floor shaders. Give the
    // strip its own exposure, identical on either side of the join.
    road=nightGrade(road,1.-smoothstep(-24.,77.,p.z));
    road=mix(road,nightHaze(),smoothstep(65.,300.,distance(p,eye)));
    return mix(road,rgb,edge);
  }`;

// A root-bound bank at the cutaway's surface. No independent scene clock,
// worker copies or transition animation. The cave opens along z = -24.
function deepMouth(gl,east){
  const {sin,cos,PI}=Math;
  let seed=1824;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const data=[],faces=[],roots=[];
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
    // Return the ragged outer bank around the side of the vault.
    // The exterior soil reaches several units farther out than the
    // floor seam. At grazing angles the gap otherwise shows the sky.
    const edge=(600+54*sign)*21;
    for(let i=0;i<=7;i++)for(let j=0;j<=7;j++){
      const u=i/7,index=(edge+j)*6;
      const x=data[index]+sign*u*(1.12+1.2*sin(j+4*u));
      const y=data[index+1],z=data[index+2]*(1-u)-17*u;
      const k=vertex(x,y,z,x+sign*u*7,y,0);
      if(i&&j)quad(k-9,k-8,k,k-1);
    }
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
      const start=faces.length,radius=3+rand()*12;
      cord(path,radius,1,11);
      roots.push({path,radius,start,end:faces.length});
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
  const bankCount=faces.length;
  if(east){
    // Clay backing for the unbroken outer bank. Never draw an opening
    // onto the sky before a real breakthrough inside this shaft.
    for(let i=0;i<=60;i++)for(let j=0;j<=10;j++){
      const x=i*4-120,y=j*5-3;
      const k=vertex(x,y,-25-rand()*2,x,y,0);
      if(i&&j)quad(k-12,k-11,k,k-1);
    }
  }
  const clayEnd=faces.length;
  if(east){
    // Flaring orange cup fungi growing from the exposed root braid.
    // Fluted lips and a dark hymenium, all well above loaded workers.
    for(const side of [-1,1])for(let patch=0;patch<5;patch++){
      const x=side*(12+patch*19),z=-36,y=arch(x)+11+rand()*10;
      cord([[x,y+13,-28],[x+side*5,y+4,z],[x,y-4,z-3]],4,1);
      for(let n=0;n<6;n++){
        const size=n===0?6.6:1.6+rand()*3.2;
        const cx=x+sin(n*2.42)*8,cy=y+cos(n*2.42)*6;
        const foot=[cx,cy,z-3.7];
        cord([[x,y,z],foot,[cx,cy-.7,z-5]],size*.42,1);
        const tilt=rand()*.41-.08;
        for(let j=0;j<=14;j++)for(let i=0;i<=32;i++){
          const t=j/14,a=i*PI/16,outer=t<=.5;
          const h=outer?2*t:2-2*t;
          const lip=.12*sin(4*a+cx)+.074*cos(9*a+cy);
          const r=size*(outer?.13+.87*h**1.5:h)*(.93+.12*cos(3*a+.4*cx)+lip*.41);
          const depth=size*(h**(outer?1:2)+lip*h+(outer?0:.24*(1-h)));
          const k=vertex(cx+r*cos(a),cy+.84*r*sin(a)+depth*tilt,z-4-depth,
            t,a,3);
          if(i&&j)quad(k-34,k-33,k,k-1);
        }
      }
    }
  }
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
    layout(location=0)in vec3 pos;
    layout(location=1)in vec3 uvk;
    uniform mat4 vp;
    uniform float eastX;
    out vec3 p;
    out vec3 coord;
    void main(){
      p=pos;
      if(eastX>0.)p.x+=eastX+min(0.,p.x+540.)*.46;
      gl_Position=vp*vec4(p,1.);
      coord=uvk;
    }`],[gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepNight}
    in vec3 p;
    in vec3 coord;
    uniform vec3 eye;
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
      vec3 haze=nightHaze(),sun=normalize(vec3(-.43,.83,-.25));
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
      if(coord.z>2.5){
        float t=coord.x;
        float flutes=sin(26.*coord.y+1.7*sin(9.*coord.y)+t*5.);
        vec3 cap=mix(vec3(.45,.058,.013),vec3(1.,.49,.055),1.-smoothstep(.02,.49,abs(t-.47)));
        cap+=vec3(.32,.51,.29)*(1.-smoothstep(.014,.059,abs(t-.5)));
        rgb=cap*(.83+.17*dot(sun,N)+.064*flutes);
        rgb+=vec3(.51,.26,.12)*pow(max(0.,dot(reflect(-sun,N),normalize(eye-p))),15.);
      }
      // The exposed bank curls back above the arch, even at positive z.
      float sky=max(smoothstep(20.,42.,p.y),1.-smoothstep(-24.,34.,p.z));
      col=vec4(mix(nightGrade(rgb,sky),haze,smoothstep(72.,300.,distance(eye,p))),1.);
    }`]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=k=>gl.getUniformLocation(program,k);
  const shift=loc('eastX');
  const camera=loc('eye'),matrix=loc('vp'),vao=gl.createVertexArray();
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
  const twilightLight=deepNightBinding(gl,program);
  // One long feeder root can cut straight through the lens on a ride.
  // Hide that cord as a unit and keep the rest of the bank in one batch
  // per uninterrupted run. Walking, room and aerial views stay intact.
  function bank(eye,focus,tracked,dx,end){
    let start=0;
    if(tracked>0&&eye[2]<0&&Math.abs(eye[0]-dx)<760){
      const u=focus[0]-eye[0],v=focus[1]-eye[1],w=focus[2]-eye[2];
      const span=Math.max(.01,u*u+v*v+w*w);
      for(const root of roots){
        if(Math.abs(root.path[0][0]+dx-eye[0])>166)continue;
        for(let i=0;i<root.path.length;i++){
          const p=root.path[i],x=p[0]+dx-eye[0],y=p[1]-eye[1],z=p[2]-eye[2];
          const t=Math.min(1,Math.max(0,(x*u+y*v+z*w)/span));
          const radius=root.radius*(1-.94*i/(root.path.length-1))+5+3*t;
          if((x-t*u)**2+(y-t*v)**2+(z-t*w)**2>=radius*radius)continue;
          if(root.start>start)gl.drawElements(gl.TRIANGLES,root.start-start,gl.UNSIGNED_INT,start*4);
          start=root.end;
          break;
        }
      }
    }
    if(end>start)gl.drawElements(gl.TRIANGLES,end-start,gl.UNSIGNED_INT,start*4);
  }
  return ({vp,eye,focus,tracked,twilight})=>{
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.useProgram(program);twilightLight(twilight);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.bindVertexArray(vao);
    if(eye[2]>-410&&eye[2]<205){
      gl.uniform1f(shift,0);
      if(Math.abs(eye[0])<1600)bank(eye,focus,tracked,0,bankCount);
      if(east&&eye[0]>east.x-1940){
        gl.uniform1f(shift,east.x);
        bank(eye,focus,tracked,east.x,east.open?bankCount:clayEnd);
        if(east.open)gl.drawElements(gl.TRIANGLES,count-clayEnd,gl.UNSIGNED_INT,4*clayEnd);
      }
    }
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
