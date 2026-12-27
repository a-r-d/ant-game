// Bake a seamless panorama once. Both the sky and distant foliage use the
// same world ray, so far leaves dissolve into the forest behind them.
function deepCanopyLight(){
  return `uniform sampler2D skyline;
    #ifndef TWILIGHT_UNIFORM
    #define TWILIGHT_UNIFORM
    uniform vec4 uTwilight;
    #endif
    // The alpha panorama stores three distances of forest, then open
    // sky from .8 onward. Points above .8 are stars behind the leaves.
    vec3 duskForest(vec3 ray,float mask,float night,vec3 mist){
      float h=max(0.,ray.y);
      float amber=exp(-6.4*abs(h-.14));
      vec3 sky=mix(vec3(.29,.30,.435),vec3(.065,.13,.29),smoothstep(.15,.87,h));
      sky+=vec3(.83,.31,.016)*amber;
      vec3 cool=mix(vec3(.103,.205,.319),vec3(.014,.040,.110),smoothstep(.10,.87,h));
      sky=mix(sky,cool,night);
      // Looking out from the entrance along Piper. Chord distance keeps
      // the disc round in both orientations and across the azimuth seam.
      const vec3 moon=vec3(-.830643,.327148,-.450562);
      float d=length(ray-moon),aura=exp(-d*6.7);
      vec3 glow=mix(vec3(1.,.72,.43),vec3(.47,.75,1.),night);
      sky+=glow*(.32*aura+.38*exp(-d*33.));
      if(d<.044){
        vec3 p=(ray-moon)/.039;
        float radius=d/.039;
        float seas=sin(5.*p.x+sin(8.*p.z))*sin(6.*p.y-1.4*p.z);
        seas+=.57*sin(13.*p.z+2.*p.x)*cos(14.*p.y);
        vec3 disc=mix(vec3(1.,.91,.73),vec3(.85,.94,1.),night);
        disc*=.99-.14*smoothstep(-.1,1.1,seas)-.13*max(0.,p.z);
        disc+=.10*smoothstep(.74,.97,radius);
        sky=mix(sky,disc,1.-smoothstep(.94,1.06,radius));
      }
      sky+=vec3(.88,.94,1.)*max(0.,mask-.8)*4.3*night*night*(1.-aura);
      float canopy=clamp(mask/.56,0.,1.);
      vec3 nearWood=mix(vec3(.064,.049,.084),vec3(.012,.032,.050),night);
      vec3 woods=mix(nearWood,mist,.80*canopy*canopy+.09*canopy);
      woods+=glow*aura*(.02+.14*canopy);
      vec3 scene=mix(woods,sky,smoothstep(.555,.8,mask));
      // As the projection converges overhead, fade azimuthal detail.
      scene=mix(scene,sky,smoothstep(.84,1.,h));
      return mix(mist,scene,smoothstep(-.052,.115,ray.y));
    }
    vec3 canopyLight(vec3 ray,vec3 eye){
      vec3 haze=vec3(.54,.65,.47),earth=vec3(.066,.038,.029);
      float u=atan(ray.z,ray.x+1e-7)*.159154943+.5;
      // Explicit mip avoids a seam from discontinuous angle derivatives.
      vec3 c=textureLod(skyline,vec2(u,.875-.80*ray.y),1.45).rgb;
      c=mix(haze,c,smoothstep(-.052,.115,ray.y));
      c=mix(c,haze,smoothstep(.83,1.,ray.y));
      if(uTwilight.x>0.||uTwilight.y>0.){
        float n=uTwilight.x,warm=uTwilight.y;
        vec3 dusk=vec3(.48,.29,.25),midnight=vec3(.085,.149,.215);
        float mask=textureLod(skyline,vec2(u,.875-.80*ray.y),.2).a;
        vec3 evening=duskForest(ray,mask,n,mix(dusk,midnight,n));
        // Keep a little reflected light in the foliage, strongest on
        // the near crowns. No tint from the sun in open sky.
        evening+=vec3(.028,.046,.044)*c.g*(1.-smoothstep(.04,.65,mask))*smoothstep(.0,.15,ray.y);
        c=mix(mix(c,evening,warm),evening,n);
        haze=mix(mix(haze,dusk,warm),midnight,n);
        earth=mix(earth,vec3(.025,.019,.029),n);
      }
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
  function crown(c,x,y,size,color){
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
  function forest(c,mask){
    for(let k=0;k<3;k++){
      const colors=mask?Array(4).fill(['#8d8d8d','#525252','#131313'][k]):layers[k];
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
          crown(c,p,y,32+rand()*62,colors[1+Math.floor(rand()*3)]);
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
      if(!mask&&k<2){c.fillStyle=k?'#afd3a64a':'#d4e8c268';c.fillRect(0,0,w,h)}
    }
  }
  forest(c,false);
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
  // Only twilight needs this second pass. Replay the exact silhouettes
  // into the unused alpha channel without changing daytime RGB or using
  // another texture unit in the sky, leaf, root and reflection programs.
  function bakeDusk(){
    const data=c.getImageData(0,0,w,h).data;
    c.globalCompositeOperation='source-over';
    c.fillStyle='#ccc';c.fillRect(0,0,w,h);
    seed=62891;
    for(let i=0;i<1840;i++){
      const x=rand()*w,y=27+rand()*299;
      c.fillStyle='rgba(255,255,255,'+(.50+.50*rand())+')';
      c.beginPath();c.arc(x,y,.78+1.0*rand()**4,0,Math.PI*2);c.fill();
    }
    seed=9347;
    forest(c,true);
    const mask=c.getImageData(0,0,w,h).data;
    for(let i=3;i<data.length;i+=4)data[i]=mask[i-3];
    gl.activeTexture(gl.TEXTURE5);gl.bindTexture(gl.TEXTURE_2D,tex);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data);
    gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(gl.TEXTURE0);
  }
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
  const twilightSlot=loc('uTwilight'),day=[0,0,0,0];
  let duskReady=false;
  return ({vp,eye,twilight=day})=>{
    if(!duskReady&&(twilight[0]>0||twilight[1]>0)){bakeDusk();duskReady=true}
    gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(program);gl.bindVertexArray(vao);
    gl.uniform4fv(twilightSlot,twilight);
    gl.uniformMatrix4fv(matrix,false,vp);gl.uniform3fv(camera,eye);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.bindVertexArray(null);gl.useProgram(null);gl.enable(gl.DEPTH_TEST);
  };
}
