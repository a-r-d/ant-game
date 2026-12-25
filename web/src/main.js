const $=id=>document.getElementById(id);
const fail=e=>{ $('message').hidden=false; $('message').textContent=e.message||String(e);console.error(e.stack||e); };
const decode=s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0));
const names=['twig','banks','leaf-low','worker','worker-low','cargo1','cargo2','cargo3','cargo4'];
const paths=['Searching','Guava','Cecropia','Vine'];
async function loadMeshes() {
  const bitmap = img => createImageBitmap(new Blob([decode(img)],{type:'image/png'}),{colorSpaceConversion:'none'});
  const meshes=await Promise.all(names.map(async name=>{
    const bytes=decode(files[name+'.bin']);
    const length=info[name].vertices*12;
    const vertices=new Float32Array(bytes.buffer,0,length);
    const indices=new Uint32Array(bytes.buffer,length*4);
    const img=files[(name==='leaf-low'?'leaf':name)+'.png'];
    const [texture,relief]=await Promise.all([img?bitmap(img):null,name==='twig'?bitmap(files['bark-normal.png']):null]);
    return {name,vertices,indices,texture,relief};
  }));
  const shadow=[];
  for (const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])shadow.push(x,0,z,0,1,0,1,1,1,(x+1)/2,(z+1)/2,-4);
  meshes.push({name:'shadow',vertices:new Float32Array(shadow),indices:new Uint32Array([0,1,2,2,3,0]),texture:null});
  return meshes;
}
async function boot(){
  let canvas=$('forest');
  const params=new URLSearchParams(location.search);
  const [client,meshes]=await Promise.all([WebAssembly.instantiate(decode(files['ant_client.wasm'])),loadMeshes()]);
  const api=client.instance.exports;
  const poses=new Float32Array(decode(files['poses.bin']).buffer);
  const lanes=api.lanes();
  new Float32Array(api.memory.buffer,lanes,185*2*6).set(new Float32Array(decode(files['lanes.bin']).buffer));
  let draw,backend='WebGPU';
  if(navigator.gpu && params.get('gpu')!=='gl'){
    try{draw=await webgpu(canvas,meshes,poses,shaders.wgsl)}
    catch(error){
      console.warn('WebGPU unavailable, using WebGL 2.',error);
      const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;
    }
  }
  if(!draw){
    backend='WebGL 2';draw=webgl(canvas,meshes,poses,shaders.vert,shaders.frag);
  }
  for(const mesh of meshes){mesh.texture?.close();mesh.relief?.close()}
  let side=0,speed=1,paused=false,frame=null,previous=0,elapsed=0,pending=true,rate=0,frames=0,stamp=0;
  let selected=0,dirty=true;
  const source=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
  const worker=new Worker(source);URL.revokeObjectURL(source);
  const fork=params.get('case')==='fork';
  if(fork){
    $('story').href='?';$('story').textContent='Restart the ordinary crossing';
    $('storyline').textContent='The default view opens on both colonies after 17 minutes of foraging.';
  }
  const seed=fork?15:Number(params.get('seed')??2027)>>>0;
  const start=fork?1922:Math.max(0,Math.min(3600,Number(params.get('start')??1066)))|0;
  const wasm=decode(files['ant_worker.wasm']);
  // Do not retain duplicate base64 payloads after the GPU uploads.
  for(const key of Object.keys(files)) delete files[key];
  worker.onerror=e=>fail(e.message);
  worker.onmessage=({data})=>{
    if(data.error){fail(data.error);return;}
    if(data[0]!==api.version() || data.length>23+6*256)throw Error('Bad simulation packet');
    new Uint32Array(api.memory.buffer,api.input(),data.length).set(data);
    if(!api.accept(data.length))throw Error('Rejected simulation packet');
    if(!frame&&fork)api.control(9,64,0);
    frame=data;pending=false;dirty=true;
  };
  worker.postMessage({wasm:wasm.buffer,version:api.version(),seed,start,fork},[wasm.buffer]);
  const control=(action,x=0,y=0)=>{dirty=true;api.control(action,x,y)};
  addEventListener('resize',()=>{dirty=true});
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  function update(status,counts) {
    const sec=frame[1],n=3+side*10;
    selected=status[0];
    set('clock',[Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60].map(x=>String(x).padStart(2,'0')).slice(sec<3600?1:0).join(':'));
    set('colony',side?'East colony':'West colony');
    set('adults',frame[n]+' adults');
    set('loads',status[5]+' loaded');
    set('route',paths[frame[n+7]]);
    $('focus').hidden=!selected;
    if(selected)set('focus',(status[3]?'Scout':'Worker')+' #'+selected+' · '+paths[status[1]]+(status[2]?' · Carrying':''));
    const label=selected?'Release worker':'Follow a carrier';
    const follow=$('follow').querySelector('span');
    if(follow.textContent!==label)follow.textContent=label;
    $('follow').setAttribute('aria-label',selected?'Release worker':'Follow a carrier');
    if(!guide.open)$('prefer').value=frame[n+8];
    if(!$('debug').hidden)$('debug').textContent=backend+'   '+rate+' fps   '+canvas.width+' × '+canvas.height+
      '\nseed '+seed+'   second '+sec+'   '+status[4]+' on shared trails'+
      '\n'+(counts[3]+counts[4])+' drawn   '+counts[3]+' detailed   '+counts[4]+' low'+
      '\n'+frame[n+5]+' delivered   '+(frame[n+4]/300).toFixed(1)+' food   '+frame[n+6]+' flights';
  }
  const guide=$('guide');
  const help=()=>guide.open?guide.close():guide.showModal();
  $('help').onclick=help;$('close').onclick=help;
  $('prefer').onchange=e=>worker.postMessage({order:[side,Number(e.target.value)]});
  $('pause').onclick=()=>{
    dirty=true;paused=!paused;$('pause').setAttribute('aria-label',paused?'Resume':'Pause');
    $('symbol').setAttribute('d',paused?'M7 5L18 12L7 19Z':'M8 5V19M16 5V19');
  };
  document.querySelectorAll('.speed').forEach(b=>b.onclick=()=>{
    speed=Number(b.dataset.speed);document.querySelector('.speed.active').classList.remove('active');b.classList.add('active');
    if(paused)$('pause').click();
  });
  $('home').onclick=()=>control(0);
  $('overhead').onclick=()=>control(8);
  $('colony').onclick=()=>{side=1-side;control(7,side)};
  document.querySelector('.swap').onclick=$('colony').onclick;
  $('follow').onclick=()=>control(selected?5:6);
  $('hide').onclick=$('show').onclick=()=>document.body.classList.toggle('bare');
  $('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  addEventListener('keydown',e=>{
    if(guide.open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    const action={' ':'pause',home:'home',a:'follow',c:'colony',o:'overhead',h:'hide',f:'screen','?':'help'}[e.key.toLowerCase()];
    if(action){e.preventDefault();$(action).click()}
    if(e.key==='Escape')control(5);
    if(e.key.toLowerCase()==='d'){dirty=true;$('debug').hidden=!$('debug').hidden}
  });
  const pointers=new Map();
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onwheel=e=>{e.preventDefault();control(2,Math.exp(Math.max(-1,Math.min(1,e.deltaY*.0015))))};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0,orbit:e.button===2||e.shiftKey});
  };
  canvas.onpointermove=e=>{
    const p=pointers.get(e.pointerId);if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    p.d+=Math.abs(dx)+Math.abs(dy);
    if(pointers.size===2){
      const q=[...pointers.values()].find(v=>v!==p);
      control(2,Math.hypot(p.x-q.x,p.y-q.y)/Math.max(1,Math.hypot(e.clientX-q.x,e.clientY-q.y)));
      q.d=p.d=20;
    }else if(p.d>4){
      if(p.orbit)control(1,dx*.006,dy*.006);
      else control(3,dx/innerHeight,dy/innerHeight);
    }
    p.x=e.clientX;p.y=e.clientY;
  };
  canvas.onpointerup=e=>{
    const p=pointers.get(e.pointerId);
    if(p&&p.d<=4&&!p.orbit)control(4,e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2);
    pointers.delete(e.pointerId);
  };
  canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  document.addEventListener('visibilitychange',()=>previous=0);
  function paint(now){
    const dt=previous?Math.min(.75,(now-previous)/1000):0;previous=now;
    if(frame&&!document.hidden&&(!paused||dirty||selected)){
      dirty=false;
      if(!paused)elapsed+=dt*speed;
      if(elapsed>=1&&!pending){
        const seconds=Math.min(60,Math.floor(elapsed));elapsed-=seconds;pending=true;
        worker.postMessage({seconds});
      }
      const scale=Math.min(devicePixelRatio,1.75,Math.sqrt(2250000/(innerWidth*innerHeight)));
      const w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const ptr=api.render(pending ? .999 : elapsed,dt,w/h);
      const memory=api.memory.buffer;
      const counts=new Uint32Array(memory,api.counts(),10);
      draw(new Float32Array(memory,api.camera(),16),new Float32Array(memory,ptr,counts.reduce((a,b)=>a+16*b,0)),counts);
      frames++;
      if(now-stamp>=1000){rate=Math.round(frames*1000/(now-stamp));frames=0;stamp=now}
      update(new Uint32Array(memory,api.status(),6),counts);
      $('message').hidden=true;
    }
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
addEventListener('error',e=>fail(e.message));
boot().catch(fail);
