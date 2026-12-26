// Browser API bindings. Rust already selected the poses, camera and draw batches.
function webgl(canvas, meshes, poses, vertex, fragment) {
  const gl = canvas.getContext('webgl2', {alpha:false, antialias:false, powerPreference:'high-performance'});
  if (!gl) throw Error('This scene needs WebGPU or WebGL 2. Check hardware acceleration in your browser.');
  function program(vs, fs) {
    const result = gl.createProgram();
    for (const [type,src] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
      const shader=gl.createShader(type);
      gl.shaderSource(shader,src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(result,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(result);
    if (!gl.getProgramParameter(result,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(result));
    gl.useProgram(result);
    const location=k=>gl.getUniformLocation(result,k);
    for(const [i,name] of ['diffuse','bones','shadowMap','barkNormal','loamMap'].entries()) gl.uniform1i(location(name),i);
    return {id:result,sun:location('sun'),camera:location('camera'),screen:location('screen')};
  }
  const shadow=program(vertex,'#version 300 es\n precision highp float;void main(){}');
  // Specialize the two lighting rigs at link time. In particular, the
  // outdoor fragment program can drop all three layers of chamber noise.
  // GLSL requires the version directive to remain on the first line.
  const scene=program(vertex,fragment);
  const variant=flag=>program(vertex,fragment.replace('\n','\n#define '+flag+'\n'));
  const cutaway=variant('CUTAWAY');
  const worker=variant('WORKER');
  function texture(unit,filter) {
    const t=gl.createTexture();
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(gl.TEXTURE_2D,t);
    for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,filter===gl.NEAREST?filter:gl.LINEAR);
    return t;
  }
  texture(1,gl.NEAREST);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,112,48,0,gl.RGBA,gl.FLOAT,poses);
  const dim=2048;
  const map=texture(2,gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,dim,dim,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
  const framebuffer=gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,map,0);
  gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow texture unavailable');
  // Resolve into a mipmapped color target. Its alpha stores the optical
  // blur radius so the second pass can keep the loaded ant in focus.
  const finish=program(`#version 300 es
    out vec2 uv;
    void main(){
      uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
      gl_Position=vec4(uv*2.-1.,0.,1.);
    }`,`#version 300 es
    precision highp float;
    uniform sampler2D diffuse;
    uniform vec2 screen;
    in vec2 uv;
    out vec4 result;
    void main(){
      vec4 s=textureLod(diffuse,uv,0.);
      float r=s.a*screen.y*.009;
      // The blur blend below is zero throughout the plane of focus.
      if(r<=.1){
        result=vec4(clamp((s.rgb-.24)*1.12+.25,0.,1.),1.);
        return;
      }
      float lod=log2(max(1.,r));
      vec2 d=.55*r/screen;
      vec3 c=textureLod(diffuse,uv+d,lod).rgb;
      c+=textureLod(diffuse,uv-d,lod).rgb;
      c+=textureLod(diffuse,uv+vec2(d.x,-d.y),lod).rgb;
      c+=textureLod(diffuse,uv+vec2(-d.x,d.y),lod).rgb;
      c=mix(s.rgb,c*.25,smoothstep(.1,1.6,r));
      result=vec4(clamp((c-.24)*1.12+.25,0.,1.),1.);
    }`);
  const sceneTarget=gl.createFramebuffer(),resolve=gl.createFramebuffer();
  const color=texture(0,gl.LINEAR_MIPMAP_LINEAR);
  const rgb=gl.createRenderbuffer(),depth=gl.createRenderbuffer();
  let width=0,height=0;
  function resize(){
    if(width===canvas.width&&height===canvas.height)return;
    width=canvas.width;height=canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER,sceneTarget);
    const samples=Math.min(4,gl.getParameter(gl.MAX_SAMPLES));
    for(const [buffer,format,attachment] of [[rgb,gl.RGBA8,gl.COLOR_ATTACHMENT0],[depth,gl.DEPTH_COMPONENT24,gl.DEPTH_ATTACHMENT]]){
      gl.bindRenderbuffer(gl.RENDERBUFFER,buffer);
      gl.renderbufferStorageMultisample(gl.RENDERBUFFER,samples,format,width,height);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER,attachment,gl.RENDERBUFFER,buffer);
    }
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Offscreen buffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER,resolve);
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,width,height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,color,0);
  }
  // Oblique views of the forest floor and cut leaves should keep
  // detail across the short axis without aliasing along the long one.
  const aniso=gl.getExtension('EXT_texture_filter_anisotropic');
  const samples=aniso?Math.min(4,gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)):1;
  function surface(){
    if(aniso)gl.texParameterf(gl.TEXTURE_2D,aniso.TEXTURE_MAX_ANISOTROPY_EXT,samples);
  }
  texture(4,gl.LINEAR_MIPMAP_LINEAR);
  surface();
  for(const a of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,a,gl.REPEAT);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,512,512,0,gl.RGBA,gl.UNSIGNED_BYTE,meshes.find(m=>m.name==='banks').loam);
  gl.generateMipmap(gl.TEXTURE_2D);
  texture(3,gl.LINEAR_MIPMAP_LINEAR);
  surface();
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,meshes.find(m=>m.name==='twig').relief);
  gl.generateMipmap(gl.TEXTURE_2D);
  // The minim and carrier use separate VAOs with shared static buffers.
  const geometry=new Map();
  const batches=meshes.map(mesh=>{
    const vao=gl.createVertexArray();
    gl.bindVertexArray(vao);
    const tex=texture(0,gl.LINEAR_MIPMAP_LINEAR);
    if(mesh.texture)surface();
    if (mesh.texture) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,mesh.texture);
    else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
    gl.generateMipmap(gl.TEXTURE_2D);
    function buffer(target,data){
      const cached=geometry.get(data);
      if(cached){gl.bindBuffer(target,cached);return}
      const b=gl.createBuffer();gl.bindBuffer(target,b);gl.bufferData(target,data,gl.STATIC_DRAW);
      geometry.set(data,b);
    }
    buffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indices);
    buffer(gl.ARRAY_BUFFER,mesh.vertices);
    const attr=(i,n,stride,offset)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,stride,offset)};
    [3,3,3,2,1].forEach((n,i)=>attr(i,n,48,12*i-(i===4?4:0)));
    const instances=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,instances);
    gl.bufferData(gl.ARRAY_BUFFER,1152*64,gl.DYNAMIC_DRAW);
    for(let i=0;i<4;i++){attr(i+5,4,64,16*i);gl.vertexAttribDivisor(i+5,1)}
    const body=mesh.name==='worker'||mesh.name==='worker-low';
    return {vao,tex,instances,size:mesh.indices.length,solid:mesh.solid,noShadow:mesh.noShadow,body};
  });
  gl.enable(gl.DEPTH_TEST);
  gl.clearColor(.078,.194,.127,1);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE);
  function pass(base,camera,counts,isShadow) {
    let active;
    gl.bindFramebuffer(gl.FRAMEBUFFER,isShadow?framebuffer:sceneTarget);
    gl.viewport(0,0,isShadow?dim:canvas.width,isShadow?dim:canvas.height);
    gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
    for(let i=0;i<batches.length;i++){
      // Skip the cutaway walls, translucent wings and distant forest.
      if(!counts[i] || (isShadow&&(i===batches.length-1||batches[i].noShadow)))continue;
      const b=batches[i];
      // The two worker LODs and the minim share the shell variant.
      // Cargo, alates and contact shadows retain the full scene materials.
      const p=base===scene && b.body ? worker : base;
      if(p!==active){
        active=p;
        gl.useProgram(p.id);
        gl.uniformMatrix4fv(p.camera,false,camera);
        gl.uniform1i(p.sun,isShadow);
        gl.uniform2f(p.screen,canvas.width,canvas.height);
      }
      if(i===batches.length-1){gl.enable(gl.BLEND);gl.depthMask(false)}
      gl.bindTexture(gl.TEXTURE_2D,b.tex);
      gl.bindVertexArray(b.vao);
      // The two outdoor worker meshes have outward-facing shells.
      // Cull only in their color pass. Leaves, loads, wings and every
      // shadow caster still draw both sides.
      if(p===worker)gl.enable(gl.CULL_FACE);
      gl.drawElementsInstanced(gl.TRIANGLES,b.solid,gl.UNSIGNED_INT,0,counts[i]);
      if(p===worker)gl.disable(gl.CULL_FACE);
      if(!isShadow&&b.size>b.solid){
        gl.enable(gl.BLEND);gl.depthMask(false);
        gl.drawElementsInstanced(gl.TRIANGLES,b.size-b.solid,gl.UNSIGNED_INT,b.solid*4,counts[i]);
      }
    }
    gl.disable(gl.BLEND);gl.depthMask(true);
  }
  return function draw(camera,models,counts) {
    resize();
    let offset=0;
    for(const [i,n] of counts.entries())if(n){
      gl.bindBuffer(gl.ARRAY_BUFFER,batches[i].instances);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,models,offset,n*16);offset+=n*16;
    }
    pass(shadow,camera,counts,true);
    pass(camera[7]<0?cutaway:scene,camera,counts,false);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,resolve);
    gl.blitFramebuffer(0,0,width,height,0,0,width,height,gl.COLOR_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.bindTexture(gl.TEXTURE_2D,color);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.bindVertexArray(null);
    gl.useProgram(finish.id);
    gl.uniform2f(finish.screen,width,height);
    gl.disable(gl.DEPTH_TEST);
    gl.drawArrays(gl.TRIANGLES,0,3);
    gl.enable(gl.DEPTH_TEST);
  }
}
