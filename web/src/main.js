const $=id=>document.getElementById(id);
const fail=e=>{ $('message').hidden=false; $('message').textContent=e.message||String(e);console.error(e.stack||e); };
const decode=s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0));
const names=['twig','banks','leaf-low','worker','worker-low','cargo1','cargo2','cargo3','cargo4','leaf','alate',
  'chamber','garden','cache','brood','queen','alcove','egg','hollow','midden','husk','ration','flake','tip','glade','clod','annex','store-leaf','vault','mycelium',
  'reach','piper','inga','tuft','backdrop','wing','larva','pupa','lining','cacao','recess','duff','understory','buttress','rainforest','groundcover',
  'butterfly','perch','beetle','blossom','midge'];
// Match ant_protocol::snapshot. Inactive or ungenerated destinations
// have zero travel time. Only home reports enable orders.
const PATCHES=7, REPORT=6+PATCHES*5, WINNER=23+2*REPORT;
const PROCESSED=WINNER+1+3*PATCHES, EXPLORATION=PROCESSED+2, ROUTE=6;
const NURSERY_WORK=EXPLORATION+2*PATCHES*ROUTE, DIG=NURSERY_WORK+2;
const DIG_STRIDE=4, STORE=DIG+2*DIG_STRIDE, STORE_STRIDE=4;
const storeAt=side=>STORE+STORE_STRIDE*side;
const ROOT=STORE+2*STORE_STRIDE, ROOT_STRIDE=6;
const rootAt=side=>ROOT+side*ROOT_STRIDE;
const SECOND_BED=ROOT+2*ROOT_STRIDE, SECOND_BED_STRIDE=6;
const secondAt=side=>SECOND_BED+side*SECOND_BED_STRIDE;
const gardenWork=240,perPlace=90,places=10,storeWork=180;
const RANGE=SECOND_BED+2*SECOND_BED_STRIDE, STOCK=RANGE+1, STOCK_STRIDE=3;
const INTERIOR=STOCK+(PATCHES+2)*STOCK_STRIDE+2*40;
const PORT=INTERIOR+1, PORT_STRIDE=4+128*7, WILDS=PORT+2*PORT_STRIDE;
const SITES=WILDS+1, SITE_STRIDE=4, WING=SITES+(PATCHES-4)*SITE_STRIDE, WING_STRIDE=3;
const BROOD=WING+2*WING_STRIDE, wingAt=side=>WING+side*WING_STRIDE;
const BROOD_STRIDE=18, VISITS=BROOD+2*BROOD_STRIDE, broodAt=side=>BROOD+side*BROOD_STRIDE;
const VISIT_STRIDE=40, CULTIVATION=VISITS+1+2*VISIT_STRIDE, visitAt=(side,slot)=>VISITS+2+side*VISIT_STRIDE+slot*3;
const CULTIVATE_STRIDE=87, SANITATION=CULTIVATION+1+2*CULTIVATE_STRIDE;
const SANITATION_STRIDE=23, CANOPY_ROUTE=SANITATION+1+2*SANITATION_STRIDE;
const WASTE_BAY=CANOPY_ROUTE+1, BAY_STRIDE=19, OUTER_RETURN=WASTE_BAY+1+2*BAY_STRIDE, TRIPS=OUTER_RETURN+8;
const bayAt=side=>WASTE_BAY+1+side*BAY_STRIDE;
const wasteAt=side=>SANITATION+1+side*SANITATION_STRIDE;
const storageAt=side=>CULTIVATION+1+side*CULTIVATE_STRIDE;
const finitePlant=(frame,id)=>!!frame[RANGE]&&(id===1||id===3||id>=5);
const portAt=side=>PORT+side*PORT_STRIDE;
// Round trip uniquely identifies which path a Heliconia trip took.
// A changed order must never move a worker already on her way.
const viaRoot=(frame,k)=>frame[k+2]===4 && frame[k+5]-frame[k+4]===(frame[k+3]?56:112);
const digAt=side=>DIG+DIG_STRIDE*side;
const reportAt=side=>23+side*REPORT;
const trailAt=(side,i)=>EXPLORATION+ROUTE*(PATCHES*side+i);
const trailKnown=(frame,side,i)=>frame[reportAt(side)+6+5*i]!==0xffffffff;
const expanding=(frame,side)=>frame[trailAt(side,3)]!==0;
// The report carries the shortest open approach. A reopened soil
// trail can still need its own scout when the root was found first.
const soilReady=(frame,side)=>trailKnown(frame,side,3)&&frame[reportAt(side)+6+4*5-1]===104;
const paths=['Searching','Guava','Cecropia','Vine','Heliconia','Piper','Inga','Cacao'];
function clockTime(sec){
  return [Math.floor(sec/3600),Math.floor(sec/60)%60,sec%60]
    .map(x=>String(x).padStart(2,'0')).slice(sec<3600?1:0).join(':');
}
async function loadMeshes() {
  const bitmap = img => createImageBitmap(new Blob([decode(img)],{type:'image/png'}),{colorSpaceConversion:'none'});
  const meshes=await Promise.all(names.map(async name=>{
    const bytes=decode(files[name+'.bin']);
    const length=info[name].vertices*12;
    const vertices=new Float32Array(bytes.buffer,0,length);
    const indices=new Uint32Array(bytes.buffer,length*4);
    const img=files[(name==='leaf-low'?'leaf':name==='backdrop'?'glade':name)+'.png'];
    const [texture,relief]=await Promise.all([img?bitmap(img):null,name==='twig'?bitmap(files['bark-normal.png']):null]);
    // The flying ant reuses the low worker's index prefix. Draw its
    // transparent membranes only once all the opaque bodies have depth.
    const solid=name==='alate'?info['worker-low'].indices:(info[name].solid??indices.length);
    // Each roof receives shadows but must leave the cutaway open to light.
    const noShadow=['chamber','alcove','hollow','annex','vault','wing','rainforest'].includes(name);
    // Raw linear data. Only one copy is shared across all outdoor batches.
    const loam=name==='banks'?decode(files['loam.bin']):null;
    if(loam&&loam.length!==512*512*4)throw Error('Invalid soil texture size');
    return {name,vertices,indices,solid,texture,relief,loam,noShadow};
  }));
  // Give hitchhikers their own instance count, sharing worker geometry.
  meshes.splice(24,0,meshes[names.indexOf('worker')]);
  const shadow=[];
  for (const [x,z] of [[-1,-1],[1,-1],[1,1],[-1,1]])shadow.push(x,0,z,0,1,0,1,1,1,(x+1)/2,(z+1)/2,-4);
  meshes.push({name:'sprites',vertices:new Float32Array(shadow),indices:new Uint32Array([0,1,2,2,3,0]),solid:6,texture:null});
  return meshes;
}
// Share the two stance sockets with Rust. Joint 27 is LeafGrip, the
// last matrix of each frame in the packed 24-frame walk cycles.
function loadRig(api){
  const poses=new Float32Array(decode(files['poses.bin']).buffer);
  const address=api.grips(); // First access can grow Wasm memory.
  const grips=new Float32Array(api.memory.buffer,address,32);
  for(const [i,frame] of [0,24].entries()){
    const index=16*(frame*28+27);
    grips.set(poses.subarray(index,index+16),i*16);
  }
  const loaded=new Float32Array(api.memory.buffer,api.loaded_grips(),24*16);
  for(let frame=0;frame<24;frame++){
    const index=16*((24+frame)*28+27);
    loaded.set(poses.subarray(index,index+16),frame*16);
  }
  // Mirror cargo 3's actual triangles for the minim's feet. Keep the
  // rest coordinates, the bite fold depends on height in the shader.
  const blade=info.cargo3;
  if(blade.vertices!==154 || blade.indices!==798)throw Error('Unexpected hitchhiking surface');
  const raw=decode(files['cargo3.bin']).buffer;
  const vertices=new Float32Array(raw,0,blade.vertices*12);
  const points=new Float32Array(api.memory.buffer,api.blade_vertices(),blade.vertices*3);
  for(let i=0;i<blade.vertices;i++)points.set(vertices.subarray(i*12,i*12+3),i*3);
  new Uint32Array(api.memory.buffer,api.blade_indices(),blade.indices).set(new Uint32Array(raw,vertices.byteLength));
  const cuts=api.cuts();
  new Uint8Array(api.memory.buffer,cuts,256).set(decode(files['cuts.bin']));
  const lanes=api.lanes();
  new Float32Array(api.memory.buffer,lanes,api.lane_words()).set(new Float32Array(decode(files['lanes.bin']).buffer));
  return poses;
}
async function boot(){
  let canvas=$('forest');
  const params=new URLSearchParams(location.search);
  const [client,meshes]=await Promise.all([WebAssembly.instantiate(decode(files['ant_client.wasm'])),loadMeshes()]);
  let api=client.instance.exports;
  const poses=loadRig(api);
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
  const batchCount=meshes.length;
  function submit(ptr){
    const memory=api.memory.buffer;
    const counts=new Uint32Array(memory,api.counts(),batchCount);
    const camera=new Float32Array(memory,api.camera(),16);
    draw(camera,new Float32Array(memory,ptr,counts.reduce((a,b)=>a+16*b,0)),counts);
    return counts;
  }
  if(params.has('benchmark')){
    for(const key of Object.keys(files)) delete files[key];
    return runBenchmark({api,canvas,backend,submit,params});
  }
  let side=0,speed=1,paused=false,frame=null,previous=0,elapsed=0,pending=true,rate=0,frames=0,stamp=0;
  let selected=0,dirty=true,touring=false,inside=false;
  const beds=['nest','cuttings','garden','nursery','queen','waste','annex'];
  const digging=params.get('view')==='dig';
  const storeView=params.get('view')==='store';
  const scrapView=params.get('view')==='scrap';
  const cuttingView=params.get('view')==='cutting';
  const nurseView=params.get('view')==='nurse';
  const broodView=params.get('view')==='brood'||nurseView;
  const wingView=params.get('view')==='wing'||broodView;
  const wildCamera=['piper','inga','cacao'].indexOf(params.get('view'));
  const passingView=params.get('view')==='passing';
  const groveView=({grove:12,buttress:13,butterfly:15,flower:17})[params.get('view')]??-1;
  const beetleView=params.get('view')==='beetle';
  const strideView=params.get('view')==='stride';
  const bayView=params.get('view')==='bay';
  const bed=bayView?5:storeView?1:digging||wingView?3:beds.indexOf(params.get('view'));
  const source=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));
  const worker=new Worker(source);URL.revokeObjectURL(source);
  const race=Number(params.get('race'));
  const challenge=Number.isInteger(race)?races[race-1]:undefined;
  let planning=!!challenge;
  const fork=!challenge&&params.get('case')==='fork';
  if(fork){
    $('story').href='?';$('story').textContent='Restart the ordinary crossing';
    $('storyline').textContent='Watch the colonies strip their first stands and range farther for food.';
  }
  let seed=challenge?challenge.seed:fork?15:Number(params.get('seed')??2027)>>>0;
  const rider=params.get('view')==='rider';
  const glade=params.get('view')==='heliconia';
  const annexView=!challenge&&!fork&&bed===6;
  const rootView=!challenge&&!fork&&params.get('view')==='root';
  // Fixed gallery shots rely on particular worker IDs. A free game and
  // new colony always use the larger territory, including during a tour.
  const crossing=!params.has('view')&&!params.has('tour');
  const deliveryView=params.get('view')==='delivery';
  const entranceView=!challenge&&!fork&&params.get('view')==='entrance';
  const wasteBay=!challenge&&!fork&&(strideView||beetleView||groveView>=0||bayView||params.has('bay')||(passingView&&!params.has('canopy'))||
    (crossing&&!['frontier','range','wilds','visits','cultivation','sanitation','canopy'].some(key=>params.has(key))));
  const canopy=wasteBay||(!challenge&&!fork&&(wildCamera===2||params.has('canopy')));
  const sanitation=canopy||(!challenge&&!fork&&(scrapView||params.has('sanitation')));
  const cultivation=sanitation||(!challenge&&!fork&&(cuttingView||params.has('cultivation')));
  const visits=cultivation||(!challenge&&!fork&&(nurseView||params.has('visits')));
  const wilds=visits||(!challenge&&!fork&&(params.has('wilds')||entranceView||wingView||wildCamera>=0));
  const noDig=wasteBay&&params.has('no-dig');
  const lush=wasteBay?(params.get('bay')==='busy'||(bayView&&!params.has('bay'))):canopy?params.get('canopy')==='lush':sanitation?params.get('sanitation')==='lush':wilds&&params.get('wilds')==='lush';
  // Starting a tour during a live game is fine. Gallery URLs, challenges
  // and comparison scenarios must never be able to write the local slot.
  const freePlay=wasteBay&&crossing&&!lush&&!noDig&&
    !['case','race','frontier','range','wilds','visits','cultivation','sanitation','canopy'].some(k=>params.has(k));
  const rival=wasteBay&&crossing&&!lush&&!noDig&&['rival','last'].includes(params.get('case'))?params.get('case'):null;
  if(rival)seed=50;
  const fieldJournal=freePlay||!!rival;
  // Keep the one-second control next to the report during comparisons.
  if(rival)$('journalFood').after($('journalStep'));
  const search=freePlay&&params.has('search');
  const range=!challenge&&!fork&&(wilds||params.has('range')||deliveryView||params.get('view')==='range');
  const interior=range && params.get('range')!=='surface';
  const frontier=!challenge&&!fork&&(range||glade||rootView||annexView||digging||storeView||crossing||params.has('frontier'));
  $('secondGarden').hidden=!frontier;
  const opening=rival?954:strideView||beetleView?2945:groveView>=0?1659:passingView?1162:bayView?2337:scrapView?153:cuttingView?76:nurseView?2155:entranceView?3439:deliveryView?67:broodView?1824:wingView?1850:wildCamera===0?449:wildCamera===1?915:wildCamera===2?1644:range?85:annexView?3554:rootView?3385:storeView?440:digging?103:bed>=0?1100:rider?1068:glade?710:crossing?812:1066;
  const start=challenge?challenge.start:fork?1922:Math.max(0,Math.min(annexView||wilds?7200:3600,Number(params.get('start')??opening)))|0;
  const map=territory({
    visit:id=>visit(id),track:id=>control(9,id),nest:()=>control(13),
    enabled:frontier&&(params.has('map')||((crossing||params.get('view')==='range')&&start<200)),
  });
  function newGameLinks(){
    for(const id of ['found','fresh'])$(id).href='?seed='+seed+'&start=0'+((frame?frame.search:search)?'&search':'');
  }
  newGameLinks();
  const wasm=decode(files['ant_worker.wasm']);
  // A restored renderer needs the small rig tables, not a second set
  // of meshes, textures or GPU resources.
  const compiled=client.module;
  for(const key of Object.keys(files)){
    if(!freePlay||!['poses.bin','cargo3.bin','cuts.bin','lanes.bin'].includes(key))delete files[key];
  }
  let request=null;
  function askWorker(message){
    if(!freePlay||request)throw Error('Cannot access this save right now.');
    return new Promise((resolve,reject)=>{
      worker.postMessage(message);
      request={resolve,reject};
    });
  }
  function accept(renderer,data){
    if(data[0]!==renderer.version()||data.length>TRIPS+6*256)throw Error('Bad simulation packet');
    const ptr=renderer.input();
    new Uint32Array(renderer.memory.buffer,ptr,data.length).set(data);
    if(!renderer.accept(data.length))throw Error('Rejected simulation packet');
  }
  worker.onerror=e=>{
    request?.reject(Error(e.message));request=null;fail(e.message);
  };
  worker.onmessage=({data})=>{
    if(data.error){fail(data.error);return;}
    if(data.saved||data.resumed||data.saveError||data.resumeError){
      const error=data.saveError||data.resumeError;
      if(error)request.reject(Error(error));else request.resolve(data);
      request=null;
      return;
    }
    if(data.bare)data=Object.assign(data.words,{bare:data.bare});
    if(data.search)data=Object.assign(data.words,{search:data.search});
    accept(api,data);
    if(!frame){
      if(visits && params.get('side')==='east')changeSide(1);
      if(rival||(search&&params.get('search')==='follow')){
        const target=scoutSearch(data,side)?.target;
        if(target?.kind==='worker')control(9,target.id,1);
        if(params.has('slow'))changeSpeed(0.25);
      }
      else if(fork)control(9,64);
      else if(challenge)book.open(innerWidth>760);
      else if(params.has('tour')){control(10,1);document.body.classList.add('bare')}
      else if(strideView||passingView||beetleView){
        visit(beetleView?16:strideView?14:11);
        if(params.has('slow'))changeSpeed(0.25);
        if(params.has('ant')){
          // Cross to the carrier's side for a profile of the load.
          if(strideView)control(1,-2.64,-0.15);
          control(9,Number(params.get('ant'))>>>0);
        }
      }
      else if(entranceView){
        if(params.get('side')!=='west')changeSide(1);
        if(params.has('ant'))control(9,Number(params.get('ant'))>>>0);
        else visit(0);
      }
      else if(deliveryView)control(9,Number(params.get('ant')??2)>>>0);
      else if(wildCamera>=0||groveView>=0){
        const patch=groveView>=0?7:wildCamera+5;
        if(trailKnown(data,side,patch-1)){
          visit(groveView>=0?groveView:plantCamera(patch));
          if(params.has('slow'))changeSpeed(0.25);
        }
        else {
          // An early link follows this colony’s real scout where possible.
          let scout=0;
          for(let k=TRIPS;k<data.length;k+=6)
            if(data[k]===side&&data[k+2]===patch&&data[k+3])scout=data[k+1];
          if(scout)control(9,scout);else map.toggle(true);
        }
      }
      else if(glade)visit(6);
      else if(rootView)visit(7);
      else if(rider)control(15);
      else if(params.get('view')==='carrier')control(6);
      else if(params.get('view')==='harvest')control(12);
      else if(params.get('view')==='fern')visit(5);
      else if(bed>=0)control(13,bed);
      else if(params.has('view')&&/^[0-4]$/.test(params.get('view')))visit(+params.get('view'));
    }
    if(challenge&&data[WINNER]&&!frame?.[WINNER]){
      map.close();
      book.finish(data[WINNER]);
      // Let the winning flight play at normal speed even after fast-forward.
      changeSpeed(1);elapsed=0;
      changeSide(data[WINNER]===2?1:0);visit(0);
    }
    const scrapOnLoad=!frame && sanitation && scrapView && !params.has('tour');
    const traceOnLoad=!frame && cultivation && cuttingView && !params.has('tour');
    const inspectOnLoad=!frame && wilds && broodView && !params.has('tour');
    const journalOnLoad=fieldJournal&&!frame&&params.has('journal');
    frame=data;pending=false;dirty=true;
    if(journalOnLoad){
      if(params.get('journal')==='diggers'){
        setPaused(true);
        control(13,3);
      }else if(params.get('journal')==='food'){
        setPaused(true);
        const next=foodData(frame,side).next;
        if(next?.kind==='trip')control(9,next.id);
        else control(13,next?1:2);
      }
      toggleJournal();
    }
    else refreshJournal();
    // An already requested tick can arrive just after opening the slot.
    saves.sync();
    if(scrapOnLoad)traceScrap(Number(params.get('scrap')));
    if(traceOnLoad)traceCutting(Number(params.get('cutting')));
    if(inspectOnLoad){
      const slot=Number(params.get('bed')??(nurseView?11:0))-1;
      if(Number.isInteger(slot) && slot>=0 && slot<frame[digAt(side)])inspectBed(slot,nurseView);
      else nextYoung(1,nurseView);
    }
  };
  worker.postMessage({wasm:wasm.buffer,version:api.version(),seed,start,fork,frontier,range,interior,wilds,visits,cultivation,sanitation,canopy,wasteBay,noDig,lush,freePlay,search,rival,race:!!challenge},[wasm.buffer]);
  const passage=$('passage');
  let shade=0,focusBed='',gardenVisible=false,ride=0;
  function room(value,bed=-1){
    gardenVisible=value && (bed===0 || bed===2);
    focusBed=value && (bed>=2 || (bed===1 && frontier)) ? beds[bed] : '';
    if(value!==inside){
      inside=value;
      $('beds').hidden=!inside;
      $('nest').setAttribute('aria-pressed',String(inside));
      $('nest').querySelector('span').textContent=inside?'Surface':'Nest';
      $('nest').title=inside?'Return to the surface (N)':'Inside the nest (N)';
      canvas.setAttribute('aria-label',inside?'Underground nest. Choose a chamber in the nest camera controls.':
        'Live leafcutter ants crossing a fallen twig. Use the follow button to track a carrier.');
    }
    if(inside)for(const b of $('beds').children)b.setAttribute('aria-pressed',String(+b.dataset.bed===bed));
  }
  // Look at the simulated inventory without issuing an order or changing
  // the camera. A report in Trails can be older than this direct observation.
  const card=$('stockCard');
  let inspected=0;
  // A carrier can be waiting even with an empty store. A reserved
  // unloading position counts as busy, never as a deposited cutting.
  function waitReason(){
    return frame[reportAt(side)+2]>=frame[storeAt(side)]?'Store full':'Waiting for a free bay';
  }
  function transferLabel(ant) {
    if(!frame[INTERIOR])return 'Delivery replay';
    const p=portAt(side);
    for(let i=0;i<frame[p];i++){
      const row=p+4+7*i;
      if(frame[row]===ant)return ['Descending',waitReason(),frame[row+6]>=20?'Upper bay':'Unloading','Returning to work'][frame[row+4]];
    }
    return '';
  }
  // Track a bed through emergence and reuse. A reassignment can happen
  // on the very same tick as the previous adult leaves.
  const firstBed=PATCHES+3;
  let followVisit=false;
  function inspectBed(slot,follow=false){
    followVisit=follow && !!frame[VISITS];
    if(followVisit)control(16,slot);
    else control(13,slot+7);
    inventory(firstBed+slot);
  }
  function nextYoung(step,follow=inspected>=firstBed && followVisit){
    const capacity=frame[digAt(side)],base=broodAt(side);
    const start=inspected>=firstBed?inspected-firstBed:-1;
    for(let j=1;j<=capacity;j++){
      const slot=(start+step*j+capacity)%capacity;
      if(frame[base+slot]){inspectBed(slot,follow);return}
    }
  }
  function broodCard(slot,bank){
    const base=broodAt(side),record=frame[base+slot],care=record&255;
    const caste=['','Worker','Soldier','Winged'][record>>>8];
    const stage=care<18?'egg':care<54?'larva':'pupa';
    set('stockKind',bank+' · '+(slot<10?'Nursery':'New nursery')+' · Bed '+(slot+1));
    set('stockNow',record?caste+' '+stage:'Empty bed');
    set('stockDetail',record?care+' / 78 seconds of care':'Available for the next egg');
    const remaining=care<18?18-care:care<54?54-care:78-care;
    const event=care<18?'hatching':care<54?'pupation':'emergence';
    set('stockFlow',record?remaining+' s of care until '+event:'');
    if(frame[VISITS]){
      const at=visitAt(side,slot),id=frame[at],phase=frame[at+1];
      const seconds=(slot<10?2:5)-(frame[1]-frame[at+2]);
      const activity=phase===1?'Arrives in '+seconds+' s':phase===2?'Tending':
        phase===3?'Returning · '+seconds+' s':'Waiting for food';
      set('stockTotal',id?'Nurse #'+id+' · '+activity:record?'Awaiting a nurse':'No nurse assigned');
      set('watchNurse',followVisit?'Watch bed':'Follow nurse');
      $('watchNurse').setAttribute('aria-pressed',String(followVisit));
    }else{
      const nurses=frame.subarray(base+13,base+BROOD_STRIDE).filter(Boolean);
      set('stockTotal',nurses.length?'Nursing team · '+Array.from(nurses,id=>'#'+id).join(' '):'No nurses on duty');
    }
    $('priorYoung').disabled=$('nextYoung').disabled=frame[3+side*10+9] <= Number(!!record);
  }
  // Keep only the selected deposit number. The worker and all timings
  // come from the same snapshot as the cutting in the renderer.
  let traced=0;
  function gardenJob(cutting,bed=-1){
    const at=storageAt(side)+36;
    let latest=null;
    for(let i=0;i<frame[at];i++){
      const pos=at+1+5*i;
      const row=frame.subarray(pos,pos+5);
      if(cutting && row[1]===cutting)return row;
      if(!cutting && (bed<0||bed===row[3]) && frame[1]-row[4]<5+2*row[3] &&
         (!latest||latest[4]<row[4]))latest=row;
    }
    return latest;
  }
  function traceCutting(requested=0){
    if(!frame?.[CULTIVATION])return;
    const deposited=frame[8+side*10],stored=frame[reportAt(side)+2];
    const oldest=deposited-stored+1;
    const valid=Number.isInteger(requested)&&requested>0&&requested<=deposited+1&&
      (requested>=oldest||gardenJob(requested));
    const id=valid?requested:stored?oldest:gardenJob(0)?.[1]??oldest;
    book.open(false);
    control(17,id);
    traced=id;
    inventory(PATCHES+1);
  }
  function cuttingCard(bank,n){
    const job=gardenJob(traced);
    const age=job?frame[1]-job[4]:0, press=job?4+2*job[3]:0;
    const done=job?age>press:traced<=frame[n+5]-frame[reportAt(side)+2];
    const destination=job?.[3]?'Annex':'Main garden';
    const state=done?'Processed':!job?traced>frame[n+5]?'Awaiting delivery':'In the store':
      age===0?'Picking up':age===press?'Pressing into comb':'Carrying to '+(job[3]?'annex':'garden');
    set('stockKind',bank+' · Cutting #'+traced);
    set('stockNow',state);
    set('stockDetail',job?'Worker #'+job[0]+' · '+destination:
      done?'Worker back at the store':'Waiting for pickup');
    set('stockFlow',job?(done?'Returning empty · '+(press*2-age)+' s':
      (job[2]<20?'From floor':'From upper bay')+' · '+(press+1-age)+' s until processed'):
      frame[reportAt(side)+2]+' in store');
    const total=frame[PROCESSED+side],annex=frame[secondAt(side)+4];
    set('stockTotal',frame[n+5]+' delivered · '+total+' processed in all'+
      (job?.[3]?' · '+annex+' in annex':''));
    set('watchCutting',done?'Follow next cutting':'Back to store');
    $('watchCutting').dataset.next=String(done);
  }
  // Negative card IDs are reserved for the heap. Every record here refers
  // to a scrap number, never to a physical position that may be reused.
  const heapCard=-1;
  let scrap=0;
  function traceScrap(requested=0){
    if(!frame?.[SANITATION])return;
    const at=wasteAt(side),last=frame[at],head=frame[at+5],carried=frame[at+9];
    const accepted=Number.isInteger(requested) && requested>0 &&
      (requested===carried || (!head && requested===last+1) || frame.subarray(at+5,at+8).includes(requested));
    const stored=frame[WASTE_BAY] && requested>0 && frame.subarray(at+11,at+SANITATION_STRIDE).includes(requested);
    const id=accepted||stored?requested:carried && frame[1]-frame[at+10]<8?carried:head||last+1;
    book.open(false);
    control(18,id);
    scrap=id;
    inventory(heapCard);
  }
  // One cell per physical place, fixed across composting and slot reuse.
  const placesOnHeap=Array.from({length:12},()=>{
    const cell=document.createElement('button');
    cell.onclick=()=>traceScrap(+cell.dataset.scrap);
    return $('baySlots').appendChild(cell);
  });
  let lastBayFrame,lastBaySide,lastScrap;
  function showBay(at){
    if(frame===lastBayFrame&&side===lastBaySide&&scrap===lastScrap)return;
    lastBayFrame=frame;lastBaySide=side;lastScrap=scrap;
    const start=bayAt(side);
    const [work,crew,capacity,pressure,d1,d2,reserved]=frame.subarray(start,start+7);
    const open=capacity===12, allowed=frame[digAt(side)+3];
    const slots=frame.subarray(start+7,start+BAY_STRIDE);
    let extra=0,stored=0,arriving=0;
    for(const [index,cell] of placesOnHeap.entries()){
      const slot=index+1,i=slots.indexOf(slot);
      const id=i<0?0:frame[at+11+i];
      const sealed=slot>capacity;
      const held=slot===reserved&&!id;
      if(id){stored++;if(slot>8)extra++}
      if(held)arriving=frame[at+9];
      cell.className=sealed?'sealed':held?'reserved':id===scrap&&id?'tracked':id?'filled':'';
      cell.disabled=!id&&!held;
      cell.dataset.scrap=String(id||(held?arriving:0));
      cell.title=(slot>8?'Bay '+(slot-8):'Heap '+slot)+' · '+
        (sealed?'Sealed':held?'Reserved for #'+arriving:id?'Scrap #'+id:'Free');
      cell.setAttribute('aria-label',cell.title);
    }
    $('baySlots').setAttribute('aria-label',stored+' of '+capacity+' places filled'+
      (open?', '+extra+' in the new bay':', four places sealed')+(arriving?', one reserved for scrap '+arriving:''));
    const label=open?'New bay · '+extra+' of 4 filled'+(arriving&&reserved>8?' · #'+arriving+' inbound':''):
      !allowed?'Digging paused':crew?crew+' digging':work||pressure===2?'Waiting for diggers':
      pressure?'Heap under pressure':'Four places sealed';
    set('bayState',label+(!open&&(work||pressure===2)?' · '+work+'/240':''));
    $('bayState').title=crew?'Digging this second · '+[d1,d2].filter(Boolean).map(id=>'#'+id).join(', '):'';
    $('bayWork').hidden=open||(!work&&pressure<2);
    $('bayWork').value=work;
    $('bayDig').hidden=open;
    set('bayDig',allowed?'Pause digging':'Resume digging');
  }
  function wasteCard(bank){
    const at=wasteAt(side);
    const [generated,delivered,composted,crumbled,next,a,b,c,worker,id,since]=frame.subarray(at,at+11);
    const count=delivered-composted, waiting=c?3:b?2:a?1:0;
    const age=frame[1]-since, active=scrap && id===scrap;
    const queued=scrap && (a===scrap||b===scrap||c===scrap);
    const future=scrap>generated;
    const done=active?age>=8:!!scrap&&!queued&&!future;
    const bay=bayAt(side),capacity=frame[bay+2]||8;
    const index=scrap&&frame[WASTE_BAY]?frame.subarray(at+11,at+11+count).indexOf(scrap):-1;
    const slot=active?frame[bay+6]:index>=0?frame[bay+7+index]:0;
    const atBay=slot>8;
    const heap=count+' / '+capacity+' on heap';
    if(frame[WASTE_BAY])showBay(at);
    const compost=next?'Compost in '+(next-frame[1])+' s':'1 scrap per 24 cuttings';
    const working=frame[WASTE_BAY]&&frame[bay]>0&&capacity===8;
    const state=working?(frame[digAt(side)+3]?'Digging a waste bay':'Bay on hold'):
      count===capacity?'Heap full':worker&&age===0?'Picking up':worker&&age<8?'On the way':waiting?'Awaiting pickup':'Waste chamber';
    const step=done?(atBay?'Deposited in bay':'Deposited'):future?'Awaiting residue':!active?count===capacity?'Heap full':'At the garden':
      age===0?'Picking up':age<3?'Leaving garden':age===7?'Lowering scrap':atBay?'Carrying to bay':'Carrying to heap';
    set('stockKind',bank+' · '+(scrap?'Scrap #'+scrap:'Spent material'));
    set('stockNow',scrap?step:state);
    set('stockDetail',scrap?active?'Worker #'+worker+' · '+(done?'Returning empty':age<3?'Garden':'Waste chamber'):
      done?'Worker back at the garden':future?(24-frame[PROCESSED+side]%24)+' more cuttings to process':
      count===capacity?'Waiting for space':'Waiting for a worker':
      heap+' · '+waiting+' / 3 at garden');
    set('stockFlow',scrap?heap+' · '+(active?(done?16-age:8-age)+' s '+(done?'to return':'to deposit'):compost):
      (worker?'Worker #'+worker+(age>=8?' returning':age?' carrying':' at garden')+' · ':'')+compost);
    // The deposit order gives an exact deadline while the heap stays
    // occupied. A later scrap can reuse the same place after composting.
    if(done && !active && frame[WASTE_BAY]){
      set('stockNow',index<0?'Composted':atBay?'Stored in bay':'Stored on heap');
      set('stockDetail',index<0?'This scrap has left the heap':
        (atBay?'Bay place '+(slot-8):'Heap place '+slot)+' · Composts in '+(next-frame[1]+43*index)+' s');
      set('stockFlow',heap);
    }
    set('stockTotal',delivered+' deposited · '+composted+' composted'+(crumbled?' · '+crumbled+' crumbled':''));
    set('watchScrap',done?'Follow next scrap':scrap?'Back to heap':'Follow a scrap');
    $('watchScrap').dataset.next=String(done);
  }
  $('watchScrap').onclick=()=>{
    if(scrap && $('watchScrap').dataset.next!=='true')control(13,5);
    else traceScrap();
  };
  function inventory(id){
    inspected=id;
    card.hidden=!id;
    if(!frame||!id)return;
    const flow=$('stockFlow');
    flow.hidden=id!==heapCard && (id<=PATCHES || !frame[INTERIOR]);
    const n=3+side*10, bank=side?'East':'West';
    $('watchCutting').hidden=!frame[CULTIVATION]||id<=PATCHES||id>=firstBed;
    $('bedNav').hidden=id<firstBed;
    $('watchNurse').hidden=id<firstBed||!frame[VISITS];
    $('watchScrap').hidden=id!==heapCard;
    $('bayPanel').hidden=id!==heapCard||!frame[WASTE_BAY];
    if(id===heapCard)return wasteCard(bank);
    if(traced)return cuttingCard(bank,n);
    if(frame[CULTIVATION])set('watchCutting','Follow a cutting');
    if(id>=firstBed)return broodCard(id-firstBed,bank);
    if(id<=PATCHES){
      const at=STOCK+STOCK_STRIDE*(id-1);
      const free=frame[at],attached=frame[at+1],capacity=frame[at+2];
      const finite=finitePlant(frame,id);
      set('stockKind',paths[id]+' · Both colonies');
      if(id===7){
        flow.hidden=false;
        const leg=frame[SITES+2*SITE_STRIDE+1] < frame[SITES+SITE_STRIDE+1]?'Western':'Eastern';
        set('stockFlow',leg+' path from Inga · '+frame[reportAt(side)+6+5*(id-1)+4]+' s round trip');
      }
      set('stockNow',attached===0&&finite?'Stripped bare':attached+(attached===1?' piece':' pieces')+' on the plant');
      set('stockDetail',free+' available · '+(attached-free)+' reserved');
      set('stockTotal',finite?(capacity-attached)+' of '+capacity+' cut · No regrowth':
        frame[WILDS]?'Renewable · Up to '+capacity+' available':frame[RANGE]?'Regrowth · 41 pieces per minute':'New growth · Up to '+capacity+' available');
    }else{
      const stored=frame[reportAt(side)+2],slots=frame[storeAt(side)];
      const raw=stored+' / '+slots+' raw cuttings';
      const food=foodAmount(frame[n+4])+' fungus food';
      set('stockKind',bank+' · '+(id===PATCHES+1?'Leaf store':'Fungus garden'));
      set('stockNow',id===PATCHES+1?raw:food);
      const entry=portAt(side),incoming=frame[entry+3];
      if(frame[INTERIOR]){
        const stages=[0,0,0,0];
        for(let i=0;i<frame[entry];i++)stages[frame[entry+8+i*7]]++;
        const pressure=stages[1]?'\n'+waitReason():'';
        set('stockFlow',stages[0]+' descending · '+stages[1]+' waiting · '+stages[2]+' unloading'+pressure);
      }
      set('stockDetail',(id===PATCHES+1?food:raw)+(frame[INTERIOR]?' · '+incoming+' in transit':' in reserve'));
      const lifted=frame[n+5]-frame[PROCESSED+side]-stored;
      set('stockTotal',frame[n+5]+' delivered · '+frame[PROCESSED+side]+' processed in all'+
        (frame[CULTIVATION]?' · '+lifted+' en route to beds':''));
    }
  }
  function closeCard(){
    if(scrap)control(13,5);
    else if(traced)control(13,1);
    else if(inspected>=firstBed)control(13,3);
    else inventory(0);
  }
  $('inspectYoung').onclick=()=>nextYoung(1);
  $('priorYoung').onclick=()=>nextYoung(-1);
  $('nextYoung').onclick=()=>nextYoung(1);
  $('watchCutting').onclick=()=>{
    if(traced && $('watchCutting').dataset.next!=='true')control(13,1);
    else traceCutting();
  };
  $('traceStore').onclick=()=>traceCutting(focusBed==='annex'?gardenJob(0,1)?.[1]:0);
  $('watchNurse').onclick=()=>inspectBed(inspected-firstBed,!followVisit);
  $('stockClose').onclick=closeCard;
  let atFork=false,twigLens=0,nearby=0;
  function fieldViews(site){
    const creek=id=>id===11||id===14||id===16;
    twigLens=creek(site)?site:0;
    const group=$('fieldViews');
    group.hidden=twigLens?!wasteBay:!canopy||![10,12,13,15,17].includes(site);
    if(group.hidden)return;
    if(twigLens||site===15||site===17)$('quarter').hidden=false;
    for(const b of group.children){
      const lens=+b.dataset.lens;
      b.hidden=creek(lens)!==!!twigLens;
      b.setAttribute('aria-pressed',String(lens===site));
    }
  }
  const control=(action,x=0,y=0)=>{
    if(action>3&&action!==7)journal.open(false);
    dirty=true;ride=0;
    const switchHeap=action===7 && inspected===heapCard;
    if(traced && action===7)room(true,1);
    if(switchHeap)room(true,5);
    scrap=0;
    traced=0;
    if(inspected && !(action===7&&inspected>PATCHES&&inspected<firstBed))inventory(0);
    if(action===7 && (atFork||twigLens)){
      api.control(7,x,0);
      action=11;x=twigLens||7;
    }
    if(![1,2,4].includes(action))atFork=action===11 && x===7;
    fieldViews(action===11?x:0);
    nearby=0;
    if(action===11&&(atFork||!$('fieldViews').hidden))map.close();
    api.control(action,x,y);
    if(action===18)room(true,5);
    else if(action===17)room(true,1);
    else if(action===16)room(true,3);
    else if(action===13)room(true,x>=7?3:x);
    else if(inside && ![1,2,3,4,7,10].includes(action))room(false);
    // A tour starting in the central chamber heads for the garden. Clear
    // the old excavation selection even if the player stops mid-pan.
    else if(inside && action===10 && x && focusBed!=='queen' && focusBed!=='waste' && focusBed!=='annex')room(true);
    if(sanitation && ((action===13 && x===5)||switchHeap))inventory(heapCard);
    const location=atFork?'Root crossing':focusBed==='annex'?'Second garden':focusBed==='cuttings'?'Leaf store':focusBed==='garden'?'Fungus garden':focusBed==='nursery'?'Nursery':focusBed?focusBed+' chamber':inside?'Inside the nest':action===11?sites[x]:action===10&&x?'Camera tour':action===6||action===9?'On the trail':action===12?'Harvest':
      action===0||action===7||action===8?'Creek crossing':'Forest floor';
    set('place','BELIZE  /  '+location.toUpperCase());
  };
  const visit=id=>control(11,id);
  for(const b of $('fieldViews').children)b.onclick=()=>visit(+b.dataset.lens);
  const changeSide=value=>{
    side=value;control(7,side);
    if(frame){book.update(frame,side);refreshJournal()}
  };
  const switchSide=()=>changeSide(1-side);
  function forage(patch,seconds){
    worker.postMessage({order:[side,patch,seconds]});
    if(planning)setPaused(false);
  }
  const book=trailBook({race,visit,switchSide,order:forage});
  const journal=colonyJournal({enabled:fieldJournal,jump:jumpFromJournal,switchSide,
    initial:params.get('journal'),toggleDig,prioritize:chooseDigOrder,
    order:patch=>{
      const food=foodData(frame,side);
      if(patch?food.option===patch:food.preference)forage(patch,patch?60:0);
    }});
  function refreshJournal(){
    if(!fieldJournal)return;
    journal.scouting(frame,side);
    const model=$('journal').hidden?null:journalData(frame,side);
    journal.alert(model?.food??foodData(frame,side));
    if(model)journal.update(model);
  }
  function toggleJournal(){
    if(!frame||!fieldJournal)return;
    if(!$('journal').hidden)return journal.open(false);
    book.open(false);
    journal.open(true);
    refreshJournal();
  }
  function jumpFromJournal(entry,patch){
    // Resolve against the live bank, including at 8x when the worker on
    // a previous packet may already be unloading underground.
    const model=journalData(frame,side);
    let target;
    if(entry==='trail'&&model.food.routes.some(route=>route.id===patch))target={kind:'plant',id:patch};
    else if(entry==='food')target=foodTarget(model.food.next);
    else if(entry==='shelf')target=model.digging.shelf;
    else if(typeof entry==='number')target=model.digging.sites[entry]?.target;
    else target=model.rows.find(row=>row.id===entry)?.target;
    if(!target)return;
    journal.open(false);
    map.close();
    const {kind,id}=target;
    if(kind==='worker')control(9,id,entry==='search'?1:0);
    if(kind==='plant')visit(plantCamera(id));
    if(kind==='room')control(13,id);
    if(kind==='cutting')traceCutting(id);
  }
  $('journalToggle').onclick=toggleJournal;
  for(const id of ['trails','directive'])$(id).addEventListener('click',()=>journal.open(false));
  addEventListener('resize',()=>{dirty=true});
  const set=(id,text)=>{if($(id).textContent!==text)$(id).textContent=text};
  const forkPanel=rootCrossing({
    switchSide,track:id=>control(9,id),
    order:closed=>worker.postMessage({soil:[side,closed]}),
  });
  const excavation=$('earthworks'), digToggle=$('digToggle');
  $('places').onclick=switchSide;
  function toggleDig(){
    if(frame&&frontier)worker.postMessage({dig:[side,frame[digAt(side)+3]?0:1]});
  }
  $('bayDig').onclick=digToggle.onclick=toggleDig;
  // Journal choices always name a project. The annex room also offers
  // Automatic, which restores the stored nursery/store order unchanged.
  function chooseDigOrder(choice){
    if(!frame||!frontier)return;
    if(choice===2||choice===null)worker.postMessage({garden:[side,+(choice===2)]});
    else worker.postMessage({store:[side,choice],garden:[side,0]});
  }
  const priority=[$('nurseryFirst'),$('storeFirst'),$('gardenFirst')];
  priority.forEach((button,choice)=>{
    button.onclick=()=>chooseDigOrder(focusBed==='annex'&&choice===0?null:choice);
  });
  // Match ant_protocol. Always display completed worker-seconds, even
  // when the player changes priority while the simulation is paused.
  function showSecondBed(at,queue,allowed){
    const work=frame[at],crew=frame[at+1],early=!!frame[at+2],needed=!!frame[at+3];
    const open=work===gardenWork,gardeners=frame[at+5];
    const processed=frame[PROCESSED+side];
    const phase=open?'Two gardens':Math.floor(100*work/gardenWork)+'% dug';
    set('places',(side?'East':'West')+' · '+phase+' ⇄');
    const activity=gardeners?gardeners+' gardening':queue?'Waiting for crew':'Queue clear';
    const maturing=!frame[CULTIVATION]&&!early&&processed<2500;
    const state=open?activity:!allowed?'Digging paused':crew?crew+' digging':
      needed?'Waiting for crew':maturing?'Growing garden':'Awaiting backlog';
    const next=open?frame[at+4]+' processed here':needed?work+' / 240 s of work':
      maturing?processed+' / 2,500 fed':queue+' queued';
    set('digState',state);
    set('digNext',next);
    $('digMeter').max=gardenWork;
    $('digMeter').value=work;
    $('digMeter').setAttribute('aria-label','Worker-seconds digging the second garden');
    const othersDone=frame[digAt(side)]>=places && frame[storeAt(side)+2]===storeWork;
    $('priority').hidden=open||(othersDone&&needed);
    priority[0].hidden=false;priority[1].hidden=true;priority[2].hidden=false;
    priority[0].setAttribute('aria-pressed',String(!early));
    priority[2].setAttribute('aria-pressed',String(early));
    set('digLabel','Build order');
    set('nurseryFirst','Automatic');
    set('gardenFirst',needed||frame[CULTIVATION]?'Annex first':'Dig early');
    digToggle.hidden=open;
  }
  let priorDig,priorSide,priorBed;
  function showExcavation(brood,queue){
    const store=focusBed==='cuttings';
    const second=secondAt(side),annex=focusBed==='annex';
    if(frontier&&inside)set('gardenStage',frame[second]===gardenWork?'Open':
      frame[second]?Math.floor(100*frame[second]/gardenWork)+'%':'Sealed');
    const visible=frontier && (store || focusBed==='nursery' || annex) && !touring;
    if(excavation.hidden===visible){
      excavation.hidden=!visible;
      document.body.classList.toggle('digView',visible);
    }
    if(!visible || (frame===priorDig && side===priorSide && focusBed===priorBed))return;
    priorDig=frame;priorSide=side;priorBed=focusBed;
    const trace=$('traceStore');
    trace.hidden=!frame[CULTIVATION] || !(store || (annex && gardenJob(0,1)));
    if(!trace.hidden)set('traceStore',annex?'Follow an annex cutting ›':'Follow a cutting ›');
    const detail=$('inspectYoung');
    detail.hidden=focusBed!=='nursery'||!frame[WILDS]||!brood;
    if(!detail.hidden){
      const stages=[0,0,0],base=broodAt(side);
      for(let i=0;i<13;i++){
        const record=frame[base+i],care=record&255;
        if(record)stages[care<18?0:care<54?1:2]++;
      }
      const [e,l,p]=stages;
      set('ageGroups',e+(e===1?' egg':' eggs')+' · '+l+(l===1?' larva':' larvae')+' · '+p+(p===1?' pupa':' pupae'));
    }
    const beds=digAt(side),leaves=storeAt(side),at=store?leaves:beds;
    const allowed=frame[beds+3];
    set('digToggle',allowed?'Pause digging':'Resume digging');
    if(annex)return showSecondBed(second,queue,allowed);
    const capacity=frame[at],crew=frame[at+1],work=frame[at+2];
    const fullBeds=frame[beds]>=places,fullStore=frame[leaves+2]===storeWork;
    const wing=wingAt(side);
    if(!store&&frame[WILDS]&&fullBeds&&(fullStore||frame[wing])){
      const spent=frame[wing],crew=frame[wing+1],mask=frame[wing+2];
      const filled=(mask&1)+((mask>>1)&1)+((mask>>2)&1);
      const open=spent===270,active=spent>0;
      set('places',(side?'East':'West')+' · '+brood+'/'+capacity+' brood ⇄');
      set('digState',open?'New nursery':!allowed?'Digging paused':crew?crew+' digging':
        active?'Waiting for crew':brood===places?'Nursery full':'Room to spare');
      set('digNext',open?filled+' / 3 new beds in use':active?spent+' / 270 s of work':'Next room · 3 beds');
      $('digMeter').max=270;
      $('digMeter').value=spent;
      $('digMeter').setAttribute('aria-label','Worker-seconds digging the new nursery');
      $('priority').hidden=true;
      digToggle.hidden=open;
      return;
    }
    const complete=store?fullStore:fullBeds,done=fullBeds&&fullStore;
    const other=store?beds:leaves;
    // When only one project remains, show its progress from both rooms.
    const buildingStore=complete&&!done?!store:store;
    const cost=buildingStore?storeWork:perPlace;
    const progress=done?cost:frame[(buildingStore?leaves:beds)+2]%cost;
    const percent=Math.floor(100*progress/cost)+'%';
    set('places',(side?'East':'West')+' · '+(store?queue:brood)+'/'+capacity+(store?' queued':' brood')+' ⇄');
    set('digState',complete?(store?'Store expanded':'Nursery expanded'):!allowed?'Digging paused':
      crew?crew+' digging':frame[second+1]?'Digging annex':frame[other+1]?(store?'Digging nursery':'Digging store'):
      !store&&brood+1<capacity?'Room to spare':'Waiting for crew');
    set('digNext',done?work+' worker-seconds':complete?(buildingStore?'Leaf store ':'Next place ')+percent:
      percent+(buildingStore?' to 36 leaves':' to next place'));
    $('digMeter').max=cost;
    $('digMeter').value=progress;
    $('digMeter').setAttribute('aria-label',buildingStore?'Work toward the leaf store':'Work toward the next brood place');
    $('priority').hidden=fullBeds||fullStore;
    const built=frame[second]===gardenWork;
    priority[1].hidden=false;
    priority[2].hidden=built;
    set('digLabel','Dig first');
    set('nurseryFirst','Nursery');
    set('gardenFirst','Annex');
    const order=frame[second+2]&&!built?2:frame[leaves+3];
    priority.forEach((button,choice)=>button.setAttribute('aria-pressed',String(choice===order)));
    digToggle.hidden=done&&(!frame[WILDS]||frame[wing]===270);
  }
  function update(status,counts) {
    const sec=frame[1],n=3+side*10;
    selected=status[0];
    // Tours change scenes without a control event. Keep the HUD and
    // manual takeover in sync with the frame that Rust actually submitted.
    if(inside!==!!(status[6]&2)){
      room(!!(status[6]&2));
      // Keep the live store count open across a tracked carrier's descent.
      if(!selected || inspected!==PATCHES+1)inventory(0);
      set('place',inside?'BELIZE  /  INSIDE THE NEST':'BELIZE  /  CAMERA TOUR');
    }
    if(shade!==status[7] || shade){
      passage.classList.toggle('tunnel',!!(selected||traced||scrap) && !!status[7]);
      shade=status[7];
      passage.style.opacity=String(shade/1000);
    }
    if(touring!==!!(status[6]&1)){
      touring=!!(status[6]&1);
      $('tour').setAttribute('aria-pressed',String(touring));
    }
    set('clock',clockTime(sec));
    set('colony',side?'East colony':'West colony');
    set('adults',frame[n]+' adults');
    if(traced){
      const job=gardenJob(traced),age=job?sec-job[4]:0;
      const chamber=job?.[3]?(age>=3 && age<10?6:1):(job && age>=2 && age<7?2:1);
      if(focusBed!==beds[chamber]){
        room(true,chamber);
        set('place','BELIZE  /  '+(chamber===6?'SECOND GARDEN':chamber===2?'FUNGUS GARDEN':'LEAF STORE'));
      }
    }
    if(scrap){
      const at=wasteAt(side),age=sec-frame[at+10];
      const inGarden=frame[at+9]===scrap?(age<3 || age>=13):
        (scrap>frame[at] || frame.subarray(at+5,at+8).includes(scrap));
      const chamber=inGarden?2:5;
      if(focusBed!==beds[chamber]){
        room(true,chamber);
        set('place','BELIZE  /  '+(inGarden?'FUNGUS GARDEN':'WASTE CHAMBER'));
      }
    }
    if(inspected)inventory(inspected);
    if(selected)atFork=false;
    forkPanel(frame,side,atFork);
    showExcavation(frame[n+9],frame[reportAt(side)+2]);
    if(inside){
      if(sanitation){
        const at=wasteAt(side);
        set('heapCount',(frame[at+1]-frame[at+2])+'/'+(frame[bayAt(side)+2]||8));
      }
      set('arrivals',frame[reportAt(side)+2]+'/'+frame[storeAt(side)]);
      set('reserve',foodAmount(frame[n+4])+' food');
      set('young',frame[n+9]+(frontier?'/'+frame[digAt(side)]:'')+' brood');
      set('loads',Math.max(0,frame[n+1]-frame[n+2]-frame[n+3])+' indoors');
      set('route',frame[INTERIOR]?frame[portAt(side)+3]+' in transit':frame[reportAt(side)+2]+' queued');
    }else{
      set('loads',status[5]+' loaded');
      set('route',paths[frame[n+7]]);
    }
    const nextRide=status[6]&12;
    if(nextRide!==ride){
      ride=nextRide;
      if(!inside)set('place',ride?'BELIZE  /  HITCHHIKER':'BELIZE  /  ON THE TRAIL');
    }
    const growing=!traced && !scrap && gardenVisible && frame[PROCESSED+side]<200;
    const crossingShot=twigLens&&!inside&&!selected&&frame[WASTE_BAY];
    const inner=crossingShot?status[1]:0,outer=crossingShot?status[2]:0;
    nearby=outer||inner;
    $('focus').hidden=!selected&&!ride&&!growing&&!nearby;
    if(ride===4)set('focus','Waiting for a hitchhiker');
    else if(ride===8)set('focus','Worker #'+selected+' · Hitchhiker');
    else if(selected)set('focus',inside?'Worker #'+selected+' · '+transferLabel(selected):(status[3]?'Scout':'Worker')+' #'+selected+' · '+(trailKnown(frame,side,status[1]-1)?paths[status[1]]:'Exploring')+(status[2]?' · Carrying':'')+
      (status[6]&32?' · Outer bark':status[6]&16?' · Inner groove':''));
    else if(nearby&&twigLens===14)set('focus',[inner?'Outbound #'+inner:'',outer?'Loaded #'+outer:''].filter(Boolean).join(' · '));
    else if(nearby)set('focus',[inner?'Inner groove #'+inner:'',outer?'Outer bark #'+outer:''].filter(Boolean).join(' · '));
    else if(growing)set('focus','Young garden · '+frame[PROCESSED+side]+' processed');
    const label=ride===4?'Stop looking':selected?'Release worker':nearby?'Follow #'+nearby:'Follow a carrier';
    const follow=$('follow').querySelector('span');
    if(follow.textContent!==label)follow.textContent=label;
    $('follow').setAttribute('aria-label',label);
    book.update(frame,side);
    map.update(frame,side,inside,new Float32Array(api.memory.buffer,api.camera(),16)[11],selected);
    if(!$('debug').hidden)$('debug').textContent=backend+'   '+rate+' fps   '+canvas.width+' × '+canvas.height+
      '\nseed '+seed+'   second '+sec+'   '+(inside?'underground':status[4]+' on shared trails')+
      '\n'+(counts[3]+counts[4])+' drawn   '+counts[3]+' detailed   '+counts[4]+' low'+
      '\n'+frame[n+5]+' delivered   '+foodAmount(frame[n+4])+' food   '+frame[n+6]+' flights';
  }
  const guide=$('guide');
  const help=()=>{
    if(guide.open)return guide.close();
    const section=ride?'rider':atFork?'root':focusBed||'crossing';
    for(const name of ['crossing','root','rider','cuttings','garden','nursery','queen','waste','annex'])$(name+'Guide').hidden=name!==section;
    const resume=$('resumeExpedition');
    try{resume.hidden=!localStorage.getItem('leafcutters.expedition.v1')}
    catch{resume.hidden=true}
    guide.showModal();
  };
  $('help').onclick=help;$('close').onclick=help;
  const forest=forestAudio(),sound=$('sound');
  sound.onclick=async()=>{
    const enable=sound.getAttribute('aria-pressed')==='false';
    sound.disabled=true;
    try{
      if(enable)await forest.enable();
      else forest.disable();
      sound.setAttribute('aria-pressed',String(enable));
      dirty=true;
    }catch(error){
      console.warn('Forest sounds unavailable.',error);
      $('soundError').hidden=false;
      setTimeout(()=>$('soundError').hidden=true,3500);
    }finally{sound.disabled=false}
  };
  function setPaused(value){
    // A slow frame can accumulate another tick while an advance is in
    // flight. Freeze at the displayed fraction of the committed tick.
    // Both an immediate continuation and a reload must start there.
    if(value&&fieldJournal)elapsed=Math.min(elapsed,1-Number.EPSILON);
    $('journalStep').hidden=!value;
    $('foodStep').hidden=!!rival||!value;
    dirty=true;paused=value;$('pause').setAttribute('aria-label',paused?'Resume':'Pause');
    if(planning&&!paused){
      planning=false;
      $('startRace').hidden=true;
      set('objective','Use Trails to guide West. Raise 16 winged ants before East.');
    }
    $('symbol').setAttribute('d',paused?'M7 5L18 12L7 19Z':'M8 5V19M16 5V19');
  }
  $('pause').onclick=()=>setPaused(!paused);
  $('foodStep').onclick=$('journalStep').onclick=()=>{
    // The normal worker queue preserves the order of a decision, a step
    // and a save. Keep the paused fraction and the selected speed.
    if(!fieldJournal||!frame||!paused||request)return;
    worker.postMessage({seconds:1});
  };
  if(planning){
    setPaused(true);
    set('objective','Lead West to 16 winged ants before East. Give your first order to start the clock.');
    $('plan').onclick=()=>{if(side)changeSide(0);book.open(true)};
    $('auto').onclick=()=>setPaused(false);
  }
  function changeSpeed(multiplier){
    speed=multiplier;
    if(speed===0.25)$('quarter').hidden=false;
    document.querySelectorAll('.speed').forEach(b=>b.classList.toggle('active',Number(b.dataset.speed)===speed));
  }
  async function restore(record,phase){
    // Preflight the renderer before the worker can switch simulations.
    // This scene stays off screen unless the worker reproduces every
    // validated word. A new scene also resets flights, tracks and tours.
    const next=new WebAssembly.Instance(compiled).exports;
    loadRig(next);
    try{accept(next,Uint32Array.from(record.words))}
    catch{throw Error('This saved colony could not be displayed.')}
    const result=await askWorker({resume:record});
    api=next;frame=result.words;seed=result.seed;side=0;
    if(result.search)frame.search=result.search;
    pending=false;previous=0;elapsed=phase;
    setPaused(true);changeSpeed(1);newGameLinks();
    selected=traced=scrap=ride=nearby=0;
    followVisit=atFork=false;fieldViews(0);$('quarter').hidden=true;
    pointers.clear();inventory(0);room(false);book.reset();map.reset();
    refreshJournal();
    document.body.classList.remove('bare');
    set('place','BELIZE  /  CREEK CROSSING');
  }
  const saves=saveMenu({
    enabled:freePlay,paused:()=>paused,setPaused,
    current:()=>frame?{seed,seconds:frame[1]}:null,
    ...localSlot({version:api.version(),capture:()=>askWorker({save:true}),restore,phase:()=>elapsed}),
  });
  document.querySelectorAll('.speed').forEach(b=>b.onclick=()=>{
    changeSpeed(Number(b.dataset.speed));
    if(paused)$('pause').click();
  });
  $('mapToggle').onclick=()=>{
    inventory(0);
    const fromTrails=!$('routes').hidden;
    const fromJournal=!$('journal').hidden;
    journal.open(false);
    book.open(false);
    const returnToMap=!!(inside||selected||touring||ride);
    if(returnToMap)control(0);
    map.toggle(returnToMap||fromTrails||fromJournal);dirty=true;
  };
  $('rider').onclick=()=>{guide.close();book.open(false);control(15)};
  $('harvest').onclick=()=>{guide.close();book.open(false);control(12)};
  $('nest').onclick=()=>{book.open(false);control(inside?14:13)};
  for(const b of $('beds').children)b.onclick=()=>control(13,+b.dataset.bed);
  $('home').onclick=()=>control(0);
  $('overhead').onclick=()=>control(8);
  $('colony').onclick=switchSide;
  document.querySelector('.swap').onclick=switchSide;
  $('tour').onclick=()=>{book.open(false);control(10,touring?0:1)};
  $('follow').onclick=()=>nearby?control(9,nearby):control(selected||ride?5:6);
  $('hide').onclick=$('show').onclick=()=>{document.body.classList.toggle('bare');dirty=true};
  $('screen').onclick=()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen();
  addEventListener('keydown',e=>{
    if(guide.open||$('raceMenu').open||$('saveMenu').open||e.repeat||e.ctrlKey||e.metaKey||e.altKey)return;
    if(freePlay&&e.key.toLowerCase()==='s'){saves.open();return}
    if(fieldJournal&&e.key.toLowerCase()==='e'){toggleJournal();return}
    if(e.key==='Escape'&&!$('journal').hidden){journal.open(false);return}
    if(e.key==='Escape'&&!$('routes').hidden){book.open(false);return}
    if(e.key==='Escape'&&inspected){closeCard();return}
    if(inspected>=firstBed && ['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();nextYoung(e.key==='ArrowLeft'?-1:1);return
    }
    if(e.key.toLowerCase()==='i'){journal.open(false);book.open(false);if(traced||scrap)closeCard();else inventory(inspected?0:PATCHES+1);return}
    if(e.key.toLowerCase()==='x' && frontier){book.open(false);control(13,6);return}
    if(e.key.toLowerCase()==='z' && wasteBay){book.open(false);visit(14);return}
    if((e.key==='8'||e.key==='9')&&canopy&&frame&&trailKnown(frame,side,6)){
      book.open(false);visit(+e.key+4);return;
    }
    if(e.key.toLowerCase()==='p' && wasteBay){book.open(false);visit(11);return}
    if(e.key.toLowerCase()==='y' && frontier){book.open(false);visit(7);return}
    if(/^[4-7]$/.test(e.key) && frontier && frame && trailKnown(frame,side,+e.key-1)){
      book.open(false);visit(plantCamera(+e.key));return;
    }
    if(/^[0-3]$/.test(e.key)){book.open(false);visit(+e.key);return}
    const chamber={l:1,g:2,u:3,q:4,w:5}[e.key.toLowerCase()];
    if(chamber){book.open(false);control(13,chamber);return}
    const action={' ':'pause',home:'home',a:'follow',j:'rider',b:'mapToggle',k:'harvest',n:'nest',c:'colony',o:'overhead',h:'hide',f:'screen','?':'help',v:'tour',r:'races',t:'trails',m:'sound'}[e.key.toLowerCase()];
    if(action){e.preventDefault();$(action).click()}
    if(e.key==='Escape')control(5);
    if(e.key.toLowerCase()==='d'){dirty=true;$('debug').hidden=!$('debug').hidden}
  });
  const pointers=new Map();
  canvas.oncontextmenu=e=>e.preventDefault();
  canvas.onwheel=e=>{e.preventDefault();control(2,Math.exp(Math.max(-1,Math.min(1,e.deltaY*.0015))))};
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,d:0,orbit:e.button!==0||e.shiftKey});
    if(pointers.size>1)for(const p of pointers.values())p.d=20;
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
    if(p&&p.d<=4&&!p.orbit&&frame){
      journal.open(false);
      const x=e.clientX/innerWidth*2-1,y=1-e.clientY/innerHeight*2;
      const hit=api.stock_at(x,y);
      // Picker codes are stable across replays. The card list groups all
      // plants together, then both stores and finally the brood beds.
      if(traced||scrap)closeCard();
      else if(hit===22)inventory(7);
      else if(hit>=9)inspectBed(hit-9);
      else if(hit)inventory(hit<=4?hit:hit<=6?PATCHES+hit-4:hit-2);
      else if(inspected)closeCard();
      else control(4,x,y);
    }
    pointers.delete(e.pointerId);
  };
  canvas.onpointercancel=e=>pointers.delete(e.pointerId);
  document.addEventListener('visibilitychange',()=>previous=0);
  function paint(now){
    const dt=previous?Math.min(.75,(now-previous)/1000):0;previous=now;
    if(frame&&!document.hidden&&(!paused||dirty||selected)){
      dirty=false;
      if(!paused)elapsed+=dt*speed;
      if(!paused&&elapsed>=1&&!pending){
        const seconds=Math.min(60,Math.floor(elapsed));elapsed-=seconds;pending=true;
        worker.postMessage({seconds});
      }
      const scale=Math.min(devicePixelRatio,1.75,Math.sqrt(2250000/(innerWidth*innerHeight)));
      const w=Math.max(1,Math.round(innerWidth*scale)),h=Math.max(1,Math.round(innerHeight*scale));
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      const ptr=api.render(pending ? .999 : elapsed,dt,w/h);
      const counts=submit(ptr);
      frames++;
      if(now-stamp>=1000){rate=Math.round(frames*1000/(now-stamp));frames=0;stamp=now}
      update(new Uint32Array(api.memory.buffer,api.status(),8),counts);
      forest.update(frame,side,selected,new Float32Array(api.memory.buffer,api.camera(),16),paused);
      $('message').hidden=true;
    }
    requestAnimationFrame(paint);
  }
  requestAnimationFrame(paint);
}
addEventListener('error',e=>fail(e.message));
if(new URLSearchParams(location.search).get('deep')==='explore')deepJourneys();
else if(new URLSearchParams(location.search).has('deep'))deepView();
else boot().catch(fail);
