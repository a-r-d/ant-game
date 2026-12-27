// The rear wall of nursery 23, opposite the access passage. The bank
// follows the actual excavation ellipse. This mineral seam has no stock.
function deepGeodeMesh(r){
  const {cos,sin,PI}=Math,stone=[],glass=[];
  let seed=270026;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  // Use local coordinates until the last step to retain edge precision.
  function point(a,d,y){
    return [r.x+r.rx*d*cos(a),y,r.y+r.ry*d*sin(a)];
  }
  function emit(list,p,u,v,s){list.push(...p,u,v,s)}
  function strip(list,bottom,top,y,h,s){
    for(let j=0;j<bottom.length;j++){
      const k=(j+1)%bottom.length;
      const a=bottom[j],b=bottom[k],c=top[k],d=top[j];
      emit(list,a,0,y,s);emit(list,d,0,h,s);emit(list,c,1,h,s);
      emit(list,a,0,y,s);emit(list,c,1,h,s);emit(list,b,1,y,s);
    }
  }
  // Respect bends in the seeded approach. Reject an entire piece,
  // including its overhang, if it reaches across the gallery margin.
  function trimGallery(list,start){
    for(let i=start;i<list.length;i+=6){
      if(list[i]<r.x-29)continue;
      if(r.points.some(p=>(list[i]-p.x)**2+(list[i+2]-p.y)**2<29**2)){
        list.length=start;
        break;
      }
    }
  }
  // Angular ironstone nodules, with a shallow undercut at the waterline.
  function rock(a,d,width,height){
    const start=stone.length,base=point(a,d,-.85),s=rand(),phase=rand()*PI;
    let prev;
    for(const [t,k] of [[0,.81],[.31,1],[.78,.74],[1,.12]]){
      const ring=Array.from({length:8},(_,i)=>{
        const b=phase+i*PI/4;
        const w=width*k*(.84+.23*rand());
        return [base[0]+w*cos(b),base[1]+height*t*(.92+.13*rand()),base[2]+w*sin(b)*.69];
      });
      if(prev)strip(stone,prev,ring,0,1,s);
      prev=ring;
    }
    for(let i=1;i<7;i++)for(const j of [0,i+1,i])emit(stone,prev[j],0,1,s);
    trimGallery(stone,start);
  }
  // Long crystals rake toward the interior above the larvae. Their roots
  // stay inside the rock. Small changes of axis produce fan-shaped twins.
  function crystal(a,d,height,width,splay){
    const s=rand(),phase=rand()*PI,shoulder=.69+.1*rand();
    const lean=Math.min(.28,height*.009);
    const tip=point(a+splay,d-lean,height);
    const start=glass.length,base=point(a,d,.36);
    let prev,old;
    for(const [t,k] of [[0,.72],[.24,1],[shoulder,.93],[1,.055]]){
      const ring=Array.from({length:6},(_,i)=>{
        const b=phase+i*PI/3,w=width*k;
        return [base[0]*(1-t)+tip[0]*t+w*cos(b),base[1]*(1-t)+tip[1]*t,
          base[2]*(1-t)+tip[2]*t+w*sin(b)];
      });
      if(prev)strip(glass,prev,ring,old,t,s);
      prev=ring;old=t;
    }
    for(let i=1;i<5;i++)for(const j of [0,i+1,i])emit(glass,prev[j],.5,1,s);
    trimGallery(glass,start);
  }
  for(let i=0;i<60;i++){
    const a=3.05+2.01*i/59;
    rock(a,.937,4+3*rand(),5+6*rand());
    rock(a,.873,1+2*rand(),1.2+2*rand());
  }
  for(const [angle,h] of [[3.15,16],[3.41,27],[3.74,19],[4.08,23],[4.38,33],[4.6,18],[4.88,28],[5.04,13]]){
    for(let i=-2;i<=2;i++){
      const height=h*(1-Math.abs(i)*.23);
      crystal(angle+i*.038,.947,height,1.06+height*.129,i*.081+(rand()-.5)*.08);
    }
    for(let j=0;j<11;j++){
      const length=4+rand()*10;
      crystal(angle+(rand()-.5)*.24,.897+rand()*.023,length,.44+length*.088,(rand()-.5)*.18);
    }
  }
  return {data:new Float32Array(stone.concat(glass)),base:stone.length/6};
}

function deepGeode(gl,rooms){
  const room=rooms.find(r=>r.id===23&&r.level===8&&r.type==='nursery');
  if(!room||!rooms.some(r=>r.level>8))return ()=>{};
  const {data,base}=deepGeodeMesh(room);
  const program=gl.createProgram();
  const vs=`#version 300 es
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 surface;
    ${deepRamp}
    uniform mat4 vp;
    out vec3 p,uv;
    void main(){
      uv=surface;
      p=liftPoint(pos);
      gl_Position=vp*vec4(p,1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    in vec3 p,uv;
    uniform vec3 eye;
    uniform bool glass;
    out vec4 color;
    float hash(vec3 q){
      q=fract(q*.1031);q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main(){
      vec3 n=normalize(cross(dFdx(p),dFdy(p)));
      vec3 v=normalize(eye-p);
      vec3 l=normalize(vec3(-.44,.67,.53));
      float dist=distance(p,eye);
      float edge=1.-clamp(dot(n,v),0.,1.);
      float shine=max(0.,dot(n,normalize(v+l)));
      float fleck=hash(floor(p*7.));
      vec3 rgb;
      float alpha=1.;
      if(!glass){
        // Wet basalt fractures and narrow calcite seams.
        float seam=p.y+.31*p.x-.17*p.z+.43*sin(.79*p.z+sin(p.x))+.055*fleck;
        float vein=1.-smoothstep(.01,.086,abs(sin(seam)));
        float wet=max(0.,dot(reflect(-v,n),normalize(vec3(.42,.76,-.4))));
        rgb=mix(vec3(.075,.084,.112),vec3(.19,.32,.36),uv.z)*(.67+.43*dot(n,l)+.12*fleck);
        rgb+=vec3(.32,.44,.45)*(vein*.69+pow(wet,18.)+pow(shine,43.)+.36*edge*edge);
      }else{
        // Water-clear tips and blue growth zones. The second interface
        // shows through the first with its own angle-dependent glint.
        float h=uv.y;
        float bands=h*10.+uv.z*14.+.45*abs(uv.x-.5);
        float plane=1.-smoothstep(.01,.055,abs(sin(bands*3.14159)));
        float inside=.5+.5*sin(11.*uv.z+5.*dot(n,v)+bands*.83);
        float rib=min(uv.x,1.-uv.x);
        float width=clamp(fwidth(uv.x)*.84,.011,.075);
        float rim=1.-smoothstep(.0,width,rib);
        float pale=smoothstep(.39,1.,h);
        rgb=mix(vec3(.055,.13,.42),vec3(.026,.57,.87),inside*.63+uv.z*.37);
        rgb=mix(rgb,vec3(.49,.96,1.),pale*.8);
        rgb*=.58+.45*h+.29*dot(n,l);
        rgb+=vec3(.53,.94,1.)*(.09*plane+.44*edge*edge+.39*rim+.54*pow(shine,30.));
        rgb+=vec3(.94,.86,.61)*pow(shine,167.);
        alpha=(gl_FrontFacing?.55:.34)+.27*edge+.16*rim;
      }
      rgb=mix(rgb,vec3(.066,.038,.029),smoothstep(55.,190.,dist));
      color=vec4(rgb,alpha*smoothstep(1.,7.,dist));
    }`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const vao=gl.createVertexArray(),vbo=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
  gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,12*i);
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const loc=name=>gl.getUniformLocation(program,name);
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),glassLoc=loc('glass');
  return ({eye,vp})=>{
    if(!room.open||Math.abs(eye[0]-room.x)>room.rx+190||Math.abs(eye[2]-room.y)>room.ry+190)return;
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,deepLift(eye));
    gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.disable(gl.CULL_FACE);
    gl.uniform1i(glassLoc,0);gl.drawArrays(gl.TRIANGLES,0,base);
    gl.uniform1i(glassLoc,1);
    gl.enable(gl.CULL_FACE);gl.cullFace(gl.FRONT);
    gl.drawArrays(gl.TRIANGLES,base,data.length/6-base);
    gl.cullFace(gl.BACK);
    gl.drawArrays(gl.TRIANGLES,base,data.length/6-base);
    gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
