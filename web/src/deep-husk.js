// Fallen, unharvestable segment of cacao husk. Placement uses the same
// signed shoulder as the detour, including the kink at d=144 and 176.
function deepHuskSite(r){
  const {cos,sin}=Math;
  function point(d,w){
    const p=deepPoint(r,d);
    return [p.x-w*sin(p.angle),p.y+w*cos(p.angle)];
  }
  const [x,z]=point(158,16),angle=deepPoint(r,158).angle;
  function track(d,w){
    return point(d,8+30*Math.max(0,Math.min(1,(d-108)/36,(212-d)/36))+w);
  }
  return {x,z,angle,track};
}

function deepHuskMap(c,rooms,time,z){
  const r=rooms.find(r=>r.narrows);
  if(!r)return;
  const {x,z:y,angle,track}=deepHuskSite(r);
  const {enabled,diverted}=r.narrows;
  c.save();c.lineCap=c.lineJoin='round';
  if(enabled||diverted){
    c.globalAlpha=.69;
    for(const [width,ink] of [[13,'#392517'],[10,'#b9753d'],[5,'#dda460']]){
      c.beginPath();
      for(let d=108;d<=212;d+=2)c.lineTo(...track(d,0));
      c.strokeStyle=ink;c.lineWidth=width;c.stroke();
    }
    c.globalAlpha=1;
  }
  c.translate(x,y);c.rotate(angle);c.scale(.74,1);
  function oval(x,y,w,h,ink,a=0){
    c.fillStyle=ink;c.beginPath();c.ellipse(x,y,w,h,a,0,Math.PI*2);c.fill();
  }
  function patch(d,ink,width=0){
    const p=new Path2D(d);
    if(width){c.lineWidth=width;c.strokeStyle=ink;c.stroke(p)}
    else{c.fillStyle=ink;c.fill(p)}
  }
  oval(-1,-1,11,9,'#170b09ac');
  oval(0,0,9.8,8.2,'#401b15');
  patch('M-8 -3Q-6 -9 4 -7L8 -4L6 4L-7 3Z','#e89a45');
  for(const b of [-3.7,-.62])for(const a of [-5,.16,5.3]){
    oval(a,b,2.8,1.98,'#773421',-.27);
    oval(a,b-.32,2.59,1.69,'#ffdd99',-.27);
    oval(a+.2,b-.32,1.88,1.19,'#783020',-.27);
    oval(a+.29,b-.79,.95,.26,'#ffb461',-.39);
  }
  patch('M-9 -.6Q-5 1 0 .2L3 1.2L7 .34L8 1L9 5Q1 11 -8 6Z','#cc4820');
  patch('M-8 -.2L-2 .72L.4 .2L3 1.2L7 .34L8 1','#ffe490',1.1);
  patch('M-8 2Q-1 5 8 2M-8 4Q-1 9 8 4','#f89728',1.16);
  patch('M-8 -4Q-2 -10 7 -5','#e2591d',1.52);
  patch('M-8 -4Q-2 -9 7 -4.7','#ffdd73',.61);
  c.restore();
}

function deepHuskMesh(r){
  const site=deepHuskSite(r),{cos,sin,PI}=Math;
  const u=cos(site.angle),v=sin(site.angle);
  const verts=[],idx=[];
  function strip(m,n,kind,point){
    for(let j=0;j<=m;j++)for(let k=0;k<=n;k++){
      const t=j/m,a=k/n,[x,y,z,s=t,b=a]=point(t,a);
      const i=verts.length/6;
      if(kind===7)verts.push(x,y,z,s,b,kind);
      else verts.push(site.x+u*x*.74-v*z,y,site.z+v*x*.74+u*z,s,b,kind);
      if(j&&k)idx.push(i-n-2,i-1,i,i-n-2,i,i-n-1);
    }
  }
  // The broken half still has ten primary flutes. Extrude inner pith
  // separately, then stitch the ragged cut edges around both ends.
  function rind(t,s,k){
    const arch=sin(PI*t);
    const cut=.22*sin(11*t)+.067*sin(54*t)+.055*cos(99*t);
    const a=.15+cut*(1-s)+(2*PI-1.48)*s+.15*s*cos(t*14);
    const groove=a*10+1.33*sin(t*2.7);
    const ridge=.58*cos(groove)+.22*cos(2*groove);
    const radius=4.88+2.13*arch+.3*t+(1-k)*ridge-k*1.51;
    const end=.51*cos(a*5)+.31*sin(a*17)+.19*sin(a*29);
    const x=(t*2-1)*(8.23+end)+.17*k;
    return [x,4.28+.37*arch+radius*cos(a),radius*sin(a),t,a];
  }
  for(const edge of [0,1]){
    strip(64,92,edge,(t,s)=>rind(t,s,edge));
    strip(64,4,2,(t,k)=>rind(t,edge,k));
    strip(92,4,2,(s,k)=>rind(edge,s,k));
  }
  function bead(x,y,z,l,h,w,kind,twist){
    strip(16,22,kind,(t,b)=>{
      const a=2*b*PI,span=sin(PI*t)**.62*(.94+.035*cos(7*a+3*t));
      const dx=l*(2*t-1),side=span*w*cos(a);
      return [x+dx*cos(twist)-side*sin(twist),y+h*span*sin(a),z+dx*sin(twist)+side*cos(twist),t,a];
    });
  }
  // A central column of pith, paired glossy kernels and torn arils.
  bead(0,4.19,-.14,8.4,3.85,4.19,1,0);
  for(let i=0;i<3;i++){
    const x=5.05*(i-1),offset=i===1?.87:0;
    for(const row of [0,1]){
      const y=row?7.65:5.12,z=row?-1.43:-3.98;
      const a=-.21+.25*sin(3*i+row);
      bead(x,y+offset,z-.36*offset,2.73,2.22,2.14,1,a);
      bead(x-.12,y+offset+(row?.89:.54),z-.38*offset-(row?1:1.23),2.26,1.58,1.56,3,a);
    }
  }
  for(const end of [-1,1]){
    bead(end*7.76,4.64,-.47,1.63,3.64,3.86,1,.06);
    bead(end*8.39,5.26,-1.11,1.11,2.14,2.31,3,-.08);
    for(let j=0;j<6;j++){
      const a=j*1.27;
      bead(end*8.52,4.51+3*cos(a),-.42+3*sin(a),.71,.66,.53,j%2?5:1,.06);
    }
  }
  // Cream ligaments reach across selected seams between the beans.
  for(let j=0;j<12;j++){
    const x=-6.4+12.8*j/11,span=sin(PI*j/11);
    strip(14,6,4,(t,v)=>{
      const a=2*v*PI,b=.045+.23*(2*t-1)**4;
      const angle=.18+t*1.23,w=4.69+1.48*span+sin(t*PI)*(.34+.48*sin(j));
      return [x+.84*sin(t*5+j)+.41*cos(t*9+j)+b*cos(a),4.69+w*cos(angle)+b*sin(a),-w*sin(angle)-b*sin(a)];
    });
  }
  // Small amber beads of pulp. All details stay inside the obstacle.
  for(let j=0;j<11;j++){
    const t=.13+.74*j/11,[x,y,z]=rind(t,.026+.061*Math.abs(sin(j)),0);
    const b=.14+.21*cos(j*34)**2;
    bead(x,y,z,b,b*1.24,b,5,0);
  }
  const solid=idx.length;
  strip(1,1,6,(t,b)=>[(2*t-1)*15-1,.125,(2*b-1)*13-1]);
  const path=idx.length;
  strip(52,1,7,(t,b)=>{
    const [x,z]=site.track(108+104*t,(2*b-1)*7.2);
    return [x,.111,z];
  });
  return {site,verts:new Float32Array(verts),idx:new Uint16Array(idx),solid,path};
}

function deepHusk(gl,rooms){
  const r=rooms.find(r=>r.narrows);
  if(!r)return ()=>{};
  const {site,verts,idx,solid,path}=deepHuskMesh(r);
  const program=gl.createProgram();
  const vs=`#version 300 es
    layout(location=0) in vec3 point;
    layout(location=1) in vec3 form;
    uniform mat4 vp;
    out vec3 p;
    out vec2 uv;
    flat out float kind;
    void main(){
      p=point;kind=form.z;uv=form.xy;
      gl_Position=vp*vec4(point,1.);
    }`;
  const fs=`#version 300 es
    precision highp float;
    ${deepNight}
    ${deepSun}
    uniform vec3 eye;
    in vec3 p;
    in vec2 uv;
    flat in float kind;
    out vec4 color;
    float hash(vec2 p){
      vec3 x=fract(p.xyx*vec3(.103,.113,.171));
      x+=dot(x,x.zxy+33.33);
      return fract((x.x+x.z)*x.y);
    }
    void main(){
      vec3 V=normalize(eye-p),L=sunDirection();
      float t=uv.x,b=uv.y,d=length(eye-p),fog=smoothstep(42.,182.,d);
      float gap=sunGap(p);
      if(kind==6.){
        float shade=1.-smoothstep(.16,1.,dot(uv-.5,uv-.5)*4.);
        color=vec4(.055,.018,.011,shade*.82*(1.-fog));
        return;
      }
      if(kind==7.){
        float side=abs(2.*b-1.);
        float grit=hash(floor(p.xz*3.9));
        float alpha=smoothstep(0.,.13,min(t,1.-t))*(1.-smoothstep(.59,.99,side+.21*(grit-.5)));
        vec3 clay=mix(vec3(.47,.198,.086),vec3(.87,.49,.217),grit);
        clay*=.82+.35*gap+.23*smoothstep(.59,.73,side);
        color=vec4(nightGrade(clay*sunTint(gap),1.),alpha*.68*(1.-fog));
        return;
      }
      vec3 N=normalize(cross(dFdx(p),dFdy(p)));
      if(dot(V,N)<0.)N=-N;
      float glint=max(0.,dot(N,normalize(V+L)));
      float rim=1.-max(0.,dot(V,N));
      float grain=sin(139.*t+sin(b*21.))*sin(b*43.+cos(t*35.));
      float sparkle=hash(floor(uv*vec2(121.,49.)));
      vec3 ink;
      float spec=.22;
      if(kind==0.){
        float ridge=.5+.5*cos(10.*b+1.33*sin(t*2.7));
        float mottle=.39*grain+.34*sin(11.*b+6.*t)+.22*sqrt(sparkle);
        float bruise=smoothstep(.5,.72,mottle+.3*sin(31.*t+b*4.));
        ink=mix(vec3(.326,.052,.033),vec3(.97,.301,.043),.18+.8*ridge);
        ink=mix(ink,vec3(.993,.587,.091),smoothstep(.47,.91,ridge+.2*mottle)*(.53+.37*t));
        ink*=.84+.19*sparkle+.16*grain-.53*bruise;
        ink+=vec3(.178,.134,.023)*smoothstep(.93,.99,cos(80.*b+1.4*mottle));
      }else if(kind<=2.){
        float fibre=cos(b*17.+2.*sin(19.*t));
        ink=mix(vec3(.66,.307,.117),vec3(1.,.852,.52),.56+.18*fibre+.16*grain);
        if(kind==2.)ink*=.83+.24*grain+.17*sparkle;
      }else if(kind==3.){
        float lip=1.-smoothstep(.024,.156,abs(sin(b+.61*sin(4.*t))));
        ink=mix(vec3(.182,.037,.034),vec3(.59,.147,.052),.43+.31*sin(b*3.)+.14*grain);
        ink*=.88+.18*sparkle-.71*lip;
        spec=.91;
      }else if(kind==4.){
        ink=vec3(1.,.902,.66);
      }else{
        ink=mix(vec3(.68,.292,.022),vec3(1.,.92,.69),rim);
        spec=1.4;
      }
      float diffuse=max(0.,dot(N,L));
      ink*=.54+.16*N.y+.29*gap+diffuse*(.29+.38*gap);
      ink+=vec3(1.,.85,.614)*(.24*rim*rim+spec*(.34*pow(glint,8.)+.77*pow(glint,37.)));
      ink*=sunTint(gap)*smoothstep(-1.6,2.61,p.y);
      if(d>182.)discard;
      color=vec4(mix(nightGrade(ink,1.),nightHaze(),fog),smoothstep(.35,4.5,d)*(1.-smoothstep(143.,182.,d)));
    }`;
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=n=>gl.getUniformLocation(program,n),matrix=loc('vp'),camera=loc('eye');
  const light=deepSunBinding(gl,program),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,verts,gl.STATIC_DRAW);
  for(let i=0;i<2;i++){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,3,gl.FLOAT,false,24,i*12);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,idx,gl.STATIC_DRAW);
  gl.bindVertexArray(null);
  return ({vp,eye,sunlight})=>{
    if(Math.hypot(eye[0]-site.x,eye[2]-site.z)>232)return;
    gl.useProgram(program);gl.bindVertexArray(vao);light(sunlight);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.enable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
    gl.depthMask(false);
    if(r.narrows.enabled||r.narrows.diverted)gl.drawElements(gl.TRIANGLES,idx.length-path,gl.UNSIGNED_SHORT,2*path);
    gl.drawElements(gl.TRIANGLES,path-solid,gl.UNSIGNED_SHORT,2*solid);
    gl.depthMask(true);
    gl.drawElements(gl.TRIANGLES,solid,gl.UNSIGNED_SHORT,0);
    gl.disable(gl.BLEND);gl.bindVertexArray(null);gl.useProgram(null);
  };
}
