// A narrow worn strip under the workers, framed by damp banks. Every
// tile is keyed by its coordinates so a camera jump never resamples it.
function deepLoam(gl,rooms,split=null){
  const sites=rooms.filter(r=>r.type==='patch');
  const paths=sites.flatMap(r=>r.points),spur=rooms.find(r=>r.spur);
  // The bypass follows a shoulder beside the original Piper trail.
  if(rooms[217]?.narrows){
    const {track}=deepHuskSite(rooms[217]);
    for(let d=108;d<=212;d+=4){
      const [x,y]=track(d,0);
      paths.push({x,y});
    }
  }
  let joined=false;
  // Give both collectors a level patch of ground. Include just the cup
  // footprints in the terrain distance field, never in worker routes.
  if(split)for(const b of split.basins){
    const {x,z}=deepWaterCup(rooms[b.source],b);
    paths.push({x,y:z});
  }
  const piper=sites.find(r=>r.highway),road=piper?.highway;
  const debris=road?deepRoadLitter(piper):[];
  const program=gl.createProgram();
  function add(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  add(gl.VERTEX_SHADER,`#version 300 es
  layout(location=0) in vec3 xyz;
  layout(location=1) in vec3 norm;
  layout(location=2) in vec3 attr;
  layout(location=3) in float material;
  out vec3 p,n,a;
  flat out int kind;
  uniform mat4 vp;
  ${road?'uniform highp int removed;uniform float pry[24];':''}
  void main(){
    p=xyz;n=norm;a=attr;kind=int(material);
    gl_Position=vp*vec4(xyz,1.);
    ${road?`
    if(kind>=10){
      int piece=kind/10-1;
      kind=kind%10;
      if((removed&(1<<piece))!=0)gl_Position=vec4(0.,0.,2.,1.);
      else if(kind==5){
        float t=pry[piece];
        float pull=smoothstep(.1,.24,t)-smoothstep(.24,.36,t);
        pull+=1.6*(smoothstep(.37,.55,t)-smoothstep(.55,.76,t));
        p.y+=(.68*pull+2.1*smoothstep(.74,1.,t))*smoothstep(.4,1.,attr.x);
        gl_Position=vp*vec4(p,1.);
      }
    }`:''}
  }`);
  add(gl.FRAGMENT_SHADER,`#version 300 es
  precision highp float;
  in vec3 p,n,a;
  flat in int kind;
  uniform sampler2D grit;
  uniform vec3 eye;
  ${road?'uniform vec3 lanes[3];':''}
  out vec4 color;
  ${deepNight}
    ${deepSill}
  ${deepSun}
  void main(){
    vec3 view=eye-p;
    float dist=length(view);
    view/=max(dist,.001);
    float fog=smoothstep(41.,300.,dist);
    if(kind==4){
      float mask=1.-smoothstep(.025,1.,dot(a.xy,a.xy));
      color=vec4(.047,.021,.008,a.z*mask*(1.-fog));
      return;
    }
    vec3 sun=sunDirection();
    vec2 uv=p.xz+vec2(.35,.52)*p.y;
    vec4 bed=texture(grit,uv*.0041);
    vec4 soil=texture(grit,uv*.018);
    vec4 chips=texture(grit,uv*.063);
    vec4 sand=texture(grit,uv*.265);
    vec2 bump=(soil.xy-.5)*.58+(chips.xy-.5)*.86+(sand.xy-.5)*.54;
    float fleck=.6*chips.z+.4*sand.z;
    float dapple=sunGap(p);
    float gate=smoothstep(24.,74.,-p.z);
    float light=.255+.79*dapple;
    float spec=.15;
    vec3 base;
    vec3 N=normalize(n);
    if(kind==0){
      float wear=1.-smoothstep(11.,31.,a.x+12.*(bed.z-.5)+5.*(soil.z-.5));
      float moss=smoothstep(.51,.7,bed.z*.53+soil.z*.24+.23*fleck)*(1.-wear);
      vec3 clay=mix(vec3(.31,.157,.085),vec3(.56,.318,.163),wear);
      base=mix(clay,vec3(.294,.36,.091),moss);
      float grain=.45*soil.z+.55*fleck;
      float crack=abs(soil.z*.78+chips.z*.22-.5);
      float seam=(1.-smoothstep(.004,.04,crack))*(1.-smoothstep(33.,81.,dist));
      base*=.48+grain*.97-seam*.22;
      base+=vec3(.32,.25,.16)*smoothstep(.69,.88,fleck);
      // Water collects in low pores. Its meniscus catches a pale strip
      // of reflected sky against the darker, saturated clay.
      float basin=bed.z*.69+soil.z*.25+chips.z*.06;
      ${sites.length>3?`
      // The western gully traps damp leaf mould. The eastern ridge
      // exposes bright laterite while the shaded far bank grows moss.
      float cool=smoothstep(610.,1490.,-p.x);
      float rust=smoothstep(680.,1490.,p.x);
      float north=smoothstep(850.,1550.,-p.z);
      base*=mix(vec3(1.),vec3(.69,.88,.87),cool);
      base*=mix(vec3(1.),vec3(1.27,.93,.68),rust);
      base=mix(base,vec3(.18,.35,.086)*(.54+grain),north*(1.-wear)*.68);
      basin+=.051*rust-.079*cool-.047*north;
      `:''}
      float wet=1.-smoothstep(.255,.35,basin);
      float film=1.-smoothstep(.214,.245,basin);
      float edge=1.-smoothstep(.002,.016,abs(basin-.231));
      base*=1.-.4*wet;
      bump*=mix(1.15,.14,film);
      vec3 ray=reflect(-view,normalize(vec3(bump.x,1.,bump.y)));
      float sky=texture(grit,ray.xz*.28+uv*.0006).z;
      base=mix(base,vec3(.49,.65,.69)*(.37+sky),film*(.15+.6*pow(1.-view.y,3.)));
      base+=vec3(.26,.24,.19)*edge*light;
      spec=.08+.19*wet+.66*film;
      ${road?`
      // Fine scratches follow the direction of traffic. Clay burnishes
      // where the two streams tread; the scraped banks stay rough.
      float along=a.y,side=a.z;
      float work=0.,widening=0.;
      for(int i=0;i<3;i++){
        vec3 section=lanes[i];
        float d=min(along-section.x,section.y-along);
        work=max(work,section.z*smoothstep(-5.,4.,d));
        if(section.z>.99){
          float lead=along-section.x,tail=section.y-along;
          if(i>0&&lanes[i-1].z>.99)lead+=40.;
          if(i<2&&lanes[i+1].z>.99)tail+=40.;
          widening=max(widening,clamp(min(lead,tail)/40.,0.,1.));
        }
      }
      float bank=6.*(1.-widening)+abs(side)+2.8*(soil.z-.5)+4.4*(bed.z-.5);
      float shoulder=smoothstep(19.,23.,bank)*(1.-smoothstep(24.,31.,bank));
      float brushed=1.-smoothstep(19.,25.,bank);
      float wheel=abs(abs(side)-7.1-3.1*widening+1.85*(bed.z-.5));
      float path=1.-smoothstep(1.,7.8,wheel);
      float fiber=texture(grit,vec2(along*.00083,side*.015)).z;
      float run=texture(grit,vec2(along*.00021,side*.0038)).z;
      float scratch=smoothstep(.61,.92,fiber)*(.56+.44*run);
      vec3 terra=vec3(.679,.41,.206)*(.49+.49*grain+.19*run);
      float streak=abs(texture(grit,vec2(along*.00059,side*.028)).z-.5);
      float scrape=1.-smoothstep(.016,.052,streak);
      terra*=.86+.24*path+.22*fiber-.23*scrape;
      terra+=vec3(.179,.162,.139)*(path+.64*scratch);
      terra*=1.-.24*wet;
      base=mix(base,terra,work*brushed*.91);
      base=mix(base,vec3(.173,.083,.041)*(.53+grain),work*shoulder*.96);
      float lip=1.-smoothstep(.21,1.53,abs(bank-21.6));
      base+=vec3(.27,.165,.089)*lip*work*(.38+grain);
      bump*=1.+work*(.62*shoulder-.61*brushed);
      spec+=work*brushed*(.18+.32*path+.18*scratch);
      `:''}
    }else if(kind==1){
      base=mix(vec3(.227,.148,.105),vec3(.63,.396,.218),a.z);
      if(a.z>.82)base=mix(base,vec3(.46,.425,.39),.75);
      base*=(.58+fleck*.88)*(.52+.48*smoothstep(0.,.5,a.y));
      vec3 facet=normalize(cross(dFdx(p),dFdy(p)));
      N=normalize(mix(N,facet,.54));
      bump*=.41;spec=.29;
    }else if(kind==2){
      // Curled, brittle fragments. Lateral veins meet the midrib at
      // alternating heights and fade out towards the broken margin.
      float edge=abs(a.y);
      float rib=abs(fract(a.x*8.-edge*1.45+.14*sign(a.y)+.11*soil.z)-.5);
      float vein=1.-smoothstep(.012,.065,rib);
      float spine=1.-smoothstep(.012,.055,edge);
      float stain=soil.z*.63+chips.z*.37;
      base=mix(vec3(.405,.127,.047),vec3(.83,.533,.172),a.z);
      base*=.54+.64*stain;
      base*=1.-.36*smoothstep(.78,1.,edge);
      base+=vec3(.27,.146,.057)*(vein*.55+spine);
      bump*=.28;
      spec=.19;
    ${road?`
    }else if(kind==5){
      // A coppery cuticle peels away from the old lemon-coloured ribs.
      float t=a.x,v=a.y,border=abs(v);
      float vein=abs(fract(t*8.7-1.61*border+.164*sign(v)+.08*soil.z)-.5);
      float rib=1.-smoothstep(.036,.118,vein);
      float mid=1.-smoothstep(.027,.092,border);
      float bruise=smoothstep(.49,.77,.71*soil.z+.29*chips.z);
      base=mix(vec3(.744,.251,.072),vec3(1.,.598,.093),.44*a.z);
      base*=.64+.69*fleck-.39*bruise;
      base+=vec3(.46,.336,.139)*(.61*rib+mid);
      base+=vec3(.28,.21,.073)*smoothstep(.89,.99,border);
      bump*=.27;spec=.294;
    `:''}
    }else{
      float bark=.13*sin(43.*a.y+2.*soil.z)+.3*soil.z+.31*fleck;
      base=vec3(.315,.174,.093)*(.46+bark);
      if(a.z>.5)base=vec3(.73,.484,.24)*(.58+.64*fleck);
    }
    N=normalize(N+vec3(bump.x,0.,bump.y));
    float diffuse=max(0.,dot(N,sun));
    float gleam=pow(max(0.,dot(N,normalize(sun+view))),44.);
    float rim=pow(1.-clamp(dot(view,N),0.,1.),4.);
    vec3 lit=base*(vec3(.432,.465,.473)+vec3(1.22,1.03,.76)*diffuse*light);
    lit+=spec*(vec3(1.,.91,.73)*gleam*light+vec3(.45,.66,.78)*rim*.61);
    lit*=mix(vec3(.51,.434,.39),vec3(1.),gate);
    lit*=sunTint(dapple);
    lit=mix(nightGrade(lit,sunExposure(p))+flySpill(p,N)*(.43+lit),nightHaze(),fog);
    color=vec4(kind==0?threshold(lit,p,eye):lit,1.);
  }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const vpLoc=gl.getUniformLocation(program,'vp'),eyeLoc=gl.getUniformLocation(program,'eye');
  const sampler=gl.getUniformLocation(program,'grit');
  const prying=road&&gl.getUniformLocation(program,'pry[0]');
  const gone=road&&gl.getUniformLocation(program,'removed');
  const wear=road&&gl.getUniformLocation(program,'lanes[0]');
  function seed(i){
    return ()=>((i=Math.imul(i,1664525)+1013904223|0)>>>0)/4294967296;
  }
  // Wrap both the height field and its finite differences to keep the
  // mipmapped soil continuous, even along a diagonal across tile borders.
  const tex=gl.createTexture(),size=256;
  const field=Float32Array.from({length:size*size},seed(34951));
  const pixels=new Uint8Array(size*size*4);
  const sample=(x,y)=>field[(x&255)+size*(y&255)];
  for(let i=0;i<field.length;i++){
    const x=i%size,y=i>>8;
    pixels[4*i]=128+127*(sample(x-1,y)-sample(x+1,y));
    pixels[4*i+1]=128+127*(sample(x,y-1)-sample(x,y+1));
    pixels[4*i+2]=255*field[i];
    pixels[4*i+3]=255;
  }
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.bindTexture(gl.TEXTURE_2D,null);
  const {sin,cos,PI}=Math,tau=PI*2,width=96;
  function tile(ix,iz){
    const x0=width*ix,z0=width*iz-24;
    const local=paths.filter(p=>p.x>x0-80&&p.x<x0+width+80&&p.y>z0-80&&p.y<z0+width+80);
    function distance(x,z){
      let d=6400;
      for(const p of local)d=Math.min(d,(x-p.x)**2+(z-p.y)**2);
      return Math.sqrt(d);
    }
    // Orthogonal projection onto the actual marching polyline. Keep a
    // signed lane coordinate and *arc length*, including on curved seeds.
    const segments=[];
    if(road){
      for(let i=1;i<piper.points.length;i++){
        const a=piper.points[i-1],b=piper.points[i];
        if(a.x<x0-73||a.x>x0+width+73||a.y<z0-73||a.y>z0+width+73)continue;
        const l=b.d-a.d;
        segments.push({a,u:(b.x-a.x)/l,v:(b.y-a.y)/l,l});
      }
    }
    function project(x,z){
      let best=Infinity,along=0,side=0;
      for(const {a,u,v,l} of segments){
        const dx=x-a.x,dz=z-a.y;
        const f=Math.max(0,Math.min(l,u*dx+v*dz));
        const d=(dx-u*f)**2+(dz-v*f)**2;
        if(d<best){best=d;along=a.d+f;side=u*dz-v*dx}
      }
      return [along,side];
    }
    const rand=seed(Math.imul(ix,832553)^Math.imul(iz,918779)^101893);
    const vertices=[],tri=[],shade=[];
    function point(x,y,z,nx,ny,nz,u,v,t,k){
      vertices.push(x,y,z,nx,ny,nz,u,v,t,k);
      return vertices.length/10-1;
    }
    const link=(i,s)=>tri.push(i-s-1,i-1,i,i-s-1,i,i-s);
    // Road height stays at zero under the whole two-way lane. Beyond
    // the shoulder the soil forms shallow hummocks and eroded ridges.
    const pitch=4,steps=width/pitch;
    for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
      const x=x0+i*pitch,z=z0+j*pitch,d=distance(x,z);
      const slope=Math.max(0,Math.min(1,(d-21)/20,(-24-z)/45));
      const rise=slope*(1.32+.62*sin(x*.14+z*.18)+.47*cos(z*.25)+.21*sin(x*.37-z*.3));
      const [along,side]=segments.length?project(x,z):[0,0];
      const k=point(x,rise,z,0,1,0,d,along,side,0);
      if(i&&j)link(k,steps+1);
    }
    function floor(x,z){
      const u=Math.max(0,Math.min(steps-.001,(x-x0)/pitch));
      const v=Math.max(0,Math.min(steps-.001,(z-z0)/pitch));
      const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
      const k=10*(j*(steps+1)+i)+1,b=k+10*(steps+1);
      return vertices[k]*(1-Math.max(s,t))+vertices[b+10]*Math.min(s,t)+
        (s>t?vertices[k+10]*(s-t):vertices[b]*(t-s));
    }
    function shadow(x,z,a,w,h,opacity){
      const base=vertices.length/10;
      for(const v of [-1,1])for(const u of [-1,1]){
        const px=x+cos(a)*w*u-sin(a)*h*v,pz=z+sin(a)*w*u+cos(a)*h*v;
        point(px,floor(px,pz)+.02,pz,0,1,0,u,v,opacity,4);
      }
      shade.push(base,base+1,base+3,base,base+3,base+2);
    }
    function pebble(x,z,r){
      const tint=rand(),h=r*(.53+.54*rand()),y=floor(x,z),a=rand()*tau;
      const w=r*(.55+rand()*.44),count=r>.51?7:4;
      shadow(x+h*.29,z+h*.18,0,r*1.74,w*1.87,.66);
      const top=point(x+r*.21,y+h,z,0,1,0,0,1,tint,1);
      for(let i=0;i<count;i++){
        const t=a+i*tau/count,u=cos(t),v=sin(t);
        const j=top+1+i,b=top+1+(i+1)%count;
        const q=.83+.29*rand(),py=count===4?-.24:.26+rand()*.28;
        point(x+r*q*u,y+h*py,z+w*q*v,u,.43,v,0,py,tint,1);
        tri.push(top,j,b);
      }
      if(count>4){
        for(let i=0;i<count;i++){
          const j=top+1+i,b=top+1+(i+1)%count;
          const t=a+i*tau/count,u=cos(t),v=sin(t);
          point(x+r*u,y-h*.5,z+w*v,u,-.1,v,0,-.5,tint,1);
          tri.push(j,b,b+count,j,b+count,j+count);
        }
      }
    }
    function leaf(x,z,l){
      const a=tau*rand(),u=cos(a),v=sin(a),w=l*(.16+.09*rand());
      const tint=rand(),curl=rand()>.5?1:-1,h=floor(x,z)+.15;
      shadow(x+.38,z+.34,a,l*.71,w*1.44,.75);
      for(let j=0;j<=12;j++){
        const t=j/12,b=(t-.5)*l,s=sin(t*PI);
        for(let k=0;k<5;k++){
          const e=k*.5-1;
          const run=b+.071*l*e*e*s,across=e*w*(.02+s**.72)*(.84+rand()*.23)+s*.49;
          const y=h+l*(.024+.115*(1-s)**2+.053*e*e*s+.039*curl*s*e+.019*sin(t*13+e));
          const i=point(x+u*run-v*across,y,z+v*run+u*across,v*e*.55,1,-u*e*.55,t,e,tint,2);
          if(j&&k)link(i,5);
        }
      }
    }
    function twig(x,z,l,a,r){
      const u=cos(a),v=sin(a),h=floor(x,z)+r*.58;
      shadow(x+.2,z+.24,a,l*.8,r*2.84,.73);
      for(let j=0;j<=6;j++){
        const t=j/6,s=(t-.5)*l;
        const b=.047*l*sin(t*5),w=r*(1.13-.44*t);
        const y=h+.04*l*sin(t*PI);
        const base=vertices.length/10;
        for(let k=0;k<6;k++){
          const c=cos(k*tau/6),d=sin(k*tau/6);
          const dx=s+(j===6?r*.37*rand():0);
          const i=point(x+dx*u-(b+w*c)*v,y+w*d,z+dx*v+(b+w*c)*u,-v*c,d,u*c,t,k/6,0,3);
          if(j&&k)link(i,6);
        }
        if(j)tri.push(base,base+5,base-6,base+5,base-1,base-6);
        if(!j||j===6){
          const sign=j?1:-1;
          const cap=point(x+s*u-b*v,y,z+s*v+b*u,u*sign,0,v*sign,0,0,1,3);
          for(let k=0;k<6;k++)tri.push(cap,base+k,base+(k+1)%6);
        }
      }
    }
    for(let j=0;j<285;j++){
      const x=x0+rand()*width,z=z0+rand()*width;
      if(z>-27)continue;
      const d=distance(x,z),edge=Math.min(1,Math.max(0,(d-12)/15));
      const r=.11+rand()**3*(.19+edge*1.41);
      pebble(x,z,r);
      if(r>.72)for(let k=0;k<4;k++)pebble(x+rand()*5-2.5,z+rand()*5-2.5,.17+.38*rand());
    }
    for(let j=0;j<28;j++){
      const x=x0+width*rand(),z=z0+width*rand();
      const d=distance(x,z);
      if(z>-40||d<18)continue;
      const l=Math.min(7+rand()**2*22,1.28*(d-12));
      const v=vertices.length,t=tri.length,b=shade.length;
      if(j%4)leaf(x,z,l);else twig(x,z,l*1.25,tau*rand(),.38+.52*rand());
      if(segments.length){
        const [along,side]=project(x,z);
        // Keep purely decorative fragments out of the work zone.
        // Consume the seeded stream either way so nearby props stay put.
        if(along>54&&along<370&&Math.abs(side)<26+l*.28){
          vertices.length=v;tri.length=t;shade.length=b;
        }
      }
    }
    if(road)for(const {n,x,z,angle,length} of debris){
      // A few lip positions straddle the bank at z=-24. Keep one owner
      // tile for the entire dry fragment and its shadow in either case.
      if(Math.floor(x/width)!==ix||Math.min(-1,Math.floor((z+24)/width))!==iz)continue;
      const first=vertices.length;
      const c=cos(angle),s=sin(angle),base=floor(x,z),flip=n%2?-1:1;
      shadow(x+.37,z+.24,angle,length*.69,length*.42,.83);
      for(let j=0;j<=22;j++){
        const t=j/22,u=(t-.5)*length,mid=sin(PI*t);
        for(let i=0;i<=10;i++){
          const v=(i-5)/5;
          const tear=v*flip>0?Math.max(0,1-Math.abs(22*t-15)):0;
          const lane=v*length*.315*(.076+mid**.66)*(.93+.087*sin(t*48+n)-.56*tear);
          const dx=u+.68*mid*v*v,dy=lane+.46*sin(6*t);
          const h=.059+.58*v*v+.39*sin(8*t+v)*v+.048*mid
            +2.68*t**5+1.26*(1-mid)+.19*flip*v*mid;
          const normal=.42*v+.23*sin(t*8+v);
          const k=point(x+c*dx-s*dy,base+h,z+s*dx+c*dy,s*normal,1,-c*normal,t,v,n%3,5);
          if(i&&j)link(k,11);
        }
      }
      // Encode the same piece on every vertex, including the shadow.
      for(let i=first+9;i<vertices.length;i+=10)vertices[i]+=10*(n+1);
    }
    const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,vbo);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,12*i);
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(tri.concat(shade)),gl.STATIC_DRAW);
    return {vao,vbo,ibo,count:tri.length,shadows:shade.length};
  }
  const cache=new Map();
  function visible(x,z,vp){
    for(const i of [0,1,2])for(const s of [-1,1]){
      const a=vp[3]+s*vp[i],b=vp[7]+s*vp[i+4],c=vp[11]+s*vp[i+8],d=vp[15]+s*vp[i+12];
      if(a*x+c*z+d<-(Math.abs(a)+Math.abs(c))*70-Math.abs(b)*8)return false;
    }
    return true;
  }
  const illuminate=deepSunBinding(gl,program);
  return ({vp,eye,time=0,sunlight})=>{
    // Only the observed link becomes a worn surface trail. Rebuild the
    // intersecting tiles, including their shared relief along the edges.
    if(spur?.open&&!joined){
      joined=true;
      paths.push(...spur.points);
      for(const [key,t] of cache){
        const [ix,iz]=key.split(',').map(Number);
        const x=(ix+.5)*width,z=(iz+.5)*width-24;
        if(!spur.points.some(p=>Math.abs(p.x-x)<width*.5+80&&Math.abs(p.y-z)<width*.5+80))continue;
        gl.deleteBuffer(t.vbo);gl.deleteBuffer(t.ibo);gl.deleteVertexArray(t.vao);
        cache.delete(key);
      }
    }
    gl.useProgram(program);
    if(road){
      let mask=0;
      for(const {n,piece} of debris)if(piece.pickupAt!=null)mask|=1<<n;
      gl.uniform1i(gone,mask);
      gl.uniform1fv(prying,debris.map(({piece:p})=>
        !p.arrivedAt||p.pickupAt?0:Math.min(1,Math.max(0,(time-p.arrivedAt)/5))));
      gl.uniform3fv(wear,road.sections.flatMap(s=>[s.start,s.end,deepRoadWear(s)]));
    }
    illuminate(sunlight);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(sampler,0);
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);
    const drawn=[];
    const cx=Math.floor(eye[0]/width),cz=Math.floor((eye[2]+24)/width);
    for(let j=cz-4;j<=Math.min(-1,cz+4);j++)for(let i=cx-4;i<=cx+4;i++){
      if(!visible((i+.5)*width,(j+.5)*width-24,vp))continue;
      const key=i+','+j;
      const t=cache.get(key)||tile(i,j);
      cache.delete(key);cache.set(key,t);
      gl.bindVertexArray(t.vao);gl.drawElements(gl.TRIANGLES,t.count,gl.UNSIGNED_SHORT,0);
      drawn.push(t);
    }
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    for(const t of drawn){
      gl.bindVertexArray(t.vao);
      gl.drawElements(gl.TRIANGLES,t.shadows,gl.UNSIGNED_SHORT,t.count*2);
    }
    gl.disable(gl.BLEND);gl.depthMask(true);
    gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,null);gl.useProgram(null);
    while(cache.size>56){
      const key=cache.keys().next().value,t=cache.get(key);
      gl.deleteBuffer(t.vbo);gl.deleteBuffer(t.ibo);gl.deleteVertexArray(t.vao);
      cache.delete(key);
    }
  };
}
