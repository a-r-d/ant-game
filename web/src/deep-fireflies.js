// A small population in the air above the forest. No routes, collision
// bodies, cargo or colony IDs. Habitat uses only fixed landscape geometry.
function deepFireflies(gl,rooms){
  const flies=[],{sin,cos,PI}=Math,tau=2*PI;
  let seed=628174;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  function nestle(x,y,z){
    if(z> -54||flies.some(p=>(x-p.x)**2+(z-p.z)**2<21**2))return;
    flies.push({x,y,z,a:rand()*tau,b:rand()*tau,f:.63+rand()*.52,
      span:6+rand()*5,size:.76+rand()*.48,period:.51+rand()*.35});
  }
  for(const r of rooms)if(r.type==='gate'){
    for(let i=0;i<11;i++){
      nestle(r.x-76+15*i,11+rand()*19,-57-22*(i%3)-rand()*8);
    }
  }
  for(const r of rooms)if(r.type==='patch'||r.spur){
    for(let d=72+rand()*21;d<r.length+18;d+=20+rand()*14){
      const p=deepPoint(r,d),side=(rand()>.5?1:-1)*(5+rand()*21);
      const x=p.x-sin(p.angle)*side,z=p.y+cos(p.angle)*side;
      const y=r.name==='Mango'&&rooms.some(a=>a.east)?deepButtress(x,z):0;
      nestle(x,12+y+rand()**2*28,z);
    }
  }
  if(!flies.length)return ()=>{};

  // Local +X points toward the head. The last two luminous sternites
  // hang below the folded shell. Their centre also anchors the glow.
  const vertices=[],indices=[];
  function patch(cols,rows,kind,shape){
    for(let j=0;j<=rows;j++)for(let k=0;k<=cols;k++){
      const u=k/cols,v=j/rows,i=vertices.length/6;
      vertices.push(...shape(u,v),u,v,kind);
      if(j&&k)indices.push(i-cols-2,i-1,i,i-cols-2,i,i-cols-1);
    }
  }
  function bead(kind,x,y,z,w,h,d,tilt=0){
    patch(7,5,kind,(u,v)=>{
      const t=2*v-1,s=Math.sqrt(1-t*t);
      return [x+w*t,y+h*s*cos(tau*u)+tilt*t,z+d*s*sin(tau*u)];
    });
  }
  bead(0,.81,.19,0,.36,.27,.34);
  bead(1,.38,.16,0,.46,.37,.43);
  bead(0,-.21,.02,0,.62,.33,.39,.15);
  bead(2,-.86,-.19,0,.54,.31,.33,.16);
  for(const side of [-1,1]){
    bead(0,.94,.21,side*.247,.138,.14,.13);
    // Thin curved antennae and legs swept backward during flight.
    for(let i=-1;i<3;i++){
      patch(3,4,0,(u,t)=>{
        const h=i<0,x=h?.91:.53-i*.32,bend=sin(PI*t);
        const w=.034-.019*t;
        return [x+(h?.58:-.62)*t+.25*bend+w*cos(tau*u),
          h?.22+.37*t+.13*bend:.06-.68*t+.09*bend,
          side*(.17+.34*t+.16*bend)+w*sin(tau*u)];
      });
    }
    patch(5,8,3,(u,t)=>{
      const w=.33*sin(PI*t)**.58;
      return [.34-1.37*t+w*(2*u-1),.27+.63*t+.16*sin(PI*t),side*(.18+.52*t)];
    });
  }
  const body=indices.length;
  for(const side of [-1,1]){
    patch(6,10,4,(u,t)=>{
      const w=.54*sin(PI*t)**.59;
      return [.2-.83*t+w*(2*u-1),.29+.13*sin(PI*t),side*(.21+1.76*t)];
    });
  }
  const edge=indices.length;
  patch(1,1,5,(u,v)=>[-.86,-.19,0]);

  const vs=`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 form;
    layout(location=2) in vec4 perch;
    layout(location=3) in vec4 flight;
    uniform mat4 vp;
    uniform vec2 screen;
    out vec2 uv;
    out vec3 p;
    flat out float kind,pulse;
    void main(){
      kind=form.z;uv=form.xy;
      vec3 q=point*perch.w;
      if(kind==4.)q.y+=abs(q.z)*flight.z;
      p=perch.xyz+vec3(q.x*flight.x-q.z*flight.y,q.y,q.z*flight.x+q.x*flight.y);
      pulse=flight.w;
      gl_Position=vp*vec4(p,1.);
      if(kind==5.){
        float r=clamp(screen.y*length(vec3(vp[0][1],vp[1][1],vp[2][1]))*
          perch.w*4.1/max(1.,gl_Position.w),3.,max(3.,.24*screen.y));
        gl_Position.xy+=(2.*uv-1.)*2.*r*gl_Position.w/screen;
      }
    }`;
  const fs=`#version 300 es
    precision highp float;
    uniform vec3 eye;
    uniform float dusk;
    in vec2 uv;
    in vec3 p;
    flat in float kind,pulse;
    out vec4 color;
    void main(){
      float dist=length(eye-p);
      float lit=dusk*smoothstep(8.,19.,dist)*(1.-smoothstep(132.,246.,dist));
      if(kind==5.){
        vec2 q=2.*uv-1.;
        float d2=dot(q,q);
        float glow=.26*exp(-5.6*d2)+.44*exp(-37.*d2);
        vec3 halo=vec3(1.,.674,.086)*glow+vec3(1.,1.,.57)*exp(-267.*d2);
        color=vec4(halo*lit*pulse,0.);
        return;
      }
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      float rim=1.-abs(dot(N,normalize(eye-p)));
      float key=max(0.,dot(N,normalize(vec3(-.43,.83,-.25))));
      float alpha=lit;
      vec3 ink=vec3(.031,.017,.022)+vec3(.086,.14,.18)*key;
      if(kind==1.)ink+=vec3(.53,.154,.038)*(.52+.55*key);
      if(kind==2.){
        float seam=smoothstep(.025,.104,abs(uv.y-.49));
        ink+=mix(vec3(.235,.081,.021),vec3(1.,1.,.396),pulse)*(.84+.16*seam);
      }
      if(kind==3.)ink+=vec3(.16,.092,.034)*(.86+.14*sin(uv.x*33.));
      if(kind==4.){
        float rib=smoothstep(.88,.99,cos(uv.y*39.-5.*uv.x));
        alpha*=.25+.25*rim+.27*rib;
        ink=vec3(.52,.72,.79)+vec3(.41,.21,.012)*pulse;
      }
      ink+=vec3(.18,.27,.32)*rim*rim;
      color=vec4(ink,alpha);
    }`;
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=name=>gl.getUniformLocation(program,name);
  const matrix=loc('vp'),camera=loc('eye'),size=loc('screen'),dusk=loc('dusk');
  const vao=gl.createVertexArray(),stream=gl.createBuffer(),rows=new Float32Array(flies.length*8);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,stream);gl.bufferData(gl.ARRAY_BUFFER,rows.byteLength,gl.STREAM_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i+2);gl.vertexAttribPointer(i+2,4,gl.FLOAT,false,32,i*16);
    gl.vertexAttribDivisor(i+2,1);
  }
  gl.bindVertexArray(null);
  // Use the same drifting positions and flash phase on the forest
  // materials. Limit light count independently of the visible population.
  const glow=new Float32Array(32);
  function draw({vp,eye,time,sunlight,twilight}){
    const strength=twilight?Math.min(1,twilight[0]+.49*twilight[1]):0;
    if(strength<.001||eye[2]>202)return;
    let n=0;
    for(const h of flies){
      if((h.x-eye[0])**2+(h.z-eye[2])**2>265**2)continue;
      const t=time*h.f,a=.274*t+h.a,b=.173*t+h.b;
      const x=h.x+h.span*sin(a),y=h.y+2.43*sin(.32*t+h.b)+.71*sin(t+h.a);
      const z=h.z+h.span*cos(b),depth=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
      if(depth<5||depth>252||
        Math.abs(vp[0]*x+vp[4]*y+vp[8]*z+vp[12])>depth+13||
        Math.abs(vp[1]*x+vp[5]*y+vp[9]*z+vp[13])>depth+13)continue;
      // Drift along a slowly wandering loop. No independent wall clock
      // or random samples, including on resume and while paused.
      const heading=Math.atan2(-.173*sin(b),.274*cos(a));
      const pulse=.115+.885*(.5+.5*cos(time*h.period+h.a+.32*sin(b)))**3;
      rows[n++]=x;rows[n++]=y;rows[n++]=z;rows[n++]=h.size;
      rows[n++]=cos(heading);rows[n++]=sin(heading);
      rows[n++]=.35+.54*sin(19*t+h.b);rows[n++]=pulse;
    }
    if(!n)return;
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,stream);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,rows,0,n);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.uniform2f(size,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.uniform1f(dusk,strength*(1-.77*(sunlight?.[1]||0)));
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.drawElementsInstanced(gl.TRIANGLES,body,gl.UNSIGNED_SHORT,0,n/8);
    gl.depthMask(false);
    gl.drawElementsInstanced(gl.TRIANGLES,edge-body,gl.UNSIGNED_SHORT,2*body,n/8);
    // Only the tiny light spill uses additive blending. The billboard
    // shares the abdominal depth so soil, roots and traffic mask it.
    gl.blendFunc(gl.ONE,gl.ONE);
    gl.drawElementsInstanced(gl.TRIANGLES,indices.length-edge,gl.UNSIGNED_SHORT,2*edge,n/8);
    gl.disable(gl.BLEND);gl.depthMask(true);gl.bindVertexArray(null);gl.useProgram(null);
  }
  draw.light=({eye,time,sunlight,twilight})=>{
    const strength=Math.min(1,twilight[0]+.49*twilight[1])*(1-.77*sunlight[1]);
    const near=[];
    for(const h of flies){
      if((h.x-eye[0])**2+(h.z-eye[2])**2>125**2)continue;
      const t=time*h.f,a=.274*t+h.a,b=.173*t+h.b;
      const x=h.x+h.span*sin(a),y=h.y+2.43*sin(.32*t+h.b)+.71*sin(t+h.a),z=h.z+h.span*cos(b);
      const d=Math.hypot(x-eye[0],y-eye[1],z-eye[2]);
      const pulse=.115+.885*(.5+.5*cos(time*h.period+h.a+.32*sin(b)))**3;
      const power=2.35*pulse*strength*Math.min(1,Math.max(0,(115-d)/42));
      near.push({x,y,z,power,score:power/(300+d*d)});
    }
    near.sort((a,b)=>b.score-a.score);glow.fill(0);
    for(const [i,p] of near.slice(0,8).entries())glow.set([p.x,p.y,p.z,p.power],4*i);
    twilight.glow=glow;
  };
  return draw;
}
