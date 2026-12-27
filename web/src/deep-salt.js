// Mineral bloom framing the excavated grade. One mesh on the two
// shoulders of the paid path, no new traffic or resource state.
function deepSaltMesh(cut,upper,lower){
  const {sin,cos,PI}=Math;
  const start=upper.ry+6,end=cut.length-lower.ry-6,span=end-start;
  const data=[];
  let state=159162;
  const rand=()=>(state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296;
  // Fit in the thin strip beyond the 18.8-unit camera boom clearance.
  // Average the normal across two path samples so the rim turns smoothly.
  function at(s,side,d,h){
    const p=deepPoint(cut,s),a=deepPoint(cut,s-5),b=deepPoint(cut,s+5);
    const dx=b.x-a.x,dz=b.y-a.y,w=side*d/Math.hypot(dx,dz);
    return [p.x-w*dz,h,p.y+w*dx,(s-start)/span];
  }
  function tri(a,b,c){data.push(...a,...b,...c)}
  function quad(a,b,c,d){tri(a,b,c);tri(a,c,d)}
  function prism(s,side,length,radius,lean){
    // Bladed aragonite: a slightly flared shaft with a skewed
    // termination and bevel. Keep the thin axis across the trail.
    const spin=rand()*PI,seed=rand(),depth=20.97+rand()*.19;
    const angle=.34*rand()-.27;
    const facets=6,band=radius>.65?.76:.68;
    function corner(i,t,u){
      const theta=spin+2*PI*i/facets;
      const reach=1-.16*t;
      const d=depth+t*angle+.69*radius*reach*cos(theta);
      const l=s+t*lean+1.45*radius*reach*sin(theta);
      const y=length*t-.31+.22*radius*cos(theta*2+seed)*t;
      return [...at(l,side,d,y),t,u,seed,1];
    }
    function tip(){
      return [...at(s+lean+.35*radius,side,depth+angle,length-.31),1,.5,seed,2];
    }
    for(let i=0;i<facets;i++){
      const a=corner(i,band,0),b=corner(i+1,band,1);
      quad(corner(i,0,0),corner(i+1,0,1),b,a);
      a[7]=b[7]=2;
      tri(a,b,tip());
    }
  }
  for(const side of [-1,1]){
    // A narrow irregular lip of host rock with an exposed salt line.
    const n=Math.ceil(span/.98);
    let prev;
    for(let i=0;i<=n;i++){
      const s=start+span*i/n,wave=sin(.36*s+side);
      const d=20.14+.21*rand(),h=.34+rand()*.4+.12*wave;
      const row=[[d,-.27,0],[d+.13,h*.69,.67],[d+.34,h,.95],[21.74,h*.54,.46],[21.81,-.3,0]]
        .map(([offset,y,t])=>[...at(s,side,offset,y),t,(s-start)*.17,0,0]);
      if(i)for(let k=1;k<row.length;k++)quad(prev[k-1],prev[k],row[k],row[k-1]);
      prev=row;
    }
    // Large asymmetric fans mark both portals. More widely separated
    // low salt flecks follow the descent without masking the middle seam.
    for(let j=0;j<6;j++){
      const pair=j===0||j===5;
      const s=start+9+(span-18)*j/5+(rand()-.5)*(pair?3:11);
      const height=pair?10.2+rand()*1.32:3+rand()*2.9;
      const count=pair?9:5;
      for(let k=0;k<count;k++){
        const f=2*k/(count-1)-1;
        const h=height*(1-.62*Math.abs(f))*(.77+.23*rand());
        prism(s+f*(pair?5:3),side,h,(.53+.48*rand())*(pair?1:.71),h*(.14+.51*f));
      }
    }
    for(let k=0;k<49;k++){
      const s=start+span*rand();
      prism(s,side,.83+rand()**2*1.54,.23+rand()*.39,.3+.83*rand());
    }
  }
  return new Float32Array(data);
}

function deepSalt(gl,nest){
  const cut=nest.find(r=>r.drain&&r.parent===159&&r.join===162);
  if(!cut)return ()=>{};
  const a=nest.find(r=>r.id===cut.parent),b=nest.find(r=>r.id===cut.join);
  const program=gl.createProgram();
  const vs=`#version 300 es
    layout(location=0) in vec4 point;
    layout(location=1) in vec4 facet;
    uniform mat4 vp;
    ${deepRamp}
    out vec3 P;
    out vec3 uv;
    flat out vec2 id;
    void main(){
      P=liftPoint(point.xyz);
      gl_Position=vp*vec4(P,1.);
      uv=vec3(facet.xy,point.w);
      id=facet.zw;
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec3 P;
    in vec3 uv;
    flat in vec2 id;
    uniform vec3 eye;
    out vec4 pixel;
    void main(){
      vec3 ray=eye-P;
      vec3 V=normalize(ray),N=normalize(cross(dFdx(P),dFdy(P)));
      if(dot(N,V)<0.)N=-N;
      float t=uv.x,u=uv.y;
      float warm=smoothstep(.17,.84,uv.z+.16*(id.x-.5));
      vec3 hue=mix(vec3(.088,.704,.67),vec3(1.,.45,.086),warm);
      vec3 pale=mix(vec3(.76,1.,.926),vec3(1.,.877,.465),warm);
      vec3 key=normalize(vec3(.53,.75,-.44));
      float light=.5+.5*dot(N,key);
      float edge=1.-max(dot(V,N),0.);
      float shine=pow(max(0.,dot(N,normalize(key+V))),32.);
      vec3 color;
      if(id.y<.5){
        float crust=sin(21.*u+2.*sin(17.*t));
        float seam=smoothstep(.63,.78,t+.047*crust);
        color=mix(vec3(.185,.079,.049),hue,seam);
        color*=.48+.36*t+.2*light+.13*crust;
        color+=pale*(.14*edge+.26*shine)*seam;
      }else{
        // Colour-shifting reflection over an opaque mineral core.
        // Etched growth planes and the exposed edge run down the cut.
        float phase=6.283*(12.*t+.19*u+.13*sin(8.*u+id.x)+id.x);
        float bands=.5+.5*cos(phase);
        bands=mix(bands,.5,smoothstep(.72,3.2,fwidth(phase)));
        float side=min(u,1.-u);
        float bevel=1.-smoothstep(.015,.068+fwidth(side)*.46,side);
        float pearly=.5+.5*sin(10.*edge+phase*.11+17.*id.x);
        vec3 silk=mix(vec3(.34,.29,.73),vec3(.24,.91,.61),pearly);
        color=hue*(.26+.44*light+.16*bands+.18*t);
        color+=silk*(.21+.13*edge)*(1.-warm*.61);
        color+=pale*(.11*bands+.22*bevel+.43*shine+.21*edge*edge);
        if(id.y>1.5)color=mix(color,pale,.23+.46*light);
        color*=smoothstep(-.23,.57,t);
      }
      float haze=smoothstep(52.,180.,length(ray));
      pixel=vec4(mix(color,vec3(.07,.046,.032),haze),1.);
    }`;
  for(const [kind,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const matrix=gl.getUniformLocation(program,'vp'),viewer=gl.getUniformLocation(program,'eye');
  const vao=gl.createVertexArray();
  let count=0;
  return ({vp,eye})=>{
    if(!cut.open||eye[2]<a.y-144||eye[2]>b.y+144||Math.abs(eye[0]-cut.x)>204)return;
    gl.bindVertexArray(vao);
    if(!count){
      const mesh=deepSaltMesh(cut,a,b);
      count=mesh.length/8;
      gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
      gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
      for(let i=0;i<2;i++){
        gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,i*16);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER,null);
    }
    gl.useProgram(program);
    gl.uniformMatrix4fv(matrix,false,vp);
    gl.uniform3fv(viewer,deepLift(eye));
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.drawArrays(gl.TRIANGLES,0,count);
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
