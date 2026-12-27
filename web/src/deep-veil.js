// A wild mycelial veil on the upper vault. The stock, culture beds
// and landing are entirely separate and remain on the floor below.
function deepVeilMesh(r){
  const {cos,sin,PI,sqrt,hypot}=Math,tau=2*PI;
  let seed=6704;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const vertices=[],faces=[],lights=[];
  function surface(rows,cols,kind,phase,shape){
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const t=j/rows,v=i/cols,n=vertices.length/7;
      vertices.push(...shape(t,v),t,v,kind,phase);
      if(i&&j)faces.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1);
    }
  }
  function at(a,d,y){return [r.x+r.rx*d*cos(a),y,r.y+r.ry*d*sin(a)]}
  function add([x,y,z],a,l,h){return [x+l*cos(a),y+h,z+l*sin(a)]}
  // Same analytic arch and relief as deepCave, on the side opposite
  // the access tunnel. Bury stalk ends slightly past the tile samples.
  function roof([x,,z]){
    const d=hypot((x-r.x)/r.rx,(z-r.y)/r.ry);
    const warp=.82*sin(.33*x+.44*z)+.57*cos(.58*x-.29*z)+.63*sin(.15*x-.26*z);
    return 50*sqrt(Math.max(0,1-d**3))+.84*warp+.94*sin(.087*x+.072*z);
  }
  function cord(p,q,w,end,bow,phase,steps=8){
    const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2];
    const angle=Math.atan2(dz,dx),u=cos(angle),v=sin(angle);
    const range=hypot(dx,dz),len=hypot(range,dy)||1;
    function center(t){
      const wave=sin(PI*t),curl=wave*bow*.51*sin(4*t+phase);
      return [p[0]+dx*t-v*curl,p[1]+dy*t-bow*wave,p[2]+dz*t+u*curl];
    }
    surface(steps,w>.5?7:4,0,phase,(t,s)=>{
      const [x,y,z]=center(t),a=tau*s;
      const radius=(w+(end-w)*t)*(1+.097*cos(11*t+phase));
      const b=radius*cos(a),c=radius*sin(a);
      return [x-v*b+u*c*dy/len,y-c*range/len,z+u*b+v*c*dy/len];
    });
    return center;
  }
  // Suspended amber tips and their very fine attachment threads.
  function tassel(p,length,rich){
    const phase=rand()*tau,rad=(rich?.36:.19)+rand()**1.32*.45;
    length=Math.min(length,p[1]-23.7);
    if(length<1)return;
    const q=add(p,phase,.28+length*.19,-length);
    const thread=cord(p,q,rad*.42,rad*.18,.64,phase,4);
    if(length>8&&rich){
      const a=thread(.4);
      tassel(a,3+rand()*4,false);
    }
    surface(4,6,3,phase,(t,v)=>{
      const w=rad*sqrt(4*t*(1-t))*(1.22-.56*t);
      return add(q,v*tau,w,rad*(t-.38)*(3.11+.54*sin(phase)));
    });
    if(rich)lights.push(...q,rad,phase,4,0);
  }
  // Fold a thin fan over itself, from the russet top through the
  // pale scalloped lip and back along the fine radial gills.
  function fan(base,a,size,phase){
    const width=1.32+.23*cos(phase);
    function cap(t,v,lower){
      const angle=a+(v-.5)*width*2;
      const scallop=.06*sin(17*v+phase)+.03*cos(45*v)+.021*sin(71*v);
      const span=size*t*(1+scallop)*(.69+.31*sin(v*PI));
      const curl=.16*sin(t*PI)+(.078+.085*sin(14*v+phase)+scallop)*t*t;
      const thick=(.16-.145*t)*(lower?1:0);
      return add(base,angle,span,size*(curl-thick+.115*t));
    }
    for(let face=0;face<2;face++)surface(6,30,1+face,phase,(t,v)=>cap(t,v,face));
    surface(1,30,2,phase,(t,v)=>cap(1,v,t));
    for(let j=0;j<8;j++){
      const p=cap(.77+.21*rand(),(j+.4)/8,1);
      tassel(p,1.4+rand()*8,j%3===1);
    }
  }
  // Bracket tiers and branching ropes at the back of the chamber.
  for(let i=0;i<10;i++){
    const a=-1.84+i*.392+.07*rand();
    const tip=at(a,.925,26+rand()*2);
    const root=at(a+.04,.68,0);
    root[1]=roof(root)+2.8;
    const stem=cord(root,tip,2.87,1.82,1.1,a,12);
    // A coarse runner tunnels back into the clay. Two fine seams
    // merge with it as the low branches turn outward into the caps.
    for(const side of [-1,1]){
      const q=at(a+side*.092,.854,0);
      q[1]=roof(q)+2;
      cord(stem(.52),q,1.18,.71,.95,a);
    }
    for(let j=0;j<3;j++){
      const p=stem(.39+j*.259),turn=a+PI+(j-1)*.86+.27*cos(7*a);
      const q=add(p,turn,6.5+j*2.31,1.54+sin(a*7+j));
      cord(p,add(q,turn,1.34,.34),1.52,.93,.83,a);
      fan(q,turn,6+rand()*5+(j===1?6:0),rand()*tau);
    }
  }
  // Drapes span the actual dome, with short forks and denser pools
  // of suspended fruiting tips along the low folds.
  for(let i=0;i<15;i++){
    const a=-2.3+i*.32+.136*sin(i*9);
    const start=at(a,.48+.17*rand(),0),end=at(a+.58,.36+.28*rand(),0);
    start[1]=roof(start)+3;end[1]=roof(end)+3;
    const arch=cord(start,end,.78,.58,5.5+rand()*7.6,a,21);
    for(let j=0;j<9;j++){
      const t=.17+.67*j/8+.067*sin(j*4+a),p=arch(t);
      const q=add(p,a+(j%2?0:PI),3.5+rand()*5,-rand()*3.2);
      const fork=cord(p,q,.51,.13,1.2,a,6);
      if(!(j%2))cord(q,arch(t+.112),.102,.18,.83+sin(j+a),a,6);
      for(let k=0;k<3;k++){
        const b=fork(.2+k*.4);
        tassel(b,2.5+rand()**1.38*16,k===2);
      }
    }
  }
  return {points:new Float32Array(vertices.concat(lights)),index:new Uint32Array(faces),
    offset:vertices.length/7,glints:lights.length/7};
}

function deepVeil(gl,nest){
  const r=nest.find(r=>r.id===78&&r.type==='garden'&&r.level===2);
  if(!r||!nest.some(r=>r.level>8))return ()=>{};
  const program=gl.createProgram();
  const vs=`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 form;
    uniform mat4 vp;
    uniform float pixels;
    ${deepRamp}
    out vec3 p;
    out vec2 st;
    flat out float kind,seed;
    void main(){
      st=form.xy;kind=form.z;seed=form.w;
      p=liftPoint(point);
      gl_Position=vp*vec4(p,1.);
      gl_PointSize=clamp(pixels*st.x*11./max(1.,gl_Position.w),1.,128.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    uniform vec3 eye;
    in vec3 p;
    in vec2 st;
    flat in float kind,seed;
    out vec4 color;
    void main(){
      vec3 ray=eye-p;
      float dist=length(ray);
      float fog=smoothstep(63.,208.,dist);
      if(kind==4.){
        vec2 q=2.*gl_PointCoord-1.;
        float aura=max(0.,1.-dot(q,q));
        color=vec4(vec3(1.,.39,.084)*pow(aura,4.)*.29*(1.-fog),0.);
        return;
      }
      vec3 V=normalize(ray),N=normalize(cross(dFdx(p),dFdy(p)));
      if(dot(N,V)<0.)N=-N;
      vec3 key=normalize(vec3(-.66,-.46,.61));
      float lit=.5+.5*dot(N,key),rim=1.-max(0.,dot(V,N));
      float gloss=max(0.,dot(N,normalize(key+V)));
      float u=st.x,v=st.y;
      vec3 rgb;
      if(kind==0.){
        float fibre=sin(41.*v+2.*cos(6.*u+seed));
        vec3 base=mix(vec3(.374,.117,.048),vec3(.969,.734,.402),.45+.43*sin(seed*2.));
        rgb=base*(.46+.65*lit+.12*fibre);
        rgb+=vec3(.41,.69,.77)*(.27*rim+.112*lit+.33*pow(gloss,23.));
      }else if(kind==3.){
        float bead=pow(max(0.,1.-abs(u-.38)),2.);
        rgb=mix(vec3(.69,.181,.023),vec3(1.,.948,.496),bead+.13*lit);
        rgb+=vec3(.42,.31,.17)*pow(gloss,8.);
        rgb*=.84+.23*sin(seed)+.21*rim;
      }else{
        float phase=6.283*(29.*v+.58*sin(13.*v+seed)+.31*u);
        float grain=sin(111.*u+4.*sin(45.*v));
        float wave=.5+.5*cos(phase);
        float lip=smoothstep(.9,.987,u+.009*wave);
        if(kind==1.){
          float ring=.5+.5*sin(38.*u+2.*sin(9.*v)+seed);
          rgb=mix(vec3(.37,.089,.052),vec3(.931,.365,.09),.65*ring+.27*u);
          rgb*=.61+.52*lit+.08*grain;
        }else{
          float rib=pow(wave,3.)*(1.-smoothstep(.7,3.5,fwidth(phase)));
          vec3 core=mix(vec3(.48,.11,.048),vec3(1.,.62,.19),u);
          rgb=core*(.63+.56*lit+.064*grain);
          rgb+=vec3(.33,.241,.132)*rib;
        }
        rgb=mix(rgb,vec3(1.,.855,.476),lip);
        rgb+=vec3(.45,.59,.65)*(.29*rim*rim+.33*pow(gloss,18.));
      }
      color=vec4(mix(rgb,vec3(.066,.038,.029),fog),1.);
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
    const mesh=deepVeilMesh(r);
    count=mesh.index.length;offset=mesh.offset;glints=mesh.glints;
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,mesh.points,gl.STATIC_DRAW);
    for(let i=0;i<2;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3+i,gl.FLOAT,false,28,i*12);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.index,gl.STATIC_DRAW);
  }
  return ({vp,eye})=>{
    if(!r.open||Math.abs(eye[0]-r.x)>r.rx+204||Math.abs(eye[2]-r.y)>r.ry+204)return;
    gl.useProgram(program);gl.bindVertexArray(vao);
    if(!count)upload();
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(viewer,deepLift(eye));
    gl.uniform1f(pixels,gl.drawingBufferHeight*.5*Math.hypot(vp[1],vp[5],vp[9]));
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
    gl.depthMask(false);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    gl.drawArrays(gl.POINTS,offset,glints);
    gl.depthMask(true);gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.useProgram(null);
  };
}
