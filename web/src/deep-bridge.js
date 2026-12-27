// The Guava crossing is almost straight on this expedition's seed.
// Use the ford frame throughout. At the landings the centerline varies
// by under two units, leaving the full ±15 traffic lanes on the deck.
function deepDeckRise(x){
  const t=Math.min(1,Math.max(0,(42-Math.abs(x))/12));
  return t*t*(3-2*t)*(3.62-.00036*x*x);
}
function deepDeckHeight(f,x,y){
  if(!f?.timber?.laid)return 0;
  const c=Math.cos(f.angle),s=Math.sin(f.angle);
  const u=(x-f.x)*c+(y-f.y)*s,v=(y-f.y)*c-(x-f.x)*s;
  return Math.abs(v)<21&&u<=7*f.timber.laid-40?deepDeckRise(u):0;
}
// Also used by the skinned workers, their contact shadows and rain.
// Only a paid span has a walking surface. The unfinished edge allows
// a small overhang for the builder's grip when she sets the next stick.
const deepDeckShader=`
  float tread(float x){
    return smoothstep(0.,12.,42.-abs(x))*(3.62-.00036*x*x);
  }`;

function deepBridge(gl,ford,city=false){
  const project=ford.timber;
  const {sin,cos,PI}=Math,c=cos(ford.angle),s=sin(ford.angle);
  const vertices=[],indices=[],edges=[0],bundles=[];
  // Positions are in the ford's frame. A continuous profile across
  // adjacent crosspieces avoids steps at the bank as the arch rises.
  function grid(m,n,kind,tint,shape){
    for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
      const u=i/m,v=j/n,[x,y,z]=shape(u,v);
      const k=vertices.length/7;
      vertices.push(ford.x+c*x-s*z,y,ford.y+s*x+c*z,u,v,tint,kind);
      if(i&&j)indices.push(k-m-2,k-m-1,k,k-m-2,k,k-1);
    }
  }
  function cord(path,r,rise,kind,tint,n=20){
    let u=[0,1,0];
    const cross=(a,b)=>{
      const v=[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
      const d=Math.max(.0001,Math.hypot(...v));
      return v.map(x=>x/d);
    };
    grid(7,n,kind,tint,(t,f)=>{
      const p=path(f),q=path(f+.001),d=q.map((a,k)=>a-p[k]);
      const v=cross(d,u);u=cross(v,d);
      const a=2*PI*t+.28*sin(f*8+tint);
      return p.map((x,k)=>x+r*cos(a)*u[k]+rise*sin(a)*v[k]);
    });
  }
  for(let slot=0;slot<project.need;slot++){
    const mid=-38.5+slot*7,phase=slot*4.14;
    const span=22.6+sin(phase),shift=.61*cos(phase);
    // A pressure-flattened, split length of bark. Keep the top nearly
    // flat and the broken red edges rounded down into the current.
    function log(a,v){
      const z=shift+(v*2-1)*span;
      const x=mid+3.53*Math.sign(sin(a))*Math.abs(sin(a))**.54+.081*sin(z*.68);
      const y=deepDeckRise(x)-1.29+1.31*Math.sign(cos(a))*Math.abs(cos(a))**.57;
      return [x,y+.034*sin(z*1.7+phase),z];
    }
    grid(24,20,0,slot,(u,v)=>log(u*PI*2,v));
    for(const side of [-1,1]){
      const end=(side+1)/2;
      grid(24,5,1,slot,(u,v)=>{
        const [x,y,z]=log(u*PI*2,end);
        return [mid+(x-mid)*v,deepDeckRise(mid)-1.22+(y-deepDeckRise(mid)+1.22)*v,z+.15*side*sin(v*6)];
      });
      const rim=side*19.35;
      // Double runners and a tight cross-lashing of lime and straw
      // phloem. The crossed strands pass above and below the bark.
      for(const j of [-1,1]){
        cord(t=>{
          const x=mid+7*(t-.5);
          return [x,deepDeckRise(x)-.52,rim+j*.84];
        },.91,.87,2,slot,7);
        cord(t=>{
          const a=t*2*PI,x=mid+3.64*sin(a);
          return [x,deepDeckRise(x)-1.27+2.11*cos(a),rim+j*(1.78*sin(a+.85)+.17)];
        },.32,.34,3,slot+j*.2,30);
      }
      // One ragged cut end catches the light outside the traffic lanes.
      if((slot+(side>0?1:0))%3===1){
        const y=deepDeckRise(mid);
        cord(t=>[mid+6*t*t*side,y-.16+4*t-2.2*t*t,rim+side*(1.1+5*t)],.47,.48,2,slot,10);
        cord(t=>[mid+side*(2+1.4*t),y+1.35+t,rim+side*(4+2*t)],.29,.24,2,slot,7);
      }
    }
    // Pale longitudinal splints alternately dive under and over each
    // crosspiece. Their top lies within a tarsus of the tread.
    for(let j=-2;j<=2;j++){
      grid(3,9,4,slot+j*.14,(u,v)=>{
        const x=mid+7*(v-.5),z=j*6.28+(u-.5)*1.12+.22*sin(x*.38+j);
        return [x,deepDeckRise(x)+.026+.129*cos(PI*(slot+j+v-.5))-.13*(u-.5)**2,z];
      });
    }
    edges.push(indices.length);
  }
  // The same finite pieces lie on Piper's damp shoulders until pickup.
  // Their ID stays attached to the mesh, regardless of booking order.
  for(const p of project.pieces){
    const u=(p.x-ford.x)*c+(p.y-ford.y)*s,v=(p.y-ford.y)*c-(p.x-ford.x)*s;
    const a=p.angle-ford.angle+(p.id%2||city ? .43 : -.43),d=cos(a),e=sin(a);
    const start=indices.length;
    function stick(t,z=0){
      const x=(t-.5)*36,w=.61*sin(t*7)+z;
      return [u+d*x-e*w,1.1+.31*sin(PI*t)+.17*sin(t*9),v+e*x+d*w];
    }
    cord(stick,1.14,1.15,2,p.id,24);
    cord(t=>stick(.73+.18*t,4.8*t),.49,.53,2,p.id,9);
    bundles.push({p,start,count:indices.length-start});
  }
  const program=gl.createProgram();
  for(const [type,src] of [[gl.VERTEX_SHADER,`#version 300 es
    uniform mat4 vp;
    layout(location=0) in vec3 point;
    layout(location=1) in vec4 attribs;
    out vec3 p;
    out vec4 data;
    void main(){p=point;data=attribs;gl_Position=vp*vec4(p,1.);}`],
    [gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    ${deepNight}
    in vec3 p;
    in vec4 data;
    uniform vec3 eye;
    uniform float rain;
    out vec4 color;
    void main(){
      vec3 n=normalize(cross(dFdx(p),dFdy(p))),v=normalize(eye-p);
      vec3 l=normalize(vec3(-.42,.77,.54));
      float u=data.x,t=data.y,id=data.z,kind=data.w;
      float furrow=6.283185*u+sin(11.*t+id)*.072;
      float grain=.53*sin(37.*furrow+id)+.29*cos(69.*furrow+17.*t)+.18*sin(117.*furrow+2.*id);
      float aa=1.-smoothstep(.012,.061,fwidth(u));
      float knot=sin(t*13.+id+6.*u)*sin(3.*id+u*7.);
      float split=1.-smoothstep(.013,.049,abs(sin(9.*furrow+3.*knot)));
      vec3 base=mix(vec3(.24,.096,.047),vec3(.73,.415,.19),.41+.21*knot+.15*sin(17.*id)+.22*grain*aa);
      base*=1.-.53*aa*split;
      if(kind<.5){
        base+=vec3(.27,.172,.079)*smoothstep(.46,.485,abs(t-.5));
      }else if(kind<1.5){
        float ring=sin(49.*t+1.2*sin(5.*furrow));
        base=vec3(.86,.586,.298)*(.83+.087*ring-.18*t);
        base*=1.-.62*split*smoothstep(.33,.72,t);
      }else if(kind>2.5){
        float strand=sin(35.*u+11.*t+id)+.51*sin(14.*t+88.*u);
        base=mix(vec3(.42,.598,.097),vec3(.95,.761,.261),.5+.45*sin(27.*id));
        base*=.81+.094*strand;
        if(kind>3.5)base*=.79+.16*cos(u*6.283);
      }
      float sheen=pow(max(0.,dot(n,normalize(l+v))),33.);
      float fresnel=pow(1.-clamp(dot(n,v),0.,1.),3.);
      vec3 lit=base*(.53+.59*max(0.,dot(n,l))+.14*n.y);
      lit*=.53+.47*smoothstep(-.14,2.2,p.y);
      lit+=vec3(.73,.89,1.)*(.155+.65*rain)*(.39*fresnel+.71*sheen);
      color=vec4(mix(nightGrade(lit,1.),nightHaze(),smoothstep(62.,295.,distance(eye,p))),1.);
    }`]]){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,src);gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const matrix=gl.getUniformLocation(program,'vp'),camera=gl.getUniformLocation(program,'eye');
  const rain=gl.getUniformLocation(program,'rain'),vao=gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(indices),gl.STATIC_DRAW);
  for(const i of [0,1]){
    gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i?4:3,gl.FLOAT,false,28,i*12);
  }
  gl.bindVertexArray(null);
  const twilightLight=deepNightBinding(gl,program);
  return ({eye,vp,twilight})=>{
    const near=(x,z)=>Math.hypot(eye[0]-x,eye[2]-z)<318;
    if(eye[2]>-24||!near(ford.x,ford.y)&&!bundles.some(({p})=>near(p.x,p.y)))return;
    gl.useProgram(program);twilightLight(twilight);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.uniform1f(rain,ford.level);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);gl.disable(gl.BLEND);
    gl.bindVertexArray(vao);
    if(project.laid)gl.drawElements(gl.TRIANGLES,edges[project.laid],gl.UNSIGNED_INT,0);
    for(const {p,start,count} of bundles)if(p.pickupAt==null){
      gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,4*start);
    }
    gl.bindVertexArray(null);gl.useProgram(null);
  };
}
