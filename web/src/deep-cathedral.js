// A wild colony of pleated, light-emitting fungi in the deep garden.
// The fruit bodies belong to the vault. All edible portions and actual
// cultures remain on the ground and are drawn only by deepFurnish.
function deepCathedralMesh(r){
  const {cos,sin,PI,hypot,sqrt}=Math,tau=2*PI;
  let state=623155;
  const random=()=>(state=Math.imul(state,1664525)+1013904223>>>0)/4294967296;
  const vertices=[],index=[],glow=[];
  function record(out,p,u,v,material,seed,hub){
    // Pull the high parts inward under the same cubic dome used
    // by deepCave. Reserve room for its irregular stone relief.
    function fit([x,y,z]){
      const dx=x-r.x,dz=z-r.y;
      const d=hypot(dx/r.rx,dz/r.ry);
      const maxD=Math.cbrt(1-((y+4)/50)**2);
      const minD=hub&&hub[1]>=20?0:.918-Math.max(0,y-13)*.036;
      const k=Math.max(minD,Math.min(d,maxD))/d;
      return [r.x+dx*k,y,r.y+dz*k];
    }
    p=fit(p);
    if(hub)hub=fit(hub);
    out.push(...p,u,v,material,seed,
      hub?p[0]-hub[0]:0,hub?p[1]-hub[1]:0,hub?p[2]-hub[2]:0);
  }
  function sheet(h,w,material,seed,at,hub){
    for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
      const k=vertices.length/10;
      record(vertices,at(j/h,i/w),j/h,i/w,material,seed,hub);
      if(i&&j)index.push(k-w-2,k-1,k,k-w-2,k,k-w-1);
    }
  }
  const offset=([x,y,z],dx,dy,dz)=>[x+dx,y+dy,z+dz];
  const wall=(a,d,y)=>[r.x-r.rx*d*cos(a),y,r.y+r.ry*d*sin(a)];
  // Swept stems with transported ring sections. Lower shafts rise close
  // to the clay well outside the .82-radius bed ring. Only the crown
  // bends into the vault and spreads over the active floor.
  function cord(path,radius,phase,steps=12,sides=8,material=0,hub=null){
    sheet(steps,sides,material,phase,(t,v)=>{
      const [x,y,z]=path(t),a=path(t-.002),b=path(t+.002);
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
      const len=hypot(dx,dy,dz)||1,k=hypot(dx,dy)||1;
      const s=sin(v*tau)*radius(t),c=cos(v*tau)*radius(t);
      return [x-c*dy/k-s*dx*dz/(k*len),y+c*dx/k-s*dy*dz/(k*len),z+s*k/len];
    },hub);
  }
  function cap(hub,radius,phase,slant,big){
    // Each scalloped radial ridge folds back under the fruit body into
    // a luminous gill. The upper lip and underside share the same rim.
    const width=big?84:36,n=big?21:9;
    function skin(u,v,under){
      const a=tau*v,f=sin(5*a+phase)+.43*cos(9*a-.7*phase);
      const lip=.048*f+.027*sin(n*a);
      const w=u*radius*(1+lip);
      const ribs=.5-.5*cos(n*a);
      const shape=under?-.41*(1-u)**2-.11*(1-u)-.053*ribs*sin(u*PI):
        .39*(1-u*u)+.017*ribs*u;
      const drape=(.095*f-.132)*u*u+.094*u*sin(a*3+phase);
      return offset(hub,w*cos(a),radius*(shape+drape)+w*slant*cos(a),w*sin(a));
    }
    sheet(8,width,1,phase,(u,v)=>skin(u,v,false),hub);
    sheet(9,width,2,phase,(u,v)=>skin(u,v,true),hub);
    sheet(1,width,2,phase,(u,v)=>skin(1,v,!!u),hub);
    // Suspend iridescent resin beads from gill tips. Their attachments
    // have identical radial growth in the vertex shader.
    for(let j=0;j<(big?18:4);j++){
      const v=(j+.4*random())/(big?18:4);
      const anchor=skin(.94,v,true),len=Math.max(.3,Math.min(anchor[1]-14.4,(.07+.44*random()**2)*radius));
      const end=offset(anchor,.12,-len,.17*cos(tau*v));
      const w=.14+random()*(big ? .25 : .13);
      cord(t=>offset(anchor,.12*t,-t*len,.17*cos(tau*v)*t),()=>w*.28,phase,2,4,3,hub);
      sheet(5,6,4,phase,(t,v)=>{
        const size=w*sqrt(t*(1-t))*(2.65-t);
        return offset(end,size*cos(tau*v),w*(t-.45)*3.71,size*sin(tau*v));
      },hub);
      if(j%2===0)record(glow,end,w*8,0,5,phase,hub);
    }
    record(glow,offset(hub,.61*radius,-radius*.24,0),radius*1.65,0,5,phase,hub);
  }
  // Five trunks are rooted in the outer clay. Uneven heights allow
  // the middle crown to read between the two banks of younger caps.
  const crowns=[
    [-.84,80,23,-47,8.4],[-.50,89,26,-26,10.9],
    [-.065,89,31,-3,14.7],[.38,87,23,22,10.6],[.81,75,25,43,8.7]
  ];
  for(const [a,x,height,z,size] of crowns){
    const phase=random()*tau,base=wall(a,.952,-3),tip=[r.x-x,height,r.y+z];
    const width=size*.245;
    function stem(t){
      const s=t*t*t;
      return offset(base,(tip[0]-base[0])*s, (height+3)*t+5.1*sin(PI*t),
        (tip[2]-base[2])*s+1.71*sin(t*tau));
    }
    const radius=t=>width*(1.22-.68*t+.12*cos(14*t+phase));
    cord(stem,radius,phase,24,19);
    for(let i=0;i<8;i++){
      const angle=t=>i*PI/4+.75*sin(5*t+phase);
      const twist=t=>offset(stem(t),radius(t)*cos(angle(t)),0,radius(t)*sin(angle(t)));
      cord(twist,t=>width*(.29-.17*t),phase+i,21,5,i%3?0:3);
    }
    cap(tip,size,phase,.16*sin(phase),true);
    // Smaller, side-bearing sprays taper towards the feet of each column.
    for(let i=0;i<7;i++){
      const side=i%2?1:-1,scale=2.2+random()*2.1;
      const base=stem(.43+i*.046);
      const dist=i===6?14:2.8+8*random();
      const h=2+random()*3;
      const arm=t=>offset(base,t*dist,h*t*t,side*t*(3.8+3.4*sin(phase+i)));
      cord(arm,t=>scale*(.29-.19*t),phase+i,7,6);
      cap(arm(1),scale,phase+i,.26,false);
    }
  }
  // Branching root toes and velvet amber corals join the column bases.
  // These fan sideways along the wall, always behind the working beds.
  for(const [a] of crowns){
    for(let j=0;j<11;j++){
      const side=j%2===0?-1:1;
      const phase=random()*tau,span=side*(.06+.2*random());
      const from=wall(a,.948,5+random()*5),to=wall(a+span,.943+random()*.036,-1);
      const toe=t=>offset(from,(to[0]-from[0])*t+1.28*sin(PI*t),
        (to[1]-from[1])*(1-(1-t)**2), (to[2]-from[2])*t+sin(t*PI));
      cord(toe,t=>1.38-.86*t,phase,9,6);
      for(let k=0;k<4;k++){
        const start=toe(.35+random()*.36),height=1.2+random()*4.3;
        const shoot=t=>offset(start,t*1.34,height*t,side*(t*2-.65*t*t));
        cord(shoot,t=>.25+.13*sin(t*PI),phase,4,5,0);
        const head=shoot(1);
        sheet(5,6,6,phase,(t,v)=>{
          const rr=1.28*sqrt(t*(1-t));
          return offset(head,rr*cos(v*tau),1.91*(t-.24),rr*sin(v*tau));
        });
      }
    }
  }
  return {points:new Float32Array(vertices.concat(glow)),index:new Uint32Array(index),
    offset:vertices.length/10,glints:glow.length/10};
}
function deepCathedral(gl,nest){
  const r=nest.find(q=>q.id===62&&q.type==='garden'&&q.level===9);
  if(!r)return ()=>{};
  const program=gl.createProgram();
  const vs=`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 form;
    layout(location=2) in vec3 extension;
    uniform mat4 vp;
    uniform float pixels;
    uniform vec3 bloom;
    ${deepRamp}
    out vec3 p;
    out vec2 st;
    flat out float kind,seed;
    void main(){
      st=form.xy;kind=form.z;seed=form.w;
      p=liftPoint(point-extension*(.29-.29*bloom.x));
      gl_Position=vp*vec4(p,1.);
      gl_PointSize=clamp(pixels*st.x/max(1.,gl_Position.w),1.,180.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    uniform vec3 eye,bloom;
    in vec3 p;
    in vec2 st;
    flat in float kind,seed;
    out vec4 color;
    void main(){
      vec3 ray=eye-p;
      float dist=length(ray);
      float fog=smoothstep(78.,231.,dist);
      float u=st.x,v=st.y;
      float pulse=.78+.15*sin(.61*bloom.z+seed)+.31*bloom.y;
      if(kind==5.){
        vec2 q=2.*gl_PointCoord-1.;
        float aura=max(0.,1.-dot(q,q));
        color=vec4(vec3(.29,.91,.66)*aura*aura*aura*.25*pulse*(1.-fog),0.);
        return;
      }
      vec3 V=normalize(ray),N=normalize(cross(dFdx(p),dFdy(p)));
      if(dot(N,V)<0.)N=-N;
      vec3 key=normalize(vec3(.69,.52,.46));
      float lit=.5+.5*dot(N,key),rim=1.-max(0.,dot(V,N));
      float gloss=max(0.,dot(N,normalize(key+V)));
      float gleam=pow(gloss,26.);
      vec3 rgb;
      if(kind==0.||kind==3.){
        float fibre=sin(96.*v+2.*cos(8.*u+seed));
        float grain=sin(228.*v+7.*sin(19.*u+seed));
        vec3 base=mix(vec3(.27,.067,.027),vec3(.95,.526,.219),.52+.39*sin(seed*2.));
        rgb=base*(.37+.57*lit+.101*fibre+.08*grain);
        rgb+=vec3(.32,.69,.77)*(.27*rim+.11*lit+.29*gleam);
        if(kind==3.)rgb+=vec3(.35,.83,.47)*(.35+.43*u)*pulse;
      }else if(kind==6.){
        rgb=mix(vec3(.48,.112,.032),vec3(1.,.714,.17),u*.73+.25*lit);
        rgb+=vec3(.53,.71,.34)*(.53*rim+.72*gleam);
      }else if(kind==4.){
        rgb=mix(vec3(.025,.32,.31),vec3(.91,1.,.62),.42+.42*lit+.31*rim);
        rgb=rgb*pulse+vec3(.72,.88,1.)*pow(gloss,8.);
      }else{
        float wave=6.283*(46.*v+.21*sin(22.*v+seed)+.17*u);
        float rib=pow(.5+.5*cos(wave),5.)*(1.-smoothstep(.6,3.7,fwidth(wave)));
        float line=sin(122.*u+3.*sin(17.*v+seed));
        float lip=smoothstep(.91,.995,u);
        float sheen=.46+.51*lit+.07*line;
        if(kind==1.){
          float ring=.5+.5*sin(37.*u+3.*sin(16.*v+seed)+seed);
          vec3 base=mix(vec3(.43,.055,.043),vec3(.99,.424,.093),.41*ring+.46*u);
          rgb=base*sheen+vec3(.92,.41,.13)*.19*rib;
        }else{
          vec3 gill=mix(vec3(.249,.051,.065),vec3(.024,.68,.545),smoothstep(.38,.95,u));
          rgb=gill*(sheen+.35*pulse)+vec3(.75,.88,.36)*rib*pulse;
          rgb+=vec3(.84,.285,.062)*(.67+.38*sin(seed))*(1.-u);
        }
        rgb=mix(rgb,vec3(1.,.94,.574)*pulse,lip);
        rgb+=vec3(.45,.59,.65)*(.31*rim*rim+.41*gleam);
      }
      color=vec4(mix(rgb,vec3(.046,.047,.055),fog),1.);
    }`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=name=>gl.getUniformLocation(program,name);
  const matrix=loc('vp'),viewer=loc('eye'),pixels=loc('pixels');
  const vao=gl.createVertexArray();
  let count=0,offset=0,glints=0;
  function upload(){
    const mesh=deepCathedralMesh(r);
    count=mesh.index.length;offset=mesh.offset;glints=mesh.glints;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh.points,gl.STATIC_DRAW);
    for(let i=0;i<3;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===1?4:3,gl.FLOAT,false,40,i===2?28:i*12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.index,gl.STATIC_DRAW);
  }
  const bloom=loc('bloom');
  return ({vp,eye,time=0})=>{
    if(!r.open||Math.abs(eye[0]-r.x)>r.rx+204||Math.abs(eye[2]-r.y)>r.ry+204)return;
    gl.useProgram(program);gl.bindVertexArray(vao);
    if(!count)upload();
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(viewer,deepLift(eye));
    gl.uniform1f(pixels,gl.drawingBufferHeight*.5*Math.hypot(vp[1],vp[5],vp[9]));
    // Stored food unfolds the skirts, maturing cultures brighten the
    // gills. Read actual work at render time, including paused replays.
    let activity=0;
    for(const b of r.beds||[]){
      const p=b.rounds.at(-1);
      if(p?.readyAt!=null||p?.arrivedAt==null)continue;
      activity+=p.tendedAt==null ? .25 : .25+.75*Math.min(1,Math.max(0,
        (time-p.tendedAt)/Math.max(1,p.fruitAt-p.tendedAt)));
    }
    const growth=Math.min(1,r.stock/20);
    gl.uniform3f(bloom,growth,Math.min(1,activity/5),time);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    gl.drawArrays(gl.POINTS,offset,glints);
    gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.useProgram(null);
  };
}
