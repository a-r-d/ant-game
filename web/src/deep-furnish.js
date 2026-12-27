// Shared between stock rendering and the first-comb camera.
function deepStockSlot(r,i,count,radius){
  const side=i%2?-1:1;
  const index=Math.floor(i/2);
  const f=((index*5)%count+.5)/count;
  const x=1.24*(f-.5);
  const z=side*radius*Math.sqrt(1-x*x);
  return [x*r.rx,z*r.ry];
}

// One tapered sightline for complete props, workers, loads and shadows.
// All clearances are in ground units. Sample the center of the worker
// and her moving grip, so a turn never leaves the leaf unprotected.
function deepClearance(eye,focus,tracked,ants){
  if(tracked==null)return null;
  const a=ants?.find(p=>p.id===tracked);
  const u=focus[0]-eye[0],v=focus[2]-eye[2],length=Math.max(1,Math.hypot(u,v));
  const dx=u/length,dz=v/length;
  const reach=a?.cargo?6.3:0;
  const gx=focus[0]+(reach?reach*Math.cos(a.angle):0);
  const gz=focus[2]+(reach?reach*Math.sin(a.angle):0);
  // The blade projects wider than the body. Protect its near edge too.
  const grip=a?.cargo==='leaf'?6.8:4;
  return (x,z,r)=>{
    const along=(x-eye[0])*dx+(z-eye[2])*dz;
    const f=Math.max(0,Math.min(1,along/length));
    let gap=Math.hypot(x-eye[0]-u*f,z-eye[2]-v*f)-r-(4.7+f*1.35);
    if(reach)gap=Math.min(gap,Math.hypot(x-gx,z-gz)-r-grip);
    const t=Math.max(0,Math.min(1,gap/3.8));
    return t*t*(3-2*t);
  };
}
// Screen-fixed coverage keeps opaque depth testing, including inside
// overlapping meshes. No clock noise or draw-order dependent alpha.
const deepCoverage=aa=>`
  flat in float coverage;
  bool concealed(){
    if(${aa}||coverage>=1.)return false;
    float noise=fract(52.982*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
    return noise>=coverage;
  }`;

// Three-dimensional stores for the gallery camera. Template meshes and
// placement use a private seed. Only open, live inventories add instances.
function deepFurnish(gl,rooms){
  const aa=gl.getParameter(gl.SAMPLES)>1;
  const vertex=`#version 300 es
    layout(location=0) in vec3 p;
    layout(location=1) in vec3 n;
    layout(location=2) in vec3 albedo;
    layout(location=3) in vec3 uvKind;
    layout(location=4) in vec4 origin;
    layout(location=5) in vec4 shape;
    layout(location=6) in float reach;
    layout(location=7) in float visibility;
    flat out float coverage;
    ${deepRamp}
    uniform mat4 vp;
    uniform float time;
    out vec3 world,normal,color,uvw;
    out float phase;

    void main(){
      coverage=visibility;
      vec3 scale=shape.xyz;
      float s=sin(origin.w),c=cos(origin.w);
      mat3 turn=mat3(c,0.,s,0.,1.,0.,-s,0.,c);
      phase=shape.w;
      vec3 local=p;
      if(uvKind.z==3.){
        float wave=sin(time*1.1+shape.w*93.+p.x*.28);
        local.y*=1.+.028*wave;
      }
      if(reach>0.){
        float lift=reach*smoothstep(3.3,7.1,p.x)*(1.-smoothstep(-2.,1.,p.z));
        local+=lift*vec3(.59,2.12,-1.28);
      }
      world=origin.xyz+turn*(local*scale);
      normal=turn*(n/scale);
      color=albedo*(.88+.21*phase);
      uvw=uvKind;
      normal=liftNormal(normal,world.z);
      gl_Position=vp*vec4(liftPoint(world),1.);
    }`;
  const fragment=`#version 300 es
    precision highp float;
    in vec3 world,normal,color,uvw;
    in float phase;
    ${deepRamp}
  uniform vec3 eye;
    out vec4 outColor;
    ${deepCoverage(aa)}
    float hash(vec2 k){
      vec3 a=fract(k.xyx*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    float grain(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
        mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
    }
    float line(float d,float width){
      float aa=clamp(fwidth(d)*.55,.002,.12);
      return 1.-smoothstep(width-aa,width+aa,d);
    }
    void main(){
      float fog=smoothstep(55.,190.,distance(world,eye));
      float m=uvw.z;
      if(m<.5){
        vec2 q=vec2(uvw.x*2.-1.,uvw.y);
        float shade=1.-smoothstep(.10,1.,dot(q,q));
        outColor=vec4(.047,.018,.013,.7*coverage*(1.-fog)*shade);
        return;
      }
      if(concealed())discard;
      vec3 v=normalize(liftPoint(eye)-liftPoint(world)),n=normalize(normal);
      if(dot(n,v)<0.)n=-n;
      vec3 key=normalize(vec3(-.56,.88,-.46));
      vec3 sky=normalize(vec3(.65,.4,.89));
      vec2 st=world.xz+world.y*vec2(.42,.84);
      float pebble=grain(st*1.6);
      float grit=grain(st*6.);
      float rim=pow(1.-clamp(dot(n,v),0.,1.),2.);
      vec3 base=color;
      float polish=.08,scatter=.12,glow=0.;
      if(m<2.5){
        // A central vascular bundle with branching, slightly bowed ribs.
        vec2 uv=uvw.xy;
        float y=abs(uv.y);
        float along=uv.x*5.6-y*(.43+.3*uv.x)+.11*y*y;
        float rib=line(abs(fract(along)-.5),.025)*(1.-smoothstep(.74,1.,y));
        float mainRib=line(y,.04);
        float edge=smoothstep(.91,1.,y);
        base*=.79+.37*pebble+.14*grit;
        base+=vec3(.32,.28,.09)*(mainRib+.61*rib+.52*edge);
        base*=1.-.39*smoothstep(.76,.94,pebble);
        if(m>1.5){
          // Decay eats through the lamina first. The ribs remain intact.
          float rot=grain(uv*vec2(14.,6.)+phase*17.);
          float eaten=rot+.24*grit+.13*y-.48*(mainRib+rib);
          if(eaten>.96)discard;
          float margin=smoothstep(.77,.96,eaten);
          base*=mix(vec3(.51,.51,.47),vec3(1.15,.95,.76),rot);
          base+=vec3(.39,.24,.066)*(margin+.41*rib+.76*mainRib);
          glow=.22;polish=.05;
          base+=vec3(.29,.13,.04)*(edge+rib);
        }
        else{
          base*=mix(vec3(.74,1.,.76),vec3(1.24,1.,.84),phase);
          polish=.27;scatter=.29;
        }
      }else if(m<3.5){
        // Thin pearl skin, amber core and a cooler grazing reflection.
        float equator=1.-smoothstep(.04,.83,abs(uvw.y));
        float core=equator*(1.-rim);
        base*=mix(vec3(.86,1.,1.14),vec3(1.15,.83,.56),core);
        base*=.91+.05*pebble+.08*grit;
        float filaments=line(abs(fract(uvw.x*21.+.14*pebble)-.5),.04);
        base+=vec3(.09,.074,.052)*filaments*equator;
        scatter=.27;polish=.26;glow=.26;
      }else if(m<4.5){
        // Frilled fungus lobes have dark pits and a dusty pale growing edge.
        float network=grain(st*2.6+.24*pebble);
        float pores=smoothstep(.45,.82,network+.12*grit);
        float down=line(abs(network-.36),.036);
        base*=.79+.28*pebble-.42*pores+.17*grit;
        base+=vec3(.22,.223,.17)*down;
        glow=.43-.1*pores;
        scatter=.28;polish=.11;
      }else if(m<5.5){
        base*=.55+.62*pebble+.23*grit;
        polish=.13;
      }else if(m>7.5){
        // Cool grazing light through the clear chorion, warm centre.
        float film=pow(.5+.5*cos(uvw.x*75.398+1.8*sin(8.*uvw.y)),9.);
        base=mix(vec3(.74,.92,1.),vec3(1.,.82,.59),1.-rim);
        base+=.14*film;
        glow=.63;scatter=.63;polish=.57;
      }else if(m<6.5){
        glow=.26;scatter=.31;
      }else{
        // The edible, swollen hyphal tips catch the coolest highlights.
        glow=.37;scatter=.44;polish=.38;
        base*=.78+.24*grit+.13*pebble;
      }
      float lit=max(dot(n,key),0.);
      float fill=max(dot(n,sky),0.);
      float highlight=pow(max(dot(n,normalize(v+key)),0.),36.);
      float bounce=pow(max(dot(n,normalize(v+sky)),0.),18.);
      float occlusion=mix(.44,1.,smoothstep(.04,3.9,world.y));
      vec3 diffuse=.22+vec3(1.,.89,.72)*lit*.81+vec3(.41,.57,.8)*fill*.43;
      vec3 light=base*(diffuse+glow*vec3(1.,.83,.54));
      light+=polish*(vec3(1.,.96,.85)*highlight+vec3(.65,.88,1.)*bounce*.62);
      light+=scatter*rim*(.6*base+vec3(.46,.37,.23));
      light*=occlusion;
      // Roll off the bright tops of the comb and the pearl highlights.
      vec3 hot=max(light-.72,vec3(0.));
      light=min(light,vec3(.72))+.28*hot/(hot+.28);
      outColor=vec4(mix(light,vec3(.066,.038,.029),fog),${aa?'coverage':'1.0'});
    }`;
  const program=gl.createProgram();
  for(const [kind,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(kind);
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))
      throw Error('Chamber props '+gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const uniform=name=>gl.getUniformLocation(program,name);
  const vpLoc=uniform('vp'),eyeLoc=uniform('eye'),clock=uniform('time');
  const batches=[],buffers=[],tau=Math.PI*2,{sin,cos}=Math;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const unit=v=>{const l=Math.hypot(...v)||1;return v.map(x=>x/l)};
  const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
  function buffer(){
    const b=gl.createBuffer();buffers.push(b);return b;
  }
  const instances=buffer();
  let seed=267;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // Each parametric patch has a continuous normal, including at seams.
  let vertices=[],indices=[];
  function surface(width,height,point,color,kind){
    const offset=vertices.length/12;
    for(let j=0;j<=height;j++)for(let i=0;i<=width;i++){
      const u=i/width,v=j/height;
      const du=sub(point(u+.001,v),point(u-.001,v));
      const dv=sub(point(u,v+.001),point(u,v-.001));
      vertices.push(...point(u,v),...unit(cross(du,dv)),...color,u,2*v-1,kind);
      if(i&&j){
        const k=offset+j*(width+1)+i;
        indices.push(k-width-2,k-width-1,k,k-width-2,k,k-1);
      }
    }
  }
  function pearl(x,y,z,rx,ry,rz,tint,kind,detail=10,ripple=0){
    surface(detail,Math.ceil(detail*.65),(u,v)=>{
      const a=tau*u,b=(v-.5)*3.136;
      const f=1+ripple*(sin(a*4+b*3+x)+cos(a*3+b*5+y))*cos(b);
      return [x+rx*cos(a)*cos(b)*f,y+ry*sin(b)*f,z+rz*sin(a)*cos(b)*f];
    },tint,kind);
  }
  function thread(from,to,bow,radius,color,kind=6){
    const axis=unit(sub(to,from)),p=unit(cross(axis,[.19,0,1])),q=cross(axis,p);
    surface(5,5,(u,v)=>from.map((x,i)=>x*(1-u)+to[i]*u+4*u*(1-u)*bow[i]+
      radius*(cos(v*tau)*p[i]+sin(v*tau)*q[i])),color,kind);
  }
  function batch(mobile=false){
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,buffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,3,gl.FLOAT,false,48,i*12);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    const stride=mobile?10:9;
    gl.enableVertexAttribArray(7);
    gl.vertexAttribPointer(7,1,gl.FLOAT,false,stride*4,32);
    gl.vertexAttribDivisor(7,1);
    if(mobile){
      gl.enableVertexAttribArray(6);
      gl.vertexAttribPointer(6,1,gl.FLOAT,false,40,36);
      gl.vertexAttribDivisor(6,1);
    }
    for(let i=4;i<6;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,stride*4,(i-4)*16);
      gl.vertexAttribDivisor(i,1);
    }
    const b={vao,stride,count:indices.length,rows:[]};
    batches.push(b);
    vertices=[];indices=[];
    return b;
  }
  surface(1,1,(u,v)=>[2*u-1,0,2*v-1],[0,0,0],0);
  const shade=batch();
  function blade(dry){
    surface(26,10,(u,v)=>{
      const a=2*v-1,edge=Math.abs(a),tip=Math.max(0,sin(u*3.13));
      const bite=(a>0 ? .7 : .32);
      const notch=Math.max(0,1-Math.abs(u-bite)*10);
      const width=1.25+3.7*Math.pow(tip,.72)-1.75*notch+.36*sin(u*61);
      const roll=dry?3.1:1.55;
      return [(u-.5)*18-edge*edge*1.5+.32*cos(a*7),
        .16+roll*edge*edge+Math.pow(u,3)*4.3+1.1*sin(5*u)*a+.31*Math.exp(-25*a*a),
        a*width+1.2*sin(u*4)];
    },dry?[.83,.37,.12]:[.42,.78,.16],dry?2:1);
    if(dry){
      // A curled midrib and finer side veins stick out of the eaten margins.
      thread([-8.9,.38,0],[9,4.7,-.9],[0,-1.45,1.59],.19,[.89,.54,.21],5);
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const u=.18+.18*i,x=18*u-9,y=.52+4.3*u**3,z=1.2*sin(u*4);
        thread([x,y,z],[x+1.95,y+3.23+side*sin(5*u),z+side*4.6],
          [.37,-.62,.26*side],.108,[.83,.44,.12],5);
      }
      for(let i=0;i<6;i++)pearl(rnd()*8-4,1+rnd(),rnd()*5-2.5,
        1.3,.83,.95,[.48,.23,.14],5,7,.19);
    }else{
      pearl(1.8,1.41,.7,.72,.54,.72,[.7,.89,.37],3);
      pearl(2.9,1.58,.6,.27,.27,.27,[.7,.89,.37],3,7);
    }
    return batch();
  }
  const leaf=blade(false),husk=blade(true);
  // A portion is one branching cushion of mycelium. Cream-colored tips sit
  // on an ochre foundation with gossamer strands between lobes.
  pearl(0,1.3,0,8,2.5,6.8,[.58,.27,.09],5,14,.12);
  for(let i=0;i<20;i++){
    const t=i/20,a=2.4*i,d=6.4*Math.sqrt(1-t);
    const x=cos(a)*d,z=sin(a)*d*.84,y=2.5+6*t+rnd();
    const s=2.2+rnd()*1.35;
    // Corrugated folds over the chewed substrate form dark open recesses.
    surface(18,11,(u,v)=>{
      const phi=u*tau,b=(v-.5)*3.137;
      const r=s*cos(b)*(1+.11*cos(5*phi+2*b+i)+.065*sin(3*phi-5*b));
      return [x+r*cos(phi),y+s*.88*sin(b)+r*.11*sin(phi*3+i),z+r*sin(phi)];
    },[.79+.19*t,.39+.46*t,.12+.48*t],4);
    if(i%2){
      const tip=[x+cos(a)*1.8,y+3.6+rnd()*2,z+sin(a)*1.8];
      thread([x,y,z],tip,[.42,0,-.27],.16,[1,.85,.48]);
      // A cluster of gongylidia crowns each of the selected growing tips.
      for(let k=0;k<5;k++){
        const f=k*2.4+a,d=k===4?0:.68;
        const bud=[tip[0]+cos(f)*d,tip[1]+(k===4?.72:.18*sin(k*3+a)),tip[2]+sin(f)*d];
        if(k!==4)thread([tip[0],tip[1]-.98,tip[2]],bud,
          [.12*cos(f),.04,.12*sin(f)],.088,[.92,.81,.54]);
        pearl(...bud,.46,.56,.46,[.97,.98,.82],7,6,.048);
      }
    }
    if(i<9)thread([x*1.66,.19,z*1.75],[x,y,z],[.6,1.35,.83],.082,[.88,.66,.39]);
  }
  const comb=batch();
  const silk=[1,.89,.71];
  // Each larva has a crescent abdomen, lateral spiracles and an amber head.
  for(let i=0;i<10;i++){
    const a=i*.306-1.38,x=sin(a)*7.4,z=cos(a)*6-3,s=1.38+1.89*cos(a);
    pearl(x,s*.95,z,2.38,s,s*.91,silk,3,13);
    for(const side of [-1,1]){
      const dx=side*sin(a),dz=side*cos(a);
      pearl(x+s*.91*dx,s*1.22,z+s*.85*dz,.18,.15,.15,[.57,.27,.12],5,6);
      // The short dorsal bristles sweep back along the curled body.
      thread([x+dx*s*.48,1.72*s,z+dz*s*.42],
        [x+dx*s*.58-cos(a)*.45,1.95*s+.52,z+dz*s*.56+sin(a)*.45],
        [.12,.07,.09],.039,[1,.82,.57]);
    }
  }
  pearl(7.25,1.87,-3.76,1.64,1.52,1.64,[.92,.55,.23],3);
  for(const sign of [-1,1])thread([7.25+sign,.9,-4.2],[7.25+.26*sign,.66,-5.85],
    [.38*sign,.23,0],.22,[.41,.18,.08]);
  const larva=batch(true);
  pearl(0,3.32,0,6.7,3.65,3.58,[.99,.91,.79],3,18);
  for(let i=0;i<12;i++){
    const a=i*.52;
    thread([-6.2,3.1,0],[6,3.4,0],[0,3.52*cos(a),3.54*sin(a)],.065,silk);
  }
  // Pale cradle of plant fibres tucked under a single brood item.
  for(let i=0;i<14;i++){
    const a=i*2.4,b=a+1.82,h=.32+.24*sin(a*4);
    thread([7.5*cos(a),h,4.2*sin(a)],[7.5*cos(b),.29,4.2*sin(b)],
      [2.69*cos(a+.91),.63+.32*sin(i),1.5*sin(a+.91)],.105,[.88,.65,.39]);
  }
  const egg=batch();
  let ovum;
  if(rooms.some(r=>r.queen)){
    pearl(0,1.41,0,2.86,1.41,1.41,[.96,.91,.81],8,20);
    ovum=batch();
  }
  // A single edible cluster from the top of the garden comb. These
  // low amber lobes contrast with the pale, smooth, much larger egg.
  let ration;
  if(rooms.some(r=>'hungrySince' in r)){
    pearl(0,.67,0,4.61,1.12,4.26,[.54,.26,.065],5,10,.13);
    for(let j=0;j<7;j++){
      const a=j*2.4,d=3.53*Math.sqrt(1-j/6);
      const x=d*cos(a),z=d*sin(a),y=1.45+j*.29;
      pearl(x,y,z,2.18,1.67,2.02,[1,.54,.085],4,9,.112);
      for(let k=0;k<3;k++){
        const u=x+.86*cos(k*2.1),v=z+.86*sin(k*2.1);
        thread([x,y+.87,z],[u,y+2.15,v],[.11,0,-.14],.094,[1,.7,.14]);
        pearl(u,y+2.15,v,.45,.54,.45,[1,.88,.54],7,6);
      }
    }
    ration=batch();
  }
  // Fine hyphae bridge the lips of the bed. Each patch belongs to an
  // actual cushion and disappears with its last portion.
  for(let i=0;i<9;i++){
    const a=i*2.4,d=8+7*rnd(),x=cos(a)*d,z=sin(a)*d;
    const mid=[x*.57,.58,z*.57];
    thread([0,.46,0],mid,[.62,.71,-.44],.082,[.84,.68,.41]);
    thread(mid,[x,.22,z],[1.1,.21,.7],.052,[.95,.78,.58]);
    thread(mid,[x*.85-1,.53,z*.85+1.85],[-1,.28,.45],.053,[1,.89,.69]);
    pearl(x,.42,z,.54,.53,.59,[.87,.62,.34],4,6,.11);
  }
  const fibers=batch();
  // One deposit of mineral spoil. Organic scraps are a separate inventory.
  for(let i=0;i<6;i++){
    const a=i*2.4,d=1.9-i*.25;
    pearl(cos(a)*d,1+i*.37,sin(a)*d,1.55,1.32,1.22,[.68,.33,.17],5,7,.19);
  }
  const clod=batch();
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);

  // Use a stable place for every inventory slot. Fill opposing banks in
  // alternating order and keep the center open to the approach gallery.
  function contents(r,eye,focus,time,clear){
    const dx=focus[0]-eye[0],dz=focus[2]-eye[2],length=Math.max(1,Math.hypot(dx,dz));
    seed=(Math.imul(r.id,9821)+117)>>>0;
    function put(b,x,z,y,angle,size,height,shadowX,shadowZ,reach=0){
      const phase=rnd(),px=r.x+x,pz=r.y+z;
      // Keep the subject visible when following her past tall banks.
      // Cull the near obstruction as a whole so its neighbors keep their shape.
      // The closest clump can loom over the lens even when just outside
      // the center ray. Leave room for the lens and its near plane.
      const distance=Math.hypot(px-eye[0],pz-eye[2]);
      const alpha=clear?clear(px,pz,shadowX*size*.83):1;
      if(!alpha||!clear&&distance<shadowX*size+(b===comb?15:7))return;
      const t=((px-eye[0])*dx+(pz-eye[2])*dz)/(length*length);
      if(!clear&&t>-.12&&t<.82){
        const across=Math.abs((px-eye[0])*dz-(pz-eye[2])*dx)/length;
        if(across<shadowZ*size&&eye[1]+t*(focus[1]-eye[1])<y+shadowZ*height+3)return;
      }
      b.rows.push(px,y,pz,angle,size,height,size,phase,alpha);
      if(b===larva)b.rows.push(reach);
      if(y<1)shade.rows.push(px,.21,pz,angle,shadowX*size,1,shadowZ*size,phase,alpha);
    }
    const slot=(i,count,radius)=>deepStockSlot(r,i,count,radius);
    if(r.type==='garden'){
      for(let i=0;i<r.stock;i++){
        const [x,z]=slot(i,12,i%24<12 ? .58 : .73);
        const size=.78+.41*rnd();
        put(comb,x+4*rnd(),z+5*rnd(),i<24?0:4,rnd()*tau,size,size,13,11);
        if(i<24)fibers.rows.push(r.x+x,0,r.y+z,i*.81,size,1,size,.73,1);
      }
      seed=r.id*2309;
      for(let i=0;i<r.waste;i++){
        const [x,z]=slot(i,16,.39);
        put(husk,x+rnd()*3,z+2*rnd(),0,rnd()*tau,.51+.23*rnd(),.71,13,7);
      }
    }else if(r.type==='nursery'&&'hungrySince' in r){
      if(r.queen)for(const e of r.clutch){
        const {x,z,y,angle}=deepClutch(r,e,time);
        put(ovum,x,z,y,angle,1,1,3.8,2.3);
      }
      // Picking up a sibling must not recolor the remaining brood.
      seed=(Math.imul(r.id,9821)+117)>>>0;
      for(let i=0;i<r.brood;i++){
        const {x,z,angle,size,egg:isEgg,ovum:fresh,reach}=deepCradle(r,i,time);
        if(fresh){
          const k=1+.47*r.eggs[i].meals;
          put(ovum,x,z,0,angle,k,k,3.8,2.3);
        }else put(isEgg?egg:larva,x,z,0,angle,size,size,11,7,reach);
        fibers.rows.push(r.x+x,0,r.y+z,i*1.23,.78,.63,.68,.46,1);
      }
      for(let i=0;i<r.stock;i++){
        const {mealX,mealZ}=deepCradle(r,i,time);
        put(ration,mealX,mealZ,0,i*2.4,1,1,7,6);
      }
    }else if(r.type==='nursery'){
      for(let i=0;i<r.brood;i++){
        const [x,z]=slot(i,8,i%4<2 ? .57 : .72);
        const size=.88+.27*rnd();
        put(i%3===1?egg:larva,x+rnd()*3,z+rnd()*4,0,(rnd()-.5)*1.7,size,size,12,8);
        fibers.rows.push(r.x+x,0,r.y+z,i*1.23,.94,.69,.75,.46,1);
      }
      seed=r.id*1733;
      for(let i=0;i<r.stock;i++){
        const [x,z]=slot(i,8,.41);
        put(comb,x+3,z,0,rnd()*tau,.56,.5,12,9);
      }
    }else if(r.type==='store'){
      for(let i=0;i<r.stock;i++){
        const layer=Math.floor(i/24);
        const [x,z]=slot(i,12,i%4<2 ? .63 : .55);
        const a=(rnd()-.5)*1.67+(i%3?0:Math.PI);
        put(leaf,x+4*rnd(),z+3*rnd(),layer*1.16,a,1.04+.4*rnd(),1.03+rnd()*.67,14,9);
      }
    }else if(r.type==='waste'){
      for(let i=0;i<r.stock;i++){
        const [x,z]=slot(i,12,.44);
        put(husk,x+rnd()*6,z+4*rnd(),i<24?0:1.94,rnd()*tau,1+.25*rnd(),1.13,13,9);
      }
      seed=r.id*9631;
      for(let i=0;i<r.spoil;i++){
        const [x,z]=slot(i,19,.67);
        const k=Math.floor(i/38);
        put(clod,x+rnd()*5,z+12*(rnd()-.5),Math.min(10,k*1.5),rnd()*tau,
          1+.46*rnd(),1+rnd()*.64,6,5);
      }
    }
  }
  function draw({vp,eye,focus,time=0,tracked,ants}){
    const clear=deepClearance(eye,focus,tracked,ants);
    for(const b of batches)b.rows.length=0;
    for(const r of rooms){
      if(!r.open||r.type==='junction'||r.type==='gate')continue;
      if(Math.hypot(eye[0]-r.x,eye[2]-r.y)>190+r.rx)continue;
      contents(r,eye,focus,time,clear);
    }
    if(!batches.some(b=>b.rows.length))return;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(program);
    gl.uniformMatrix4fv(vpLoc,false,vp);
    gl.uniform3fv(eyeLoc,eye);
    gl.uniform1f(clock,time);
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    for(const b of batches){
      if(!b.rows.length)continue;
      if(b===shade){
        gl.depthMask(false);gl.enable(gl.BLEND);
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
      }else{
        gl.disable(gl.BLEND);
        if(clear&&aa)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      }
      gl.bindVertexArray(b.vao);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(b.rows),gl.STREAM_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES,b.count,gl.UNSIGNED_SHORT,0,b.rows.length/b.stride);
      if(b===shade)gl.depthMask(true);
    }
    if(clear&&aa)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.disable(gl.BLEND);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
    gl.useProgram(null);
  }
  draw.dispose=()=>{
    for(const b of batches)gl.deleteVertexArray(b.vao);
    for(const b of buffers)gl.deleteBuffer(b);
    gl.deleteProgram(program);
  };
  return draw;
}
