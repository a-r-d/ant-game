// Broken branches in the damp verge. Local +Z faces the trail so the
// cream undersides of each bracket are visible from a worker's height.
// Deterministic scenery only; neither food nor a second trail network.
function deepDeadwood(rooms){
  const sites=rooms.filter(r=>r.type==='patch');
  const paths=rooms.filter(r=>r.type==='patch'||r.spur).flatMap(r=>r.points);
  const pieces=[],vertices=[],indices=[];
  const {sin,cos,PI}=Math;
  for(const r of sites){
    // A longer trail may have a second fall on the opposite bank.
    const count=r.length>755?2:1;
    for(let i=0;i<count;i++){
      let seed=1587+r.name.length*731+i*3037+Math.floor(r.length);
      const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      const phase=random()*PI*2;
      let site;
      for(let attempt=0;attempt<12;attempt++){
        const s=(i+.5)/count+(attempt%3-1)*.065;
        const a=deepPoint(r,r.length*s);
        const sign=(i+Math.floor(attempt/3)+r.name.length)%2?1:-1;
        const u=sign*cos(a.angle),v=sign*sin(a.angle);
        const offset=49+Math.floor(attempt/6)*8;
        const x=a.x+v*offset,z=a.y-u*offset;
        if(rooms[217]?.narrows&&Math.hypot(x+129,z+105)<78)continue;
        if(z>-123||sites.some(p=>Math.hypot(p.x-x,p.y-z)<135))continue;
        if(pieces.some(p=>Math.hypot(p.x-x,p.z-z)<114))continue;
        // Reserve the entire swept width, including projecting caps,
        // against ALL branches; distance to our own tangent isn't enough.
        if(paths.some(p=>{
          const dx=p.x-x,dz=p.y-z;
          const d=Math.max(0,Math.abs(dx*u+dz*v)-44);
          return d*d+(dz*u-dx*v)**2<46*46;
        }))continue;
        site={x,z,u,v,first:indices.length};
        break;
      }
      if(!site)continue;
      const {x,z,u,v}=site;
      function grid(m,n,kind,shape){
        for(let b=0;b<=n;b++)for(let a=0;a<=m;a++){
          const [s,h,w,p,q]=shape(a/m,b/n);
          const j=vertices.length/7;
          vertices.push(x+u*s-v*w,h,z+v*s+u*w,p,q,kind,phase);
          if(a&&b)indices.push(j-m-2,j-m-1,j,j-m-2,j,j-1);
        }
      }
      const radius=11.6+random()*2.1;
      const length=29+random()*7;
      // Thick cambium, longitudinal furrows and torn fibre at both ends.
      function bark(t,a){
        const ragged=sin(9*a+phase)+.76*cos(18*a)+.42*sin(6*a);
        const along=(2*t-1)*(length+2.34*ragged);
        const width=radius*(1-.18*t)+.58*sin(7*a+t*2)+.81*cos(4*a+t*3+phase)+.6*cos(17*a+t);
        return [along,8+1.58*sin(t*5+phase)+width*sin(a),width*cos(a),t,a];
      }
      grid(23,42,0,(t,f)=>bark(t,2*PI*f));
      for(const end of [0,1]){
        // A dark hollow inside the irregular break, ringed by sapwood.
        grid(5,42,1,(s,f)=>{
          const a=f*2*PI,[l,y,w]=bark(end,a),d=.081+.919*s;
          const h=8+1.58*sin(end*5+phase);
          return [l+(end?1:-1)*(5*sin(s*PI)*.34-7*(1-d)**3),
            h+(y-h)*d,w*d,d,a];
        });
      }
      // Frilled, overlapping polypores. Build the velvet, rolled edge
      // and spore-bearing pore surface as separate connected sheets.
      function bracket(at,height,span,tilt){
        const hue=random()*6.28;
        function cap(t,f,underside){
          const a=(f-.5)*2.77;
          const r=.079+.921*t;
          const scallop=1+.053*sin(9*a+hue)+.027*sin(17*a+phase)+.037*cos(6*a);
          const l=span*r*scallop;
          const roll=.86*sin(t*PI)+.24*sin(26*t)*t;
          const y=height+tilt*t+.14*l*sin(3*a+hue)+.19*sin(a*8)*t;
          return [at+l*sin(a),y+(underside?-.48-.77*(1-t):roll),
            4.8+l*1.04*cos(a),t,a+hue];
        }
        grid(16,48,2,(t,f)=>cap(t,f,false));
        grid(8,48,3,(t,f)=>cap(t,f,true));
        grid(1,48,4,(t,f)=>cap(1,f,!!t));
      }
      const cluster=-length*.31+random()*7;
      bracket(cluster,10,15+random()*2,-1.3);
      bracket(cluster+5,14.1,13,1.1);
      bracket(cluster-4,17.3,9,1.5);
      for(let j=0;j<4;j++){
        const s=length*(.32+j*.16);
        bracket(s,7+3.1*j,8+random()*5,.5+random());
      }
      // Small raised moss cushions along the upper fissures.
      for(let j=0;j<21;j++){
        const t=.11+.78*random(),a=.6+random()*.86;
        const [l,y,w]=bark(t,a);
        const size=.58+random()**2*2.73;
        grid(8,4,5,(b,c)=>{
          const k=b*PI*2,h=(c-.5)*3.08;
          return [l+1.15*size*cos(k)*cos(h),y+size*.74*sin(h),
            w+size*sin(k)*cos(h),b,c];
        });
      }
      site.count=indices.length-site.first;
      pieces.push(site);
    }
  }
  return {vertices:new Float32Array(vertices),indices:new Uint32Array(indices),pieces};
}

function deepForestFloor(gl,{vertices,indices,pieces}){
  if(!pieces.length)return ()=>{};
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
    layout(location=0) in vec3 pos;
    layout(location=1) in vec4 attr;
    uniform mat4 vp;
    out vec3 p;
    out vec2 st;
    flat out int kind;
    flat out float phase;
    void main(){
      p=pos;st=attr.xy;kind=int(attr.z);phase=attr.w;
      gl_Position=vp*vec4(p,1.);
    }`],[gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepNight}
    uniform vec3 eye;
    in vec3 p;
    in vec2 st;
    flat in int kind;
    flat in float phase;
    out vec4 color;
    float hash(vec2 q){
      vec3 p3=fract(q.xyx*vec3(.1031,.11369,.13787));
      p3+=dot(p3,p3.yzx+19.19);
      return fract((p3.x+p3.y)*p3.z);
    }
    float grain(vec2 q){
      vec2 i=floor(q),f=fract(q);
      f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
        mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 V=normalize(eye-p);
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      if(dot(V,N)<0.)N=-N;
      vec2 q=p.xz+p.y*vec2(.39,.73);
      float grit=grain(q*5.1);
      float damp=grain(q*.39);
      float t=st.x,a=st.y;
      float fine=1.-smoothstep(42.,128.,distance(p,eye));
      vec3 base;
      float wax=.06,transmission=0.;
      if(kind==0){
        float groove=sin(26.*a+3.*sin(t*7.+phase)+.35*grit);
        float split=smoothstep(.78,1.,groove)*smoothstep(.24,.68,damp);
        float fiber=cos(87.*a+2.*sin(t*21.));
        base=mix(vec3(.146,.057,.033),vec3(.49,.259,.12),damp);
        base*=.81+.36*grit+.13*fiber*fine-.65*split;
        base=mix(base,vec3(.24,.36,.076),smoothstep(.58,.78,damp)*smoothstep(9.,19.,p.y));
      }else if(kind==1){
        float ring=sin(t*92.+.9*sin(a*4.)+1.4*damp);
        float crack=smoothstep(.985,1.,sin(8.*a+2.*t+.18*grit));
        base=mix(vec3(.27,.105,.042),vec3(.69,.367,.15),t);
        base*=(.85+.15*ring+.14*grit-.52*crack)*smoothstep(.09,.52,t);
      }else if(kind==2){
        float band=7.*t+.12*sin(a*6.)+.16*damp;
        float stripe=.5+.5*cos(band*6.28318);
        float hair=sin(a*173.+t*3.+.72*grit);
        base=mix(vec3(.46,.08,.018),vec3(1.,.437,.078),stripe);
        base=mix(base,vec3(1.,.854,.546),smoothstep(.86,.965,t));
        base*=.69+.38*t+.13*grit+.064*hair*fine;
        wax=.34;transmission=.18+.32*t;
      }else if(kind==3||kind==4){
        vec2 cell=fract(q*3.8)-.5;
        float pore=1.-smoothstep(.06,.32,length(cell)+.12*grit);
        base=vec3(1.,.813,.52)*(.88+.16*grit-.53*pore*fine);
        if(kind==4)base=vec3(1.,.936,.69);
        transmission=.34;wax=.12;
      }else{
        base=mix(vec3(.091,.202,.032),vec3(.58,.705,.103),grit);
      }
      vec3 sun=normalize(vec3(-.43,.83,-.25));
      float diffuse=max(0.,dot(N,sun));
      float rim=pow(1.-clamp(dot(N,V),0.,1.),2.);
      float gloss=pow(max(0.,dot(normalize(sun+V),N)),34.);
      float dapple=.83+.21*sin(.17*p.x+.09*p.z+.033*p.y);
      vec3 lit=base*(vec3(.48,.51,.46)+vec3(1.,.95,.74)*diffuse*dapple);
      lit+=vec3(1.,.81,.48)*transmission*(.22+.37*rim);
      lit+=wax*(.22*rim+.73*gloss)*vec3(.86,.96,1.);
      if(kind>=2&&kind<=4){
        float occlusion=.42+.53*smoothstep(.39,1.,t);
        lit*=occlusion*(.78+.22*damp+.09*grit);
      }
      lit*=.52+.48*smoothstep(.08,6.,p.y);
      color=vec4(mix(nightGrade(lit,1.),nightHaze(),smoothstep(35.,298.,distance(p,eye))),1.);
    }`]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,src);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const matrix=gl.getUniformLocation(program,'vp'),camera=gl.getUniformLocation(program,'eye');
  const vao=gl.createVertexArray(),vbo=gl.createBuffer(),ibo=gl.createBuffer();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);
  gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
  gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,null);
  const twilightLight=deepNightBinding(gl,program);
  return ({vp,eye,focus,twilight})=>{
    if(eye[2]>170)return;
    gl.useProgram(program);twilightLight(twilight);gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);
    for(const {x,z,u,v,first,count} of pieces){
      if((eye[0]-x)**2+(eye[2]-z)**2>346**2)continue;
      // Leave the whole branch out if a close orbit would put the
      // camera inside it, or the bracket between the lens and the ant.
      let blocked=false;
      for(let i=0;i<=8;i++){
        const dx=eye[0]+(focus[0]-eye[0])*i/8-x;
        const dz=eye[2]+(focus[2]-eye[2])*i/8-z;
        if(Math.abs(dx*u+dz*v)<47&&Math.abs(dz*u-dx*v)<27){blocked=true;break}
      }
      if(!blocked)gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,first*4);
    }
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
