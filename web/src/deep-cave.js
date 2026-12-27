// Find one broad bank at the junction of the upper shaft, store and
// garden. Test whole segments, including exits yet to be excavated.
function deepTaproot(rooms){
  const room=rooms[76];
  if(room?.type!=='junction'||!rooms.some(r=>r.level>8))return null;
  const lines=[];
  for(const r of rooms){
    if(r.type==='patch')continue;
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i];
      if(Math.abs(a.x-room.x)>room.rx+90||Math.abs(a.y-room.y)>room.ry+90)continue;
      const u=b.x-a.x,v=b.y-a.y;
      lines.push([a.x,a.y,u,v,Math.max(1e-8,u*u+v*v)]);
    }
  }
  let best;
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48,x=room.x+.812*room.rx*Math.cos(a),z=room.y+.812*room.ry*Math.sin(a);
    let gap=Infinity;
    for(const [px,pz,u,v,length] of lines){
      const dx=x-px,dz=z-pz;
      const k=Math.min(1,Math.max(0,(dx*u+dz*v)/length));
      gap=Math.min(gap,Math.hypot(dx-k*u,dz-k*v));
    }
    if(!best||gap>best.gap)best={x,z,gap};
  }
  const angle=Math.atan2(best.z-room.y,best.x-room.x);
  return {...best,room,angle,scale:Math.min(1,Math.max(0,(best.gap-24)/21))};
}

// This cutaway uses the very same polyline distances as the simulation.
// The floor and the vaulted shell are tessellated in 128-unit tiles. Taking
// the union *before* meshing leaves real openings between adjacent galleries.
function deepCave(gl,rooms,grove=false){
  const deep=rooms.some(r=>r.level>8);
  const taproot=deep?deepTaproot(rooms):null;
  const east=rooms.find(r=>r.east);
  const cut=rooms.find(r=>r.join!=null);
  const middle=cut&&deepPoint(cut,cut.length*.5);
  const vert=`#version 300 es
  layout(location=0) in vec3 position;
  layout(location=1) in vec3 normal;
  layout(location=2) in vec3 tint;
  layout(location=3) in float surface;
  layout(location=4) in float edge;
  ${deepRamp}
  uniform mat4 vp;
  out vec3 p,n,light;
  out float margin,bank;
  flat out int kind;
  void main(){
    p=position;
    n=normal;
    light=tint;
    kind=int(surface);
    bank=fract(surface);
    margin=edge;
    n=liftNormal(n,position.z);
    gl_Position=vp*vec4(liftPoint(position),1.);
  }`;
  const frag=`#version 300 es
  precision highp float;
  precision highp sampler3D;
  in vec3 p,n,light;
  in float margin,bank;
  flat in int kind;
  ${deepRamp}
  uniform vec3 eye;
  uniform float clock;
  uniform float eastX;
  uniform sampler3D dust;
  out vec4 color;
  ${deepNight}
  ${grove?deepSill:''}
  ${deepSun}
  const vec3 haze=vec3(.066,.038,.029);
  void main(){
    ${grove?'if(p.z< -24.)discard;':''}
    vec3 ray=liftPoint(p)-liftPoint(eye);
    float dist=length(ray);
    vec3 view=-ray/max(.001,dist);
    vec3 N=normalize(n);
    // A seamless volume stores height in alpha, and the local gradient in
    // RGB. Strata bend through the roof without a UV seam at a junction.
    vec3 q=p*.0074;
    vec4 bed=texture(dust,q);
    vec4 soil=texture(dust,q*5.1);
    vec4 grit=texture(dust,q*23.7);
    vec4 fines=texture(dust,q*92.1);
    float stain=.55*bed.a+.32*soil.a+.13*grit.a;
    vec3 relief=(soil.xyz-.5)*.65+(grit.xyz-.5)*.92+(fines.xyz-.5)*.72;
    float depth=smoothstep(750.,2430.,p.z);
    vec3 loam=mix(vec3(.59,.306,.17),vec3(.315,.342,.38),depth);
    vec3 base;
    float shine=.045;
    float ao=clamp(.42+.58*smoothstep(-1.,7.,margin),.25,1.);
    if(kind==0){
      // The worn road has a fine compacted center and a coarser,
      // broken crust near the banks. Hairline cracks follow local grain.
      float wear=smoothstep(2.,13.,margin)*(1.-smoothstep(22.,32.,margin));
      float split=abs(soil.a*.79+grit.a*.21-.46);
      float hair=(1.-smoothstep(.008,.046,split))*smoothstep(.37,.66,bed.a);
      hair*=1.-smoothstep(10.,40.,dist);
      base=loam*vec3(.86,1.,1.13)*(.96+.1*wear-.26*hair);
      // A shallow transverse cut through folded clay. Compress the
      // existing volume across the grain, keeping world-space continuity
      // at tile boundaries and filtering the fine bands on long views.
      vec2 along=vec2(.819,.574);
      vec2 across=vec2(-along.y,along.x);
      vec2 uv=vec2(dot(along,p.xz),dot(across,p.xz));
      uv.y+=7.*bed.a+1.48*soil.a+.16*grit.a;
      vec4 grainBed=texture(dust,vec3(uv*vec2(.00116,.0068),.37+.002*p.z));
      float close=1.-smoothstep(38.,121.,dist);
      float detail=close*(.47+.53*bank)*smoothstep(2.,44.,p.z);
      float contact=grainBed.a+.31*(soil.a-.5)+.12*(grit.a-.5);
      float seam=contact-.424;
      float aa=clamp(fwidth(seam)*.67,.005,.19);
      float cut=1.-smoothstep(.009,.034+aa,abs(seam));
      float ledge=1.-smoothstep(.013,.047+aa,abs(seam-.064));
      float ferric=smoothstep(.51,.79,contact)*smoothstep(.27,.56,bed.a);
      vec3 clay=mix(vec3(.635,.29,.123),vec3(.595,.368,.219),depth);
      vec3 fleck=mix(vec3(.98,.77,.45),vec3(.91,.854,.68),depth);
      base=mix(base,clay,.54*detail*ferric);
      base*=1.+detail*(.48*(contact-.49)-.442*cut);
      base+=fleck*detail*ledge*(.091+.132*grit.a);
      relief*=1.28-.42*wear;
      // Lift the lip optically, leaving feet and cast shadows on the
      // original walking plane. Fine mica catches oblique light.
      relief.xz+=detail*(.23*along*(grainBed.x-.5)+across*
        ((grainBed.y-.5)*.81+.29*(ledge-cut)));
      shine+=detail*(.17*ledge+.24*smoothstep(.59,.87,grit.a));
      shine+=.1*smoothstep(.48,.72,bed.a);
    }else if(kind==1){
      float seam=.47*liftPoint(p).y+.105*p.x-.074*p.z+5.2*bed.a+1.2*soil.a;
      float clay=sin(seam)+.34*sin(seam*3.27+.45);
      base=loam*(.83+.145*clay);
      base+=vec3(.15,.12,.068)*smoothstep(.78,1.21,clay);
      ao=.56+.44*smoothstep(0.,10.,p.y);
      ao*=1.-.34*smoothstep(19.,46.,p.y);
      shine=.08+.25*smoothstep(.42,.75,bed.a);
    }else if(kind==2){
      base=mix(vec3(.22,.175,.163),vec3(.53,.4,.29),smoothstep(.02,.98,stain));
      base=mix(base,base.bgr,depth*.7);
      base=mix(base,loam,.35*smoothstep(1.,3.,p.y));
      shine=.17;
      ao=.38+.62*smoothstep(.015,.68,p.y);
      relief*=.62;
    }else if(kind==8){
      // Longitudinal fibres wrap around the spiral of the living bark.
      float fibre=margin*14.+1.2*soil.a+.57*grit.a+.11*p.y;
      float trough=smoothstep(.52,.98,sin(fibre));
      float gold=.62*stain+.2*sin(fibre*2.7)+.19*grit.a;
      base=mix(vec3(.282,.097,.031),vec3(.791,.424,.167),gold);
      base*=1.-.47*trough;
      relief*=.43;shine=.22;
      ao=.43+.57*smoothstep(.1,9.,p.y);
    }else if(kind==9){
      float ring=.5+.5*cos(margin*32.+3.2*soil.a+1.9*grit.a);
      base=mix(vec3(.72,.425,.19),vec3(.39,.176,.055),ring*.61);
      relief*=.73;shine=.08;ao=.63+.24*margin;
    }else if(kind==10){
      float seam=smoothstep(.77,.987,sin(.48*p.y+soil.a*2.+bed.a*4.));
      base=mix(vec3(.084,.133,.132),vec3(.29,.43,.39),seam);
      relief*=.51;shine=.96;ao=.79;
    }else if(kind==7){
      // Paper-thin clasts split along the same bed.
      base=mix(vec3(.28,.207,.151),vec3(.407,.394,.383),depth);
      base=mix(base,vec3(.658,.445,.236),margin*.75);
      relief*=.39;
      shine=.34;
      ao=.29+.71*smoothstep(-.03,.26,p.y);
    }else if(kind==3){
      base=vec3(.54,.7,.68);
      relief*=.035;
      shine=1.25;
      ao=1.;
    }else if(kind==4){
      base=mix(vec3(.45,.245,.14),vec3(.95,.74,.41),smoothstep(.2,.8,stain));
      shine=.085;
      ao=.89;
    }else{
      base=vec3(.9,.72,.47);
      relief*=.3;
      shine=.16;
      ao=.95;
    }
    N=normalize(N+relief-dot(N,relief)*N);
    float mineral=smoothstep(.65,.88,grit.a+.13*(soil.a-.5));
    // Keep the existing indirect key below the landing. Near the
    // threshold the sunlit face of the bank turns towards the canopy.
    float access=sunExposure(p);
    vec3 sun=normalize(mix(normalize(vec3(.48,.79,-.36)),sunDirection(),access));
    float entering=max(0.,dot(sun,N));
    float edge=1.-max(0.,dot(N,view));
    float glint=pow(max(0.,dot(normalize(sun+view),N)),30.);
    float bounce=.34+.28*max(0.,N.y)+.24*entering+.27*max(0.,dot(N,view));
    float grain=.39+1.1*stain+.34*(grit.a-.5)+.42*(fines.a-.5);
    vec3 rgb=base*grain*light*ao*bounce;
    rgb+=shine*(.07+.95*glint+.14*edge*edge)*vec3(1.,.86,.65);
    rgb+=mineral*vec3(.1,.077,.03)*ao;
    if(kind==3){
      float reflected=pow(max(0.,dot(N,normalize(view+vec3(-.7,.6,.23)))),65.);
      rgb=mix(rgb*.72,vec3(.6,.9,.94),.8*edge*edge)+reflected;
      rgb+=vec3(.18,.28,.3)*smoothstep(.46,1.,-N.y);
    }
    if(kind==5)rgb+=vec3(.14,.088,.024);
    if(kind==8||kind==9)rgb+=base*(.24+.17*edge*edge);
    if(kind==10)rgb+=vec3(.32,.53,.51)*(.117*edge*edge+.42*glint);
    ${deep?`
    if(p.z>2500.){
      // Rusty iron pans fade into pale kaolinite, wet clay, and finally
      // fractured quartz in the purple-grey weathering front.
      float fade=smoothstep(2500.,2600.,p.z);
      float layer=p.z+34.*sin(.012*p.x)+17.*cos(.029*p.z)+19.*bed.a;
      float chalk=smoothstep(2750.,2820.,layer);
      float wet=smoothstep(3020.,3140.,layer);
      float violet=smoothstep(3330.,3440.,layer);
      vec3 body=mix(vec3(.49,.225,.095),vec3(.47,.37,.31),chalk);
      body=mix(body,vec3(.118,.301,.285),wet);
      body=mix(body,vec3(.25,.207,.31),violet);
      vec3 vein=mix(vec3(.98,.62,.26),vec3(.94,.84,.63),chalk);
      vein=mix(vein,vec3(.51,.88,.76),wet);
      vein=mix(vein,vec3(.86,.71,.99),violet);
      if(kind<=2){
        // Hard tilted planes cut through the softer horizontal strata.
        vec3 at=liftPoint(p);
        float band=dot(at,vec3(.112,.28,-.069))+2.8*bed.a+.24*soil.a;
        float bedrock=.5+.5*sin(band*2.+.44*sin(band*6.));
        float crack=abs(sin(band*.56+.16*sin(band*2.9)));
        float branch=abs(sin(dot(at,vec3(.23,-.29,.14))+4.*bed.a+.22*grit.a));
        float seam=(1.-smoothstep(.018,.086,crack))+.59*(1.-smoothstep(.011,.051,branch))*
          (1.-smoothstep(.18,.61,crack));
        float rim=smoothstep(.34,.94,bedrock)*(.54+.46*grit.a);
        vec3 rock=mix(body*(.72+.39*bedrock),vein,.21*rim);
        vec3 tint=mix(light,vec3(1.1),.57);
        vec3 patina=rock*grain*tint*ao*(bounce+.12)*(.79+.42*grit.a);
        patina+=vein*(.46*seam+.1*rim)*(.46+.54*soil.a);
        patina+=(.13+.18*wet)*(edge*edge+.78*glint)*vein;
        if(kind==0){
          // The compressed road stays visually quiet below the ant.
          float border=1.-smoothstep(1.,8.,margin);
          vec3 road=mix(rgb,body*grain*tint,.48);
          patina=mix(road,patina,.13+.65*border);
          float film=wet*(1.-smoothstep(.31,.43,bed.a+.07*soil.a));
          patina+=film*(.08+.31*edge*edge)*vein;
        }
        rgb=mix(rgb,patina,fade);
      }else if(kind==6){
        // Inclusions pick up the colour of their host; clear terminations
        // brighten at grazing incidence and along the facet boundaries.
        float height=clamp(margin,0.,1.);
        float flash=pow(max(0.,dot(N,normalize(view+vec3(-.55,.49,.38)))),53.);
        vec3 glass=mix(body*.54,vein,.21+.39*height);
        glass*=.43+.59*entering+.37*height+.14*grit.a;
        glass+=vec3(.94,.99,1.)*(flash+.15*edge*edge+.53*glint);
        rgb=glass+.095*vein*height;
      }
    }`:''}
    ${cut?`
    if(kind==1&&bank>.001){
      // A tilted agate lens through the gallery. Its nested bands pinch
      // over the roof; copper-green cores grade into iron-rich amber
      // toward the east. Use the actual cut, even at a live dig face.
      float x=${cut.drain?'p.z':'p.x'}-(${(cut.drain?middle.y:middle.x).toFixed(4)});
      float h=p.y-14.;
      float drift=x-.48*h+5.7*sin(h*.17+.8)+15.*(bed.a-.5);
      float grainy=soil.a-.5+.37*(grit.a-.5);
      float boundary=drift+2.6*grainy;
      float shape=length(vec2(boundary*.142,h*.243));
      float plume=shape+.48*sin(2.7*shape+soil.a*3.)+.28*grainy;
      float layers=shape*4.24+.4*sin(h*.74)+2.*grainy;
      float band=cos(layers+.67*sin(1.66*layers)+.57*sin(layers*.37));
      float micro=.5+.5*sin(4.3*layers+grit.a*3.)*(1.-smoothstep(29.,88.,dist));
      float glass=smoothstep(-.6,.85,band);
      float lace=smoothstep(.78,.99,band);
      float core=1.-smoothstep(.7,2.1,plume);
      float east=smoothstep(-11.,13.,boundary+.56*h);
      vec3 dark=mix(vec3(.029,.125,.134),vec3(.29,.073,.028),east);
      vec3 gem=mix(vec3(.097,.689,.609),vec3(.92,.483,.119),east);
      vec3 milk=mix(vec3(.71,.981,.848),vec3(1.,.861,.486),east);
      vec3 rock=mix(dark,gem,(.21+.64*glass)*(.62+.49*micro));
      rock=mix(rock,milk,.63*lace+.12*micro);
      rock=mix(rock,dark*.51+.29*gem,core);
      // Relief grazes each terrace of silica. Keep the wet foot
      // of the wall darker, where it disappears into loose earth.
      float bevel=sin(layers+.67*sin(1.66*layers)+.57*sin(layers*.37));
      float bright=(.31+.87*bounce+.11*edge+.13*bevel)*
        (.59+.41*smoothstep(.2,7.,p.y));
      vec3 stone=rock*bright*(.76+.38*grit.a+.21*(soil.a-.5));
      stone+=milk*(.45*glint+.11*edge*edge+.28*mineral);
      float fracture=abs(sin(.064*p.x+.26*p.y-.21*p.z+soil.a*1.56));
      stone+=milk*.47*(1.-smoothstep(.01,.08,fracture));
      rgb=mix(rgb,stone,bank*(.52+.34*smoothstep(0.,7.,p.y+4.*grainy)-.27*smoothstep(62.,142.,dist)));
    }`:''}
    // Sun flecks at the entrance are strongest directly under the mouth.
    vec2 portal=vec2(eye.x>eastX*.5?eastX:0.,0.);
    vec3 axis=mix(vec3(.19,1.,-.22),sunDirection()/sunDirection().y,uSunlight.w);
    float opening=1.-smoothstep(9.,46.,length(p.xz-portal-axis.xz*p.y));
    // Grade the surface fill only once. The narrow shaft crossing a
    // sightline can catch moonlight even when it ends on a dark wall.
    float moon=uTwilight.x*uSunlight.w;
    float beam=1.;
    if(access>0.){
      float gap=sunGap(p);
      beam=.28+.81*gap;
      // Cool fill stays legible in rain. Warm clay bounce penetrates
      // only as far as the nearest portal, never along the whole fan.
      rgb*=mix(vec3(1.),sunTint(gap),.68*access);
      rgb+=access*base*light*mix(vec3(.42,.283,.116),vec3(.127,.24,.355),moon)*(.25+.92*gap)*(.62+.38*entering);
    }
    rgb+=opening*mix(vec3(.74,.59,.33),vec3(.28,.51,.76),moon)*(.74+.25*N.y)*(1.+.04*sin(clock*.7+bed.a*6.))*beam;
    // Soft atmospheric shaft, confined to the upper mouth. Integrate an
    // approximate light cone along this sightline and stop at the wall.
    if(length(eye.xz-portal)<190.){
      vec2 offset=eye.xz-portal-axis.xz*eye.y;
      vec2 drift=ray.xz-axis.xz*ray.y;
      float u=clamp(-dot(offset,drift)/max(.001,dot(drift,drift)),0.,1.);
      float radial=length(offset+drift*u);
      float strength=(1.-smoothstep(4.,35.,radial))*(1.-exp(-dist*.023));
      rgb+=mix(vec3(.24,.16,.074),vec3(.052,.112,.198),moon)*strength*(1.-.63*uSunlight.y);
    }
    // A soft shoulder keeps illuminated red clay from turning solid orange.
    rgb/=1.+.38*max(vec3(0.),rgb-.58);
    ${grove?`
    // A grazing view across the arch travels over two hundred units
    // before reaching the opposite pier. Model outdoor haze down to
    // the sill and cave extinction by penetration into the galleries.
    float lip=1.-smoothstep(2.,91.,p.z);
    float day=lip*(1.-smoothstep(-13.,52.,eye.z));
    float mouth=1.-smoothstep(-22.,58.,p.z);
    vec3 bounced=vec3(.16,.109,.059)*(.37+.88*stain)*(.42+.58*edge);
    rgb+=day*mouth*(bounced+.28*base*light*grain);
    if(access>0.)rgb=nightGrade(rgb,access);
    float fog=mix(smoothstep(55.,190.,dist),smoothstep(89.,342.,dist),day);
    rgb=mix(rgb,haze,fog);
    float air=max(smoothstep(75.,300.,-eye.z),day*mouth*smoothstep(76.,296.,dist)*.81);
    rgb=mix(rgb,nightHaze(),air);
    `:'rgb=mix(rgb,haze,smoothstep(55.,190.,dist));'}
    ${grove?'if(kind==0)rgb=threshold(rgb,p,eye);':''}
    color=vec4(rgb,1.);
  }`;
  function compile(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  for(const s of [compile(gl.VERTEX_SHADER,vert),compile(gl.FRAGMENT_SHADER,frag)]){
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const uniform=name=>gl.getUniformLocation(program,name);
  const eastLoc=uniform('eastX');
  const matrix=uniform('vp'),camera=uniform('eye'),timeLoc=uniform('clock'),noiseLoc=uniform('dust');
  function random(seed){
    let v=seed;
    return ()=>((v=Math.imul(v,1664525)+1013904223|0)>>>0)/4294967296;
  }
  function texture(){
    const rand=random(242),n=64;
    const source=Uint8Array.from({length:n**3},()=>rand()*256);
    const pixels=new Uint8ClampedArray(source.length*4);
    let i=0;
    for(let z=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const h=(a,b,c)=>source[(a&63)+64*((b&63)+64*(c&63))];
      pixels[i++]=128+.6*(h(x-1,y,z)-h(x+1,y,z));
      pixels[i++]=128+.6*(h(x,y-1,z)-h(x,y+1,z));
      pixels[i++]=128+.6*(h(x,y,z-1)-h(x,y,z+1));
      pixels[i++]=h(x,y,z);
    }
    const tex=gl.createTexture(),target=gl.TEXTURE_3D;
    gl.bindTexture(target,tex);
    gl.texImage3D(target,0,gl.RGBA8,n,n,n,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer));
    gl.texParameteri(target,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(target,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.generateMipmap(target);
    gl.bindTexture(target,null);
    return tex;
  }
  const dust=texture();
  const {PI,cos,sin,sqrt}=Math;
  const width=128,pitch=2,cells=width/pitch,row=cells+3;
  const palette={
    garden:[1.49,1.47,1.16],nursery:[.94,1.48,1.87],store:[1.26,1.53,.98],
    waste:[1.61,.94,.68],junction:[1.24,1.3,1.47],gate:[1.58,1.52,1.35],
  };
  const clamp=n=>Math.min(1,Math.max(0,n));
  function warp(x,z){
    return .82*sin(.33*x+.44*z)+.57*cos(.58*x-.29*z)+.63*sin(.15*x-.26*z);
  }
  const bounds=rooms.map(r=>{
    let l=r.x-r.rx,h=r.x+r.rx,t=r.y-r.ry,b=r.y+r.ry;
    for(const p of r.points){
      l=Math.min(l,p.x);h=Math.max(h,p.x);
      t=Math.min(t,p.y);b=Math.max(b,p.y);
    }
    return {l:l-30,h:h+30,t:t-30,b:b+30};
  });
  function terrain(x0,z0,local){
    // One extra sample around each tile for matching normals at the join.
    const size=row*row;
    const edges=new Float32Array(size).fill(-30),heights=new Float32Array(size).fill(-6);
    const glow=new Float32Array(size),type=new Array(size);
    const banks=new Float32Array(size),traffic=new Float32Array(size);
    const lode=cut&&new Float32Array(size);
    function stamp(left,right,top,bottom,sample){
      const l=Math.max(0,Math.ceil((left-x0)/pitch)+1),h=Math.min(row-1,Math.floor((right-x0)/pitch)+1);
      const t=Math.max(0,Math.ceil((top-z0)/pitch)+1),b=Math.min(row-1,Math.floor((bottom-z0)/pitch)+1);
      if(h<l||b<t)return;
      for(let j=t;j<=b;j++)for(let i=l;i<=h;i++)
        sample(x0+pitch*(i-1),z0+pitch*(j-1),i+j*row);
    }
    function vault(k,d,limit,height){
      if(d< -6)return;
      edges[k]=Math.max(edges[k],d);
      const arc=clamp(d/limit);
      const y=d<=0?Math.max(d*4,-6):height*sqrt(1-(1-arc)**3);
      if(y>heights[k])heights[k]=y;
    }
    for(const r of local){
      // A crosscut extends the vault only. The receiving room owns
      // its existing ellipse, illumination and ant-height work banks.
      if(r.open&&r.join==null){
        const {x,y,rx,ry}=r;
        stamp(x-rx-26,x+rx+26,y-ry-26,y+ry+26,(u,v,k)=>{
          const a=(u-x)/rx,b=(v-y)/ry,radius=sqrt(a*a+b*b);
          const d=(1-radius)*ry;
          vault(k,d,ry,50);
          // The central aisle and the full swept width of every actual
          // gallery remain clear, even at an oblique junction.
          if(r.type!=='junction'&&r.type!=='gate'){
            const terrace=clamp((Math.abs(b)-.28)*4.3)*clamp((1-radius)*5.);
            banks[k]=Math.max(banks[k],terrace);
          }
          const amount=clamp(1.18-radius*.95);
          if(amount>glow[k]){glow[k]=amount;type[k]=palette[r.type]}
        });
      }
      const limit=r.open?r.length:r.length*r.progress;
      for(let i=1;i<r.points.length;i++){
        const p=r.points[i-1];
        if(p.d>=limit)break;
        const q=r.points[i].d>limit?deepPoint(r,limit):r.points[i];
        const dx=q.x-p.x,dz=q.y-p.y,len=dx*dx+dz*dz;
        if(len<1e-9)continue;
        stamp(Math.min(p.x,q.x)-29,Math.max(p.x,q.x)+29,Math.min(p.y,q.y)-29,Math.max(p.y,q.y)+29,
          (x,z,k)=>{
            const a=x-p.x,b=z-p.y;
            const f=clamp((a*dx+b*dz)/len);
            const d=23-sqrt((a-f*dx)**2+(b-f*dz)**2);
            // The nearest exposed crosscut segment owns the mineral.
            // Stamp only the excavated span, never across unopened soil.
            if(r===cut&&d>=edges[k]){
              const along=p.d+f*((q.d??limit)-p.d);
              const gap=Math.abs(along-r.length*.5);
              const t=clamp((r.length/6-gap)/24);
              lode[k]=.99*t*t*(3-2*t);
            }
            vault(k,d,23,33);
            traffic[k]=Math.max(traffic[k],clamp((d+2.)/6.));
          });
      }
    }
    // Flare the lip where the trail fans across the entrance. The
    // highest lateral scatter at the boundary is about 95 units.
    if(grove)stamp(-114,114,-32,0,(x,z,k)=>{
      vault(k,110-Math.abs(x)+Math.min(0,-z-17)*.8,35,42);
    });
    if(east?.open)stamp(east.x-114,east.x+114,-32,0,(x,z,k)=>{
      vault(k,110-Math.abs(x-east.x)+Math.min(0,-z-17)*.8,35,42);
    });
    for(let k=0;k<size;k++){
      if(edges[k]<-5)continue;
      const x=x0+((k%row)-1)*pitch,z=z0+((k/row|0)-1)*pitch;
      heights[k]+=warp(x,z)*.84+.94*sin(.087*x+.072*z);
    }
    return {edges,heights,glow,type,banks,traffic,lode};
  }
  function luminance(x,z,mix,tint){
    const wave=.5+.5*sin(.083*x+.067*z+sin(.028*x-.083*z)*2.);
    const light=.77+.52*wave;
    const temp=clamp((z-500)/1700);
    const cool=[1.2-.44*temp,1.02+.13*temp,.87+.58*temp];
    return cool.map((v,i)=>light*(mix?tint[i]*mix+v*(1-mix):v));
  }
  function normalize(x,y,z){
    const d=sqrt(x*x+y*y+z*z)||1;
    return [x/d,y/d,z/d];
  }
  function cross(a,b){
    return normalize(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]);
  }
  function mesh(x0,z0,local){
    const {edges,heights,glow,type,banks,traffic,lode}=terrain(x0,z0,local);
    const vertices=[],indices=[];
    function vertex(x,y,z,n,tint,kind,margin){
      const i=vertices.length/11;
      vertices.push(x,y,z,n[0],n[1],n[2],tint[0],tint[1],tint[2],kind,margin);
      return i;
    }
    function quad(a,b,c,d){
      indices.push(a,b,c,a,c,d);
    }
    const corners=new Int32Array(row*row).fill(-1);
    function corner(k){
      if(corners[k]!==-1)return corners[k];
      const x=x0+(k%row-1)*pitch,z=z0+((k/row|0)-1)*pitch;
      const n=normalize(heights[k+1]-heights[k-1],-pitch*2,heights[k+row]-heights[k-row]);
      const light=luminance(x,z,glow[k],type[k]);
      // Material zero is the floor. Its unused fractional part carries
      // a continuous bank weight without changing the vertex layout.
      const work=.99*banks[k]*(1-traffic[k]);
      // Reflected colour falls away across the edge of the road.
      if(lode?.[k]){
        const blue=clamp(.5+(cut.drain?middle.y-z:middle.x-x)/39);
        const spill=lode[k]*clamp(1-edges[k]/17);
        light[0]*=1+spill*(.43-.81*blue);
        light[1]*=1+spill*(.06+.52*blue);
        light[2]*=1+spill*(.69*blue-.29);
      }
      const i=vertex(x,grove&&z===-24?0:warp(x,z)*.03,z,[0,1,0],light,work,edges[k]);
      vertex(x,heights[k],z,n,light,1+(lode?lode[k]:0),edges[k]);
      corners[k]=i;
      return i;
    }
    for(let j=1;j<=cells;j++)for(let i=1;i<=cells;i++){
      const k=j*row+i;
      if(Math.max(edges[k],edges[k+1],edges[k+row],edges[k+row+1])< -1)continue;
      const a=corner(k),b=corner(k+1),c=corner(k+row+1),d=corner(k+row);
      quad(a,d,c,b);
      quad(a+1,b+1,c+1,d+1);
    }
    if(!indices.length)return null;
    // Solid clasts, gnarly tapering roots and beads all sit in the same
    // depth buffer as the ants. A cell owns its variation forever, even
    // when the next cell has just been dug.
    function bulb(x,y,z,rx,ry,rz,color,kind,sides=6,rings=3){
      let prev=vertex(x,y-ry,z,[0,-1,0],color,kind,7);
      for(let j=1;j<rings;j++){
        const lat=PI*(j/rings-.5),r=cos(lat),h=sin(lat);
        const start=vertices.length/11;
        for(let i=0;i<sides;i++){
          const a=2*PI*i/sides;
          const u=r*cos(a),v=r*sin(a);
          vertex(x+rx*u,y+h*ry,z+rz*v,normalize(u/rx,h/ry,v/rz),color,kind,7);
        }
        for(let i=0;i<sides;i++){
          const k=(i+1)%sides;
          if(j===1)indices.push(prev,start+i,start+k);
          else quad(prev+i,start+i,start+k,prev+k);
        }
        prev=start;
      }
      const cap=vertex(x,y+ry,z,[0,1,0],color,kind,7);
      for(let i=0;i<sides;i++)indices.push(prev+i,cap,prev+(i+1)%sides);
    }
    function cord(path,radius,color,sides=6,kind=4){
      const last=path.length-1;
      let prev;
      for(let j=0;j<=last;j++){
        const p=path[j],a=path[Math.max(0,j-1)],b=path[Math.min(last,j+1)];
        const dir=normalize(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
        const u=cross(dir,[0,0,1]),v=cross(dir,u);
        const start=vertices.length/11,r=radius*(1-.91*j/last);
        for(let i=0;i<sides;i++){
          const t=2*PI*i/sides+.35*j;
          const n=u.map((d,h)=>d*cos(t)+v[h]*sin(t));
          vertex(p[0]+r*n[0],p[1]+r*n[1],p[2]+r*n[2],n,color,kind,7);
        }
        if(j)for(let i=0;i<sides;i++){
          const k=(i+1)%sides;
          quad(prev+i,prev+k,start+k,start+i);
        }
        prev=start;
      }
    }
    function root(x,y,z,u,v,rand,color){
      const length=Math.min(y-3,9+rand()*19);
      const sway=rand()*2.9-1.45,thick=.37+rand()**2*1.06;
      const path=[];
      for(let j=0;j<=9;j++){
        const t=j/9;
        const a=sin(t*PI)*2.1+t,side=t*sway*3+sin(t*9)*.75;
        const p=[x+u*a-v*side,y-length*t,z+v*a+u*side];
        path.push(p);
        if(j===4||j===6){
          const w=j===4?1:-1;
          const twig=[p];
          const l=length*.33;
          for(let h=1;h<=4;h++){
            const t=h*.25,s=w*sin(t*1.92)*2.7;
            twig.push([p[0]+u*t-s*v,p[1]-t*l,p[2]+v*t+s*u]);
          }
          cord(twig,thick*.27,color,4);
        }
      }
      cord(path,thick,color);
      if(rand()<.56){
        const p=path[9],r=.36+rand()*.68;
        bulb(p[0],p[1]-r*.84,p[2],r,r*1.22,r,color,3,9,6);
      }
    }
    // Short, intergrown six-sided quartz points. Each face has its
    // own normal. Stay against the wall and outside the worker lanes.
    function quartz(x,z,u,v,h,r,rand){
      const lean=.14+rand()*.23,turn=rand()*2.1-1.05;
      const dx=u*lean-v*turn*.42,dz=v*lean+u*turn*.42;
      const tint=[1,1,1],spin=rand()*PI;
      function corner(j,t){
        const a=spin+j*PI/3;
        return [x+dx*t*h+r*cos(a),-.42+t*h,z+dz*t*h+r*sin(a)];
      }
      const peak=[x+dx*h,h-.42,z+dz*h];
      for(let j=0;j<6;j++){
        const a=corner(j,0),b=corner(j+1,0),c=corner(j+1,.72),d=corner(j,.72);
        const rim=spin+(j+.5)*PI/3;
        const X=cos(rim),Z=sin(rim);
        const side=normalize(X,-dx*X-dz*Z,Z);
        const top=normalize(X,r/(.28*h)-dx*X-dz*Z,Z);
        const point=(p,n,t)=>vertex(...p,n,tint,6,t);
        quad(point(a,side,0),point(b,side,0),point(c,side,.72),point(d,side,.72));
        indices.push(point(c,top,.72),point(d,top,.72),point(peak,top,1));
      }
    }
    // Soft earth contact under raised fragments. These short, low,
    // convex skirts sink into the ground, staying clear of the ant feet.
    function chip(x,z,r,light){
      bulb(x,-.035,z,r,r*.59,r*.74,light,2,5);
    }
    function flake(x,z,r,angle,color,rand){
      const c=cos(angle),s=sin(angle),tint=rand()**2;
      const high=.11+.18*r;
      const center=vertex(x,high,z,[0,1,0],color,7,tint);
      for(let j=0;j<6;j++){
        const a=j*PI/3,dx=r*cos(a)*(.69+.47*rand()),dz=r*sin(a)*(.36+.21*rand());
        const u=c*dx-s*dz,v=s*dx+c*dz;
        const n=normalize(u*.54,1,v*.61);
        vertex(x+u*.77,high*(.38+.51*rand()),z+v*.77,n,color,7,tint);
        vertex(x+u,-.12,z+v,n,color,7,tint);
      }
      for(let j=0;j<6;j++){
        const a=center+1+j*2,b=center+1+(j+1)%6*2;
        indices.push(center,b,a);
        quad(a,b,b+1,a+1);
      }
    }
    for(let j=1;j<=cells;j++)for(let i=1;i<=cells;i++){
      const k=j*row+i,d=edges[k];
      if(d<0)continue;
      const x=x0+(i-1)*pitch,z=z0+(j-1)*pitch;
      const rand=random(Math.imul(x,73856093)^Math.imul(z,19349663));
      const chance=rand();
      if(chance>.23)continue;
      const color=luminance(x,z,glow[k],type[k]);
      const h=heights[k];
      if(chance<.076){
        const size=d>7?.1+rand()**3*.5:.24+rand()**2*1.72;
        const px=x+rand()-.5,pz=z+rand()-.5;
        chip(px,pz,size,color);
        if(size>.45){
          chip(px+size,pz-.35,size*.43,color);
          chip(px+size*.61,pz+size*.65,size*.29,color);
        }
      }
      if(chance>.112&&chance<.142&&banks[k]>.74&&!traffic[k]&&d>12){
        const a=.61+.66*(rand()-.5),r=.47+rand()*.95;
        flake(x,z,r,a,color,rand);
        flake(x+1.32,z-.67,.46*r,a+.53,color,rand);
        flake(x-.51,z+.83,.33*r,a-.31,color,rand);
      }
      if(d>10||h<5)continue;
      const [u,,v]=normalize(edges[k+1]-edges[k-1],0,edges[k+row]-edges[k-row]);
      if(deep&&z>2510&&d<3.2&&d>1&&chance<.068){
        const size=Math.min(.55*h,2.8+rand()*5);
        bulb(x,.2,z,2.1,1.25,1.82,color,2);
        quartz(x,z,u,v,size,size*.176,rand);
        for(const side of [-1,1]){
          quartz(x-v*side*1.26,z+u*side*1.26,u,v,size*(.34+.39*rand()),size*.11,rand);
        }
      }
      if(chance<(deep&&z>2500 ? .002 : .021)&&d>2&&h>10){
        root(x,h+1,z,u,v,rand,color);
      }else if(chance<.19){
        const size=.42+rand()**2*2.19;
        bulb(x,h+.08,z,size,size*(.65+rand()*.74),size*.85,color,2,6);
      }
      if(d>2&&d<5&&chance>.204&&z>350&&(!deep||z<=2500)){
        for(let f=0;f<3;f++){
          const a=x+rand()*2-1,b=z+rand()*2-1,s=.4+rand()*.85;
          cord([[a,-.12,b],[a+u*.5,s,b+v*.5],[a+u,2*s,b+v]],.22*s,color,4,5);
          bulb(a+u,2*s,b+v,.73*s,.43*s,.73*s,color,5);
        }
      }
    }
    // The entire landmark belongs to one tile. Local +Z faces the aisle;
    // even the finest hairs stay on the recessed side of the bank.
    if(taproot?.room.open&&taproot.scale>0&&taproot.x>=x0&&taproot.x<x0+width&&
       taproot.z>=z0&&taproot.z<z0+width){
      const {x,z,angle,scale}=taproot,c=cos(angle),s=sin(angle),rand=random(76107);
      const bark=[1.13,1.02,.87],ivory=[1.38,1.32,1.16],slate=[.59,.89,.97];
      function at(u,h,w){
        return [x-scale*(s*u+c*w),h,z+scale*(c*u-s*w)];
      }
      // Catmull-Rom centerlines, twisted elliptical sections and a
      // ragged lip of exposed sapwood on broken ends.
      function wood(knots,snap=false){
        const last=knots.length-1,steps=last*8,sides=21;
        const curve=t=>{
          const j=Math.max(0,Math.min(last-1,Math.floor(t))),f=t-j;
          const a=knots[Math.max(0,j-1)],b=knots[j],d=knots[j+1],e=knots[Math.min(last,j+2)];
          return b.map((v,i)=>v+.5*f*(d[i]-a[i]+f*(2*a[i]-5*v+4*d[i]-e[i]+f*(3*(v-d[i])+e[i]-a[i]))));
        };
        let axis=[0,0,1],prev;
        for(let j=0;j<=steps;j++){
          const t=last*j/steps,p=curve(t),a=curve(t-.001),b=curve(t+.001);
          const dir=normalize(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
          const lateral=cross(dir,axis);
          axis=cross(lateral,dir);
          const start=vertices.length/11;
          for(let i=0;i<=sides;i++){
            const u=2*PI*i/sides,v=u+.39*t;
            const r=p[3]*(1+.094*cos(5*u+t)+.053*sin(8*u+3*t));
            const chip=snap&&j===steps ? 1.42*sin(6*u)+.87*cos(10*u)+.63*sin(3*u) : 0;
            const n=axis.map((m,k)=>m*cos(v)+lateral[k]*sin(v));
            const q=n.map((m,k)=>p[k]+r*m+chip*dir[k]);
            vertex(...at(...q),[-s*n[0]-c*n[2],n[1],c*n[0]-s*n[2]],bark,8,u);
            if(i&&j)quad(prev+i-1,prev+i,start+i,start+i-1);
          }
          prev=start;
          if(snap&&j===steps){
            const normal=[-s*dir[0]-c*dir[2],dir[1],c*dir[0]-s*dir[2]];
            const hub=vertex(...at(p[0]+.52,p[1]+1.25,p[2]-1.67),normal,ivory,9,0);
            for(let i=0;i<=sides;i++){
              const k=(start+i)*11;
              const tint=i%3===1?[.68,.58,.51]:[1.06,1,.89];
              const tip=vertex(...vertices.slice(k,k+3),normal,tint,9,1);
              if(i)indices.push(hub,tip-1,tip);
            }
            for(const i of [1,4,5,8,11,14,17,18,20]){
              const k=(start+i)*11;
              const base=vertices.slice(k,k+3);
              const tip=base.map((v,j)=>v+(j===1?1:scale)*((2+.82*sin(i))*normal[j]+.65*vertices[k+3+j]));
              cord([base,tip],(.29+.13*cos(i))*scale,[1.24,.98,.76],5,4);
            }
          }
        }
      }
      for(let j=0;j<7;j++){
        const h=2.8+4.2*j;
        bulb(...at(2*sin(j),h,-4.16),9.27*scale,5.1,8.72*scale,slate,10,10,5);
      }
      wood([[-6,49,-4,7.4],[-2,35,1,7.3],[.3,29,2,6.7],[-6,23,3,4.8],
        [-10,16,2.4,4.2],[-8,9,1,3.1],[-2,4,4,2.9],[8,-2,6,1.47]]);
      wood([[1,32,1,5.4],[6,25,4,5.2],[9,19,3,4.4],[8,12,5,3.2],
        [2.3,7,5.4,2.7],[-5,3.4,6.2,2.17],[-13,-1.8,4,.84]]);
      wood([[-7,22,1,3.82],[-9,19,6,3.51],[-8,16.7,9.9,3.1]],true);
      wood([[6,23,3,2.43],[11,20,3,2.14],[14,14,1,1.26],[12,-2,4,.67]]);
      // Strands split into a fringe of root hairs with occasional dew.
      for(let i=0;i<34;i++){
        const sign=i%2?1:-1,inner=i%4<2;
        const u=sign*(inner?3+rand()*4:8+rand()*4);
        const h=inner?26+rand()*2:18+rand()*3;
        const w=inner?4.1+rand()*2:2+rand()*4;
        const length=(inner?6:10)+rand()*(inner?8:11);
        const hair=[];
        for(let j=0;j<=13;j++){
          const f=j/13;
          hair.push(at(u+1.12*sin(6*f+i)+sign*f*1.4,h-length*f,w+sin(i+9*f)*.61+f*1.08));
        }
        // Anchor in the fork. A thick central strand bears each drop.
        hair[0]=inner?at(sign*2,28,2):at(sign*9,18,3);
        if(i%6===0){
          cord(hair.slice().reverse(),.206*scale,ivory,6,4);
        }
        cord(hair,(.168+.27*rand())*scale,ivory,6,4);
        if(i%3===1)cord([hair[5],at(u+sign*1.81,h-.49*length,w+1.2),
          at(u+sign*2.91,h-.83*length,w+2.37)],.12*scale,ivory,5,4);
        if(i%6===0)bulb(...hair.at(-1),.38*scale,.66*scale,.38*scale,[1,1.21,1.42],3,9,6);
      }
    }
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
    for(let i=0,offset=0;i<5;i++){
      const n=i<3?3:1;
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,n,gl.FLOAT,false,44,offset);
      offset+=4*n;
    }
    return {vao,vbo,ibo,count:indices.length};
  }
  const tiles=new Map();
  function discard(tile){
    if(tile.data){
      gl.deleteBuffer(tile.data.ibo);gl.deleteBuffer(tile.data.vbo);
      gl.deleteVertexArray(tile.data.vao);
    }
    tiles.delete(tile.key);
  }
  function visible(x,z,vp){
    // Reject a tile only if all eight corners fall beyond one clip plane.
    const u=x+width/2,v=z+width/2;
    for(let i=0;i<3;i++)for(let s=-1;s<=1;s+=2){
      const a=vp[3]+s*vp[i],b=vp[7]+s*vp[i+4],c=vp[11]+s*vp[i+8],d=vp[15]+s*vp[i+12];
      const r=(width/2+18)*(Math.abs(a)+Math.abs(c))+(33+.3*(width/2+18))*Math.abs(b);
      if(a*u+b*(26+deepGrade(v))+c*v+d< -r)return false;
    }
    return true;
  }
  const illuminate=deepSunBinding(gl,program);
  function draw({vp,eye,time=0,sunlight}){
    gl.useProgram(program);
    illuminate(sunlight);
    gl.uniform1f(eastLoc,east?.open?east.x:0);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);gl.uniform1f(timeLoc,time);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_3D,dust);
    gl.uniform1i(noiseLoc,0);
    gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
    const firstX=Math.floor((eye[0]-210)/width),firstZ=Math.floor((eye[2]-210)/width);
    for(let iz=firstZ;iz<=(eye[2]+210)/width;iz++)for(let ix=firstX;ix<=(eye[0]+210)/width;ix++){
      const x=ix*width,z=iz*width;
      if(!visible(x,z,vp))continue;
      const key=ix+','+iz;
      let tile=tiles.get(key);
      if(!tile){
        const relevant=rooms.filter((r,i)=>{
          const b=bounds[i];
          return b.l<=x+width+3&&b.h>=x-3&&b.t<=z+width+3&&b.b>=z-3;
        });
        tile={key,relevant};
      }
      // Local stamps make distant digging free. Reuse unchanged buffers
      // while following a carrier, including on a return along this path.
      const signature=tile.relevant.map(r=>r.open?'o':r.progress).join(';');
      if(tile.signature!==signature){
        if(tile.data)discard(tile);
        const local=tile.relevant.filter(r=>r.open||r.progress>0);
        tile.data=local.length?mesh(x,z,local):null;
        tile.signature=signature;
      }
      tiles.delete(key);tiles.set(key,tile);
      if(tile.data){
        gl.bindVertexArray(tile.data.vao);
        gl.drawElements(gl.TRIANGLES,tile.data.count,gl.UNSIGNED_INT,0);
      }
    }
    while(tiles.size>32)discard(tiles.values().next().value);
    gl.bindVertexArray(null);
    gl.bindBuffer(gl.ARRAY_BUFFER,null);
    gl.bindTexture(gl.TEXTURE_3D,null);
    gl.useProgram(null);
  }
  draw.dispose=()=>{
    for(const tile of tiles.values())discard(tile);
    gl.deleteTexture(dust);gl.deleteProgram(program);
  };
  return draw;
}
