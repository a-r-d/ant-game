// Bake a seamless panorama once. Both the sky and distant foliage use the
// same world ray, so far leaves dissolve into the forest behind them.
function deepCanopyLight(){
  return `uniform sampler2D skyline;
    vec3 canopyLight(vec3 ray,vec3 eye){
      vec3 haze=vec3(.54,.65,.47),earth=vec3(.066,.038,.029);
      float u=atan(ray.z,ray.x+1e-7)*.159154943+.5;
      // Explicit mip avoids a seam from discontinuous angle derivatives.
      vec3 c=textureLod(skyline,vec2(u,.875-.80*ray.y),1.45).rgb;
      c=mix(haze,c,smoothstep(-.052,.115,ray.y));
      c=mix(c,haze,smoothstep(.83,1.,ray.y));
      // Preserve the dark end of the entrance tunnel, even from outdoors.
      float bank=smoothstep(-36.,-20.,eye.z+ray.z*230.);
      float opening=1.-smoothstep(-235.,-60.,eye.z);
      bank*=1.-smoothstep(.17,.54,ray.y)*(1.-smoothstep(-65.,-24.,eye.z));
      return mix(c,mix(earth,haze,opening),bank);
    }`;
}

function deepCanopy(gl,rooms){
  const canvas=document.createElement('canvas'),w=canvas.width=2048,h=canvas.height=512;
  const c=canvas.getContext('2d',{alpha:false});
  let seed=9347;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const sky=c.createLinearGradient(0,0,0,h);
  sky.addColorStop(0,'#bee5dd');sky.addColorStop(.48,'#fdf8bd');
  sky.addColorStop(.83,'#a4c79a');sky.addColorStop(1,'#758e6e');
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  // Repeat only objects straddling the azimuth seam, replaying their
  // local random stream rather than mirroring the shapes.
  function scatter(count,margin,draw){
    for(let i=0;i<count;i++){
      const x=(i+rand())*w/count,s=seed;
      draw(x);
      if(x<margin||x>w-margin){seed=s;draw(x<w/2?x+w:x-w)}
    }
  }
  function leaf(x,y,dx,dy,b){
    const d=Math.hypot(dx,dy)||1,u=-dy*b/d,v=dx*b/d;
    c.moveTo(x,y);
    c.quadraticCurveTo(x+dx*.36+u,y+dy*.36+v,x+dx,y+dy);
    c.quadraticCurveTo(x+dx*.56-u,y+dy*.56-v,x,y);
  }
  function crown(x,y,size,color){
    c.fillStyle=color;c.beginPath();
    for(let i=0;i<65;i++){
      const a=i*2.4,r=size*Math.sqrt(rand()),dx=Math.cos(a),dy=Math.sin(a);
      leaf(x+r*dx,y+r*dy*.52,dx*size*.42,(dy+.32)*size*.28,size*.145);
    }
    c.fill();
  }
  const layers=[
    ['#89b399','#9ebd78','#769d74','#779e89'],
    ['#5f8975','#86a94f','#58854f','#557b58'],
    ['#354e42','#799e39','#436631','#264933']
  ];
  for(let k=0;k<3;k++){
    const colors=layers[k];
    scatter(38-12*k,350,x=>{
      const b=(4+rand()**2*17)*(k+1),lean=rand()*116-58;
      c.fillStyle=colors[0];c.beginPath();
      c.moveTo(x-b*1.6,480);
      c.bezierCurveTo(x,410,x-b+lean*.6,237,x+lean-b*.31,0);
      c.lineTo(x+lean+b*.5,0);
      c.bezierCurveTo(x+lean*.6+b,213,x+b*.45,390,x+b*1.7,480);
      c.fill();
      for(let j=0;j<4;j++){
        const y=55+rand()*215,side=j%2?-1:1;
        const t=x+lean*(1-y/440),p=t+side*(45+rand()*85);
        c.beginPath();c.moveTo(t,y+79);c.quadraticCurveTo(t+side*23,y,p,y);
        c.lineTo(p,y-4);c.quadraticCurveTo(t+side*24,y-7,t,y+44);
        c.fillStyle=colors[0];c.fill();
        if(j===1){
          c.beginPath();c.moveTo(t,y);
          c.bezierCurveTo(t+17,y+120,p-25,y+95,p,y);
          c.strokeStyle=colors[3];c.lineWidth=1.8;c.stroke();
        }
        crown(p,y,32+rand()*62,colors[1+Math.floor(rand()*3)]);
      }
    });
    // Low, arching pinnate fronds. Leave gaps between the crowns above.
    scatter(55-14*k,200,x=>{
      const y=445-rand()*27;
      c.fillStyle=colors[3];c.beginPath();
      for(let j=-3;j<=3;j++){
        const dx=j*(12+rand()*21),dy=-(43+rand()*54)*(1-.22*Math.abs(j));
        const arch=29+rand()*42;
        let px=x,py=y;
        for(let n=1;n<=13;n++){
          const t=n/13,u=x+t*dx,v=y+t*dy-arch*t*(1-t)*4;
          const s=17*Math.sin(t*2.9);
          leaf(px,py,u-px,v-py,3);
          if(n>2)for(const sign of [-1,1])
            leaf(u,v,dx*.11+sign*s,dy*.12+sign*s*dx*.014+5,5);
          px=u;py=v;
        }
      }
      c.fill();
    });
    if(k<2){c.fillStyle=k?'#afd3a64a':'#d4e8c268';c.fillRect(0,0,w,h)}
  }
  // Pools of filtered light. The strongest opening faces the same sun
  // as the live surface leaves (-.43, .83, -.25).
  c.globalCompositeOperation='screen';
  scatter(9,220,x=>{
    const y=110+rand()*173;
    const light=c.createRadialGradient(x,y,1,x,y,165);
    light.addColorStop(0,'#fff4a2a0');light.addColorStop(1,'#dae58300');
    c.fillStyle=light;c.fillRect(x-165,y-165,330,330);
    for(let j=0;j<9;j++){
      const u=x+(rand()-.5)*146;
      const beam=c.createLinearGradient(u,y,u+78,427);
      beam.addColorStop(0,'#ffedaa28');beam.addColorStop(1,'#f0ffb000');
      c.fillStyle=beam;c.beginPath();c.moveTo(u,y);c.lineTo(u+rand()*22,y);
      c.lineTo(u+115,432);c.lineTo(u+68,432);c.fill();
    }
    for(let j=0;j<44;j++){
      const radius=2+rand()**2*11;
      c.fillStyle=rand()<.3?'#fff8c69c':'#f4ffae50';
      c.beginPath();c.arc(x+(rand()+rand()-1)*98,y+(rand()+rand()-1)*93,radius,0,Math.PI*2);c.fill();
    }
  });
  const sun=c.createRadialGradient(172,108,3,172,108,168);
  sun.addColorStop(0,'#fffad5ff');sun.addColorStop(.4,'#ffde8977');sun.addColorStop(1,'#fff08600');
  c.fillStyle=sun;c.fillRect(0,0,342,280);

  const tex=gl.createTexture();
  gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,canvas);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);
    gl.shaderSource(s,source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);gl.deleteShader(s);
  }
  shader(gl.VERTEX_SHADER,`#version 300 es
    uniform mat4 vp;
    out vec3 view;
    void main(){
      vec2 s=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(s,1.,1.);
      mat4 m=transpose(vp);
      view=m[3].xyz+s.x*m[0].xyz/dot(m[0].xyz,m[0].xyz)+s.y*m[1].xyz/dot(m[1].xyz,m[1].xyz);
    }`);
  shader(gl.FRAGMENT_SHADER,`#version 300 es
    precision highp float;
    in vec3 view;
    uniform vec3 eye;
    out vec4 col;
    ${deepCanopyLight()}
    void main(){col=vec4(canopyLight(normalize(view),eye),1.);}`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const loc=k=>gl.getUniformLocation(program,k);
  const matrix=loc('vp'),camera=loc('eye'),vao=gl.createVertexArray();
  gl.useProgram(program);gl.uniform1i(loc('skyline'),5);gl.useProgram(null);
  return ({vp,eye})=>{
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindVertexArray(null);gl.useProgram(null);gl.enable(gl.DEPTH_TEST);
  };
}
