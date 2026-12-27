// The Guava ford uses the simulation's water level and survey position.
// Rain and expanding impact rings are clocked by replay time, never RAF.
function deepWeather(gl,rooms){
  const ford=rooms.find(r=>r.ford)?.ford;
  if(!ford)return ()=>{};
  const program=gl.createProgram();
  function compile(kind,source){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  compile(gl.VERTEX_SHADER,`#version 300 es
    uniform mat4 vp;
    uniform vec3 eye;
    uniform vec4 bank;
    uniform float clock,level;
    uniform highp int kind;
    out vec2 uv;
    out vec3 world;
    flat out float alpha,age,seed;
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    void main(){
      vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2);
      uv=2.*corner-1.;
      world=vec3(0.);
      alpha=1.;age=0.;seed=0.;
      if(kind==0){
        gl_Position=vec4(uv,0.,1.);
        return;
      }
      mat2 turn=mat2(bank.z,bank.w,-bank.w,bank.z);
      float width=3.+36.*level;
      if(kind==1){
        world.xz=bank.xy+turn*(uv*vec2(width,128.));
        world.y=.08+level*level*1.18;
      }else{
        // World-locked shower. The same drop reaches the ground, sends
        // up a pair of beads and spreads into an annular capillary wave.
        int id=gl_InstanceID;
        vec2 cell=floor(eye.xz/5.)+vec2(id%32-16,id/32-16);
        float speed=1.32+hash(cell+9.)*.85;
        float tick=clock*speed+hash(cell);
        float t=fract(tick);
        vec2 hit=5.*(cell+vec2(hash(cell+floor(tick)),hash(cell-floor(tick)-11.)));
        vec2 q=transpose(turn)*(hit-bank.xy);
        float ford=1.-smoothstep(.86,1.,length(q/vec2(width,128.)));
        float floorY=.064+ford*(.09+level*level*1.18);
        float dist=distance(eye.xz,hit);
        alpha=(1.-smoothstep(48.,76.,dist))*smoothstep(3.,12.,dist)*smoothstep(25.,69.,-hit.y);
        float splash=clamp((t-.64)/.36,0.,1.);
        float gust=hash(cell+43.);age=splash;seed=gust;
        if(kind==2){
          float y=42.*(1.-t/.64)+corner.y*(3.+5.*gust);
          vec2 side=normalize(vec2(eye.z-hit.y,hit.x-eye.x)+vec2(.0001));
          world=vec3(hit.x,floorY,hit.y)+vec3(-.19,1.,.075)*y;
          world.xz+=uv.x*side*(.062+.0018*dist);
          alpha*=smoothstep(0.,.16,t)*(1.-smoothstep(.57,.665,t))*(.31+.42*gust);
        }else if(kind==3){
          world=vec3(hit.x,floorY,hit.y);
          world.xz+=uv*(.36+splash*(1.52+ford*1.94));
          alpha*=step(.64,t)*(1.-splash)*(.21+.47*ford);
        }else{
          vec2 side=normalize(vec2(eye.z-hit.y,hit.x-eye.x)+vec2(.0001));
          world=vec3(hit.x,floorY+corner.y*(.51+.94*gust),hit.y);
          world.xz+=side*uv.x*1.32;
          alpha*=step(.64,t)*(1.-smoothstep(.19,.42,splash))*(.48+.34*ford);
        }
        if(alpha<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
      }
      gl_Position=vp*vec4(world,1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    uniform highp int kind;
    uniform vec3 eye;
    uniform float clock,level,storm;
    in vec2 uv;
    in vec3 world;
    flat in float alpha,age,seed;
    out vec4 color;
    void main(){
      if(kind==0){
        color=vec4(.024,.093,.159,storm*(.35+.075*uv.y));
      }else if(kind==1){
        float flow=uv.y*47.+clock*2.;
        float edge=length(vec2(uv.x,uv.y*uv.y))+.038*sin(flow*.41)+.024*sin(flow*1.64+uv.x*3.);
        if(edge>=1.)discard;
        vec3 view=normalize(eye-world);
        vec2 p=world.xz;
        float a=sin(p.x*.77+p.y*.41+clock*2.1);
        float b=sin(p.y*1.61+p.x*.31+clock*3.7+.4*a);
        float c=sin(p.x*2.84-p.y*1.23+clock*3.1+1.21*b);
        vec3 n=normalize(vec3(.091*a+.054*c,1.,.082*b-.042*c));
        vec3 ray=reflect(-view,n);
        float sky=smoothstep(-.12,.47,ray.y+.13*sin(ray.x*18.+ray.z*7.));
        float fresnel=pow(1.-max(0.,dot(n,view)),3.);
        vec3 water=mix(vec3(.044,.199,.20),vec3(.49,.76,.81),sky*(.52+.48*fresnel));
        float sheen=pow(max(0.,dot(ray,normalize(vec3(-.44,.48,-.82)))),38.);
        water+=vec3(.76,.85,.88)*(sheen+.23*smoothstep(.88,.99,c)*sky);
        float foam=smoothstep(.83,.97,edge);
        water+=vec3(.37,.48,.46)*foam*(.46+.54*b);
        color=vec4(water,(.48+.31*fresnel+.13*level)*(1.-smoothstep(.965,1.,edge))
          *smoothstep(0.,.23,level)*(1.-smoothstep(115.,265.,distance(eye,world))));
      }else{
        float glow;
        if(kind==2)glow=(1.-abs(uv.x))*(.65-.35*uv.y);
        else if(kind==3){
          float r=length(uv);
          glow=1.-smoothstep(.025,.08+min(.33,fwidth(r)),abs(r-.79));
        }else{
          float t=age*2.5;
          vec2 bead=vec2(uv.x,uv.y*.5+.5);
          float y=3.45*t*(1.-t);
          vec2 a=bead-vec2(-t*.67,y*(.26+.41*seed));
          vec2 b=bead-vec2(t*.76,y*(.84-.45*seed));
          vec2 c=bead-vec2(t*(seed-.5),y);
          float d=min(length(a),min(length(b),length(c)));
          glow=1.-smoothstep(.036,.107+min(.09,fwidth(d)),d);
        }
        color=vec4(.78,.94,1.,alpha*glow*storm);
      }
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=k=>gl.getUniformLocation(program,k);
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),bank=loc('bank'),clock=loc('clock');
  const level=loc('level'),storm=loc('storm'),kind=loc('kind');
  return ({vp,eye,time})=>{
    if(!ford.level||eye[2]>-24)return;
    gl.useProgram(program);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
    gl.uniform4f(bank,ford.x,ford.y,Math.cos(ford.angle),Math.sin(ford.angle));
    gl.uniform1f(clock,time);gl.uniform1f(level,ford.level);
    gl.uniform1f(storm,Math.min(1,ford.level*2,(-24-eye[2])/43));
    gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.uniform1i(kind,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    if(Math.hypot(eye[0]-ford.x,eye[2]-ford.y)<392){
      gl.uniform1i(kind,1);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    }
    for(let i=2;i<=4;i++){
      gl.uniform1i(kind,i);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,1024);
    }
    gl.depthMask(true);gl.disable(gl.BLEND);gl.useProgram(null);
  };
}

// Draw below the live workers, so a scout at the waterline stays readable
// on a phone. The storm stops at the sill and never tints the galleries.
function deepRainMap(c,rooms,time,scale){
  const ford=rooms.find(r=>r.ford)?.ford;
  if(!ford?.level)return;
  const m=c.getTransform(),left=-m.e/m.a,top=-m.f/m.d;
  if(top>=-24)return;
  const w=c.canvas.width/m.a,h=Math.min(-24-top,c.canvas.height/m.d);
  const storm=Math.min(1,2*ford.level);
  c.save();
  c.beginPath();c.rect(left,top,w,h);c.clip();
  c.globalAlpha=storm*.33;c.fillStyle='#041e31';c.fillRect(left,top,w,h);
  c.save();c.translate(ford.x,ford.y);c.rotate(ford.angle);
  const width=3+36*ford.level;
  c.beginPath();
  for(const side of [1,-1])for(let j=0;j<=72;j++){
    const y=side*(j/36-1);
    const wave=.047*Math.sin(y*23+time*.74)+.029*Math.sin(y*64+time*2.9);
    c.lineTo(side*width*(1+wave)*Math.sqrt(1-y**4),128*y);
  }
  c.closePath();
  c.globalAlpha=Math.min(1,ford.level*4);
  c.strokeStyle='#0d2728';c.lineWidth=2.5;c.stroke();
  const pool=c.createLinearGradient(-width,0,width,0);
  ['#efedbd','#5eb7b9','#1b6575','#10394c','#42909c','#c2f4ec'].forEach((v,i)=>pool.addColorStop(i/5,v));
  c.fillStyle=pool;c.fill();c.clip();
  c.strokeStyle='#cdfdff';c.lineWidth=Math.max(.38,.61/scale);
  for(let i=0;i<64;i++){
    const y=(i*37+time*11)%262-131,x=width*.89*Math.sin(i*26.31);
    const t=(i*.631+time*1.13)%1;
    c.globalAlpha=.68*(1-t)*storm;
    c.beginPath();c.ellipse(x,y,1+6*t,1+9*t,.12,0,Math.PI*2);c.stroke();
  }
  c.restore();
  // Stable cells over the visible portion of the grove.
  const pitch=Math.max(14,43/scale);
  c.lineWidth=Math.max(.11,.84/scale);c.strokeStyle='#dcf6ff';
  c.globalAlpha=.48*storm;c.beginPath();
  for(let i=Math.floor(left/pitch)-1;i<=(left+w)/pitch;i++){
    for(let j=Math.floor(top/pitch)-1;j<=(top+h)/pitch;j++){
      const phase=(i*73.1+j*173.8)+time*2.3;
      const seed=Math.sin(Math.floor(phase)+i*24.7+j*4.1)*4531;
      const f=phase-Math.floor(phase);
      const x=pitch*(i+seed-Math.floor(seed)+.16*f);
      const y=pitch*(j+.51+.47*Math.sin(seed)+.4*f);
      if(f<.68){
        c.moveTo(x,y);c.lineTo(x+pitch*.061,y+pitch*.14);
      }else if(scale>.54){
        c.moveTo(x+pitch*(f-.68)*.29,y);
        c.arc(x,y,pitch*(f-.68)*.29,0,Math.PI*2);
      }
    }
  }
  c.stroke();c.restore();
}
