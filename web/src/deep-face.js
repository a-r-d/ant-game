// Both cameras inspect a single excavation event. The motion is a pure
// function of the worker's dig phase, so pausing, changing speed or coming
// back to the same clock time cannot dispatch another piece of soil.
function deepClay(rooms){
  const {cos,sin,PI}=Math;
  const ramp=p=>p<=0?0:p>=1?1:p*p*(3-2*p);
  const seed=s=>()=>{
    s=(Math.imul(1664525,s)+1013904223)>>>0;
    return s/4294967296;
  };
  const edges=new Map();
  function ridge(r){
    const previous=edges.get(r.id);
    if(previous?.progress===r.progress)return previous;
    const p=deepPoint(r,r.length*r.progress);
    const record={progress:r.progress,p,stones:[]};
    edges.set(r.id,record);
    // At the very start a digger may be inside a working junction. No
    // material wall until the face has left the parent chamber.
    const parent=rooms[r.parent];
    if(((p.x-parent.x)/parent.rx)**2+((p.y-parent.y)/parent.ry)**2<1)return record;
    const rand=seed(Math.imul(r.id,689741));
    const stone=(a,d,h,w,tilt,v)=>{
      const theta=p.angle+a;
      record.stones.push([p.x+d*cos(theta),h,p.y+d*sin(theta),w,theta+tilt,v]);
    };
    for(let i=0;i<17;i++){
      const a=(i/16-.5)*PI+(rand()-.5)*.15;
      const w=(1.7+rand()**1.35*3.1)*(.9+.14*cos(4*a));
      const d=18.9+rand()*2.9;
      stone(a,d,.14*w,w,rand(),-.1-rand()*.85);
      if(rand()<.66)stone(a+rand()*.16,d+.61,w*.61,w*.61,rand(),-.2-rand()*.72);
      for(let j=0;j<5;j++){
        const radius=.21+rand()**2*1.4;
        stone(a+rand()*.31-.145,d-1-rand()**2*5,radius*.22,radius,rand(),rand()-.76);
      }
    }
    return record;
  }
  function dig(a,paint,cutaway){
    const t=a.dig;
    const c=cos(a.angle),s=sin(a.angle);
    const rand=seed(Math.imul(a.id,82037)^Math.imul(a.edge,13877));
    const size=cutaway ? .93+(a.id%5)*.035 : (11.6+.21*(a.id%5))/12;
    const grip=cutaway?7.77:6.37;
    function stone(x,y,z,r,turn,v){
      paint(a.x+size*(c*x-s*z),size*y,a.y+size*(s*x+c*z),r*size,a.angle+turn,v);
    }
    // Work the clod free in two bites. A few flecks roll to either side
    // under gravity. Their shadows stay at floor level in both cameras.
    for(let bite=0;bite<2;bite++){
      for(let j=0;j<5;j++){
        const sign=j%2?1:-1;
        const p=(t-.1-bite*.31-rand()*.056)/(.31+rand()*.15);
        const w=.15+rand()*.32,l=1.95+rand()*3.2,h=1.55+rand()*2.7;
        if(p<0||p>=1)continue;
        const flight=Math.min(1,p/.66),rolling=(p-.66)/.34;
        const y=w*.48+1.1*(1-flight)+h*4*flight*(1-flight)+
          (rolling>0 ? .48*sin(PI*rolling) : 0);
        const spin=p*5+2*j;
        stone(grip+1.4-l*p,y,sign*(.67+p*l),w*ramp((1-p)*4),spin,.74);
      }
    }
    // The plug starts in the bank, pivots at the jaws, then reaches the
    // loaded grip socket. The next frame belongs to the real booked load.
    const pry=ramp((t-.1)*4)*.42+ramp((t-.43)*4)*.58;
    const lift=ramp((t-.63)/.37);
    const jaw=grip+2.1*(1-pry)-sin(PI*lift)*.21;
    const width=(cutaway?2.36:1.27)*(.85+.15*pry)*ramp(t*13);
    const y=.82*ramp(t*13)+pry*.36+lift*.58;
    stone(jaw,y,0,width,-pry*.75,.84);
    for(let j=0;j<5;j++){
      const theta=2.4*j+.61*lift;
      const reach=width*(1.3-.7*pry);
      stone(jaw+reach*cos(theta),y+.4*sin(theta*1.8),reach*sin(theta),
        width*(.34+.13*cos(theta))*(1-.57*lift),-theta,.49+.32*pry);
    }
  }
  return (poses,visible,paint,cutaway)=>{
    for(const room of rooms){
      if(room.open||room.progress<=0)continue;
      const {p,stones}=ridge(room);
      if(!visible(p.x,p.y))continue;
      for(const piece of stones)paint(...piece);
    }
    for(const a of poses){
      if(!Number.isFinite(a?.dig)||a.dig<0||a.dig>1||a.cargo||!visible(a.x,a.y))continue;
      const r=rooms[a.edge];
      if(r&&!r.open)dig(a,paint,cutaway);
    }
  };
}

function deepFace(rooms){
  const clay=deepClay(rooms);
  const shape=new Path2D();
  shape.moveTo(-1,-.06);shape.lineTo(-.69,-.76);shape.lineTo(.07,-.85);
  shape.lineTo(.88,-.6);shape.lineTo(1,.14);shape.lineTo(.64,.79);
  shape.lineTo(-.32,.87);shape.lineTo(-.88,.51);shape.closePath();
  return (ctx,view,poses)=>{
    const {left,right,top,bottom,scale}=view;
    if(scale<.35)return;
    const visible=(x,y)=>x>left-29&&x<right+29&&y>top-29&&y<bottom+29;
    clay(poses,visible,(x,h,y,r,angle,v)=>{
      if(r*scale<.42)return;
      ctx.save();
      ctx.fillStyle='#1b0e0b66';
      ctx.beginPath();ctx.ellipse(x+h*.34,y+h*.41+r*.46,r*1.18,r*.84,angle,0,2*Math.PI);ctx.fill();
      ctx.translate(x,y-.19*h);ctx.rotate(angle);ctx.scale(r,r*(v<0 ? .68-.23*v : 1));
      const light=ctx.createRadialGradient(-.38,-.52,.12,-.3,-.42,1.36);
      light.addColorStop(0,v<0?(v<-.55?'#998170':'#ba885d'):v>.63?'#ffd588':'#e3a166');
      light.addColorStop(.45,v<0?(v<-.55?'#614c43':'#754632'):v>.5?'#bf653d':'#99542f');
      light.addColorStop(1,v<0?'#2d1f20':'#49241d');
      ctx.fillStyle=light;ctx.fill(shape);
      ctx.fillStyle='#491e164d';
      ctx.beginPath();ctx.moveTo(-.92,.13);ctx.lineTo(.1,.38);ctx.lineTo(1,.14);
      ctx.lineTo(.64,.79);ctx.lineTo(-.32,.87);ctx.closePath();ctx.fill();
      ctx.restore();
    },true);
  };
}

function deepSpoil(gl,rooms){
  const clay=deepClay(rooms);
  const program=gl.createProgram();
  function add(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  add(gl.VERTEX_SHADER,`#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec4 center;
  layout(location=2) in vec2 turn;
  ${deepRamp}
  uniform mat4 vp;
  uniform vec3 eye;
  uniform bool shadow;
  out vec3 world;
  out vec3 normal;
  out vec3 local;
  flat out float fresh;
  void main(){
    float c=cos(turn.x),s=sin(turn.x);
    mat2 rotation=mat2(c,s,-s,c);
    local=position;
    fresh=turn.y;
    vec3 p=position*vec3(1.,.82,.91);
    p.xz=rotation*p.xz;
    if(turn.y<0.)p.y*=.7-.22*turn.y;
    normal=p;
    float scale=center.w;
    if(shadow){
      world=vec3(center.x,.086,center.z);
      world.xz+=(position.xz*1.65+vec2(.24,.18))*scale;
    }else{
      world=center.xyz+p*scale;
    }
    normal=liftNormal(normal,world.z);
    gl_Position=vp*vec4(liftPoint(world),1.);
  }`);
  add(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  ${deepRamp}
  in vec3 world;
  in vec3 normal;
  in vec3 local;
  flat in float fresh;
  uniform vec3 eye;
  uniform bool shadow;
  out vec4 color;
  float grit(vec3 p){
    p=fract(p*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
  }
  void main(){
    vec3 delta=liftPoint(eye)-liftPoint(world);
    float fog=smoothstep(55.,190.,length(delta));
    if(shadow){
      float a=.58*(1.-smoothstep(.15,1.,length(local.xz)));
      color=vec4(.074,.027,.011,a*(1.-fog));
      return;
    }
    vec3 facet=normalize(cross(dFdx(liftPoint(world)),dFdy(liftPoint(world))));
    vec3 n=normalize(mix(normalize(normal),facet,.59));
    vec3 key=normalize(vec3(-.43,.83,-.25));
    vec3 sun=mix(key,normalize(delta),.28);
    float diffuse=max(0.,dot(n,sun));
    float gleam=pow(max(0.,dot(n,normalize(sun+normalize(delta)))),21.);
    vec3 bank=mix(vec3(.28,.259,.25),vec3(.57,.315,.21),1.+min(fresh,0.));
    bank=mix(bank,bank.bgr,.56*smoothstep(1240.,2180.,world.z));
    vec3 rust=mix(bank,vec3(.91,.455,.165),max(0.,fresh));
    float tint=grit(floor(local*7.))*.21+grit(floor(local*32.))*.24;
    vec3 rgb=rust*(.48+.58*diffuse)*(.83+tint)+vec3(.29,.215,.109)*gleam;
    rgb*=.45+.55*smoothstep(0.,1.25,world.y);
    color=vec4(mix(rgb,vec3(.066,.038,.029),fog),1.);
  }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const matrix=gl.getUniformLocation(program,'vp'),camera=gl.getUniformLocation(program,'eye');
  const shade=gl.getUniformLocation(program,'shadow');
  const vertices=[-1,0,-1,1,0,-1,1,0,1,-1,0,-1,1,0,1,-1,0,1];
  // A shared irregular, faceted template for exposed clay and ejecta.
  function ring(i,j){
    const a=i*Math.PI/4+.23*j;
    const r=(j===1?1:.76)*(.94+.13*Math.cos(5*a+j));
    return [r*Math.cos(a),.58*(j-1)+.1*Math.sin(a*3),r*Math.sin(a)];
  }
  for(let i=0;i<8;i++){
    vertices.push(0,-.9,0,...ring(i,0),...ring(i+1,0));
    vertices.push(0,1,0,...ring(i+1,2),...ring(i,2));
    for(let j=0;j<2;j++){
      const a=ring(i,j),b=ring(i,j+1),c=ring(i+1,j+1),d=ring(i+1,j);
      vertices.push(...a,...b,...c,...a,...c,...d);
    }
  }
  const vao=gl.createVertexArray(),solid=gl.createBuffer(),instances=gl.createBuffer();
  gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,solid);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,instances);
  for(let i=1;i<=2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);
    gl.vertexAttribPointer(i,i===1?4:2,gl.FLOAT,false,24,(i-1)*16);
  }
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const rows=[];
  return ({vp,eye,ants})=>{
    rows.length=0;
    const visible=(x,z)=>Math.hypot(x-eye[0],z-eye[2])<218;
    clay(ants,visible,(x,y,z,r,angle,v)=>{
      if(r>.015)rows.push(x,y,z,r,angle,v);
    },false);
    if(!rows.length)return;
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows),gl.STREAM_DRAW);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.depthMask(false);gl.uniform1i(shade,1);
    gl.drawArraysInstanced(gl.TRIANGLES,0,6,rows.length/6);
    gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(shade,0);
    gl.drawArraysInstanced(gl.TRIANGLES,6,vertices.length/3-6,rows.length/6);
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);gl.useProgram(null);
  };
}
