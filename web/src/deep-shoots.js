// Physical deposits only. A reservation or a worker carrying a load does
// not change a bed. The existing Piper crown owns every harvest rank.
function deepShootState(r,c,time){
  const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t);
  const wet=c.water?.deliveredAt!=null,dry=c.compost?.deliveredAt!=null;
  const fed=c.paidAt!=null;
  const crop=r.flushes[0];
  const open=crop&&fed?ease((time-crop.grewAt)/21):0;
  const rise=fed?ease((time-c.paidAt)/12):0;
  const age=crop?time-crop.grewAt:0;
  // Copper scales separate on the real second flush, then harden
  // into green bracts. These are never additional harvestable leaves.
  const mature=crop?ease((age-17)/69):0;
  return {wet,dry,fed,open,rise,mature};
}

function deepSproutMap(ctx,rooms,time,z){
  const r=rooms.find(r=>r.shoots);
  if(!r||z<.14)return;
  const c=ctx;
  function oval(x,y,w,h,angle,ink){
    c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,angle,0,Math.PI*2);c.fill();
  }
  for(const bed of r.shoots.clusters){
    const {wet,dry,fed,open,rise,mature}=deepShootState(r,bed,time);
    c.save();c.translate(bed.x,bed.y);
    oval(.5,.6,7.25,5.75,0,'#190d08a8');
    oval(0,0,6.72,5.16,0,wet?'#294546':'#503422');
    if(wet){
      oval(-1,1,4.56,2.29,-.3,'#347989');
      oval(-2,.68,3,.49,-.33,'#90e4ee');
    }
    for(let i=0;i<13;i++){
      const t=i*2.4,d=5.9-.5*(i%3);
      const x=Math.cos(t)*d,y=Math.sin(t)*d*.74;
      oval(x,y,1.5,.7,t+.9,i%3?'#935a36':'#c88146');
      if(dry){
        const size=i<10?3.2:.83,u=1.8+Math.cos(t)*size,v=Math.sin(t)*size*.71;
        oval(u,v,1.74,1.1,t,'#38160e');
        oval(u-.09,v-.51,1.46,.73,t,i%2?'#aa542b':'#e39546');
      }
    }
    if(wet){
      oval(-3,1,1.68,1.35,-.35,'#61cff3');oval(-3.5,.6,.72,.42,-.42,'#f6ffff');
    }
    c.translate(0,-3.8);
    const n=fed?5:3;
    for(let j=0;j<n;j++){
      c.save();c.rotate(Math.PI*2*j/n+Math.PI*.5+.37);
      const length=fed?2.8+2*rise+2.4*open:2.33;
      const w=fed?.79+.58*rise+1.08*open:.84;
      c.scale(w,length);
      const g=c.createLinearGradient(0,0,0,-1);
      g.addColorStop(0,fed?'#475b19':'#60351f');
      g.addColorStop(.62,!fed?'#aa6a39':open<.13?'#b0c931':j%2||mature>.64?'#7cbe3b':'#ee7138');
      g.addColorStop(1,fed?'#f5f07b':'#eab76a');
      c.fillStyle=g;c.beginPath();c.moveTo(0,0);
      c.bezierCurveTo(-1.82,.06,-.75,-.68,0,-1);
      c.bezierCurveTo(.78,-.71,1.65,.09,0,0);c.fill();
      c.strokeStyle='#ffe299';c.lineWidth=.17;c.beginPath();c.moveTo(0,0);c.lineTo(0,-.93);c.stroke();
      c.restore();
    }
    oval(0,0,.82,1.21,.13,fed?'#ffe56b':'#d3803a');
    c.restore();
  }
}

function deepSprouts(gl,rooms){
  const r=rooms.find(r=>r.shoots);
  if(!r)return ()=>{};
  const program=gl.createProgram();
  function shader(type,src){
    const sh=gl.createShader(type);
    gl.shaderSource(sh,src);gl.compileShader(sh);
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
    gl.attachShader(program,sh);gl.deleteShader(sh);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 form;
    layout(location=2) in float meta;
    uniform mat4 vp;
    uniform vec3 growth;
    uniform vec2 center;
    out vec3 p;
    out vec2 uv;
    flat out float kind,seed;
    void main(){
      uv=form.xy;kind=form.z;seed=meta;
      p=point;
      if(kind>=4.){
        // Open along the petiole instead of scaling a flat silhouette.
        float fan=growth.y;
        float rise=growth.x;
        vec2 root=vec2(0.,-3.8);
        if(kind==5.){
          float theta=seed;
          vec2 axis=vec2(cos(theta),sin(theta)),side=vec2(-axis.y,axis.x);
          float t=uv.x,v=uv.y;
          float profile=pow(max(.0001,sin(3.14159*pow(t,.68))),.62);
          float w=(.64+.9*rise+1.19*fan)*profile;
          float bend=sin(3.14159*t);
          float h=2.1+rise*(2.8+1.3*cos(3.*seed));
          p.xz=root+axis*((1.9+rise+4.16*fan)*t+(.5+.71*fan)*bend)
                +side*w*v;
          p.y=1.21+3.2*rise+h*t*(1.-.66*fan)+bend*(.61+1.66*fan)
              +w*(.41*abs(v)-.65*v*v+.07*cos(28.*t+v*3.));
        }else{
          p.y=.4+(p.y-.4)*(1.+1.81*rise);
        }
      }
      p.xz+=center;
      gl_Position=vp*vec4(p,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepNight}
    ${deepSun}
    uniform vec3 eye,growth;
    uniform float opacity;
    in vec3 p;
    in vec2 uv;
    flat in float kind,seed;
    out vec4 color;
    void main(){
      vec3 V=normalize(eye-p),N=normalize(cross(dFdx(p),dFdy(p))),L=sunDirection();
      if(dot(N,V)<0.)N=-N;
      float t=uv.x,v=abs(uv.y);
      float gap=sunGap(p),diff=dot(N,L),glint=max(0.,dot(normalize(V+L),N));
      float rough=sin(p.x*12.+sin(p.z*17.))*sin(p.y*19.+p.z*14.);
      vec3 ink;
      if(kind==5.){
        float line=t*6.4-1.26*pow(v,1.6)+.08*cos(t*12.);
        float branch=1.-smoothstep(.025,.05+fwidth(line),abs(fract(line+.5)-.5));
        float rib=1.-smoothstep(.027,.054+fwidth(uv.y),v);
        float lip=smoothstep(.87,.96,v);
        vec3 green=mix(vec3(.21,.47,.055),vec3(.83,.93,.19),t);
        vec3 young=mix(vec3(.64,.104,.045),vec3(1.,.63,.115),t);
        float copper=step(0.,cos(seed*2.))*(1.-growth.z)*growth.y;
        ink=mix(green,young,copper);
        ink=mix(ink,vec3(1.,.94,.56),.65*rib+.3*branch*(1.-v)+.45*lip);
        ink*=.79+.33*max(0.,diff)+.48*max(0.,-diff)+.045*rough+.05*sin(line*6.28);
        ink+=.41*pow(glint,28.);
      }else if(kind==3.){
        float edge=1.-abs(dot(V,N));
        ink=mix(vec3(.054,.369,.65),vec3(.63,.98,1.),edge*edge+.54*t);
        ink+=.28*pow(glint,9.)+1.07*pow(glint,81.);
      }else{
        ink=mix(vec3(.231,.116,.061),vec3(.67,.352,.135),.49+.39*sin(seed*4.)+.14*rough);
        if(kind==1.)ink*=.41;
        if(kind==2.)ink=mix(vec3(.295,.071,.028),vec3(1.,.563,.194),t*(.86+.17*rough));
        if(kind==4.)ink=mix(vec3(.237,.443,.057),vec3(.84,.89,.206),t);
        if(kind==6.)ink=mix(vec3(.434,.15,.026),vec3(1.,.82,.194),t);
        ink*=.78+.57*max(0.,diff)+.13*rough;
      }
      ink*=sunTint(gap)*(.81+.36*gap);
      float d=length(eye-p);
      if(d>156.)discard;
      color=vec4(mix(nightGrade(ink,1.),nightHaze(),smoothstep(24.,300.,d)),
        (kind>=4.?opacity:1.)*(1.-smoothstep(112.,156.,d)));
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=name=>gl.getUniformLocation(program,name);
  const view=loc('vp'),camera=loc('eye'),growth=loc('growth'),center=loc('center'),opacity=loc('opacity');
  const light=deepSunBinding(gl,program),verts=[],ids=[],tau=2*Math.PI;
  function surface(kind,seed,m,n,shape){
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const t=i/m,v=j/n,k=verts.length/7;
      verts.push(...shape(t,v),t,2*v-1,kind,seed);
      if(i&&j)ids.push(k-1,k,k-n-1,k-n-1,k-n-2,k-1);
    }
  }
  function pebble(kind,x,y,z,w,h,d,a){
    surface(kind,a,kind===3?10:5,kind===3?16:7,(t,v)=>{
      const u=t*2-1;
      const f=Math.sqrt(1-u*u)*(kind<3?1+.14*Math.sin(3*tau*v+a):1);
      const l=w*f*Math.cos(tau*v),b=d*f*Math.sin(tau*v);
      return [x+l*Math.cos(a)-b*Math.sin(a),y+h*u,z+l*Math.sin(a)+b*Math.cos(a)];
    });
  }
  const layers={};
  function layer(key,draw){
    const start=ids.length;
    draw();layers[key]=[ids.length-start,start*2];
  }
  layer('bed',()=>{
    pebble(1,0,-.13,0,6.8,.56,5.1,0);
    for(let j=0;j<13;j++){
      const a=2.4*j,d=5.9-.5*(j%3);
      pebble(0,d*Math.cos(a),.19,d*Math.sin(a)*.74,1.62,.53+.17*Math.sin(a),.77,a+.91);
    }
    pebble(0,0,.59,-3.8,1.48,1.27,1.24,.44);
  });
  layer('water',()=>{
    pebble(3,-1,.34,1,4.56,.29,2.29,-.3);
    pebble(3,-3,.8,1,1.64,1.12,1.48,-.35);
    pebble(3,-1.4,.7,-.48,.64,.43,.51,.32);
  });
  layer('compost',()=>{
    for(let j=0;j<13;j++){
      const a=2.4*j,d=j<10?3.2:.83;
      pebble(2,1.8+d*Math.cos(a),j<10?.67:1.67,d*Math.sin(a)*.71,1.52,1.04,1.02,a);
    }
  });
  layer('shoot',()=>{
    pebble(4,0,1.23,-3.8,.44,1.12,.42,.71);
    for(let j=0;j<5;j++)surface(5,j*tau/5+.37,15,8,()=>[0,0,0]);
    pebble(6,0,2.22,-3.8,.53,.95,.58,.21);
  });
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
  for(let i=0;i<3;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===2?1:3,gl.FLOAT,false,28,12*i);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ids),gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  function draw(key){
    const [count,offset]=layers[key];
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_SHORT,offset);
  }
  return ({vp,eye,focus,time,tracked,sunlight})=>{
    if(Math.hypot(eye[0]-r.x,eye[2]-r.y+30)>198)return;
    gl.useProgram(program);light(sunlight);
    gl.uniformMatrix4fv(view,false,vp);gl.uniform3fv(camera,eye);
    gl.bindVertexArray(vao);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    for(const c of r.shoots.clusters){
      const {wet,dry,fed,open,rise,mature}=deepShootState(r,c,time);
      gl.uniform2f(center,c.x,c.y);gl.uniform3f(growth,rise,open,mature);
      // Fade stems between eye and worker. Keep the substrate visible
      // even when the planter is standing exactly on the drop point.
      let alpha=1;
      if(tracked!=null){
        const dx=focus[0]-eye[0],dz=focus[2]-eye[2];
        const x=c.x-eye[0],z=c.y-3.8-eye[2],length=Math.hypot(dx,dz)||1;
        const ahead=(x*dx+z*dz)/length;
        if(ahead>0&&ahead<length)alpha=Math.max(.09,Math.min(1,(Math.abs(x*dz-z*dx)/length-2)/5));
      }
      gl.uniform1f(opacity,alpha);
      draw('bed');
      if(wet)draw('water');
      if(dry)draw('compost');
      if(fed&&alpha>.1)draw('shoot');
    }
    gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.useProgram(null);
  };
}
