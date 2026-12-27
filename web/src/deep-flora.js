// Living surface botany. One parametric grid per detail tier, with the
// same instance data for a leaf blade and its projected shadow.
function deepFlora(gl,rooms,logs=[],raised=false){
  // Trim whole plants after generation to preserve the seeded stream.
  const occupied=(x,z)=>rooms[217]?.narrows&&x> -177&&x< -89&&z> -132&&z< -72||logs.some(log=>{
    const dx=x-log.x,dz=z-log.z;
    return Math.abs(dx*log.u+dz*log.v)<48&&Math.abs(dz*log.u-dx*log.v)<30;
  });
  const sites=rooms.filter(r=>r.type==='patch');
  const wide=sites.length>3;
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec2 uv;
    layout(location=1) in vec4 base;
    layout(location=2) in vec4 stem;
    layout(location=3) in vec4 tint;
    layout(location=4) in vec4 curve;
    uniform mat4 vp;
    uniform bool shade;
    uniform float clock;
    out vec3 p;
    out vec2 st;
    flat out vec4 pigment;
    flat out float kind;
    const float pi=3.14159265;
    void main(){
      float t=uv.x,v=uv.y*2.-1.,wave=sin(pi*t);
      st=vec2(t,v);kind=base.w;pigment=tint;
      vec3 along=normalize(stem.xyz),side=normalize(vec3(-along.z,0.,along.x)),up=cross(side,along);
      float r=stem.w;
      p=base.xyz+stem.xyz*t;
      p.y+=curve.x*wave;
      if(kind==0.){
        // Folds either side of a raised midrib, asymmetric margins,
        // a rolling tip and small scallops in silhouette.
        float roll=curve.y*(t-.27)+.11*sin(6.*t+tint.w);
        float profile=pow(max(.0001,wave),.69)*(1.17-.39*t);
        float scallop=1.+.039*sin(t*63.+v*1.4)+.045*sin(t*16.+tint.w);
        float d=v*profile*scallop;
        float fold=.24*abs(v)-.46*v*v+.08*sin(t*22.+v*3.)*v*v;
        if(curve.w!=0.){
          // Broad opposite guava blades with a corrugated surface and
          // lateral veins that turn toward the tip near the margin.
          kind=13.;
          roll+=curve.w*.41*wave;
          float band=10.*t-abs(v)*.48-.93*pow(abs(v),3.);
          profile=pow(max(.00001,wave),.59)*(1.12-.27*t);
          d=v*profile*(1.-.014*cos(6.283*band));
          fold=.12*abs(v)-.31*v*v-.036*cos(6.283*band)*v*v;
        }
        if(curve.z>0.){
          // Rolled margins lift clear of the midrib on tender blades.
          fold+=curve.z*abs(v)*1.28;
          roll+=curve.z*(.18+t*.57);
        }
        p+=r*(side*(d*cos(roll)+wave*.14)+up*(d*sin(roll)+profile*fold));
        p.y+=t*t*r*.048*sin(.78*clock+tint.w);
      }else{
        float a=uv.y*2.*pi;
        float radial=kind==1.?1.-.36*t:pow(max(.00001,wave),.56);
        if(kind==3.)radial*=1.+.12*sin(10.*a);
        if(kind==4.)radial*=.58+.69*t;
        if(kind==5.)radial*=.93+.15*sin(a*5.+4.*t);
        if(kind==6.)radial=.89+.33*wave-.45*t;
        if(kind==8.){
          // Inga pods have strong ribs along the entire indehiscent fruit.
          radial=pow(max(.00001,wave),.31)*(1.+.14*cos(6.*a+2.*t)+.064*sin(37.*t));
          p+=side*(1.72*wave+.44*sin(t*pi*2.));
        }
        if(kind==11.){
          // Rounded silhouette, narrowed neck and a small
          // flattened blossom end underneath a persistent calyx.
          radial=pow(max(.00001,wave),.49)*(.74+.44*t);
          radial*=1.+.027*sin(5.*a+3.*t)+.023*sin(14.*a+8.*t);
        }
        if(kind==12.)radial=(1.-.43*t)*(1.+.09*cos(5.*a+4.*t)+.36*exp(-25.*t));
        if(kind==9.){
          // Ten flutes in alternating pairs, broad shoulders tapering
          // to a small beak. The grooves follow the twist of each fruit.
          float b=a+.11*sin(3.*t+tint.w)+.17*t;
          float furrow=.5+.5*cos(b*10.);
          radial=pow(max(.00001,wave),.62)*(1.29-.54*t);
          radial*=.855+.179*pow(furrow,.46)+.047*cos(b*5.)+.022*sin(35.*t+3.*a);
          p+=side*(wave*curve.y);
          st.y=b;
        }else if(kind==10.){
          radial=(1.-.3*t+.72*exp(-t*19.))*(1.+.108*cos(a*7.+2.*t)+.037*sin(a*14.-t*3.));
        }
        p+=radial*r*(side*cos(a)+up*sin(a));
      }
      if(shade){
        p.xz+=p.y*vec2(.52,.3);p.y=.047;
      }
      gl_Position=vp*vec4(p,1.);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepCanopyLight()}
    ${deepNight}
    ${deepSun}
    uniform vec3 eye,focus;
    uniform bool shade;
    in vec3 p;
    in vec2 st;
    flat in vec4 pigment;
    flat in float kind;
    out vec4 color;
    float ridge(float x,float width,float aa){
      return 1.-smoothstep(width,width+max(.0001,aa),abs(x));
    }
    void main(){
      vec3 ray=eye-p;
      float d=length(ray);
      if(shade){
        color=vec4(.027,.046,.015,.097*(1.-smoothstep(28.,100.,d)));
        return;
      }
      vec3 V=normalize(ray),N=normalize(cross(dFdx(p),dFdy(p)));
      if(dot(V,N)<0.)N=-N;
      if(d<1.)discard;
      vec3 sun=sunDirection();
      float diffuse=dot(N,sun);
      float glow=max(0.,-diffuse);
      float glint=max(0.,dot(N,normalize(V+sun)));
      float gap=sunGap(p);
      vec3 light=(.74+.36*gap)*sunTint(gap);
      vec3 rgb=pigment.xyz;
      if(kind==0.){
        float t=st.x,v=abs(st.y);
        float phase=t*9.2-1.5*v-.35*v*v+.12*sin(v*5.+pigment.w);
        float edge=abs(fract(phase+.5)-.5);
        float aa=fwidth(phase);
        float vein=ridge(edge,.016,aa)*(1.-smoothstep(.35,.97,v));
        float rib=ridge(v,.024*(1.25-t),fwidth(st.y));
        float cells=sin(phase*19.+sin(v*35.))*sin(v*95.-phase*8.);
        float lip=smoothstep(.92,.995,v);
        float spot=sin(st.y*23.+pigment.w)*sin(t*41.);
        rgb*=.86+.15*t+.1*cos(phase*6.28)+.053*cells+.065*spot;
        rgb=mix(rgb,vec3(.86,.92,.39),.58*rib+.32*vein+.43*lip);
        rgb*=vec3(.56,.63,.58)+vec3(.66,.63,.41)*max(diffuse,0.)+vec3(1.05,.72,.24)*glow;
        rgb+=vec3(.8,.95,.7)*(.13*pow(glint,8.)+.33*pow(glint,62.));
        rgb+=vec3(.46,.57,.13)*pow(max(0.,dot(-V,sun)),4.)*(.5+.5*v);
      }else if(kind==13.){
        float t=st.x,v=abs(st.y);
        float phase=10.*t-.48*v-.93*v*v*v;
        float vein=ridge(abs(fract(phase+.5)-.5),.019,.71*fwidth(phase));
        float rib=ridge(v,.028*(1.21-t),fwidth(st.y));
        float net=sin(55.*v+phase)*sin(27.*phase+6.*v);
        float edge=ridge(v-.9,.014,fwidth(st.y));
        rgb*=.91+.06*net+.12*cos(6.283*phase)+.05*sin(17.*t+pigment.w);
        rgb=mix(rgb,vec3(.807,.923,.398),.63*rib+.31*vein*(1.-.6*v)+.21*edge);
        rgb*=vec3(.58,.68,.54)+max(0.,diffuse)*vec3(.59,.79,.35)+glow*vec3(.82,.72,.27);
        rgb+=vec3(.75,.91,.52)*(.13*pow(glint,7.)+.27*pow(glint,53.));
      }else if(kind==11.){
        float t=st.x,a=st.y*3.141593;
        float freckle=sin(61.*a+3.*sin(t*71.))*sin(t*103.+3.*sin(33.*a));
        float blush=smoothstep(.43,.96,t+.15*cos(3.*a)+.076*sin(21.*t-5.*a));
        rgb=mix(rgb,vec3(.992,.593,.081),blush*rgb.r*.67);
        rgb*=.94+.064*freckle-.36*smoothstep(.83,.96,freckle);
        rgb*=.72+.49*max(0.,diffuse)+.32*glow;
        float rim=1.-clamp(dot(V,N),0.,1.);
        rgb+=vec3(.91,.992,.53)*(.23*pow(glint,9.)+.46*pow(glint,64.)+.36*rim*rim);
      }else if(kind==12.){
        float b=st.y*3.141593,t=st.x;
        float peel=sin(4.*b+23.*t+1.5*sin(6.*b-38.*t))+.29*sin(17.*b-73.*t);
        rgb=mix(vec3(.39,.201,.13),vec3(.74,.548,.313),smoothstep(.08,.19,peel));
        rgb=mix(rgb,vec3(.364,.416,.122),smoothstep(.62,.84,-peel));
        rgb*=.64+.58*max(0.,diffuse)+.053*sin(72.*b+9.*t);
      }else if(kind==2.){
        float rim=pow(1.-max(0.,dot(V,N)),2.);
        rgb=mix(vec3(.14,.28,.11),vec3(.8,.96,.94),rim)
          +vec3(.32,.51,.42)*max(0.,N.y)+1.8*pow(glint,30.);
      }else if(kind==6.){
        // Pale tubes opening into a white brush. Narrow silk catches
        // light from either side instead of reading as a woody stem.
        rgb=mix(vec3(.52,.64,.126),rgb,smoothstep(.04,.58,st.x));
        rgb*=.70+.23*st.x+.26*abs(diffuse);
        rgb+=.21*pow(glint,10.);
      }else if(kind==7.){
        rgb*=.83+.51*max(diffuse,0.);
        rgb+=vec3(.62,.44,.11)*pow(glint,9.);
      }else if(kind==8.){
        float rib=cos(st.y*18.84956+2.*st.x);
        float silk=sin(149.*st.y+sin(st.x*15.));
        rgb*=.78+.18*rib+.07*silk+.08*sin(st.x*37.);
        rgb=mix(rgb,vec3(.51,.269,.06),smoothstep(.82,1.,st.x));
        rgb*=.78+.59*max(diffuse,0.)+.29*glow;
        rgb+=vec3(.17,.226,.057)*smoothstep(.56,.96,rib)*(.58+.28*sin(st.x*35.));
        rgb+=vec3(.61,.67,.24)*(.21*pow(glint,17.)+.1*max(0.,rib));
      }else if(kind==9.){
        float t=st.x,b=st.y;
        float rib=.5+.5*cos(10.*b);
        float rind=sin(56.*t+2.*cos(7.*b))*sin(33.*b+13.*t);
        float pores=sin(173.*t+8.*sin(22.*b))*sin(68.*b+t*37.);
        float speck=smoothstep(.61,.9,pores+.22*rind);
        // Colour breaks first on raised ridges. Deep purple furrows
        // and patches of green remain between the ripening lobes.
        float honey=smoothstep(.22,.89,rib*.49+.45*t+.18*rind+.21*pigment.g);
        rgb=mix(rgb,vec3(1.,.729,.095),honey*.68);
        rgb*=.67+.36*rib+.08*rind+.09*pores-.19*speck;
        rgb=mix(rgb,vec3(.225,.085,.047),.74*smoothstep(.81,1.,t));
        rgb*=.71+.63*max(0.,diffuse)+.33*glow;
        float rim=1.-clamp(dot(V,N),0.,1.);
        rgb+=vec3(.91,.76,.39)*(.23*pow(glint,9.)+.49*pow(glint,57.)+.37*rim*rim);
      }else if(kind==10.){
        float fibre=sin(51.*st.y+sin(67.*st.x)*.83);
        float scale=sin(103.*st.x+8.*sin(st.y*15.))*sin(37.*st.y);
        rgb*=.72+.18*fibre+.116*scale+.68*max(diffuse,0.);
      }else if(kind>=4.){
        float rim=1.-clamp(dot(V,N),0.,1.);
        float speck=sin(143.*st.x+pigment.w)*sin(78.*st.y+st.x*7.);
        rgb*=.57+.59*max(0.,diffuse)+.33*glow+.055*speck;
        if(kind==4.){
          float fiber=sin(st.y*33.+st.x*4.);
          rgb*=.58+.69*st.x+.079*fiber;
          rgb+=vec3(.56,.27,.12)*rim*rim;
        }else{
          rgb*=.82+.26*st.x;
          rgb+=vec3(.52,.63,.42)*(.27*pow(glint,19.)+.19*rim*rim);
        }
      }else{
        float bark=sin(33.*st.y+sin(st.x*8.)+.23*sin(4.*p.y));
        rgb*=.72+.14*bark+.64*max(0.,diffuse)+.25*glow;
        if(kind==3.)rgb+=vec3(.8,.45,.18)*pow(glint,16.)*.45;
      }
      rgb*=light*(.62+.38*smoothstep(0.,14.,p.y));
      float fog=smoothstep(22.,300.,d);
      rgb=nightGrade(rgb,1.)+flySpill(p,N)*(.27+rgb);
      vec3 haze=nightHaze();
      if(d>140.)haze=mix(haze,canopyLight(-V,eye),smoothstep(140.,260.,d));
      color=vec4(mix(rgb,haze,fog),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=name=>gl.getUniformLocation(program,name);
  gl.useProgram(program);gl.uniform1i(loc('skyline'),5);gl.useProgram(null);
  const vpLoc=loc('vp'),eyeLoc=loc('eye'),focusLoc=loc('focus'),shadeLoc=loc('shade'),clockLoc=loc('clock');
  function grid(m,n){
    const vao=gl.createVertexArray(),verts=[],indices=[];
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      verts.push(i/m,j/n);
      if(i<m&&j<n){
        const k=i*(n+1)+j;
        indices.push(k,k+1,k+n+1,k+1,k+n+1,k+n+2);
      }
    }
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(verts),gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
    const stream=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,stream);
    for(let i=1;i<=4;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribDivisor(i,1);
      gl.vertexAttribPointer(i,4,gl.FLOAT,false,64,16*(i-1));
    }
    const rows=[];
    function paint(){
      if(!rows.length)return;
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER,stream);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(rows),gl.STREAM_DRAW);
      gl.drawElementsInstanced(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0,rows.length/16);
      rows.length=0;
    }
    return {rows,paint};
  }
  const small=grid(5,4),fine=grid(17,8),shade=grid(5,2),fruit=grid(22,44);
  gl.bindVertexArray(null);
  const {cos,sin}=Math;
  let seed=904631;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shapes=[];
  const olive=[.38,.53,.087],teal=[.11,.38,.18],moss=[.23,.47,.114],lime=[.56,.72,.115];
  const timber=[.31,.204,.108],reed=[.46,.49,.14],cream=[1.,.9,.53],ruby=[.83,.205,.038];
  function add(kind,p,a,l,h,r,color,arch=0,roll=0,patch=null,rank=0){
    const dx=l*cos(a),dz=l*sin(a);
    const x=p[0]+.5*dx,z=p[2]+.5*dz;
    const radius=Math.hypot(l,h)*.5+r+Math.abs(arch);
    if(z+Math.abs(dz)*.5+r>-60)return;
    const y=p[1]+h*.5;
    shapes.push({x,y,z,radius,patch,rank,
      data:[...p,kind,dx,h,dz,r,...color,rand()*6.28,arch,roll,0,0]});
  }
  // One harvest rank owns one compound leaf, including the entire
  // rachis. Paired leaflets grow from points on its curved centerline.
  function ingaLeaf(p,a,l,h,color,rank,patch){
    const len=l*.66,arch=5;
    add(1,p,a,len,h,.46,reed,arch,0,patch,rank);
    // Isolate the extra detail from the seeded trees and trail litter.
    const resume=seed;
    for(let pair=0;pair<4;pair++){
      const t=.17+.24*pair,arc=arch*sin(t*Math.PI);
      const branch=[len*t*cos(a),h*t,len*t*sin(a)];
      const joint=[p[0]+branch[0],p[1]+branch[1]+arc,p[2]+branch[2]];
      for(const sign of [-1,1]){
        const len2=len*(.32+.081*pair);
        const hue=color.map(k=>k*(.85+.055*pair));
        add(0,joint,a+sign*(1.21-.112*pair),len2,rand()*4-2,len2*.25,hue,
          len2*.17,sign*(.46+rand()*.61),patch,rank);
        shapes.at(-1).joint={p,t,branch,arc};
      }
    }
    seed=resume;
  }
  function blade(p,a,l,h,w,color,arch,patch,rank){
    const roll=rand()*1.7-.85,compound=patch?.name==='Inga';
    if(compound)ingaLeaf(p,a,l,h,color,rank,patch);
    else add(0,p,a,l,h,w,color,arch,roll,patch,rank);
    if(patch?.name==='Guava')shapes.at(-1).data[15]=rank%2?-1:1;
    if(l>22&&rand()<.29){
      // Keep dew on the shallow fold near the midrib.
      const s=.22+rand()*.51,b=Math.sin(s*Math.PI);
      const r=.42+rand()*.71;
      const offset=.14*w*b;
      if(compound){
        // Dew rests on the winged rachis rather than a leaflet tip.
        const joint={p,t:s,branch:[s*l*.66*cos(a),s*h,s*l*.66*sin(a)],arc:5*b};
        const [x,y,z]=joint.branch;
        add(2,[p[0]+x,p[1]+y+joint.arc,p[2]+z],a,.001,1.8*r,r,cream,0,0,patch,rank);
        shapes.at(-1).joint=joint;
        return;
      }
      add(2,[p[0]+s*l*cos(a)-sin(a)*offset,p[1]+s*h+b*arch-r*.55,
        p[2]+s*l*sin(a)+cos(a)*offset],a,.001,1.8*r,r,cream,0,0,patch,rank);
    }
  }
  function fan(x,z,size,low){
    const leaves=low?6:8;
    for(let i=0;i<leaves;i++){
      const a=i*2.4+rand()*.5,l=size*(.4+rand()*.63),h=size*(.12+rand()*.7);
      const p=[x,0,z];
      const c=[teal,moss,olive,lime][Math.floor(rand()*4)];
      blade(p,a,l,h,l*(.084+rand()*.2),c,.37*l);
    }
  }
  function fern(x,z,a,l){
    const h=.42*l;
    add(1,[x,0,z],a,l,h,.48,reed,.39*l);
    for(let j=1;j<=9;j++){
      const s=j*.098;
      const p=[x+l*s*cos(a),h*s+.39*l*sin(Math.PI*s),z+l*s*sin(a)];
      for(const side of [-1,1]){
        const span=l*(.06+.19*sin(Math.PI*s));
        blade(p,a+side*(1.21-.57*s),span,.2*span,.125*span,j<6?moss:olive,.19*span);
      }
    }
  }
  function pigment(hex){
    return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  }
  function blossom(name,p,a,tint){
    if(['Cassia','Hibiscus','Kapok'].includes(name)){
      const size=name==='Hibiscus'?13:10;
      for(let j=0;j<5;j++){
        const b=a+j*Math.PI*.4;
        add(4,p,b,size,size*(.26+.13*cos(b)),size*.41,tint,.43);
      }
      // Stamens and pollen sit above the recurved petals.
      const shaft=name==='Hibiscus'?14:5;
      for(let j=0;j<17;j++){
        const b=j*2.4,l=rand()*3,h=shaft+rand()*2;
        add(1,p,b,l,h,.13,cream);
        add(5,[p[0]+l*cos(b),p[1]+h,p[2]+l*sin(b)],b,.01,1,.51,[1,.73,.14]);
      }
    }else if(name==='Cecropia'){
      for(let j=-2;j<=2;j++)add(5,p,a+.41*j,14,-8,1.3,tint,3);
    }else{
      const fig=name==='Fig',pear=name==='Avocado';
      for(let j=0;j<(fig?3:1);j++){
        const b=a+j*2.4;
        add(5,p,b,fig?7:3,fig?-7:-16,fig?3.52:6,tint,pear?-1:.4);
      }
    }
  }
  // Cacao is cauliflorous. Flower cushions sprout directly from old
  // wood. The five striped cups, pale sepals and violet staminodes
  // share an attachment; neither blossoms nor fruit are cutting stock.
  function cacaoFlowers(x,z,yaw){
    const resume=seed;
    for(const [angle,height] of [[3.14,36],[2.49,19],[3.88,29],[3.11,44],[1.71,27],[4.76,14]]){
      for(let j=0;j<3;j++){
        const a=yaw+angle+.41*(j-1),h=height+2.16*j;
        const l=6.8+rand()*2.8;
        const point=(d,y)=>[x+d*cos(a),y,z+d*sin(a)];
        add(1,point(2,h-1),a,l-2,1,.23,reed,.28);
        const p=point(l,h);
        if(j===2){
          add(5,p,a,.81,.64,.66,[.92,.435,.374]);
          continue;
        }
        const size=1.12+.27*rand();
        for(let k=0;k<5;k++){
          const b=k*1.256637+.22*j;
          const u=.63+.27*size*cos(b),v=1.69*size*sin(b);
          const arm=a+Math.atan2(v,u);
          add(4,p,arm,Math.hypot(u,v),1.76*size*cos(b),.48*size,[1.,.904,.812],.19);
          add(4,point(l+.31,h),arm,.69*Math.hypot(u,v),1.13*size*cos(b),.24*size,[.97,.443,.544],-.085);
          add(7,p,a+.36*sin(b),1.45,.48*cos(b),.114,[.398,.044,.112]);
        }
        add(7,point(l+.78,h),a,.65,.1,.37,cream);
      }
    }
    // Narrow basal buttresses give the fruits a sense of scale.
    for(let i=0;i<7;i++){
      const y=14+rand()*9;
      add(1,[x,y,z],yaw+i*.898,11+rand()*8,-y-2,2.47,timber,-3.4);
    }
    seed=resume;
  }
  // A shared twig has two segments and ends in an opposite pair.
  // Each blade and its dew still own exactly one original harvest rank.
  function guavaPair(r,x,z,yaw,j){
    const pair=j>>1,side=j%2?1:-1;
    const a=yaw+[3.22,1.64,4.79,2.61,.05,5.55,3.18,.91,5.13,1.21,2.29,.31][pair];
    const d=[12,22,21,19,16,23,19,22,17,21,26,23][pair];
    const h=[45,34,35,59,51,62,12,58,51,68,75,81][pair];
    const t=side<0?0:.5;
    const span=rand(),twist=rand();
    add(1,[x+d*t*cos(a),h-11+11*t,z+d*t*sin(a)],a,d*.5,5.5,.9-.38*t,
      [.392,.464,.133],1.28);
    const p=[x+d*cos(a),h,z+d*sin(a)];
    const color=pair%3===2?[.354,.608,.132]:[.196,.469,.148];
    // Alternate planes along the shoot and give the young leaf tips
    // a little copper via the existing seasonal flush, never a new clock.
    const length=(pair===6?23:25)+rand()*13;
    const b=a+side*(1.42+.08*twist);
    blade(p,b,length,rand()*8-(pair===6?9+side*2:3),length*(.25+.04*span),color,pair===6?2.46:4,r,j);
  }
  function guavaFruit(x,z,yaw){
    const resume=seed;
    // The drying sepals hang below the blossom end of each fruit.
    for(const [turn,h,d,radius,rind] of [
      [3.59,35,16,6.46,[.968,.844,.142]],
      [2.56,30,14,5.26,[.549,.773,.118]],
      [4.52,28,21,4.57,[.314,.596,.114]],
      [1.63,42,23,5.85,[.915,.764,.115]]
    ]){
      const a=yaw+turn,drop=radius*2.38;
      const tip=[x+d*cos(a),h,z+d*sin(a)];
      add(1,[x,h+3,z],a,d,-3,.64,reed,2.41);
      add(11,tip,a,2.8,-drop,radius,rind);
      const foot=[x+(d+2.8)*cos(a),h-drop+.62,z+(d+2.8)*sin(a)];
      for(let j=0;j<5;j++){
        const b=j*1.256637;
        add(4,foot,b,1.69,-1.07,.65,[.325,.164,.056],-.63);
      }
    }
    seed=resume;
  }
  function guavaFlower(p,yaw){
    // Angle the five overlapping white petals out from the twig. Gold
    // anthers terminate the slender filaments at their exact endpoints.
    function polar(x,z){return yaw+Math.atan2(z,x)}
    for(let j=0;j<5;j++){
      const a=1.256637*j+.39,d=1.8+2*cos(a),w=6.72*sin(a);
      add(4,p,polar(d,w),Math.hypot(d,w),6.72*cos(a),2.67,[1.,.971,.884],.51);
    }
    let resume;
    for(let j=0;j<36;j++){
      const a=j*2.4,r=1.06+rand()*3.15;
      const d=3.7+rand()*2.37,w=r*sin(a),y=r*cos(a)-1.76;
      const b=polar(d,w);
      add(6,p,b,Math.hypot(d,w),y,.097,[1.,.94,.573],.87);
      add(7,[p[0]+cos(yaw)*d-sin(yaw)*w,p[1]+y,p[2]+sin(yaw)*d+cos(yaw)*w],
        b,.37,.32,.264,[1.,.638,.031]);
      if(j===16)resume=seed;
    }
    seed=resume;
  }
  for(const [site,r] of sites.entries()){
    const {yaw,profile}=wide?deepStand(sites,r):{yaw:Math.atan2(r.y,r.x)};
    const x=r.x+56*cos(yaw),z=r.y+56*sin(yaw);
    const firstTree=shapes.length;
    const cacao=r.name==='Cacao',guava=r.name==='Guava';
    if(guava)guavaFruit(x,z,yaw);
    if(cacao)cacaoFlowers(x,z,yaw);
    add(guava?12:cacao?10:1,[x,0,z],yaw,3,105,cacao?5.16:4,timber);
    // Keep petioles in place as each of the 24 canopy portions is clipped.
    for(let j=0;j<24;j++){
      if(guava){guavaPair(r,x,z,yaw,j);continue}
      const a=yaw+j*2.4,len=6+rand()*23;
      // Keep the front of the trunk open underneath the leaf canopy.
      const h=cacao?44+rand()*39+Math.max(0,-cos(a-yaw))*15:
        site===1?31+rand()*38+Math.max(0,-cos(a-yaw))*12:11+rand()*57;
      const branch=cacao?Math.min(41+j%5,h-2):0;
      add(1,[x,branch,z],a,len,h-branch,.99,reed,6);
      const p=[x+len*cos(a),h,z+len*sin(a)];
      const color=profile?(j%5===0?lime:pigment(profile[1])):
        site===0?lime:site===1?teal:j%4===0?ruby:olive;
      const size=38+rand()*34;
      if(r.name==='Cecropia'||r.name==='Kapok'){
        // A palmately divided leaf is one harvestable portion.
        for(let k=-2;k<=2;k++)blade(p,a+k*.49,size*(.76-.074*Math.abs(k)),
          rand()*11-6,size*.104,color,8,r,j);
      }else blade(p,a,size,rand()*22-9,size*(profile?.[0]??[.35,.22,.31][site]),color,12,r,j);
    }
    for(let i=0;i<4;i++){
      if(guava){
        const a=yaw+[2.71,4.03,1.45,4.72][i];
        const h=[33,41,22,37][i]+rand()*1.94,d=[21,23,24,21][i];
        add(1,[x,h-8,z],a,d,8,.73,reed,1.4);
        guavaFlower([x+d*cos(a),h,z+d*sin(a)],yaw+Math.PI);
        continue;
      }
      if(cacao){
        const [bearing,height,span,drop,width,rind]=[
          [2.47,42,9,16,5.1,[.916,.113,.058]],
          [4.02,49,11,16,4.87,[.636,.741,.109]],
          [3.36,30,8,20,5.46,[1.,.434,.028]],
          [4.92,27,11,12,3.92,[.566,.112,.125]]
        ][i];
        const a=yaw+bearing,h=height+rand()*1.78;
        const p=[x+6.9*cos(a),h,z+6.9*sin(a)];
        add(1,[x,h+.9,z],a,6.9,-.9,.65,reed,.43);
        add(9,p,a,span,-drop,width,rind,0,i%2?-1.29:1.2);
        continue;
      }
      const a=yaw+(site===1?[3.49,2.46,4.31,1.76][i]:1.3+i*1.23);
      const h=site===1?[15,22,29,34][i]+rand()*2:(profile?19:9)+rand()*20;
      const d=site===1?[21,23,27,30][i]:19;
      const p=[x+d*cos(a),h,z+d*sin(a)];
      add(1,[x,0,z],a,d,h,.75,reed,4);
      if(profile)blossom(r.name,p,a,pigment(profile[2]));
      if(site===0){
        for(let j=0;j<17;j++)add(3,[p[0]+cos(a)*j*.37,h+j*.79,p[2]+sin(a)*j*.37],a,.23,1.35,1.9-j*.056,cream);
      }
      if(site===1){
        // Each flower spike carries six green cups. Fan the stamens
        // from the actual cups in staggered rings, with gold anthers.
        // Preserve the original 42 pairs of draws on the global
        // stream. Extra florets and pods consume only their local tail.
        let resume;
        for(let j=0;j<84;j++){
          const cup=j%6,ring=Math.floor(j/6),az=cup*2.4;
          const base=[p[0]+cos(az)*1.48,h+cup*.46+1.56,p[2]+sin(az)*1.48];
          const b=az+.66*sin(ring*2.4)+rand()*.33;
          const span=.36+1.01*(ring/14),length=7.4+rand()*3.7;
          const l=length*sin(span),dy=length*cos(span)+rand()*1.31;
          add(6,base,b,l,dy,.116,[1.,.981,.88],.82+.63*sin(span));
          add(7,[base[0]+l*cos(b),base[1]+dy,base[2]+l*sin(b)],b,.31,.47,.207,[1.,.73,.193]);
          if(j===41)resume=seed;
        }
        for(let j=0;j<6;j++){
          const az=j*2.4;
          add(4,p,az,1.48,j*.46+1.84,1.02,[.48,.68,.121]);
          add(5,p,az+.25,2.1,1+j*.32,1.26,[.297,.534,.064]);
        }
        if(i===1||i===2){
          // Hanging pods are woody scenery, never another food store.
          for(let j=0;j<2;j++){
            const dir=a+(i===1?.64:-.53)+1.02*j;
            add(8,p,dir,4.6+j*3.4,-h*.69+3*j,1.71-.19*j,[.61,.69,.148]);
          }
        }
        seed=resume;
      }
    }
    if(raised&&r.name==='Mango'){
      // Lift every crop component together, including the fruit and
      // dew drops. Keep the same 24 harvest ranks and random sequence.
      const lift=deepButtress(r.x,r.y);
      for(let j=firstTree;j<shapes.length;j++){
        const item=shapes[j],a=item.data;
        item.y+=lift;a[1]+=lift;
        if(j===firstTree){a[3]=10;a[7]=8.6}
        if(a[3]===5){
          a[3]=11;a[5]-=6;a[7]=7.1;item.y-=3;item.radius+=5;
        }
      }
      const resume=seed;
      // Edge colonies of glossy epiphytes and slender orange cup
      // fungi grow outside the walking lane, rooted in the cambium.
      for(const side of [-1,1])for(let i=0;i<23;i++){
        const z=-1044-i*13-rand()*8;
        const mid=610+.055*(z+1290),w=deepRootWidth(z);
        const x=mid+side*(w-.8),y=deepButtress(mid,z);
        const b=side>0?0:Math.PI;
        for(let j=0;j<8;j++){
          const a=rand()*6.28,d=rand()*2.5;
          add(5,[x+d*cos(a),y-.41,z+d*sin(a)],a,1.41,1.22+rand(),.77+rand()*.65,j%3?moss:olive);
        }
        if(i%3===0){
          for(let j=0;j<10;j++){
            const a=b+2.4*j,f=j/10,l=4+rand()*4+6*f;
            const reach=Math.max(0,.5+.5*cos(a-b));
            add(0,[x,y-.31,z],a,l*(.27+.73*reach),12-18*f-4*reach,
              1+rand()*1.27,j%3?teal:lime,2+rand()*5,rand()-.5);
          }
          // Pale curling feeder roots descend beyond the rim.
          for(let j=0;j<6;j++){
            const d=7+rand()*4,a=b+.91*(rand()-.5);
            const h=5+rand()*Math.min(31,y*.55);
            add(6,[x,y+.43,z],a,d,-2,.27,olive,2.36);
            add(6,[x+d*cos(a),y-1.57,z+d*sin(a)],a,2+rand()*4,-h,.19,cream,-h*.21);
          }
        }else if(i%3===1){
          for(let j=0;j<4;j++){
            const a=b+2.4*j,h=1.5+rand()*4,d=1+rand()*2;
            add(6,[x,y,z],a,d,h,.18,cream);
            const p=[x+d*cos(a),y+h,z+d*sin(a)];
            add(4,p,a,.32,1.17,1.4,[.96,.32,.056]);
            add(7,[p[0]+.32*cos(a),p[1]+1.15,p[2]+.32*sin(a)],
              a,.04,.19,1.65,[1.,.64,.091]);
          }
        }
      }
      seed=resume;
    }
    for(let j=9;j<r.points.length;j+=3){
      const p=r.points[j],q=r.points[j-1];
      const a=Math.atan2(p.y-q.y,p.x-q.x);
      for(const side of [-1,1]){
        const off=side*(23+rand()*21),x=p.x-off*sin(a),z=p.y+off*cos(a);
        if(z>-71)continue;
        const first=shapes.length;
        if(rand()<.25)fern(x,z,a+.5*side,18+rand()*25);
        else fan(x,z,6+rand()*18,true);
        if(occupied(x,z)||(raised&&r.name==='Mango'&&z< -1006))shapes.length=first;
        if(j%2===1){
          const start=shapes.length,X=x-off*sin(a),Z=z+off*cos(a);
          fan(X,Z,37+rand()*56,false);
          if(occupied(X,Z))shapes.length=start;
        }
      }
    }
  }
  // Keep tree trunks away from every sampled trail, including the fork.
  const spur=rooms.find(r=>r.spur);
  const paths=rooms.filter(r=>r.type==='patch'||r.spur).flatMap(r=>r.points);
  const reach=wide?20:10;
  for(let ix=-reach-1;ix<(spur?30:reach);ix++)for(let iz=-reach;iz<0;iz++){
    const x=ix*106+rand()*80,z=iz*106+rand()*80;
    let dist=Infinity;
    for(const p of paths)dist=Math.min(dist,(p.x-x)**2+(p.y-z)**2);
    if(dist>335**2||dist<54**2||z>-85)continue;
    const first=shapes.length;
    const h=130+rand()*178;
    add(1,[x,0,z],rand()*6,rand()*42+.1,h,7+rand()*17,timber);
    if(wide){
      // Buttress roots hug the forest margins outside the traffic lanes.
      for(let j=0;j<5;j++){
        const a=j*2.4+rand()*.41;
        add(1,[x,24,z],a,27,-24,5.8,timber,-4);
      }
    }
    fan(x,z,53+rand()*62,false);
    for(let i=0;i<8;i++){
      const a=i*2.4+rand();
      blade([x,47+rand()*61,z],a,72+rand()*60,rand()*37-20,22+rand()*19,i%2?olive:teal,31);
    }
    if(occupied(x,z))shapes.length=first;
  }
  // Sedge and divided fern fronds hug the ravine beside the east bank.
  // The footpath itself is drawn by deepLoam only after a returned survey.
  if(spur){
    for(let d=78;d<spur.length-102;d+=22+rand()*29){
      const p=deepPoint(spur,d),a=p.angle;
      for(const side of [-1,1]){
        const off=side*(36+rand()*19),x=p.x-off*sin(a),z=p.y+off*cos(a);
        if(z>-66||occupied(x,z))continue;
        if(rand()<.62)fern(x,z,a+side*.44,20+rand()*32);
        else fan(x,z,14+rand()*15,true);
        if(d>322&&rand()<.4)fan(x-off*sin(a),z+off*cos(a),45+rand()*31,false);
      }
    }
  }
  // Drop whole background blades which pierce the bark, including their
  // attached dew. Do this after generation to keep the seeded stream.
  if(raised){
    for(let i=shapes.length-1;i>=0;i--){
      const a=shapes[i].data;
      if(a[3]!==0||(a[1]!==0&&a[7]<4)||shapes[i].patch||a[2]>-905||a[2]<-1470||Math.abs(a[0]-610)>173)continue;
      for(let j=0;j<=12;j++){
        const t=j/12,v=sin(t*Math.PI);
        const x=a[0]+t*a[4],z=a[2]+t*a[6],y=a[1]+t*a[5]+v*a[12];
        const w=a[7]*Math.max(0,v)**.69;
        const mid=610+.055*(z+1290);
        if(z>=-1010||z< -1364||Math.abs(x-mid)>deepRootWidth(z)+w)continue;
        if(Math.abs(y-deepButtress(mid,z))>w+4)continue;
        shapes.splice(i,shapes[i+1]?.data[3]===2?2:1);
        break;
      }
    }
  }
  const illuminate=deepSunBinding(gl,program);
  return ({vp,eye,focus,time,crown,sunlight})=>{
    if(eye[2]>145)return;
    // Cull an entire occluding blade, including its bead of dew. Cutting
    // a circular hole in a leaf makes the portal look like a flat mask.
    const dx=focus[0]-eye[0],dy=focus[1]-eye[1],dz=focus[2]-eye[2];
    const length2=dx*dx+dy*dy+dz*dz;
    function blocks(a){
      for(let i=0;i<=8;i++){
        const t=i/8,s=Math.sin(t*Math.PI);
        const x=a[0]+t*a[4]-eye[0],y=a[1]+t*a[5]+s*a[12]-eye[1],z=a[2]+t*a[6]-eye[2];
        const u=Math.max(0,Math.min(1,(x*dx+y*dy+z*dz)/length2));
        const width=a[7]*(a[3]===0?s**.69:1);
        if((x-u*dx)**2+(y-u*dy)**2+(z-u*dz)**2<(width+3+u*6)**2)return true;
      }
      return false;
    }
    let hiddenBlade=false;
    for(const item of shapes){
      const {x,y,z,radius,patch,rank}=item;
      let data=item.data;
      if(data[3]===2&&hiddenBlade)continue;
      hiddenBlade=false;
      if(patch&&rank>=deepCrown(patch))continue;
      const d2=(eye[0]-x)**2+(eye[2]-z)**2+(eye[1]-y)**2;
      if(d2>(292+radius)**2)continue;
      const depth=vp[3]*x+vp[7]*y+vp[11]*z+vp[15];
      if(depth< -radius)continue;
      if(patch?.flush){
        const growth=deepFlushGrowth(patch,rank,time);
        if(growth){
          // Preserve the mature template for scrubbing and for later
          // crops. Shadows and sightline tests use the unfurling mesh.
          data=data.slice();
          if(item.joint){
            const {branch,p,arc,t}=item.joint;
            data[0]=p[0]+branch[0]*growth.length;
            data[1]=p[1]+branch[1]+17*t*growth.fold+arc*growth.length;
            data[2]=p[2]+branch[2]*growth.length;
          }
          if(data[3]===1){
            data[4]*=growth.length;data[6]*=growth.length;
            data[5]+=growth.fold*17;data[12]*=growth.length;
          }else if(data[3]===0){
            data[4]*=growth.length;data[6]*=growth.length;
            data[5]+=growth.fold*17;
            data[7]*=growth.width;data[12]*=growth.length;
            data[14]=growth.fold;
            const pigment=parseInt(growth.palette[1].slice(1),16);
            for(let k=0;k<3;k++){
              const tint=(pigment>>(16-8*k)&255)/255;
              data[8+k]+=(tint-data[8+k])*growth.young;
            }
          }else if(data[3]===2){
            // Dew gathers only after its supporting leaf has opened.
            if(growth.fold>0)continue;
            const dew=Math.min(1,Math.max(0,(time-patch.flush.grewAt-30)/9));
            if(!dew)continue;
            data[5]*=dew;data[7]*=dew;
          }
        }
      }
      if(d2<80**2&&y<31&&data[3]===0)shade.rows.push(...data);
      if((!crown||patch!==crown)&&d2<(radius+60)**2&&blocks(data)){
        hiddenBlade=data[3]===0;
        continue;
      }
      // Keep round fruit and the curl of petals legible from the approach.
      const detail=(item.joint||data[3]>=4||data[15])?112:38;
      const close=d2<(detail+.6*radius)**2;
      const tier=data[3]>=9&&d2<137**2?fruit:close&&data[7]>.42?fine:small;
      tier.rows.push(...data);
    }
    gl.useProgram(program);
    illuminate(sunlight);
    gl.uniformMatrix4fv(vpLoc,false,vp);
    gl.uniform3fv(eyeLoc,eye);gl.uniform3fv(focusLoc,focus);gl.uniform1f(clockLoc,time);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);
    gl.depthMask(false);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.uniform1i(shadeLoc,1);shade.paint();
    gl.depthMask(true);gl.disable(gl.BLEND);gl.uniform1i(shadeLoc,0);
    small.paint();fine.paint();fruit.paint();
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
