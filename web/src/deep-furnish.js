// Shared between stock rendering and the first-comb camera.
function deepStockSlot(r,i,count,radius){
  const side=i%2?-1:1;
  const index=Math.floor(i/2);
  const f=((index*5)%count+.5)/count;
  const x=1.24*(f-.5);
  const z=side*radius*Math.sqrt(1-x*x);
  return [x*r.rx,z*r.ry];
}

// A pickup starts one recess. Returning the spoil lines both shelves.
// Place columns in pairs from the middle of the wall away from the tunnel.
function deepPantryBay(r,i){
  const side=Math.sign(r.x-r.points[0].x)||1;
  const lane=(i%2?-1:1)*(.5+(i>>1));
  const pitch=Math.min(8.3,Math.max(5.68,r.ry*.104));
  const scale=pitch/8,outer=Math.abs(lane)/3.5;
  const x=r.x+side*r.rx*(.837-.026*outer*outer);
  const z=r.y+lane*pitch;
  const lift=(1-outer*outer)*1.29;
  return {x,z,angle:side*Math.PI*.5,scale,lift};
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
function deepFurnish(gl,rooms,cistern=null,source=null,sources=null){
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
    ${deepNight}
    in vec3 world,normal,color,uvw;
    in float phase;
    ${deepRamp}
  uniform vec3 eye;
    uniform float time;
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
        // Umbra at the contact patch, merging into an irregular soft
        // skirt. The entire mark fades and leaves with the inventory.
        float d=length(q)+.094*(grain(world.xz*.72)-.5);
        float shade=.58*(1.-smoothstep(.28,.98,d))+
                    .31*(1.-smoothstep(.23,.63,d));
        outColor=vec4(.039,.022,.014,coverage*(1.-fog)*shade);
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
      }else if(m>17.5){
        // Thin lines of resin reflect the cooler gallery light.
        base=mix(vec3(.99,.472,.064),color,.31+.67*rim);
        glow=.75;scatter=.39;polish=.79;
      }else if(m>16.5){
        // The curled edges of the shelf lining still have branching
        // lateral veins, nearly transparent at their worn margins.
        float rib=line(abs(uvw.y),.057);
        float edge=smoothstep(.83,.99,abs(uvw.y));
        float phase=uvw.x*9.2-.88*abs(uvw.y)-.31*uvw.y*uvw.y;
        float vein=line(abs(fract(phase)-.5),.039);
        base*=.64+.49*pebble+.21*grit+.29*uvw.x;
        base+=vec3(.59,.573,.217)*(.69*edge+.52*rib+.34*vein);
        glow=.37;scatter=.39;polish=.38;
      }else if(m>15.5){
        // Dark clay at the back of a real, recessed opening.
        float lip=smoothstep(-.54,.96,uvw.y);
        base*=.27+.24*grit+.37*pebble+.6*lip;
        glow=.08;polish=.04;
      }else if(m>14.5){
        // Curved bands of rubbed clay, chaff and seams in the arch.
        float clay=grain(st*.72+phase*13.);
        float ridge=.5+.5*sin(22.*uvw.y+clay*3.+4.*pebble);
        float pore=smoothstep(.66,.9,grit+.17*clay);
        float rimLine=line(abs(uvw.y-.27),.061);
        base=mix(base,vec3(.76,.339,.124),clay*.53);
        base*=.48+.48*pebble+.33*grit+.21*ridge-.44*pore;
        base+=vec3(.47,.279,.097)*rimLine;
        glow=.27;scatter=.28;polish=.19;
      }else if(m>13.5){
        // The sector follows the actual fraction still owed to collectors.
        // A low capillary rim catches the light around the whole meniscus.
        float radial=.5+.5*uvw.y;
        float ripple=radial+.024*sin(12.*radial-1.89*time+1.4*pebble)+.023*pebble;
        float rings=sin(25.*ripple-3.7*time+sin(uvw.x*6.283185)*1.37);
        float caustic=smoothstep(.76,.995,rings)*smoothstep(.11,.61,radial);
        float reflected=pow(max(0.,dot(reflect(-v,n),key)),9.);
        float held=(1.-step(phase,uvw.x))*smoothstep(.68,.79,radial);
        base=mix(vec3(.106,.671,.888),vec3(.316,.197,.734),held);
        base*=.73+.26*pebble+.075*grit+.13*rings;
        base+=vec3(.44,.85,.92)*(.25*caustic+.8*reflected+.69*smoothstep(.92,1.,radial));
        glow=.48;scatter=.55;polish=.78;
      }else if(m>12.5){
        float radius=.5+.5*uvw.y;
        float rib=abs(fract(16.*uvw.x+.056*pebble)-.5);
        float vein=line(rib,.038);
        float side=line(abs(fract(11.*radius-rib*2.2)-.5),.047);
        base*=.62+.43*pebble+.12*grit;
        base+=vec3(.53,.61,.104)*(.64*vein+.27*side+.92*smoothstep(.93,1.,radius));
        glow=.17;scatter=.36;polish=.44;
      }else if(m>11.5){
        // phase is the real progress of this bunch. Pale nodules
        // ripen from the core, leaving a cooler rim at grazing angles.
        float pulp=smoothstep(.17,.99,phase)*(1.-.61*rim);
        float core=1.-smoothstep(.05,.98,abs(uvw.y));
        base=mix(vec3(.82,.941,.873),vec3(1.,.461,.077),pulp*(.69+.31*core));
        base+=.11*pebble+.082*grit;
        glow=.31+.21*pulp;scatter=.43;polish=.79;
      }else if(m>10.5){
        // Swollen gongylidia have a cloudy center under a wet skin.
        float core=1.-smoothstep(.06,.76,abs(uvw.y));
        base=mix(vec3(.92,.69,.49),base,.71+.28*rim-.21*core);
        base+=vec3(.017,.076,.149)*rim;
        scatter=.48;glow=.49;polish=.73;
      }else if(m>9.5){
        // Pale growing rims surround the peach folds. Ochre deepens
        // underneath overhanging lips and inside the branching recesses.
        float y=uvw.y;
        float lace=.54*grain(st*3.65+vec2(world.y,phase)*2.3)
          +.46*grain(world.xy*4.13-vec2(world.z*.58,phase*3.));
        float pits=smoothstep(.57,.81,lace+.09*grit);
        float ridge=cos(6.283185*(y-.29));
        float lip=smoothstep(.34,.96,ridge+.16*pebble);
        float honey=smoothstep(.27,.94,-ridge+.12*grit);
        float fibers=line(abs(lace-.38),.023);
        base=mix(base,vec3(.989,.918,.724),.72*lip+.13*fibers);
        base*=vec3(.985,.887,.787)+vec3(.08,.19,.27)*lip;
        base*=.78+.13*pebble+.14*grit-.39*pits-.28*honey;
        glow=.29+.16*lip-.135*honey;
        scatter=.38+.13*lip;polish=.14+.11*pebble;
      }else if(m>8.5){
        // Exposed edge of compressed laminae. Moist green islands show
        // through the dark older substrate between cream-colored seams.
        float layer=uvw.y+.22*pebble;
        float pulp=grain(st*.94+phase*11.);
        float seam=line(abs(layer-.33),.088);
        float flake=smoothstep(.39,.64,pulp+.12*grit);
        base=mix(color,vec3(.41,.224,.107),flake*.71);
        base*=.67+.33*pebble+.14*grit;
        base+=vec3(.36,.31,.107)*seam*(.4+.51*flake);
        scatter=.13;glow=.15;polish=.43;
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
      // Only catchment cups sit in the open. Garden reservoirs, stores
      // and brood retain the same warm light and short gallery haze.
      vec3 mist=vec3(.066,.038,.029);
      if(world.z< -24.&&max(uTwilight.x,uTwilight.y)>0.){
        float skyAccess=smoothstep(24.,64.,-world.z);
        light=nightGrade(light,skyAccess);
        float air=skyAccess*min(1.,uTwilight.x+uTwilight.y);
        mist=mix(mist,nightHaze(),air);
      }
      outColor=vec4(mix(light,mist,fog),${aa?'coverage':'1.0'});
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
  // Bend the enlarged shadow along the slope. A single quad can
  // otherwise cut through the floor at a change in grade.
  surface(6,6,(u,v)=>[2*u-1,0,2*v-1],[0,0,0],0);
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
  // The packet and its compressed shavings travel with the same stock
  // instance. No loose fragment survives when its portion is withdrawn.
  pearl(0,1.48,0,7.36,2.31,6.26,[.269,.154,.071],5,14,.12);
  for(let i=0;i<5;i++){
    const tint=[[.26,.208,.064],[.414,.392,.084],[.183,.269,.066],
      [.462,.514,.13],[.275,.389,.069]][i];
    surface(34,6,(u,v)=>{
      const a=tau*u,b=(v-.5)*3.13;
      const ripple=.47*sin(5*a+i*4)+.28*cos(9*a-i)+.18*sin(13*a+i*.6);
      const r=(7.68+.86*sin(3*a+.51*i)+ripple)*cos(b);
      return [r*cos(a),.43+i*.54+.44*sin(b)+.32*sin(4*a+i*.84)+.18*ripple,r*.84*sin(a)];
    },tint,9);
  }
  // Half-chewed chips stick out through the matted leaf bed.
  for(let i=0;i<14;i++){
    const angle=i*2.4,tilt=.69+.37*sin(i*7);
    surface(6,4,(u,v)=>{
      const w=2*v-1,a=angle+w*(.12+.11*sin(3*u));
      const d=5.9+u*(3.02+.56*cos(i*3)-.28*w*w+.24*sin(8*w+i));
      const h=1.17+.44*sin(i*1.8)+tilt*u+.36*w*sin(i)+.35*w*w;
      return [d*cos(a),h,d*.84*sin(a)];
    },i%3?[.419,.51,.108]:[.211,.349,.071],9);
  }
  for(let i=0;i<20;i++){
    const t=i/20,a=2.4*i,d=6.4*Math.sqrt(1-t);
    const x=cos(a)*d,z=sin(a)*d*.84,y=3.28+5.24*t+.91*rnd();
    const s=2.2+rnd()*1.35;
    // A double fold, tucked in at the center and crumpled independently
    // around both rims. Outer lobes flatten over the fresh leaf bed.
    const fold=(u,v)=>{
      const phi=u*tau,b=2*v-1;
      const folds=.86+.168*cos(tau*(b-.27)+.48*sin(phi*3+i));
      const scallop=1+.111*cos(5*phi+b*2+i)+.074*sin(3*phi-4*b);
      const r=s*cos(b*1.568)*scallop*folds;
      const lip=.18*sin(3*phi+i)+.116*sin(6*phi-1.3*i)+.14*cos(2*phi+3*b);
      const h=s*(.64+.19*t+.08*sin(i*1.7))*sin(b*1.568)+r*lip;
      return [x+r*cos(phi),y+h,z+r*sin(phi)];
    };
    surface(27,13,fold,[.926+.064*t,.558+.317*t,.319+.398*t],10);
    // Little grainy knots interrupt the broad folds. Attach the buds to
    // the actual frill, so a variation in profile cannot detach them.
    for(let k=0;k<3;k++){
      const u=a/tau+.18*k-.07,tip=fold(u,.62+.042*sin(i+k));
      const r=.21+.094*cos(a+2*k);
      pearl(...tip,r,r*.91,r*1.13,[.967,.88,.666],11,5,.08);
    }
    if(i<7){
      const c=cos(a),q=sin(a);
      const foot=[c*8.23,1.4+.59*sin(i),q*6.88];
      const fork=[x+1.8*c,y-.52,z+1.8*q];
      thread(foot,fork,[.51*c,.39,.48*q],.079,[.938,.749,.47]);
      thread(fork,[x-1.12*q,y+.73,z+1.12*c],[.68*c,.16,.83*q],.066,[1,.864,.667]);
      for(const sign of [-1,1]){
        const end=[foot[0]-sign*q*1.49,1.21,foot[2]+sign*c*1.49];
        thread(fork,end,[.58*c,.08,.56*q],.052,[.912,.757,.463]);
      }
    }
    if(i%2){
      const tip=[x+cos(a)*1.8,y+3.6+rnd()*2,z+sin(a)*1.8];
      thread([x,y,z],tip,[.42,0,-.27],.16,[1,.85,.48]);
      // A cluster of gongylidia crowns each of the selected growing tips.
      for(let k=0;k<5;k++){
        const f=k*2.4+a,d=k===4?0:.68;
        const bud=[tip[0]+cos(f)*d,tip[1]+(k===4?.72:.18*sin(k*3+a)),tip[2]+sin(f)*d];
        if(k!==4)thread([tip[0],tip[1]-.98,tip[2]],bud,
          [.12*cos(f),.04,.12*sin(f)],.088,[.92,.81,.54]);
        pearl(...bud,.46,.59,.46,[.98,.989,.869],11,7,.048);
      }
    }
    if(i<9)thread([x*1.66,.19,z*1.75],[x,y,z],[.29,.64,.43],.064,[.88,.66,.39]);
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
  // Construct these templates only in the expansion. Stay off the
  // existing props' random stream, including after an order is changed.
  let rawBay,bay,lining,crest,foot;
  if(rooms.some(r=>r.pantry)){
    const clay=[.57,.277,.152],russet=[.66,.282,.091],teal=[.089,.376,.286];
    // The back of each freestanding buttress sinks into the bank. The
    // forward mouth is hollow, and its low clay sill holds the food.
    function cavity(y,rough){
      const depth=rough?.85:1.1;
      surface(28,8,(u,v)=>{
        const a=u*tau,r=.0001+v;
        return [3.92*r*cos(a),y+3.61*r*sin(a),-3.89+v*v*1.74];
      },[.237,.116,.086],16);
      surface(30,12,(u,v)=>{
        const a=u*tau,b=v*tau;
        const wave=1+.045*cos(3*a)+.023*sin(9*a+1.12*y);
        const w=3.54+(.71+.115*cos(7*a))*cos(b);
        const bevel=.24*sin(4*a+1.7)+.13*cos(9*a);
        return [w*wave*cos(a),y+.89*w*wave*sin(a),-.91+2.26*sin(b)*depth+bevel];
      },rough?clay:russet,15);
    }
    pearl(0,.13,-1.1,4.31,1.79,4.83,clay,5,12,.089);
    for(let j=0;j<5;j++)pearl(j*1.6-3.2,.52,1.45+.23*sin(j*3),1.18,.73,1.26,clay,5,7,.121);
    foot=batch();
    // Freshly opened but unlined alcove. Cut facets and raised shoulders
    // stay visible until the corresponding load has actually left.
    cavity(3.46,true);
    for(let i=0;i<13;i++){
      const a=i*2.4;
      pearl(cos(a)*3.46,3.55+3.04*sin(a),.75,1.08,.71,.79,clay,5,7,.17);
    }
    pearl(0,.42,0,4.89,.82,3.43,[.32,.151,.087],5,9,.18);
    rawBay=batch();
    // Backing extends into the vault. A recessed silhouette remains
    // visible even with the camera square to the shelf and no stock.
    pearl(0,3.21,-8.49,4.58,5.36,4.29,[.237,.116,.086],16,13,.046);
    cavity(3.54,false);
    pearl(0,.58,.35,4.26,.81,3.41,clay,15,15,.086);
    // Arc of stripped fibre carried through the arch, with paired
    // filaments descending from the shoulder and a damp resin bead.
    for(let j=0;j<2;j++){
      surface(22,5,(u,v)=>{
        const a=u*Math.PI+.073,b=v*tau;
        const d=3.43+.2*cos(11*a+j*Math.PI)+.132*cos(b);
        return [d*cos(a),3.56+d*.89*sin(a),1.49+.13*sin(b)+.22*sin(11*a+j*Math.PI)];
      },j?[.98,.69,.281]:[.61,.28,.094],6);
    }
    for(const side of [-1,1]){
      const root=[3.6*side,3.43,1.48];
      for(let j=0;j<3;j++)thread(root,[side*(2.86+j*.47),1.29+j*.24,2.2],
        [side*.39,.17*j,.63],.091,[.81,.541,.19]);
      pearl(...root,.36,.42,.35,[.91,.698,.16],18,8);
    }
    bay=batch();
    // Fresh leaf liner wrapped over the sill, broad end curling down.
    surface(16,10,(u,v)=>{
      const s=2*v-1,w=2.76+.56*sin(3.14*u)-.54*cos(4.16*u);
      const end=Math.max(0,u-.72);
      return [w*s+.22*sin(3.14*u),1.39+.39*s*s-8.17*end*end+.09*cos(21*u+s),
        -1.91+u*5.3+.22*cos(s*12)*u*u-.47*s*s];
    },teal,17);
    lining=batch();
    // The paid cornice is a fan of folded translucent leaf ends tucked
    // into the top arch. Golden dew follows the lower curling rims.
    for(let j=-2;j<=2;j++){
      const a=j*.48,len=5.8-.59*Math.abs(j);
      function petal(u,v){
        const b=2*v-1,w=1.54*Math.max(.001,sin(u*3.14))**.68;
        return [u*len*sin(a)+w*b*cos(a),
          u*len*cos(a)-w*b*sin(a)-1.86*u*u*u,
          .34+2.76*u*u+.48*b*b+.14*sin(7*u+2*j)];
      }
      surface(14,8,petal,j%2?[.2,.41,.132]:teal,17);
      if(j%2===0){
        const tip=petal(.96,.5);
        pearl(...tip,.35,.56,.37,[.871,.73,.164],18,8);
      }
    }
    crest=batch();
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
  // An active cutting has its own low nest of curled leaf shavings.
  // The culture and its swelling crown share one real planting slot.
  let mat,spray;
  if(rooms.some(r=>r.beds)){
    pearl(0,.74,0,4.21,1.18,3.84,[.31,.246,.057],9,13,.12);
    for(let i=0;i<12;i++){
      const a=tau*i/12;
      surface(9,6,(u,v)=>{
        const w=2*v-1,r=1.71+u*(3.5+.74*sin(i*8)-.72*w*w);
        const b=a+w*(.34+.13*sin(3*u))+.14*u;
        const y=.71+.31*sin(4*a)+u**3*(1.6+.91*cos(6*a))+.48*w*w-.29*w;
        return [r*cos(b),y,r*sin(b)];
      },i%2?[.55,.76,.12]:[.23,.45,.099],1);
      thread([0,1.59,0],[4.74*cos(a),.64,4.74*sin(a)],
        [.31*sin(a),.68,.46*cos(a)],.085,silk);
    }
    mat=batch();
    // Densely branching hyphae, rather than a fruiting mushroom.
    // The profile grows from the anchor up so the cut stem stays put.
    for(let i=0;i<9;i++){
      const d=3.36*Math.sqrt(1-i/8),a=i*2.4;
      const c=cos(a),s=sin(a),x=d*c,z=d*s,h=3.9+i*.46+.43*sin(i*7);
      const fork=[x,h-1.13,z];
      thread([x*.52,0,z*.52],fork,[-.83*s,.31,.83*c],.33,[.985,.818,.56]);
      pearl(x,h-2.27,z,1.59,1.59,1.37,[.987,.74,.471],10,12,.125);
      // Stubby bunches of terminal cells with translucent amber cores.
      for(let j=0;j<6;j++){
        const angle=j*2.4+a,r=j===5?0:1.1;
        const bud=[x+cos(angle)*r,h+(j===5?.82:.37*sin(j*3+i)),z+sin(angle)*r];
        thread(fork,bud,[.11*c,.17,.11*s],.137,silk);
        pearl(...bud,.53,.91,.57,[1,.931,.773],12,9,.056);
      }
    }
    spray=batch();
  }

  let cup,pool;
  if(cistern||rooms.some(r=>r.water)){
    // Folded outer leaf and the bowl inside it. Keep the wetted profile
    // circular, so even a nearly empty cup meets its surface cleanly.
    surface(64,21,(u,v)=>{
      const a=u*tau,d=v*10,k=Math.max(0,(d-3.7)/5.8);
      return [d*cos(a),.42+4.1*k*k,d*sin(a)];
    },[.33,.546,.081],13);
    surface(64,10,(u,v)=>{
      const a=u*tau,d=4+6*v+.63*sin(6*a)*sin(v*Math.PI);
      return [d*cos(a),-.22+5.48*v*v*v,d*sin(a)];
    },[.21,.47,.091],13);
    for(let i=0;i<12;i++){
      const a=i*tau/12;
      thread([4.4*cos(a),0,4.4*sin(a)],[9.96*cos(a),5.26,9.96*sin(a)],
        [.73*cos(a),-1.68,.73*sin(a)],.115,[.77,.84,.244]);
    }
    // A curled lamina rises above the water. Its blade tip sweeps
    // clear of the horizontal brim and the meniscus below it.
    surface(96,8,(u,v)=>{
      const a=u*tau,t=Math.max(0,cos(a))**24;
      const d=10+v*(.52+.32*sin(8*a)+.48*cos(3*a)+3.2*t);
      const y=5.26+v*(.54+1.68*t+.34*sin(12*a)+.28*cos(5*a))-.23*v*v;
      return [d*cos(a),y,d*sin(a)];
    },[.43,.59,.129],13);
    cup=batch();
    surface(64,16,(u,v)=>{
      const a=(u-.25)*tau;
      return [v*cos(a),.119*v**18,v*sin(a)];
    },[1,1,1],14);
    pool=batch();
  }
  function basin(r,tank,eye,clear){
    const {x,z,size,fill,held}=deepWaterCup(r,tank);
    if(Math.hypot(eye[0]-x,eye[2]-z)>195+10*size)return;
    const alpha=clear?clear(x,z,8.5*size):1;
    if(!alpha)return;
    shade.rows.push(x,.126,z,0,12.4*size,1,12.4*size,.5,alpha);
    cup.rows.push(x,0,z,0,size,size,size,.5,alpha);
    if(fill>0){
      const d=size*(3.7+5.8*Math.sqrt(fill));
      pool.rows.push(x,size*(.455+4.1*fill),z,0,d,size,d,held,alpha);
    }
  }
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER,null);

  // Use a stable place for every inventory slot. Fill opposing banks in
  // alternating order and keep the center open to the approach gallery.
  function contents(r,eye,focus,time,clear,culture){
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
      if(y<1){
        const width=size*(b===comb?1.37:1.13);
        shade.rows.push(px,.126,pz,angle,shadowX*width,1,shadowZ*width,phase,alpha);
      }
    }
    const slot=(i,count,radius)=>deepStockSlot(r,i,count,radius);
    if(r.type==='garden'){
      for(let i=0;i<r.stock;i++){
        const [x,z]=slot(i,12,i%24<12 ? .58 : .73);
        const size=.78+.41*rnd();
        put(comb,x+4*rnd(),z+5*rnd(),i<24?0:4,rnd()*tau,size,size,13,11);
        if(i<24)fibers.rows.push(r.x+x,0,r.y+z,i*.81,size,1,size,.73,1);
      }
      // Fresh beds grow beside the shelf. At readyAt the simulation adds
      // a portion to stock. Never also render it on the cutting.
      for(const b of r.beds||[]){
        const chosen=b===culture,x=b.x,z=b.y;
        const alpha=chosen?1:clear?clear(x,z,5):1;
        if(alpha<=.001||!chosen&&Math.hypot(x-eye[0],z-eye[2])<8)continue;
        const p=b.rounds.at(-1),angle=Math.atan2(z-r.y,x-r.x);
        const working=p?.arrivedAt!=null&&p.tendedAt==null;
        const work=working?Math.min(1,Math.max(0,(time-p.arrivedAt)/8)):0;
        const press=working?Math.sin(work*Math.PI)*Math.sin(work*Math.PI*4)**2:0;
        const tended=p?.tendedAt!=null&&p.readyAt==null;
        const ripe=tended?Math.max(0,Math.min(1,(time-p.tendedAt)/(p.fruitAt-p.tendedAt))):0;
        const growth=ripe*ripe*(3-2*ripe);
        const open=tended?1:work;
        const phase=.5+.46*sin(b.slot*7.11);
        shade.rows.push(x,.126,z,angle,7.3,1,7.1,phase,alpha);
        mat.rows.push(x,0,z,angle,1,1-.12*press,1,phase,alpha);
        const width=.54+.17*open+.29*growth;
        spray.rows.push(x,1.18,z,angle,width,.083+.168*open+.749*growth-.036*press,
          width,growth,alpha);
      }
      seed=r.id*2309;
      for(let i=0;i<r.waste;i++){
        const [x,z]=slot(i,16,.39);
        // The leaf bowl takes up a patch of the outer scrap bank.
        // Pull those husks into the inner row without moving live beds.
        const inset=r.water&&x>.31*r.rx&&z>0?-.23*r.rx:0;
        put(husk,x+inset+rnd()*3,z+2*rnd(),0,rnd()*tau,.51+.23*rnd(),.71,13,7);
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
      // A room's original sixteen portions keep their original places.
      // The extension holds only overflow, never reservations or promises.
      for(let i=0;i<(r.pantry?Math.min(16,r.stock):r.stock);i++){
        const {mealX,mealZ}=deepCradle(r,i,time);
        put(ration,mealX,mealZ,0,i*2.4,1,1,7,6);
      }
      const p=r.pantry;
      if(p?.crew&&p.cut<p.need){
        // Carvers share one clay bank. Each extracted load removes one
        // section of rough clay, then the returning crew lines its bay.
        for(let j=p.cut;j<p.need;j++){
          const {x,z,scale,angle}=deepPantryBay(r,j);
          const side=sin(angle);
          for(let k=0;k<5;k++){
            const a=j*5+k;
            put(clod,x-r.x+side*(k%2?1:-1.8),z-r.y+1.3*sin(a),k*.96,
              a*2.4,scale*(1.45-.07*k),scale*1.25,4,4);
          }
        }
      }
      if(p&&p.cut){
        for(let j=0;j<p.cut;j++){
          const {x,z,angle,scale,lift}=deepPantryBay(r,j);
          const alpha=clear?clear(x,z,4.69*scale):Math.hypot(x-eye[0],z-eye[2])>6?1:0;
          if(!alpha)continue;
          const phase=.51+.37*sin(6.21*r.id+2.4*j);
          const place=(b,y,k=scale)=>b.rows.push(x,y,z,angle,k,k,k,phase,alpha);
          shade.rows.push(x,.12,z,angle,7*scale,1,8*scale,phase,alpha);
          place(foot,0);
          if(j>=p.work){
            place(rawBay,0);
            continue;
          }
          for(let tier=0;tier<2;tier++){
            const y=lift+6.92*scale*tier;
            place(bay,y);place(lining,y);
            const slot=tier*p.need+j;
            if(p.openedAt!=null&&slot<r.stock-16){
              const k=scale*.514;
              ration.rows.push(x-sin(angle)*.94*scale,y+1.52*scale,z,angle+slot*2.4,
                k,k,k,phase,alpha);
            }
          }
          if(p.openedAt!=null)place(crest,lift+13.05*scale);
        }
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
  const twilightLight=deepNightBinding(gl,program);
  function draw({vp,eye,focus,time=0,tracked,ants,culture,twilight}){
    const near=deepClearance(eye,focus,tracked,ants);
    // Keep the chosen culture visible past the intervening stock while
    // also retaining clearance around a real tender on the inner lip.
    const bed=culture&&deepClearance(eye,[culture.x,4,culture.y],0);
    const clear=!bed?near:!near?bed:(x,z,d)=>Math.min(bed(x,z,d),near(x,z,d));
    for(const b of batches)b.rows.length=0;
    if(sources){
      for(const {room,cup} of sources)if(room.known)basin(room,cup,eye,clear);
    }else if(cistern&&source)basin(source,cistern,eye,clear);
    for(const r of rooms){
      if(!r.open||r.type==='junction'||r.type==='gate')continue;
      if(Math.hypot(eye[0]-r.x,eye[2]-r.y)>190+r.rx)continue;
      if(r.water)basin(r,null,eye,clear);
      contents(r,eye,focus,time,clear,culture);
    }
    if(!batches.some(b=>b.rows.length))return;
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    gl.useProgram(program);twilightLight(twilight);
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
