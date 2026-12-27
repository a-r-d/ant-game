// A snarl of driftwood and fallen leaves on both sides of the low ford.
// It stays in place before the storm and after drainage. Water covers
// the low tips first; none of these leaves participate in the harvest.
function deepFordLitter(rooms,ford){
  let seed=594415;
  const rand=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const {cos,sin,PI}=Math,c=cos(ford.angle),s=sin(ford.angle);
  const paths=rooms.filter(r=>r.type==='patch').flatMap(r=>r.points)
    .filter(p=>Math.hypot(p.x-ford.x,p.y-ford.y)<206);
  const vertices=[],indices=[],cache=new Map();
  // Match deepLoam's four-unit grid, down to the tile diagonal. Reuse
  // a tiny local height table so curled tips contact the actual bank.
  function terrain(x,z){
    const key=x+z*8192;
    if(cache.has(key))return cache.get(key);
    let d=6400;
    for(const p of paths)d=Math.min(d,(x-p.x)**2+(z-p.y)**2);
    const a=Math.max(0,Math.min(1,(Math.sqrt(d)-21)/20));
    const h=a*(1.32+.62*sin(x*.14+z*.18)+.47*cos(z*.25)+.21*sin(x*.37-z*.3));
    cache.set(key,h);
    return h;
  }
  function ground(a,b){
    const x=ford.x+c*a-s*b,z=ford.y+s*a+c*b;
    const i=Math.floor(x/4)*4,j=Math.floor(z/4)*4,u=(x-i)/4,v=(z-j)/4;
    return terrain(i,j)*(1-Math.max(u,v))+terrain(i+4,j+4)*Math.min(u,v)+
      (u>v?terrain(i+4,j)*(u-v):terrain(i,j+4)*(v-u));
  }
  function grid(m,n,tint,kind,point){
    const start=vertices.length,base=indices.length;
    let clear=true;
    for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
      const u=i/m,v=j/n,[a,h,b]=point(u,v);
      const index=vertices.length/7;
      vertices.push(a,h,b,u,v,tint,kind);
      if(i&&j)indices.push(index-m-2,index-m-1,index,index-m-2,index,index-1);
      if(!clear)continue;
      const x=ford.x+c*a-s*b,z=ford.y+s*a+c*b;
      for(const p of paths)if((x-p.x)**2+(z-p.y)**2<22**2){clear=false;break}
    }
    if(!clear){vertices.length=start;indices.length=base}
  }
  function leaf(a,b,angle,length,width,roll){
    const x=cos(angle),z=sin(angle),phase=rand()*6.28,tint=rand();
    grid(18,8,tint,0,(u,v)=>{
      const k=2*v-1,r=.025+sin(u*PI)**.69;
      const scallop=1+.058*sin(49*u+phase)+.035*sin(69*u+k);
      const along=(u-.5)*length,bend=r*(k*width*scallop+.89*sin(5*u));
      const p=a+x*along-z*bend,q=b+z*along+x*bend;
      const curl=width*k*k*(.22+.14*sin(7*u+phase))+k*roll*sin(5*u);
      const h=.19+r*(.41+curl)+.073*cos(47*u)+(2.4+.91*width)*u**6;
      return [p,ground(p,q)+Math.max(.1,h),q];
    });
  }
  function stick(a,b,angle,length,radius,lift,base){
    const x=cos(angle),z=sin(angle),phase=rand()*6.28;
    const floor=base==null?ground(a,b):base-radius*.66;
    function point(u){
      const d=length*u,w=radius*sin(6*u);
      const p=a+x*d-z*w,q=b+z*d+x*w;
      const y=floor*(1-u)+ground(a+x*length,b+z*length)*u;
      return [p,y+radius*(.66+.56*sin(PI*u))+lift*u*u,q];
    }
    grid(17,9,rand(),1,(f,v)=>{
      const u=Math.max(0,Math.min(1,(f*17-1)/15));
      const [p,y,q]=point(u),t=v*2*PI;
      const w=(f===0||f===1?.025:radius)*(1-.58*u)*(1+.12*sin(3*t+phase)+.05*sin(31*u));
      const end=(u===1||u===0)?.23*sin(4*t):0;
      return [p-z*w*cos(t)+x*end,y+w*sin(t),q+x*w*cos(t)+z*end];
    });
    return point(.54);
  }
  for(const bank of [-1,1])for(const side of [-1,1]){
    const a=bank*(34+rand()*3),b=side*31;
    const angle=side*PI*.5+bank*(rand()-.5)*.63;
    const [p,h,q]=stick(a,b,angle,29+10*rand(),2.2+rand(),1.8);
    const rise=bank===side?14:9;
    const [u,v,w]=stick(p,q,angle+side*.64,17,1.32,rise,h);
    stick(u,w,angle-side*.51,13,.64,rise*.82,v);
    stick(a+bank*3,b+side*24,angle-.45,31,1.7,3.3);
    // One conspicuous upturned blade, then a loose drift up the bank.
    leaf(a,b,bank>0?.16:PI+.16,25,5.7,1.72);
    for(let i=0;i<12;i++){
      const offset=rand()*61;
      const x=bank*(24+rand()*22-offset*.088),z=side*(30+offset);
      leaf(x,z,rand()*PI*2,10+rand()*17,2.7+rand()*3.4,rand()*1.6);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}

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
  // One bank profile for the mesh, reflected water, soaked litter and
  // impact rings. Keep the flooded channel inside the observer stops.
  const bankProfile=`
    float shore(vec2 q){
      float v=q.y*128.;
      float line=.032*sin(v*.37+q.x*.9)+.021*sin(v*.93+q.x*6.)+.011*cos(v*1.67);
      float wash=.009*sin(v*.62+clock*1.53)+.007*sin(v*1.3-clock*1.74);
      return length(vec2(q.x,q.y*q.y))+.018+line+wash;
    }`;
  compile(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 debris;
    layout(location=1) in vec4 detail;
    out vec2 litter;
    uniform mat4 vp;
    ${ford.timber?deepDeckShader+'uniform float front;':''}
    uniform vec3 eye;
    uniform vec4 bank;
    uniform float clock,level;
    uniform highp int kind;
    out vec2 uv;
    out vec3 world;
    flat out float alpha,age,seed;
    ${bankProfile}
    float waterHeight(vec2 q){
      float d=(1.-shore(q))*(3.+36.*level);
      return .068+level*level*1.18*smoothstep(-.18,6.7,d);
    }
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.11369,.13787));
      a+=dot(a,a.yzx+19.19);
      return fract((a.x+a.y)*a.z);
    }
    void main(){
      vec2 corner=vec2(gl_VertexID%2,gl_VertexID/2);
      uv=2.*corner-1.;
      world=vec3(0.);litter=vec2(0.);
      alpha=1.;age=0.;seed=0.;
      if(kind==0){
        gl_Position=vec4(uv,0.,1.);
        return;
      }
      mat2 turn=mat2(bank.z,bank.w,-bank.w,bank.z);
      float width=3.+36.*level;
      if(kind==6){
        // A shallow sheet at the clay datum, below banks, fallen leaves
        // and carried loads. Its edge follows the low surface via depth.
        world=vec3(eye.x+uv.x*151.,.048+.035*level,eye.z+uv.y*151.);
      }else if(kind==7){
        // Coarse ground mist occupies fixed forest cells. Draw beyond
        // the workers and below the high canopy, never over the lens.
        int n=gl_InstanceID;
        vec2 cell=floor(eye.xz/29.)+vec2(n%13-6,n/13-6);
        vec2 center=(cell+vec2(hash(cell+3.),hash(cell-9.)))*29.;
        vec2 axis=eye.xz-center;
        float d=length(axis);
        seed=hash(cell+47.);
        float h=8.+19.*seed;
        alpha=smoothstep(22.,67.,d)*(1.-smoothstep(116.,168.,d))*smoothstep(31.,62.,-center.y);
        if(alpha<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
        world=vec3(center.x,h*(.5+.93*uv.y),center.y);
        world.xz+=vec2(axis.y,-axis.x)/d*uv.x*(28.+16.*seed);
      }else if(kind==5){
        world.xz=bank.xy+turn*debris.xz;
        world.y=debris.y;
        uv=detail.xy;seed=detail.z;age=detail.w;
        litter=debris.xz/vec2(width,128.);
      }else if(kind==1){
        // 128 strips across the flow give the shallows an actual
        // slope into the mud instead of an elevated flat rectangle.
        vec2 grid=vec2(gl_VertexID/2,gl_InstanceID+gl_VertexID%2);
        uv=(grid/vec2(48.,64.)-1.)*vec2(1.+15./width,1.15);
        world.xz=bank.xy+turn*(uv*vec2(width,128.));
        world.y=waterHeight(uv);
      }else{
        // World-locked shower. The same drop reaches the ground, sends
        // up a pair of beads and spreads into an annular capillary wave.
        // Only the close drops need resolved three-dimensional crowns.
        int id=kind==8?(gl_InstanceID/14+9)*32+9+gl_InstanceID%14:gl_InstanceID;
        vec2 cell=floor(eye.xz/5.)+vec2(id%32-16,id/32-16);
        float speed=1.32+hash(cell+9.)*.85;
        float tick=clock*speed+hash(cell);
        float t=fract(tick);
        vec2 hit=5.*(cell+vec2(hash(cell+floor(tick)),hash(cell-floor(tick)-11.)));
        vec2 q=transpose(turn)*(hit-bank.xy);
        vec2 channel=q/vec2(width,128.);
        float ford=1.-smoothstep(.86,1.,shore(channel));
        float floorY=waterHeight(channel)+.066;
        ${ford.timber?`
        if(q.x<front&&q.x> -42.&&abs(q.y)<21.){
          floorY=max(floorY,tread(q.x)+.125);
          ford=.23;
        }`:''}
        float dist=distance(eye.xz,hit);
        alpha=(1.-smoothstep(48.,76.,dist))*smoothstep(3.,12.,dist)*smoothstep(25.,69.,-hit.y);
        float splash=clamp((t-.64)/.36,0.,1.);
        float gust=hash(cell+43.);age=splash;seed=gust;
        if(kind==8){
          if(t<.64||splash>.56||gust<.27||alpha<.004){
            gl_Position=vec4(2.,2.,2.,1.);return;
          }
          float f=splash/.56;
          float a=float(gl_VertexID/2)*.224399475+6.283*seed;
          float peak=pow(.5+.5*cos(a*7.+seed),3.);
          float rim=corner.x;
          float swell=4.*f*(1.-f);
          float r=(.17+.88*f+rim*.32*swell)*(.83+.67*gust+.44*ford);
          float h=swell*rim*(.56+.77*gust+.42*ford)*(.61+.83*peak);
          world=vec3(hit.x+r*cos(a),floorY+h,hit.y+r*sin(a));
          uv=vec2(peak,rim);
          alpha*=smoothstep(0.,.08,f)*(1.-smoothstep(.4,1.,f))*(1.-smoothstep(23.,32.,dist));
        }else if(kind==2){
          float y=48.*(1.-t/.64)+corner.y*(3.+7.*gust);
          vec2 side=normalize(vec2(eye.z-hit.y,hit.x-eye.x)+vec2(.0001));
          float wind=.138+.11*sin(.89*clock+cell.x*.18+cell.y*.13)+.06*gust;
          world=vec3(hit.x,floorY,hit.y)+vec3(-wind,1.,.075)*y;
          world.xz+=uv.x*side*(.057+.096*gust*gust+.00167*dist);
          alpha*=smoothstep(0.,.16,t)*(1.-smoothstep(.57,.665,t))*(.31+.42*gust);
        }else if(kind==3){
          world=vec3(hit.x,floorY,hit.y);
          world.xz+=uv*(.36+splash*(1.52+ford*1.94));
          alpha*=step(.64,t)*(1.-splash)*(.21+.47*ford);
        }else{
          vec2 side=normalize(vec2(eye.z-hit.y,hit.x-eye.x)+vec2(.0001));
          world=vec3(hit.x,floorY+corner.y*(.67+2.1*gust*gust),hit.y);
          world.xz+=side*uv.x*1.32;
          alpha*=step(.64,t)*(1.-smoothstep(.19,.42,splash))*(.48+.34*ford);
        }
        if(alpha<.004){gl_Position=vec4(2.,2.,2.,1.);return;}
      }
      gl_Position=vp*vec4(world,1.);
    }`);
  compile(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepNight}
    uniform highp int kind;
    uniform vec3 eye;
    uniform float clock,level,storm;
    ${ford.timber?'uniform float front;':''}
    in vec2 uv;
    in vec3 world;
    flat in float alpha,age,seed;
    in vec2 litter;
    out vec4 color;
    ${deepCanopyLight()}
    ${bankProfile}
    float waterHash(vec2 p){
      vec3 h=fract(p.xyx*vec3(.1031,.11369,.13787));
      h+=dot(h,h.yzx+19.19);
      return fract((h.x+h.y)*h.z);
    }
    float surfaceNoise(vec2 p){
      vec2 i=floor(p),f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(waterHash(i),waterHash(i+vec2(1.,0.)),f.x),
                 mix(waterHash(i+vec2(0.,1.)),waterHash(i+1.),f.x),f.y);
    }
    void main(){
      if(kind==0){
        color=vec4(.017,.087,.135,storm*(.267+.068*uv.y)*(1.-.46*uTwilight.x));
      }else if(kind==6){
        // Intermittent rivulets catch canopy light between the grains.
        // This is a thin wet film, never a second flooded crossing.
        vec2 p=world.xz;
        float dist=distance(eye,world);
        if(p.y> -24.||dist>145.)discard;
        vec3 v=normalize(eye-world);
        float aa=length(fwidth(p));
        float light=1.-smoothstep(.32,1.4,aa);
        vec2 curl=vec2(surfaceNoise(.12*p),surfaceNoise(.18*p+17.))-.5;
        vec2 q=p+curl*3.4;
        float grit=surfaceNoise(p*2.7);
        float furrow=surfaceNoise(q*vec2(.115,.041)+.49*curl);
        float puddle=.31*surfaceNoise(p*.19)+.19*surfaceNoise(q*.52)+.50*furrow;
        float edge=puddle-.636+.117*level+.078*(grit-.5)*light;
        float coverage=smoothstep(-.053,.029,edge);
        float lip=1.-smoothstep(.005,.022+.048*min(1.,aa),abs(edge));
        vec2 flow=vec2(.38,-.76)*clock;
        vec2 ripple=vec2(surfaceNoise(q*.62+flow),surfaceNoise(q*.71-flow*1.2+15.))-.5;
        vec2 slope=.109*curl+.19*ripple+.11*(grit-.5)*light;
        vec3 n=normalize(vec3(slope.x,1.,slope.y));
        vec3 ray=reflect(-v,n);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.59,.34,-.76)))),38.);
        float fresnel=pow(1.-clamp(dot(n,v),0.,1.),3.);
        vec3 sky=canopyLight(ray,eye);
        // The reflected panorama is already graded. Only tint the bed.
        vec3 mud=nightGrade(vec3(.137,.071,.038)*(.56+.83*grit),1.);
        vec3 reflection=sky*vec3(.79,.96,1.07)+vec3(.032,.085,.104);
        vec3 film=mix(mud,reflection,.27+.68*fresnel);
        film+=vec3(.74,.92,1.)*(glint*.72+lip*light*(.063+.28*fresnel));
        vec3 rgb=mix(mud,film,coverage);
        float strength=storm*smoothstep(24.,64.,-p.y)*(1.-smoothstep(58.,145.,dist));
        color=vec4(rgb,(.15+.39*coverage+.22*fresnel*coverage+.06*lip)*strength);
      }else if(kind==7){
        vec2 q=world.xz*.045+vec2(-.17,.06)*clock;
        float shape=surfaceNoise(q+world.y*.072);
        float veil=.61*shape+.39*surfaceNoise(q*2.1-.09*clock-world.y*.104);
        float weight=(1.-smoothstep(.13,1.,dot(uv,uv)))*smoothstep(0.,4.,world.y);
        weight*=smoothstep(.16,.88,veil)*smoothstep(24.,57.,-world.z);
        // A high overview must still resolve workers below the haze.
        weight*=smoothstep(24.+eye.y*.96,54.+eye.y*1.52,distance(eye,world));
        color=vec4(nightGrade(mix(vec3(.23,.41,.46),vec3(.79,.94,.83),shape),1.),storm*alpha*weight*.28);
      }else if(kind==8){
        float rim=smoothstep(.62,.99,uv.y);
        float shine=uv.x*uv.y;
        color=vec4(nightGrade(mix(vec3(.27,.603,.727),vec3(.86,1.,1.),rim+.15*shine),.55),
          storm*alpha*(.27+.57*rim+.16*shine));
      }else if(kind==5){
        vec3 n=normalize(cross(dFdx(world),dFdy(world)));
        vec3 view=normalize(eye-world);
        vec3 key=normalize(vec3(-.42,.77,.54));
        float lambert=max(0.,dot(n,key));
        float h=.08+level*level*1.18;
        float wet=smoothstep(0.,.29,level)*(1.-smoothstep(.98,1.25,shore(litter)))*
          (1.-smoothstep(h-.09,h+.62,world.y));
        float spec=pow(max(0.,dot(n,normalize(key+view))),23.);
        float edge=1.-abs(dot(n,view));
        float t=uv.x,k=uv.y*2.-1.;
        vec3 rgb;
        if(age<.5){
          // Folded ochre, crimson and russet blades. Secondary veins
          // curve towards the tip on both sides of a bright central rib.
          float rib=1.-smoothstep(.025,.067,abs(k));
          float u=t*9.-.88*abs(k)-.28*k*k;
          float vein=(1.-smoothstep(.012,.075,abs(fract(u)-.5)))*(1.-abs(k));
          float fleck=sin(49.*t+21.*k)*sin(12.*k-27.*t+seed*11.);
          float rot=smoothstep(.36,.87,fleck+.24*abs(k));
          vec3 skin=mix(vec3(.82,.197,.069),vec3(.96,.66,.099),seed);
          rgb=mix(skin,vec3(.26,.108,.047),.65*rot+.19*abs(k));
          rgb=mix(rgb,vec3(1.,.791,.387),.63*rib+.41*vein);
          rgb*=.58+.57*lambert+.11*fleck;
        }else{
          float bark=sin(129.*uv.y+3.*sin(t*18.+seed))+.45*sin(69.*uv.y+14.*t);
          rgb=mix(vec3(.169,.074,.04),vec3(.49,.30,.133),.56+.26*bark);
          rgb=mix(rgb,vec3(.83,.582,.31),smoothstep(.44,.456,abs(t-.5)));
          rgb*=.58+.57*lambert;
        }
        rgb*=1.-.46*wet-.17*storm;
        rgb+=vec3(.69,.88,.95)*(.09+.79*wet+.13*storm)*(spec+.36*edge*edge);
        rgb*=.6+.4*smoothstep(.07,2.6,world.y);
        color=vec4(mix(nightGrade(rgb,1.),nightHaze(),smoothstep(60.,290.,distance(eye,world))),1.);
      }else if(kind==1){
        float width=3.+36.*level;
        float distanceIn=(1.-shore(uv))*width;
        if(distanceIn< -14.)discard;
        float wet=smoothstep(-13.,-.35,distanceIn);
        float pool=smoothstep(-.18,.72,distanceIn);
        float channel=smoothstep(.7,7.,distanceIn);
        vec3 view=normalize(eye-world);
        vec2 p=world.xz;
        // Cross ripples travel at different scales. Warp their crests
        // with the longer swell to break up the old parallel stripes.
        float t=clock;
        vec2 bend=vec2(surfaceNoise(p*.19+vec2(t*.13,0.)),
                       surfaceNoise(p*.23-vec2(0.,t*.16)))-.5;
        vec2 q=p+1.23*bend;
        vec2 low=vec2(surfaceNoise(q*.43+vec2(.32,.59)*t),
                      surfaceNoise(q*.52+vec2(.47,-.18)*t))-.5;
        vec2 fine=vec2(surfaceNoise(q*1.42-vec2(.8,.27)*t),
                       surfaceNoise(q*1.77+vec2(.36,.82)*t))-.5;
        float aa=length(fwidth(p));
        vec2 wave=.28*low+.143*fine*(1.-smoothstep(.16,1.1,aa))+.122*bend;
        vec3 n=normalize(vec3(wave.x,1.,wave.y));
        vec3 ray=reflect(-view,n);
        float fresnel=pow(1.-clamp(dot(n,view),0.,1.),3.);
        // Reflect the same filtered panorama as the leaves above the
        // pool. The bed remains visible through shallow tea-brown water.
        vec3 canopy=canopyLight(ray,eye);
        vec3 reflected=canopy*vec3(.62,.82,.87)+vec3(.013,.059,.081);
        vec3 bed=mix(vec3(.235,.122,.049),vec3(.031,.139,.122),channel);
        vec3 water=mix(nightGrade(bed,1.),reflected,.31+.65*fresnel);
        float glint=pow(max(0.,dot(ray,normalize(vec3(-.81,.39,-.44)))),89.);
        float sky=smoothstep(.53-.27*uTwilight.x,.91-.38*uTwilight.x,canopy.g);
        sky*=1.-.55*uTwilight.x;
        water+=vec3(.79,.96,1.)*(.62*glint+sky*(.08+.48*fresnel));
        // Uneven strings of trapped air at the moving front. A broad
        // dark apron lies on the soil *outside* the actual flood.
        float fleck=surfaceNoise(p*2.13);
        float curl=surfaceNoise(p*.22+vec2(.11,-.15)*t+2.9*bend);
        float line=distanceIn+.49*(fleck-.5);
        float lip=1.-smoothstep(.055,.28+.27*min(1.,aa),abs(line-.51));
        float lace=(1.-smoothstep(.11,.47,abs(line-1.21-1.14*curl)))*
          smoothstep(.32,.79,curl*.46+fleck*.54);
        float foam=(.63*lip+.49*lace)*smoothstep(.09,.77,curl+.31*fleck);
        water+=foam*nightGrade(vec3(.79,.929,.834),.62);
        ${ford.timber?`
        // Capillary froth curls around the exposed ends of the paid raft.
        vec2 deck=uv*vec2(width,128.);
        float rim=abs(deck.y)-22.5;
        float crosspiece=smoothstep(-42.,-40.,deck.x)*(1.-smoothstep(front-2.,front,deck.x));
        float wake=abs(rim-1.-1.14*curl-.76*sin(deck.x*.91));
        water*=1.-.38*crosspiece*(1.-smoothstep(-1.,4.,rim));
        water+=nightGrade(vec3(.74,.86,.88),.62)*crosspiece*channel*smoothstep(.2,.79,fleck+.34*curl)*
          (1.-smoothstep(.06,.67,wake));`:''}
        vec3 damp=vec3(.059,.037,.023)+vec3(.34,.51,.53)*sky*(.12+.24*fleck);
        float stain=wet*(.43+.27*fleck);
        float opacity=mix(stain,.46+.33*fresnel+.12*level,pool);
        color=vec4(mix(nightGrade(damp,1.),water,pool),opacity*smoothstep(0.,.23,level)*
          (1.-smoothstep(115.,265.,distance(eye,world))));
      }else{
        float glow;
        if(kind==2){
          float head=1.-smoothstep(.0,.31,length(vec2(uv.x*.46,uv.y+.78)));
          glow=(1.-abs(uv.x))*(.57-.38*uv.y)+.36*head;
        }
        else if(kind==3){
          float r=length(uv);
          float aa=min(.29,fwidth(r));
          float crest=1.-smoothstep(.015,.055+aa,abs(r-.84));
          float echo=1.-smoothstep(.012,.043+aa,abs(r-.57));
          glow=(.71*crest+.34*echo)*(.82+.18*sin(uv.x*9.+seed*4.));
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
        color=vec4(.78,.94,1.,alpha*glow*storm*(1.-.31*uTwilight.x));
      }
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=k=>gl.getUniformLocation(program,k);
  gl.useProgram(program);gl.uniform1i(loc('skyline'),5);gl.useProgram(null);
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),bank=loc('bank'),clock=loc('clock');
  const level=loc('level'),storm=loc('storm'),kind=loc('kind'),front=loc('front');
  const {vertices,indices}=deepFordLitter(rooms,ford);
  const vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const twilightLight=deepNightBinding(gl,program);
  return ({vp,eye,time,twilight})=>{
    if(eye[2]>-24)return;
    const nearby=Math.hypot(eye[0]-ford.x,eye[2]-ford.y)<392;
    if(!ford.level&&!nearby)return;
    gl.useProgram(program);twilightLight(twilight);
    gl.uniformMatrix4fv(vpLoc,false,vp);gl.uniform3fv(eyeLoc,eye);
    gl.uniform4f(bank,ford.x,ford.y,Math.cos(ford.angle),Math.sin(ford.angle));
    gl.uniform1f(clock,time);gl.uniform1f(level,ford.level);
    if(ford.timber)gl.uniform1f(front,7*ford.timber.laid-42);
    gl.uniform1f(storm,Math.min(1,ford.level*2,(-24-eye[2])/43));
    gl.disable(gl.CULL_FACE);
    // Solid first: standing water must cover submerged blades without
    // washing across the broken branches that project above it.
    if(nearby){
      gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
      gl.bindVertexArray(vao);gl.uniform1i(kind,5);
      gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
      gl.bindVertexArray(null);
    }
    if(!ford.level){gl.useProgram(null);return}
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);gl.depthMask(false);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.uniform1i(kind,0);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.enable(gl.DEPTH_TEST);
    gl.uniform1i(kind,6);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    if(nearby){
      gl.uniform1i(kind,1);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,194,128);
    }
    gl.uniform1i(kind,7);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,169);
    gl.uniform1i(kind,8);gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,58,196);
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
