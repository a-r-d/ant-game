// A self-contained expedition. No writes to the crossing's saved colony.
async function deepView(){
  const params=new URLSearchParams(location.search);
  const mode=params.get('deep');
  const key='leafcutters.expedition.v1';
  const sprig=document.querySelector('.sprig').outerHTML;
  let session,enterEarly=false;
  if(mode==='resume'){
    document.body.className='deep';
    document.body.innerHTML=`<main class="expLoad glass" role="status">
      ${sprig}<small>Leafcutters · Expedition</small>
      <h1>Replaying your orders</h1><progress max="1"></progress>
      <span></span><a href="?deep">Return to the nest</a></main>`;
    const loading=document.querySelector('.expLoad');
    try{
      const archive=deepArchive();
      const raw=params.has('slot')?archive.read(archive.slot(params)):localStorage.getItem(key);
      if(!raw)throw Error('Missing save');
      session=await deepResumeAsync(raw,async (second,total)=>{
        loading.querySelector('progress').value=second/total;
        loading.querySelector('span').textContent=clockTime(second)+' / '+clockTime(total);
        await new Promise(resolve=>setTimeout(resolve,0));
      });
    }catch(error){
      loading.id='resumeError';
      loading.querySelector('h1').textContent='Cannot open expedition';
      loading.querySelector('progress').hidden=true;
      loading.querySelector('span').textContent='The save is missing, unavailable or incompatible. Nothing was overwritten.';
      return;
    }
  }else{
    const expedition=mode==='city'||mode==='timber'||mode==='east'||mode==='living'||mode==='ford'||mode==='paths'||mode==='balance'||mode==='shuttle'||mode==='district'||mode==='mature'||mode==='passage'||mode==='cistern'||mode==='catchment'||mode==='highway'?'rain':['queen','sustain','works','renewal'].includes(mode)?'range':['grove','trace','fork','emerge','range','rain'].includes(mode)?mode:'nest';
    const variant=mode==='city'?(params.has('drain')?'Drain':params.has('pantry')?'Pantry':params.has('minims')?'Minims':params.has('narrows')?'Narrows':params.has('shoots')?'Shoots':params.has('monsoon')?'Monsoon':'City'):mode==='timber'?'Timber':mode==='east'?'East':mode==='highway'?'Highway':mode==='catchment'?'Catchment':mode==='cistern'?'Cistern':mode==='passage'?'Passage':mode==='mature'?'Mature':mode==='district'?'District':mode==='shuttle'?'Shuttle':mode==='balance'?'Balance':mode==='paths'?'Paths':mode==='ford'?'Crossing':mode==='living'?'Living':mode==='renewal'||params.has('renewal')?'Renewal':mode==='works'||params.has('works')?'Works':mode==='sustain'||params.has('sustain')?'Sustain':mode==='queen'||params.has('queen')?'Queen':params.has('season')?'Season':params.has('wild')?'Wild':params.has('giant')?'XL':'';
    session=deepMemory({mode:deepRangeMode(expedition)?expedition+variant:expedition,
      seed:mode==='city'?2027:mode==='timber'?1:mode==='east'||mode==='trace'||mode==='emerge'?2027:Number(params.get('seed')??(mode==='ford'?1:2027))>>>0,
      manual:(mode==='grove'||deepRangeMode(mode))&&params.has('manual')});
  }
  const {world,trace,view}=session,{rooms,ants,stats}=world;
  const range=deepRangeMode(session.mode),ford=world.grove?.ford,grove=!!world.grove,guided=session.mode==='trace',emerge=session.mode==='emerge';
  const skies=['day','dusk','night','cycle'];
  let sky=grove&&skies.includes(params.get('sky'))?params.get('sky'):'day';
  const skyName=()=>({day:'Day',dusk:'Dusk',night:'Night',cycle:'20 min cycle'})[sky];
  const nest=grove?rooms.filter(r=>r.type!=='patch'&&!r.spur):rooms;
  const giant=world.giant,mapWidth=giant?6480:4400;
  const mapHeight=giant?5900:range?4660:grove?3700:2860,mapTop=range?2000:grove?1040:200;
  if(!view){
    if(world.shuttle)world.setShuttle(Number(params.get('crew')??96));
    if(world.balance)world.setBalance(Number(params.get('relief')??4));
    if(world.district)world.setDistrict(Number(params.get('dispatch')??2));
    if(world.mature)world.setTending(Number(params.get('tending')??2));
    if(world.expedition&&params.has('via'))world.expedition.mark(Number(params.get('via')));
    if(world.works&&params.has('project'))world.setProject(true);
    if(world.cistern)world.setCistern(Number(params.get('water')??3000));
    if(world.catchment)world.setCatchment(Number(params.get('split')??50));
    if(world.highway&&!params.has('uncleared'))world.setHighway(true);
    if(world.drain&&!params.has('east')){
      if(!params.has('closed'))world.setLink(true);
    }else if(world.city&&params.has('crosscut'))world.setLink(true);
    else if(world.east&&!params.has('single'))world.setEast(true);
    if(world.timber&&!params.has('unbuilt'))world.setTimber(true);
    if(world.minims&&params.get('minims')!=='0')world.setMinims(true);
    if(world.pantry&&params.get('pantry')!=='0')world.setPantry(true);
    if(world.narrows&&params.has('bypass'))world.setBypass(true);
    if(world.shoots)world.setShoots(Number(params.get('shoots')));
    if(world.link&&!world.cistern&&!params.has('closed'))world.setLink(true);
    if(world.sustain&&params.has('reserve'))world.setReserveBrood(true);
    else if(world.dispatch&&params.has('dining'))world.setDispatch(true);
    if(world.queen&&params.has('rest'))world.laying(false);
    if(world.wild&&params.has('late'))world.relay(false);
    if(range&&params.has('care'))world.care(true);
    if(world.grove?.fork&&params.get('route')==='cacao')world.grove.choose(99);
    const start=Math.min(range?10800:3600,Math.max(guided?310:emerge?32:0,Number(params.get('start'))|0));
    if(range&&start>600){
      document.body.className='deep';
      document.body.innerHTML=`<main class="expLoad glass" role="status">
        ${sprig}<small>Leafcutters · Forest range</small>
        <h1>Growing the colony</h1><progress max="${start}"></progress>
        <canvas width="720" height="500" aria-label="Live colony as time advances"></canvas>
        <b></b><span></span><button>Enter now</button></main>`;
      const loading=document.querySelector('.expLoad');
      const paint=deepTimeLapse(loading,world);
      loading.classList.add('expGrowth');
      loading.querySelector('button').onclick=()=>{enterEarly=true};
      while(world.time<start&&!enterEarly){
        const end=performance.now()+35;
        do{world.tick()}while(world.time<start&&performance.now()<end);
        paint();
        loading.querySelector('progress').value=world.time;
        loading.querySelector('span').textContent=(world.renewal?.active??world.ants.length)+' workers · '+clockTime(world.time);
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(enterEarly){
        // Begin in a paused overview. Leave the URL and any saved game intact.
        for(const flag of [...params.keys()])params.delete(flag);
        params.set('pause','');
      }
    }else while(world.time<start)world.tick();
  }
  const icon=d=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  document.title='The deep nest · Leafcutters';
  document.body.className='deep';
  document.body.innerHTML=`
  <div id="message" hidden role="status"></div>
  <canvas id="soil" aria-label="Living ant colony. Tap a chamber or a worker. Drag to explore."></canvas>
  <canvas id="tunnel" hidden aria-label="Worker height camera. Drag to look around."></canvas>
  <main id="deepFrame" class="${world.city?'settlement':''}">
    <div id="deepBrand">${sprig}<div><h1>Leafcutters</h1><small>${world.drain?'Service gallery':world.pantry?'Nursery pantries':world.minims?'Small nurses':world.narrows?'Piper bottleneck':world.shoots?'Piper sprouts':world.monsoon?'Second rain':world.city?'Forest settlement':world.timber?'Twig bridge':world.east?'East entrance':world.highway?'Piper highway':world.catchment?'Two rain trails':world.cistern?'Catch the rain':world.link?'The crosscut':world.mature?'Fungus harvest':world.district?'Supply routes':world.shuttle?'Queen’s couriers':world.balance?'Nursery relief':world.expedition?'Scout routes':world.crossing?'Two banks':world.preparation?'Before the rain':world.renewal?'Changing shifts':world.works?'The twelfth level':world.sustain?'Worker meals':world.queen?'The queen’s chamber':world.season?'Leaf season':world.wild?'Wild colony':giant?'Giant colony':'The deep nest'}</small></div></div>
    <div class="glass" id="deepNav">
      <button id="deepMode" title="Worker height (V)" aria-pressed="false">3D</button>
      <button id="deepHome" title="Overview (Esc)" aria-label="Overview">${icon('M3 9V4h6m6 0h6v5M3 15v5h6m6 0h6v-5M8 12h8m-4-4v8')}<span>Overview</span></button>
      ${world.city?'<button id="cityOpen" aria-haspopup="dialog">Projects</button>':''}
      <button id="atlasOpen" aria-label="Atlas" aria-haspopup="dialog" title="Colony atlas (A)">${icon('M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16')}<span>Atlas</span></button>
      <button id="deepJump" aria-expanded="false" aria-controls="deepList">${icon('M3 5h18M12 5v13m0-9H6v5m6-2h6v4M4 15h4m8 2h4m-10 3h4')}Explore</button>
      <a href="?" title="Return to the forest" aria-label="Return to the forest">${icon('M12 20V4m-7 7 7-7 7 7M3 20h18')}<span>Forest</span></a>
    </div>
    <canvas id="deepMap" width="400" height="260" hidden aria-label="Locator map, tap to travel"></canvas>
    <div id="deepPop" class="glass" role="status" hidden></div>
    <div id="deepInfo"><small id="deepLocation"></small><strong id="deepSubject"></strong><span id="deepDetail"></span></div>
    <div class="glass" id="deepActions">
      <button id="pinOpen" aria-haspopup="dialog" aria-label="Worker book" title="Worker book (K)">☆</button><button id="deepRide" class="hot">Follow a leaf</button><button id="backWalk" hidden title="Return to your last walking position (W)">Back to walk</button><button id="deepDig">Excavation</button>
    </div>
    <div class="glass" id="deepControls">
      <button id="deepPause" aria-label="Pause"></button><time id="deepTime"></time>
      <button data-rate="1">1×</button><button data-rate="4">4×</button><button data-rate="16">16×</button>
      <i></i><button id="deepZoomOut" aria-label="Zoom out">−</button><button id="deepZoomIn" aria-label="Zoom in">+</button>
    </div>
    <div id="strataPanel" class="glass" hidden>
      <small id="strataStatus"></small>
      <button id="strataPrev" aria-label="Previous level">↑</button>
      <button id="strataAll" title="Show all levels">All levels</button>
      <button id="strataNext" aria-label="Next level">↓</button>
      <button id="strataRide" class="hot">Ride</button>
    </div>
    <div id="deepList" class="glass" hidden>
      <button id="strataOpen">Through the layers<em>Depth view</em></button>
      ${world.preparation?'<button id="prepOpen">Before the rain<em>Goals</em></button>':''}
      ${world.timber?'<button id="timberOrder">Twig bridge<em>Build crew</em></button>':''}
      ${world.east?'<button id="eastOrder">East entrance<em>Dig crew</em></button>':''}
      ${world.highway?'<button id="roadOrder">Piper highway</button><button data-job="clearer">Trail crew<em></em></button>':'<a href="?deep=highway&amp;start=55&amp;3d&amp;pause" target="_blank" rel="noopener">Clear the highway ↗</a>'}
      ${world.catchment?'<button id="rainOrder">Divide the rain</button>':'<a href="?deep=catchment&amp;start=1370&amp;3d&amp;pause" target="_blank" rel="noopener">Two rain trails ↗</a>'}
      ${world.cistern?'<button id="trailLook">Trail overlook</button><button id="watchParade">Busiest trail</button>':''}
      ${world.cistern?'<button id="waterOrder">Water crew</button><button data-job="collector">Water collector<em></em></button>':'<a href="?deep=cistern&amp;start=1441&amp;3d&amp;pause" target="_blank" rel="noopener">Catch the rain ↗</a>'}
      ${world.link?'<button id="watchLink">'+(world.drain?'Service gallery':'The crosscut')+'</button>':world.link===null?'No clear crosscut on this seed':'<a href="?deep=passage&amp;start=94&amp;3d&amp;pause" target="_blank" rel="noopener">Dig between shafts ↗</a>'}
      ${world.mature?'<button id="farmOrder">Fungus harvest</button><button data-job="tender">Garden tender<em></em></button>':'<a href="?deep=mature&amp;3d&amp;pause" target="_blank" rel="noopener">Grow a second harvest ↗</a>'}
      ${world.district?'<button id="dispatchOrder">Supply routes</button>':'<a href="?deep=district&amp;start=7&amp;3d&amp;pause" target="_blank" rel="noopener">Plan supply routes ↗</a>'}
      ${world.shuttle?'<button id="staffQueen">Queen’s couriers</button>':'<a href="?deep=shuttle&amp;3d&amp;pause" target="_blank" rel="noopener">Queen’s couriers ↗</a>'}
      ${world.balance?'<button id="relieve">Nursery relief</button>':'<a href="?deep=balance&amp;start=610&amp;3d&amp;pause" target="_blank" rel="noopener">Nursery relief ↗</a>'}
      ${world.expedition?'<button id="planRoutes">Choose a fork</button>':'<a href="?deep=paths&amp;3d&amp;pause" target="_blank" rel="noopener">Choose a scout route ↗</a>'}
      ${world.crossing?'<button id="watchBanks">Return to the ford</button>':'<a href="?deep=ford&amp;start=1340&amp;3d&amp;pause" target="_blank" rel="noopener">Wait out the flood ↗</a>'}
      <a href="?deep=explore" target="_blank" rel="noopener">All expeditions ↗</a>
      ${world.city?'<button id="visitVault">Gilled vault · Level 9</button><button id="visitVeil">Hanging garden<em>Level 2</em></button>':''}
      ${giant?'<button id="visitRoot">Taproot gallery<em>Level 2</em></button>':''}
      <button id="resumeWalk" hidden>Back to walk<em>W</em></button>
      <button id="startWalk">Start a walk</button>
      ${grove?'<button id="deepSky">Forest light<em>'+skyName()+'</em></button>':''}
      <button id="startFilm">Live colony tour<em>C</em></button>
      <small>On this device</small>
      <button id="pinBrowse">Worker book<em>K</em></button>
      <button id="expArchive">Archive<em>Six slots</em></button>
      ${world.city?'<button id="showLabor">Worker census<em>L</em></button>':''}
      <button id="expSave">Save expedition<em>One slot</em></button>
      <button id="expResume" hidden>Resume saved trip<em></em></button>
      ${world.renewal?'<button id="watchShift">Follow the next generation</button>':'<a href="?deep=renewal&amp;start=47&amp;3d&amp;pause" target="_blank" rel="noopener">Follow the next generation ↗</a>'}
      ${world.works?'<button id="watchWorks">Follow the excavation</button>':'<a href="?deep=works&amp;pause" target="_blank" rel="noopener">Dig toward level 12 ↗</a>'}
      ${world.sustain?`<small>Worker meals</small>
      <button id="mealHistory">Colony history</button>
      <button id="watchMeal">Follow the first meal trip</button>
      <button id="reserveOrder">Brood reserve<em></em></button>
      <button data-job="diner">Hungry worker<em></em></button>`:'<a href="?deep=sustain&amp;start=43&amp;3d&amp;pause" target="_blank" rel="noopener">Feed the workers ↗</a>'}
      ${world.queen?`<small>The queen</small>
      <button id="watchEgg">Follow the first egg</button>
      <button id="visitGeode">Crystal nursery · Level 8</button>
      <button id="visitQueen">Visit the queen</button>
      <button id="queenOrder">Egg laying<em></em></button>
      <button data-job="courier">Egg courier<em></em></button>`:'<a href="?deep=queen&amp;3d&amp;pause" target="_blank" rel="noopener">Follow the queen’s first egg ↗</a>'}
      <a href="?deep=range&amp;season&amp;piper&amp;start=2150&amp;pause&amp;3d" target="_blank" rel="noopener">Watch Piper unfold ↗</a>
      <a href="?deep=range&amp;wild&amp;start=390&amp;3d&amp;pause" target="_blank" rel="noopener">Scout the wild colony ↗</a>
      <a href="?deep=range&amp;giant&amp;start=5400&amp;pause&amp;overview" target="_blank" rel="noopener">Giant colony · six shafts ↗</a>
      <a href="?deep=range&amp;giant&amp;start=3418&amp;id=2421&amp;3d" target="_blank" rel="noopener">Ride to level 12 ↗</a>
      <a href="?deep=rain&amp;start=1274&amp;3d&amp;pause" target="_blank" rel="noopener">Race the rain ↗</a>
      <a href="?deep=range&amp;start=1274&amp;pause" target="_blank" rel="noopener">Beyond the grove ↗</a>
      <a href="?deep=fork&amp;start=217&amp;pause" target="_blank" rel="noopener">Choose the next trail ↗</a>
      <a href="?deep=grove&amp;start=480&amp;3d" target="_blank" rel="noopener">Ride into the nest ↗</a>
      ${grove?'<button data-room="patch">Surface stands<em></em></button>':'<a href="?deep=grove&amp;pause" target="_blank" rel="noopener">Forage above ground ↗</a>'}
      <a href="?deep=emerge&amp;3d&amp;pause" target="_blank" rel="noopener">From pupa to forager ↗</a>
      <a href="?deep=trace&amp;pause" target="_blank" rel="noopener">Trace a cutting ↗</a>
      ${world.season?'<button id="watchPiper">Follow Piper’s second harvest</button>':''}
      ${world.wild?`<small>Search timing</small>
      <button id="earlySearch">Scout early<em></em></button>
      <p>Search when 15% or less is free to claim. Turn off to wait for the last load at the entrance.</p>`:''}
      ${range?`<small>Brood care</small>
      <button id="careOrder">Nursery triage<em></em></button>
      <button id="careFollow">Follow first relief trip</button>`:''}
      <small>Follow a worker</small>
      <button data-job="forager">Leaf carrier<em></em></button>
      <button data-job="gardener">Gardener<em></em></button><button data-job="nurse">Nurse<em></em></button>
      <button data-job="digger">Digger<em></em></button><button data-job="cleaner">Waste carrier<em></em></button>
      <small>Visit a chamber</small>
      <button data-room="gate">Entrance<em></em></button><button data-room="store">Leaf store<em></em></button>
      <button data-room="garden">Fungus garden<em></em></button><button data-room="nursery">Nursery<em></em></button>
      <button data-room="waste">Waste vault<em></em></button>
      <p>Tap a worker to follow her. Use V for 3D. Drag to roam or orbit. Pinch or scroll to zoom. Esc returns to the overview.</p>
      <p>Save up to ${range?'three':'two'} simulated hours and 512 orders. Your creek save stays separate.</p>
    </div>
  </main>`;
  const canvas=$('soil'),ctx=canvas.getContext('2d',{alpha:false}),mini=$('deepMap'),mc=mini.getContext('2d');
  const groveArt=grove?deepGrove(rooms):null;
  const earth=deepEarth(nest),life=deepLife(rooms),spoil=deepFace(rooms);
  const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
  const types={gate:'Entrance',store:'Leaf store',garden:'Fungus garden',nursery:'Nursery',waste:'Waste vault',junction:'Gallery'};
  const jobs={carver:'Pantry digger',minim:'Minim nurse',planter:'Planter',builder:'Builder',backtrack:'Returning builder',clearer:'Trail crew',collector:'Collector',tender:'Garden tender',returning:'Returning courier',retired:'Retired worker',diner:'Hungry worker',courier:'Egg courier',scout:'Scout',forager:'Forager',gardener:'Gardener',digger:'Digger',cleaner:'Waste carrier',nurse:'Nurse'};
  const cargo={compost:'Compost',twig:'Twig',water:'Water',egg:'Egg',leaf:'Leaf',soil:'Soil',waste:'Scrap',food:'Fungus'};
  const name=r=>world.city&&r.id===62?'Gilled vault 62':world.city&&r.id===78?'Hanging garden 78':r.east?'East entrance':r.spur?'Cassia trail':r.join!=null?'Crosscut':giant&&r.id===76?'Taproot gallery':r.queen?'Queen’s nursery':r.type==='patch'?(world.expedition&&!r.known?'a new stand':r.name):types[r.type]+(r.id?' '+r.id:'');
  const bankLabel=r=>r.spur?'Surface · Cassia trail':r.east?'East entrance':r.join!=null?(r.drain?'Service gallery · ':'Crosscut · ')+r.parent+' ↔ '+r.join:r.level?'Level '+r.level+'  /  '+deepBankName(r,giant):'Surface';
  let w,h,dpr,fit,x,y,z,tx,ty,tz,follow,room,wide,paused=false,rate=1,toast=0;
  let prev=0,phase=0,dirty=true;
  let overlook=false,sweepTime=0,parade=null;
  let parked=session.walk||null;
  let lens,inside=false,story,film,walker,walkUI,walking=false;
  const tunnel=$('tunnel');
  let section,observer,depth=0,sectionOn=false,anchor;
  function closeSection(){
    if(!sectionOn)return;
    sectionOn=false;
    $('strataPanel').hidden=true;
    $('deepFrame').classList.remove('inSection');
    dirty=true;
  }
  function selectDepth(n){
    const levels=observer.read().levels;
    depth=(n+levels.length)%levels.length;
    anchor=depth?section.level(depth,observer.ride(depth)):null;
    if(!depth)section.fit();
    dirty=true;
  }
  function openSection(n=0,touring=false){
    if(!touring)film?.stop();
    overview();
    wide=false;
    section??=deepStrata(rooms,world);
    observer??=deepStrataStats(world);
    sectionOn=true;
    $('strataPanel').hidden=false;
    $('deepFrame').classList.add('inSection');
    selectDepth(n);
    x=tx;y=ty;z=tz;
  }
  function mount(target){
    if(!target)return;
    if(target.type)visit(target);
    else ride(target);
    x=tx;y=ty;z=tz;
    if((follow||room?.open)&&!inside)toggleView();
  }
  function passenger(){
    if(depth)return observer.ride(depth);
    for(let n=observer.read().levels.length-1;n>0;n--){
      const a=observer.ride(n);
      if(a?.moving)return a;
    }
    return null;
  }
  $('strataOpen').onclick=()=>openSection();
  $('strataPrev').onclick=()=>selectDepth(depth-1);
  $('strataNext').onclick=()=>selectDepth(depth+1);
  $('strataRide').onclick=()=>mount(passenger());
  $('strataAll').onclick=()=>selectDepth(0);
  function drawSection(dt){
    const report=observer.read(),s=depth?report.levels[depth]:report;
    if(depth&&!anchor&&(s.open||s.digging))anchor=section.level(depth,observer.ride(depth));
    const a=passenger();
    put('strataRide',a?'Ride #'+a.id:'No crew');
    $('strataRide').disabled=!a;
    put('strataAll',depth?'Level '+depth:'All levels');
    put('strataStatus',depth&&!anchor?'L'+depth+' · Not yet excavated':(depth?'L'+depth+' · '+s.open+'/'+s.total+' rooms':'Colony')+' · '+s.moving+' moving · '+s.carrying+' loaded');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.save();
    section.draw(ctx,poses,world.time+phase,dt);
    ctx.restore();
    describe();
  }
  function perspective(on){
    if(on)closeSection();
    if(!on&&walking)leaveWalk();
    if(!on){overlook=false;parade=null}
    inside=on;
    tunnel.hidden=!on;canvas.hidden=on;
    $('deepMode').setAttribute('aria-pressed',String(on));
    put('deepMode',on?'2D':'3D');
    $('deepMode').title=on?'Back to cutaway (V)':'Worker height (V)';
    dirty=true;
  }
  function toggleView(){
    if(sectionOn){const a=passenger();if(a)return mount(a);if(anchor?.open)return mount(anchor);overview()}
    if(inside)return perspective(false);
    try{
      if(!lens){
        lens=deepLens(tunnel,rooms,!!world.mature,world.cistern,world.catchment,!!world.city);
        lens.ready.then(()=>{dirty=true});
      }
      if(!follow&&(!room||!room.open)){
        if(room)findWorkerAt(room);
        else findWorker('forager');
      }
      if(follow||room?.open)perspective(true);
    }catch(error){
      console.warn(error);
      if(film?.on)tunnel.dataset.unavailable='1';
      message('3D needs WebGL 2 · Cutaway active');
      perspective(false);
    }
  }
  $('deepMode').onclick=toggleView;
  tunnel.addEventListener('webglcontextlost',()=>{perspective(false);message('Graphics interrupted · Cutaway active')});
  const poses=[];
  function savePoses(){
    for(const a of ants){
      const p=poses[a.id]??={id:a.id};
      p.x0=a.x;p.y0=a.y;p.a0=a.angle;p.s0=a.stride;
    }
  }
  function interpolate(){
    for(const a of ants){
      const p=poses[a.id]??={id:a.id,x0:a.x,y0:a.y,a0:a.angle,s0:a.stride};
      p.x=p.x0+(a.x-p.x0)*phase;p.y=p.y0+(a.y-p.y0)*phase;
      const turn=a.angle-p.a0;
      p.angle=p.a0+Math.atan2(Math.sin(turn),Math.cos(turn))*phase;
      p.stride=p.s0+(a.stride-p.s0)*phase;
      if(world.minims)p.minim=!!a.minim;
      p.job=a.job;p.cargo=a.cargo;p.cargoId=a.cargoId;p.moving=a.moving;p.edge=a.edge;
      if(world.mature){
        p.bed=a.bed;
        p.working=!!a.bed?.rounds.at(-1)?.arrivedAt;
      }
      // Trail crews brace and pry for five ticks. Reuse the jaw
      // cycle without an underground clay face on an open path.
      p.dig=a.carving?.arrivedAt&&!a.cargo?
        Math.min(1,(world.time-a.carving.arrivedAt+phase)/4):a.piece?.arrivedAt&&!a.cargo?
        Math.min(1,(world.time-a.piece.arrivedAt+phase)/5):deepDigPhase(a,phase);
      p.age=a.bornAt===undefined?90:world.time-a.bornAt+phase;
      if(world.sustain){
        p.tired=a.tired;
        p.meal=a.lastMealAt==null?-1:world.time-a.lastMealAt+phase;
      }
    }
  }
  savePoses();interpolate();
  function menu(open){
    $('deepList').hidden=!open;
    $('deepJump').setAttribute('aria-expanded',String(open));
    if(open){
      if(world.sustain){
        $('reserveOrder').lastElementChild.textContent=world.reserveBrood?'4 per garden':'Off';
        $('reserveOrder').setAttribute('aria-pressed',String(world.reserveBrood));
      }
      if(world.queen){
        $('queenOrder').lastElementChild.textContent=world.queen.laying?'On':'Off';
        $('queenOrder').setAttribute('aria-pressed',String(world.queen.laying));
      }
      if(world.wild){
        $('earlySearch').lastElementChild.textContent=world.proactive?'On':'Off';
        $('earlySearch').setAttribute('aria-pressed',String(world.proactive));
      }
      if(range){
        $('careOrder').lastElementChild.textContent=world.triage?'Turn off':'Turn on';
        $('careFollow').hidden=!world.triage;
      }
      let raw;
      try{raw=localStorage.getItem(key)}catch{}
      $('expResume').hidden=!raw;
      $('expSave').lastElementChild.textContent=raw?'Replace…':'One slot';
      if(raw){
        let label='';
        try{
          const record=raw.length<=16384?JSON.parse(raw):{};
          if(Number.isSafeInteger(record.time))label=clockTime(record.time);
        }catch{}
        $('expResume').lastElementChild.textContent=label;
      }
      for(const b of document.querySelectorAll('[data-room]'))
        b.lastElementChild.textContent=rooms.filter(r=>r.open&&r.known!==false&&r.type===b.dataset.room).length+(b.dataset.room==='patch'?' known':' open');
      for(const b of document.querySelectorAll('[data-job]')){
        const n=ants.filter(a=>a.job===b.dataset.job&&a.moving).length;
        b.lastElementChild.textContent=n+' moving';
        b.disabled=!n;
      }
    }
  }
  function message(text){
    $('deepPop').textContent=text;
    $('deepPop').hidden=false;toast=performance.now()+3000;
  }
  function aim(px,py,zoom){
    tx=clamp(px,30-mapWidth/2,mapWidth/2-30);ty=clamp(py,range?-1950:grove?-990:-100,giant?3820:2570);tz=clamp(zoom,fit,9);
    menu(false);dirty=true;
  }
  function free(){closeSection();overlook=false;parade=null;story?.release();follow=room=null;wide=false;dirty=true}
  function overview(){
    perspective(false);free();wide=true;
    const bottom=Math.max(...rooms.filter(r=>r.open||r.progress).map(r=>r.y+r.ry))+55;
    const top=range?1890:grove?960:115;
    const scale=Math.min((w-48)/(giant?6090:3990),(h-194)/(bottom+top));
    aim(0,(bottom-top)/2+(w<690?55:18/scale),scale);
  }
  function face(r){
    if(r.open)return r;
    return deepPoint(r,r.length*r.progress);
  }
  function visit(r){
    if(r?.join!=null)r=rooms[r.parent];
    if(!r||world.expedition&&r.type==='patch'&&!r.known)return;
    if(!r.open)perspective(false);
    free();room=r;
    const p=face(r);
    aim(p.x,p.y,r.open?Math.min(3.6,w/295,h/235):Math.min(5,w/130));
  }
  function ride(a){
    if(!a)return;
    if(walking)leaveWalk();
    free();follow=a;
    const p=poses[a.id];
    aim(p.x,p.y,clamp(Math.min(w,h)/92,3.8,7.5));
  }
  const next=(items,current)=>items[(items.indexOf(current)+1)%items.length];
  function findWorker(job){
    const moving=ants.filter(a=>a.moving&&a.job===job);
    const loaded=moving.filter(a=>a.cargo);
    const deep=loaded.filter(a=>rooms[a.edge].level>=2&&a.distance>45&&rooms[a.edge].length-a.distance>45);
    const pick=next(deep.length?deep:loaded.length?loaded:moving,follow);
    if(pick)ride(pick);
    else message('No '+jobs[job].toLowerCase()+' on the trail');
  }
  const frontier=()=>rooms.filter(r=>!r.east&&r.join==null&&!r.open&&rooms[r.parent].open&&!r.blocked);
  function dig(){
    if(world.east?.enabled){story.east();message('Pause the east entrance before choosing another site');return}
    if(world.link?.enabled){story.passage();message('Pause the crosscut before choosing another site');return}
    if(world.works?.enabled){story.works();message('Release the project before choosing another site');return}
    if(room?.east&&!room.open){story.east();return}
    if(!emerge&&room&&!room.open&&room.work+room.crew<room.need){
      const cancel=world.priority===room.id;
      if(world.prioritize(cancel?-1:room.id))message(cancel?'Crews choose again':'Next crews favor '+name(room));
      dirty=true;
    }else{
      const sites=frontier().sort((a,b)=>Number(b.work+b.crew<b.need)-Number(a.work+a.crew<a.need)||b.progress-a.progress);
      if(sites.length)visit(next(sites,room));
      else visit(next(rooms.filter(r=>r.join==null&&r.openedAt!==undefined),room));
    }
  }
  function size(){
    w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio,2,Math.sqrt(3200000/(w*h)));
    canvas.width=w*dpr;canvas.height=h*dpr;
    tunnel.width=w*dpr;tunnel.height=h*dpr;
    fit=Math.max(giant ? .022 : .045,Math.min((w-38)/(giant?6300:4250),(h-128)/(range?mapHeight:2720)));
    if(wide)overview();
    dirty=true;
  }
  function speed(n){
    if(n)rate=n;
    paused=!n;
    $('deepPause').innerHTML=icon(paused?'M7 4v16l13-8Z':'M8 5v14m8-14v14');
    $('deepPause').setAttribute('aria-label',paused?'Resume':'Pause');
    for(const b of document.querySelectorAll('[data-rate]'))b.setAttribute('aria-pressed',String(n===+b.dataset.rate));
    dirty=true;
  }
  $('expResume').onclick=()=>location.assign('?deep=resume');
  function snapshot(){
    const walk=walking?{point:walker.capture(),held:walkUI.held,active:true,sky}:
      parked?{...parked,active:false}:undefined;
    return session.save({walk,ant:follow?.id??0,room:room?.id??-1,wide:!!wide||sectionOn,
      inside,branch:story?.branch??'food',following:story?.following??false});
  }
  $('expArchive').onclick=()=>{
    menu(false);film?.stop();
    const previous=paused?0:rate;
    speed(0);
    deepAlbum({save:snapshot,close:()=>speed(previous)});
  };
  $('expSave').onclick=()=>{
    menu(false);
    let record;
    try{
      record=snapshot();
    }catch(error){message(error.message);return}
    try{
      if(localStorage.getItem(key)&&!confirm('Replace the saved expedition on this device?'))return;
      localStorage.setItem(key,record);
      message('Expedition saved · '+clockTime(world.time));
    }catch{message('Cannot save · Check browser storage')}
  };
  if(world.renewal)$('watchShift').onclick=()=>{menu(false);story.renewal()};
  if(world.crossing)$('watchBanks').onclick=()=>{menu(false);story.banks()};
  if(world.link)$('watchLink').onclick=()=>{menu(false);story.passage()};
  if(world.works)$('watchWorks').onclick=()=>{menu(false);story.works()};
  if(world.sustain){
    $('mealHistory').onclick=()=>openAtlas(true);
    $('watchMeal').onclick=()=>{menu(false);story.diner()};
    $('reserveOrder').onclick=()=>{
      menu(false);world.setReserveBrood(!world.reserveBrood);story.update();dirty=true;
      message(world.reserveBrood?'Keep four portions for nurses in each garden':'Workers may take any free portion');
    };
  }
  if(world.queen){
    $('watchEgg').onclick=()=>{menu(false);story.egg()};
    $('visitGeode').onclick=()=>{visit(rooms[23]);if(!inside)toggleView()};
    $('visitQueen').onclick=()=>{menu(false);visit(rooms[world.queen.room])};
    $('queenOrder').onclick=()=>{
      menu(false);world.laying(!world.queen.laying);story.update();dirty=true;
      message(world.queen.laying?'Laying resumed':'Laying paused · Couriers keep moving');
    };
  }
  if(world.season)$('watchPiper').onclick=()=>{menu(false);story.piper()};
  if(world.wild)$('earlySearch').onclick=()=>{
    world.relay(!world.proactive);
    menu(false);story.search();
  };
  if(range){
    $('careOrder').onclick=()=>{menu(false);story.care(!world.triage)};
    $('careFollow').onclick=()=>{menu(false);story.care(true)};
  }
  $('deepJump').onclick=()=>menu($('deepList').hidden);
  $('deepHome').onclick=overview;
  $('deepDig').onclick=dig;
  $('deepRide').onclick=()=>{
    if(follow){perspective(false);free();aim(x,y,Math.min(z,1.7));return}
    if(room&&!room.open)findWorkerAt(room);
    else findWorker('forager');
  };
  function findWorkerAt(r){
    const crew=ants.filter(a=>a.src===r&&a.job==='digger');
    const selected=crew.find(a=>deepDigPhase(a,0)>=0)||crew.find(a=>a.edge===r.id)||crew[0];
    if(selected)ride(selected);else message('Awaiting a digging crew');
  }
  for(const b of document.querySelectorAll('[data-job]'))b.onclick=()=>findWorker(b.dataset.job);
  for(const b of document.querySelectorAll('[data-room]'))b.onclick=()=>visit(next(rooms.filter(r=>r.open&&r.known!==false&&r.type===b.dataset.room),room));
  for(const b of document.querySelectorAll('[data-rate]'))b.onclick=()=>speed(+b.dataset.rate);
  $('deepPause').onclick=()=>speed(paused?rate:0);
  function startFilm(){
    menu(false);
    film??=deepCinema({world,paused:()=>paused,pause:()=>speed(paused?rate:0),home:overview,
      show(shot){
        if(shot.kind==='strata'){openSection(0,true);return}
        if(shot.ant)ride(ants[shot.ant-1]);else visit(rooms[shot.room]);
        // A cut, never a sweep through the soil between distant chambers.
        x=tx;y=ty;z=tz;
        if(!inside&&!tunnel.dataset.unavailable)toggleView();
        if(!inside&&['aerial','overlook','bridge'].includes(shot.kind)){
          const b=shot.kind==='bridge'?ford:null;
          x=tx=b?b.x:0;y=ty=b?b.y:-110;z=tz=Math.min(w,h)/(b?195:470);
        }
      }});
    film.start();
  }
  if(grove)$('deepSky').onclick=()=>{
    sky=skies[(skies.indexOf(sky)+1)%skies.length];
    $('deepSky').lastElementChild.textContent=skyName();
    if(!inside)toggleView();
    dirty=true;
  };
  $('startFilm').onclick=startFilm;
  function zoom(k,px=w/2,py=h/2){
    film?.stop();
    if(sectionOn){section.zoom(k,px,py);dirty=true;return}
    if(inside){lens.zoom(k);dirty=true;return}
    wide=false;
    const q=clamp(tz*k,fit,9);
    if(follow||room)aim(tx,ty,q);
    else aim(tx+(px-w/2)*(1/tz-1/q),ty+(py-h/2)*(1/tz-1/q),q);
  }
  $('deepZoomIn').onclick=()=>zoom(1.8);
  $('deepZoomOut').onclick=()=>zoom(1/1.8);
  canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(clamp(-e.deltaY*.002,-.65,.65)),e.clientX,e.clientY)};
  tunnel.onwheel=canvas.onwheel;
  const fingers=new Map();
  let dragged=false;
  const pinch=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)};
  canvas.onpointerdown=e=>{
    film?.stop();menu(false);canvas.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    dragged=fingers.size>1;
  };
  canvas.onpointermove=e=>{
    const p=fingers.get(e.pointerId);
    if(!p)return;
    const dx=e.clientX-p.x,dy=e.clientY-p.y;
    if(!dragged&&Math.hypot(dx,dy)<5)return;
    dragged=true;
    const distance=fingers.size===2&&pinch();
    p.x=e.clientX;p.y=e.clientY;
    if(distance)zoom(pinch()/distance);
    else if(sectionOn){section.pan(dx,dy);dirty=true}
    else if(inside){lens.orbit(-dx*.01,dy*.06);dirty=true}
    else{
      free();aim(x-dx/z,y-dy/z,z);x=tx;y=ty;
    }
  };
  canvas.onpointercancel=e=>fingers.delete(e.pointerId);
  canvas.onpointerup=e=>{
    if(!fingers.delete(e.pointerId)||dragged)return;
    if(sectionOn)return mount(section.pick(e.clientX,e.clientY));
    if(inside){
      const picked=lens.pick(e.clientX,e.clientY);
      if(picked)ride(ants[picked-1]);
      return;
    }
    const px=x+(e.clientX-w/2)/z,py=y+(e.clientY-h/2)/z;
    const dist=p=>Math.hypot(p.x-px,p.y-py);
    const hit=session.pins.findLast(id=>{
      const p=poses[id];
      return !ants[id-1].retiredAt&&Math.hypot((p.x-px)*z,(p.y-py)*z-pinOffset(z))<=13;
    });
    if(hit)return ride(ants[hit-1]);
    if(z>.75){
      const a=ants.reduce((best,a)=>dist(poses[a.id])<dist(poses[best.id])?a:best);
      if(dist(poses[a.id])<Math.max(10,18/z))return ride(a);
    }
    const candidates=rooms.filter(r=>r.join==null&&r.known!==false&&(r.open||r.progress));
    const closest=candidates.sort((a,b)=>dist(face(a))-dist(face(b)))[0];
    if(dist(face(closest))<Math.max(28/z,closest.rx))visit(closest);
    else{free();aim(px,py,Math.max(z,1.2))}
  };
  for(const event of ['onpointermove','onpointerup','onpointercancel'])tunnel[event]=canvas[event];
  tunnel.onpointerdown=e=>{
    film?.stop();menu(false);tunnel.setPointerCapture(e.pointerId);
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    dragged=fingers.size>1;
  };
  const choosing=()=>world.grove?.fork&&world.grove.first===null;
  mini.onclick=e=>{
    if(!choosing())perspective(false);
    const box=mini.getBoundingClientRect();
    if(choosing()){
      world.grove.choose((e.clientX-box.left)/box.width<.5?99:98);
      story.update();dirty=true;
      return;
    }
    free();aim((e.clientX-box.left)/box.width*mapWidth-mapWidth/2,(e.clientY-box.top)/box.height*mapHeight-mapTop,Math.max(.68,z*.7));
  };
  // The visitor observes open paths. It never enters the worker list,
  // changes reservations or takes ownership of the simulation clock.
  function leaveWalk(){
    if(!walking)return;
    parked={point:walker.capture(),held:walkUI.held,active:false,sky};
    walking=false;
    walkUI.hide();
    visit(rooms[walker.room]);
  }
  function centerWalk(){lens.centerWalk();dirty=true}
  function backWalk(){
    if(!parked)return;
    startWalk(undefined,undefined,0,parked);
  }
  function startWalk(id,to,steps=0,saved=null){
    if(walking)return;
    menu(false);film?.stop();
    walker??=deepWalk(rooms,world.grove);
    const edge=rooms[follow?.edge];
    const source=rooms[id]||room||(edge?.join!=null?edge:rooms[follow?.room]);
    const from=source?.join!=null?rooms[source.parent]:source;
    let note='';
    if(saved){
      if(!walker.restore(saved.point)){
        message('Walking route unavailable');return;
      }
      if(saved.sky&&grove){
        sky=saved.sky;
        $('deepSky').lastElementChild.textContent=skyName();
      }
    }else if(id!==undefined&&!rooms[id]||!walker.start(from?.id??0)){
      walker.start(0);note='Start unavailable · At entrance';
    }
    visit(rooms[walker.room]);
    if(!inside)toggleView();
    if(!inside)return;
    parked=null;walking=true;
    walkUI??=deepWalkUI({world,walker,archive:()=>$('expArchive').click(),leave:leaveWalk,home:overview,
      atlas:openAtlas,recenter:centerWalk,paused:()=>paused,toggleTime:()=>speed(paused?rate:0),refresh:()=>{dirty=true}});
    if(!note&&to!==undefined&&to!==walker.room&&!walker.go(to))note='Route unavailable';
    // A preview may start along the same open trail. Advance only the
    // visitor on that route, respecting flooded banks and the destination.
    if(!note&&Number.isInteger(steps)&&steps>0&&steps<=1200&&walker.pose().moving)walker.update(steps/20,20);
    if(!saved)walker.update(1/60,0);
    centerWalk();walkUI.show(note,saved?.held);
  }
  function atlasVisit(r){
    if(walking){
      if(walker.go(r.id)||walker.room===r.id){
        walkUI.resume();centerWalk();
      }
      return;
    }
    visit(r);
  }
  function vault(){
    if(!rooms[62].open){menu(false);message('Garden 62 is still underground · Check Projects');return}
    visit(rooms[62]);if(!inside)toggleView();
  }
  if(world.city)$('visitVault').onclick=vault;
  if(world.city)$('visitVeil').onclick=()=>{visit(rooms[78]);if(!inside)toggleView()};
  if(giant)$('visitRoot').onclick=()=>{visit(rooms[76]);if(!inside)toggleView()};
  $('resumeWalk').onclick=$('backWalk').onclick=backWalk;
  $('startWalk').onclick=()=>startWalk();
  let atlas;
  function openAtlas(history=false){
    menu(false);
    atlas??=deepAtlas({world,rooms,visit:atlasVisit,walkable:id=>!walking||walker.canGo(id),ride,policyChanged:()=>{story.update();dirty=true},close:()=>{dirty=true}});
    const place=walking?rooms[walker.room]:room||follow&&rooms[follow.edge||follow.room];
    $('atlasVisit').dataset.walking=walking?'1':'0';
    atlas.open(place?.join!=null?rooms[place.parent]:place?.known===false?rooms[0]:place||rooms[0],history===true&&!!world.history);
  }
  $('atlasOpen').onclick=openAtlas;
  addEventListener('resize',size);
  addEventListener('keydown',e=>{
    if(e.defaultPrevented||$('roster')?.open||$('fieldAlbum')?.open||$('pinPanel')?.open||$('cityPanel')?.open||$('basins')?.open||$('cistern')?.open||$('farm')?.open||$('district')?.open||$('court')?.open||$('relief')?.open||$('paths')?.open||$('preparation')?.open||$('seasonSeek')?.open||$('deepAtlas')?.open||e.metaKey||e.altKey||e.ctrlKey)return;
    if(world.city&&e.key.toLowerCase()==='l'&&!e.repeat&&!walking){$('showLabor').click();return}
    if(e.key.toLowerCase()==='k'&&!e.repeat&&!walking){$('pinOpen').click();return}
    if(walking){
      walkUI.key(e);
      return;
    }
    if(film?.on&&e.key.toLowerCase()==='h'&&!e.repeat){film.toggleClean();return}
    if(e.key.toLowerCase()==='w'&&!e.repeat){if(parked)backWalk();else startWalk();return}
    if(e.key.toLowerCase()==='c'&&!e.repeat){
      if(film?.on)film.stop();else startFilm();
      return;
    }
    if(film?.on&&(e.key.startsWith('Arrow')||['Home','Escape','+','-','=','v','f','d','a'].includes(e.key)))film.stop();
    if(e.key==='a')return openAtlas();
    if(e.key==='Escape'||e.key==='Home')overview();
    if(e.key===' '&&e.target.tagName!=='BUTTON'){e.preventDefault();speed(paused?rate:0)}
    if(e.key==='+'||e.key==='=')zoom(1.7);
    if(e.key==='-')zoom(1/1.7);
    if(e.key==='v')toggleView();
    if(e.key==='f')findWorker('forager');
    if(e.key==='d')dig();
    if(e.key.startsWith('Arrow')){
      if(sectionOn){selectDepth(depth+(['ArrowDown','ArrowRight'].includes(e.key)?1:-1));return}
      if(inside){
        lens.orbit((e.key==='ArrowLeft'?.24:e.key==='ArrowRight'?-.24:0),e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0);
        dirty=true;return;
      }
      free();aim(tx+({'ArrowRight':1,'ArrowLeft':-1}[e.key]||0)*110/z,ty+({'ArrowDown':1,'ArrowUp':-1}[e.key]||0)*110/z,z);
    }
  });

  function locator(){
    mini.hidden=wide||!$('deepList').hidden;
    if(mini.hidden)return;
    mc.setTransform(1,0,0,1,0,0);mc.clearRect(0,0,400,260);
    if(choosing()){
      // Plot both candidate trails before the first search. Mark only
      // distance and direction. Yields await a returning scout.
      mini.setAttribute('aria-label','Choose Cacao on the left or Inga on the right');
      mc.save();
      mc.font='600 34px system-ui';mc.textAlign='center';mc.lineCap='round';
      for(const r of [rooms[99],rooms[98]]){
        const chosen=world.grove.choice===r.id;
        const ink=chosen?'#dcff89':'#f8ebc7';
        mc.strokeStyle=mc.fillStyle=ink;mc.lineWidth=chosen?10:5;
        mc.setLineDash(chosen?[]:[9,14]);mc.beginPath();mc.moveTo(216,223);
        for(const p of r.points)mc.lineTo(216+p.x*.16,223+p.y*.17);
        mc.stroke();
        const u=216+r.x*.16,v=223+r.y*.17;
        mc.beginPath();mc.arc(u,v,chosen?16:11,0,2*Math.PI);mc.fill();
        mc.fillText(r.name,u,v-30);
      }
      mc.fillStyle='#f4a560';mc.beginPath();mc.ellipse(216,223,27,14,0,0,2*Math.PI);mc.fill();
      mc.restore();return;
    }
    mini.setAttribute('aria-label','Locator map, tap to travel');
    mc.setTransform(400/mapWidth,0,0,260/mapHeight,200,260*mapTop/mapHeight);
    mc.strokeStyle='#e7c68c86';mc.lineWidth=23;
    mc.beginPath();
    for(const r of rooms)if(r.open&&r.known!==false){
      mc.moveTo(r.points[0].x,r.points[0].y);
      for(const p of r.points)mc.lineTo(p.x,p.y);
    }
    mc.stroke();
    for(const r of rooms)if(r.open&&r.known!==false){
      if(r.join!=null)continue;
      mc.fillStyle=range&&r.type==='patch'?((r.flush||r).exhaustedAt||r.flush&&!r.flush.reportedAt?'#a27852':'#b7ec56'):r.type==='junction'?'#dfac70':'#efd9a8';
      if(world.triage&&r.hungrySince!=null)mc.fillStyle=world.time-r.hungrySince>=120?'#ff8050':'#ffdc6b';
      mc.beginPath();mc.ellipse(r.x,r.y,r.rx*.76,r.ry*.81,0,0,7);mc.fill();
    }
    if(ford?.reportedAt&&!(rooms[ford.room]||rooms.find(r=>r.ford)).known){
      mc.fillStyle='#8be6ff';mc.beginPath();mc.arc(ford.x,ford.y,67,0,7);mc.fill();
    }
    // Draw only the untraveled part of the current assignment. Omit
    // unseen stands and closed faces even while their worker is in view.
    if(follow?.route?.length&&follow.job!=='scout'&&follow.job!=='digger'){
      const edges=follow.route.slice(follow.step);
      const dest=rooms[follow.target];
      if(edges.length&&dest.open&&dest.known!==false&&edges.every(id=>rooms[Math.abs(id)].open&&rooms[Math.abs(id)].known!==false)){
        mc.save();
        mc.beginPath();mc.moveTo(follow.x,follow.y);
        for(const [index,id] of edges.entries()){
          const points=rooms[Math.abs(id)].points;
          for(let i=0;i<points.length;i++){
            const p=points[id>0?i:points.length-1-i];
            if(!index&&(p.d-follow.distance)*Math.sign(id)<0)continue;
            mc.lineTo(p.x,p.y);
          }
        }
        mc.lineCap=mc.lineJoin='round';
        mc.strokeStyle='#151810';mc.lineWidth=75;mc.stroke();
        mc.strokeStyle=follow.cargo?'#f7d283':'#87e6dd';mc.lineWidth=43;mc.stroke();
        mc.beginPath();mc.arc(dest.x,dest.y,90,0,7);mc.fillStyle='#172319';mc.fill();mc.stroke();
        mc.restore();
      }
    }
    mc.strokeStyle='#dcff89';mc.lineWidth=23;
    mc.strokeRect(x-w/(2*z),y-h/(2*z),w/z,h/z);
    mc.fillStyle='#e1ffa4';mc.beginPath();mc.arc(x,y,51,0,7);mc.fill();
  }
  const put=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value};
  function surfaceCup(r){
    if(world.catchment)return world.catchment.basins.find(b=>b.source===r.id);
    return world.cistern?.source===r.id?world.cistern:null;
  }
  const huskCenter=world.narrows&&deepPoint(rooms[217],160);
  function huskView(){
    return huskCenter&&room?.id===217&&story?.branch==='narrows'&&!film?.on;
  }
  function bridgeView(){
    return world.timber&&room?.id===world.timber.room&&story?.branch==='timber'&&story.following&&!film?.on;
  }
  function describe(){
    if(toast<performance.now())$('deepPop').hidden=true;
    const moving=ants.filter(a=>a.moving).length;
    const count=rooms.filter(r=>r.open).length;
    const deepest=Math.max(...rooms.filter(r=>r.open).map(r=>r.level));
    const site=room&&!room.open;
    put('deepTime',clockTime(world.time));
    const pinned=follow&&session.hasPin(follow.id);
    put('pinOpen',pinned?'★':'☆');
    $('pinOpen').classList.toggle('pinned',!!pinned);
    $('resumeWalk').hidden=$('backWalk').hidden=!parked;
    put('deepRide',follow?'Release #'+follow.id:site?'Follow digger':'Follow a leaf');
    put('deepDig',world.drain&&world.link.enabled?'Service dig':world.east?.enabled||room?.east&&!room.open?'East dig':world.link?.enabled?'Crosscut':world.works?.enabled?'Project':site?(emerge||room.work+room.crew>=room.need?'Next site':world.priority===room.id?'Clear priority':'Prioritize'):(count===rooms.length?'New chambers':'Excavation'));
    let title,detail,label;
    if(follow){
      const a=follow,r=rooms[a.edge||a.room],dest=rooms[a.target];
      const digging=a.job==='digger'&&!a.cargo&&!a.route&&a.src===r;
      label=bankLabel(r)+'  ·  '+(a.bankAt?'Waiting at the ford':a.job==='resting'&&a.lastMealAt!=null&&world.time-a.lastMealAt<=4?'In the garden':a.fordBlocked?(ford.turnedAt?'Returning':'At the ford'):r.type==='patch'&&a.room===r.id&&(!a.route||!a.moving)?'At the plant':a.moving?'On the trail':digging?'At the dig face':'In chamber');
      if(a.piece&&!a.cargo)label='Surface · Piper shoulder';
      title=(a.minim?'Minim nurse':jobs[a.job]||'Worker')+' #'+a.id;
      detail=a.bankAt?(a.cargo?'Leaf #'+a.cargoId:'To '+name(a.src))+' · Waiting since '+clockTime(a.bankAt):
        a.retiredAt!=null?'Retired '+clockTime(a.retiredAt)+(a.replacement?' · Succeeded by #'+a.replacement:a.replacementEgg?' · Egg #'+a.replacementEgg:' · Waiting for an egg'):
        a.squeeze===1?(a.cargo?'Leaf #'+a.cargoId+' · Waiting inbound':'Waiting outbound · Piper'):
        a.squeeze===3?'Taking the shoulder → '+name(a.src):
        a.carving&&!a.cargo?(a.carving.arrivedAt?'Carving':'To')+' shelf · Nursery '+a.carving.room:
        a.planting?(a.cargo?cargo[a.cargo]+' #'+a.cargoId+' → Piper bed '+a.planting.cluster:'Collect '+cargo[a.planting.cargo].toLowerCase()+' at '+name(a.src)):
        a.job==='backtrack'?'Returning from the bridge':
        a.twig&&!a.cargo?(a.twig.arrivedAt?'Lifting':'Finding')+' twig '+a.twig.id:
        a.twig?'Twig #'+a.cargoId+' → Bridge':
        a.piece&&!a.cargo?(a.piece.arrivedAt?'Loosening':'Approaching')+' litter '+a.piece.id+' · Piper':
        a.drop&&!a.cargo?(a.drop.queuedAt?'Queued at ':'To ')+name(a.src)+' · Garden '+a.drop.room:
        a.bed?(a.bed.rounds.at(-1).arrivedAt?'Tending leaf #'+a.bed.leaf:'To leaf #'+a.bed.leaf+' · Garden '+a.bed.room):
        a.job==='returning'?(a.route?'Returning to the clutch':'Waiting for an egg'):
        a.job==='diner'?'Meal reserved → '+name(a.dst):
        a.job==='resting'&&a.lastMealAt!=null&&world.time-a.lastMealAt<=4?'Ate fungus at '+clockTime(a.lastMealAt):
        a.fordBlocked?(ford.turnedAt?'Reporting a flooded ford':'Stopped by high water'):
        world.time-a.bornAt<4?'Emerging in '+name(rooms[a.nursery]):a.job==='scout'?(a.target===0?'Returning with a report':a.route?'Searching beyond the trail':'Surveying '+name(r)):
        a.cargo?cargo[a.cargo]+' #'+a.cargoId+' → '+name(dest):
        world.time-a.lastDrop<=4?'Deposited #'+a.lastCargo+' · '+name(rooms[a.lastRoom]):
        digging?'Digging toward '+name(r):a.src?(a.route?'Heading to ':'Collecting at ')+name(dest):'Waiting at '+name(rooms[a.room]);
      if(a.tired&&a.job!=='diner')title+=' · Tired';
    }else if(room){
      const r=room;
      label=bankLabel(r);
      title=name(r);
      detail=world.city&&r.type==='nursery'&&r.hungrySince!=null?
        r.brood+' brood · '+r.incoming+' meals coming · waiting '+clockTime(world.time-r.hungrySince):
        r.queen?r.clutch.length+' eggs in clutch · '+world.queen.laid+' laid · '+world.queen.delivered+' delivered':r.type==='patch'?(r.flush&&!r.flush.reportedAt?'Awaiting fresh report · '+r.crossed+' at gate':
          r.nextFlushAt?'Resting · Recheck after '+clockTime(r.nextFlushAt):r.known?r.stock+' left · '+r.reserved+' claimed · '+r.crossed+' at gate':'Awaiting scout report'):
        site?r.work+' / '+r.need+' soil loads removed · '+r.crew+' assigned':
        ({garden:(r.water?r.water.length+(r.water.length===1?' drop · ':' drops · '):'')+(r.beds?r.beds.length+' beds · ':'')+r.stock+(r.stock===1?' fungus portion':' fungus portions')+' · '+r.waste+(r.waste===1?' scrap':' scraps'),store:r.stock+(r.stock===1?' stored leaf':' stored leaves'),
          waste:r.stock+' scraps · '+r.spoil+' soil loads',nursery:r.brood+' brood · '+r.stock+(r.pantry?.openedAt?' / 32 meals':r.stock===1?' meal':' meals'),
          gate:grove?world.grove.crossed+' cuttings through the gate':stats.harvested+' leaves gathered',junction:r.traffic+' journeys'})[r.type]+
          (r.type==='nursery'?(r.hungrySince!=null?' · waiting '+clockTime(world.time-r.hungrySince):' · '+r.emerged+' emerged'):r.type==='junction'||!r.id?'':' · '+r.deliveries+(r.deliveries===1?' delivery':' deliveries'));
    }else{
      label=deepest+' levels  /  '+nest.filter(r=>r.open&&r.type!=='gate'&&r.type!=='junction').length+' chambers';
      title=(world.renewal?.active??ants.length).toLocaleString('en-US')+' workers';
      detail=moving+' moving · '+ants.filter(a=>a.cargo).length+' carrying · '+stats.born+' emerged';
    }
    if(huskView()){
      const n=world.narrows;
      label='Surface · Piper trail';
      title='Fallen pod';
      detail=n.passedIn+' homebound · '+n.passedOut+' outward · '+n.diverted+' diverted';
    }
    if(bridgeView()){
      const b=world.timber;
      label='Surface · Guava ford';
      title=b.openedAt?'Bridge open':'Twig bridge';
      detail=b.laid+' / 12 laid · '+b.crew+' building · '+(ford.closed?'High water':'Low water');
    }
    if(room?.type==='gate'&&world.east&&room.open){
      const side=world.east;
      detail=room.east?side.crossed+' cuttings through · '+side.delivered+' stored':
        (world.grove.crossed-side.crossed)+' cuttings through the main gate';
    }
    if(overlook){
      label=parade?'Surface · '+rooms[parade.trail].name:'Surface · Piper trail';
      title=parade?'Leaf parade':'Trail overlook';
      if(parade){
        const stream=ants.filter(a=>!a.retiredAt&&a.edge===parade.trail&&(a.moving||a.cargo));
        detail=stream.length+' on this trail · '+stream.filter(a=>a.cargo==='leaf').length+' carrying leaves · Tap to ride';
      }else detail=moving.toLocaleString('en-US')+' moving colony-wide · Tap a worker to ride';
    }
    const cup=room&&surfaceCup(room);
    if(cup&&['catchment','cistern'].includes(story?.branch)){
      title=room.name+' · Rain basin';
      const c=cup;
      detail=c.stock+' / '+c.capacity+' drops · '+c.reserved+' promised';
    }
    put('deepLocation',label);put('deepSubject',title);put('deepDetail',detail);
  }
  function draw(dt){
    if(sectionOn)return drawSection(dt);
    const shot=film?.shot;
    if(huskView()){tx=huskCenter.x;ty=huskCenter.y}
    else if(bridgeView()||shot?.kind==='bridge'){tx=ford.x;ty=ford.y}
    else if(!inside&&['overlook','aerial'].includes(shot?.kind)){tx=0;ty=-110}
    else if(follow){tx=poses[follow.id].x;ty=poses[follow.id].y}
    else if(room){const p=face(room);tx=p.x;ty=p.y}
    if(inside){
      x=tx;y=ty;z=tz;
      try{
        if(walking){
          lens.draw(walker.pose(),poses.slice(1),world.time+phase,dt,0,true,sky);
          return;
        }
        let subject=follow?poses[follow.id]:room;
        if(shot?.kind==='overlook'||shot?.kind==='aerial'){
          subject={...rooms[0],pulse:shot.kind,duration:shot.seconds,trail:rooms[shot.trail]};
        }
        if(huskView())subject={...huskCenter,id:217,type:'patch',huskCenter:true};
        if(!follow&&room?.shoots&&story?.branch==='shoots'&&story.following&&!film?.on)subject={...room,seedlings:true};
        if(bridgeView()||shot?.kind==='bridge')subject={x:ford.x,y:ford.y,id:room.id,type:'patch',bridge:true};
        if(overlook||world.highway&&story?.branch==='highway'&&story.following&&room?.id===0&&!film?.on)subject={...rooms[0],panorama:true,seconds:sweepTime,parade:overlook?parade:null};
        if(!film?.on&&follow?.bankAt&&story?.line){
          subject={...subject,queue:true};
        }
        if(!film?.on&&!follow&&story?.branch==='works'&&room?.id===108&&room.stock){
          subject={...room,comb:deepStockSlot(room,0,12,.58)};
        }
        if(!film?.on&&!follow&&story?.branch==='mature'&&story.following){
          const b=world.mature.first;
          if(b&&room?.id===b.room&&!b.rounds[0].readyAt)subject={...room,culture:b};
        }
        if(!film?.on&&!follow&&world.cistern&&['cistern','catchment'].includes(story?.branch)&&room){
          const c=surfaceCup(room),d=story.branch==='catchment'?world.catchment.basins[1].first:world.cistern.first;
          const bed=room.beds?.find(b=>b.waterId&&b.waterId===d?.cargoId);
          if(bed&&story.following)subject={...room,culture:bed};
          else if(c||room.water)subject={...room,cup:deepWaterCup(room,c)};
        }
        if(world.city&&room?.id===62&&!follow&&!film?.on&&room.open)subject={...room,cathedral:true};
        if(room?.pantry&&!film?.on&&!follow&&(room.pantry.cut||room.pantry.crew))
          subject={...room,shelf:true};
        const egg=story?.branch==='minims'?world.minims.commit:story?.branch==='shuttle'?world.shuttle.first?.egg:story?.branch==='renewal'?world.renewal.first?.egg:world.queen?.first;
        if(!film?.on&&!follow&&(story?.branch==='egg'||story?.branch==='shuttle'||story?.branch==='renewal'||story?.branch==='minims')&&(egg?.deliveredAt||egg?.minim)&&!egg.bornAt&&room?.id===egg.room){
          const index=room.eggs.indexOf(egg);
          if(index>=0)subject={...room,cradle:deepCradle(room,index,world.time+phase)};
        }
        lens.draw(subject,poses.slice(1),world.time+phase,paused&&!film?.on?1:dt,film?.motion||0,false,sky);
        locator();describe();return;
      }catch(error){
        console.warn(error);perspective(false);message('3D interrupted · Cutaway active');
      }
    }
    const ease=1-Math.exp(-dt*7);
    z*=Math.pow(tz/z,ease);
    x+=(tx-x)*ease;y+=(ty-y)*ease;
    if(follow&&z>tz*.98){
      x+=(tx-x)*Math.min(1,dt*rate*22);
      y+=(ty-y)*Math.min(1,dt*rate*22);
    }
    if(follow&&Math.hypot(tx-x,ty-y)*z>Math.min(w,h)*.3&&z>tz*.94){x=tx;y=ty}
    const left=x-w/(2*z),right=x+w/(2*z),top=y-h/(2*z),bottom=y+h/(2*z);
    ctx.setTransform(z*dpr,0,0,z*dpr,-left*z*dpr,-top*z*dpr);
    earth(ctx,{left,right,top,bottom,scale:z,targetScale:tz});
    if(groveArt&&top<0)groveArt(ctx,{left,right,top,bottom,scale:z,targetScale:tz,time:world.time+phase});
    if(world.narrows&&top<0)deepHuskMap(ctx,rooms,world.time+phase,z);
    if(world.shoots&&top<0)deepSproutMap(ctx,rooms,world.time+phase,z);
    if(world.cistern&&top<0){
      for(const b of world.catchment?.basins??[world.cistern]){
        if(rooms[b.source].known)life.cup(ctx,rooms[b.source],b,world.time+phase);
      }
    }
    if(ford&&top<0)deepRainMap(ctx,rooms,world.time+phase,z);
    if(world.timber&&top<0)deepTimberMap(ctx,ford);
    spoil(ctx,{left,right,top,bottom,scale:z},poses,world.time+phase);
    const time=world.time+phase;
    for(const r of rooms){
      if(!r.open||r.type==='patch'||r.spur||r.x+r.rx*2<left||r.x-r.rx*2>right||r.y+r.ry*2<top||r.y-r.ry*2>bottom)continue;
      life.room(ctx,r,time,z);
      // At map scale, each ring is a nursery that actually missed a
      // feeding. The regular room view exposes its exact waiting time.
      if(world.triage&&r.hungrySince!=null&&z<1.25){
        const urgent=world.time-r.hungrySince>=120;
        ctx.save();
        ctx.globalAlpha=Math.min(1,(1.25-z)*2);
        ctx.strokeStyle=urgent?'#ff9464':'#ffda94';
        ctx.lineWidth=(urgent?2.25:1.25)/z;
        ctx.beginPath();ctx.ellipse(r.x,r.y,r.rx,r.ry,0,0,Math.PI*2);
        ctx.stroke();ctx.restore();
      }
    }
    for(const a of ants){
      const p=poses[a.id];
      if(a===follow||p.x<left-20||p.x>right+20||p.y<top-20||p.y>bottom+20)continue;
      life.ant(ctx,p,time,z);
    }
    if(follow){
      const p=poses[follow.id];
      ctx.save();ctx.translate(p.x,p.y);
      ctx.lineWidth=1.8/z;ctx.strokeStyle='#f4ffaeef';
      const radius=Math.max(10,17/z);
      for(let i=0;i<4;i++){
        ctx.beginPath();ctx.arc(0,0,radius,i*Math.PI/2+.43,i*Math.PI/2+1.14);ctx.stroke();
      }
      ctx.restore();
      life.ant(ctx,p,time,z);
    }
    for(const id of session.pins){
      if(!ants[id-1].retiredAt)deepPinFlag(ctx,poses[id],z);
    }
    if(room&&!room.open){
      const p=face(room);
      ctx.lineWidth=2/z;ctx.strokeStyle='#f2c585';ctx.beginPath();
      ctx.arc(p.x,p.y,Math.max(23,32/z),-Math.PI/2,Math.PI*(room.progress*2-.5));ctx.stroke();
    }
    locator();describe();
  }
  // A resting crop can be more than an hour from its next scout. Run
  // the same clock in short slices, keeping cancellation responsive.
  async function seekHarvest(stop,challenge=false){
    const panel=document.createElement('dialog');
    panel.id='seasonSeek';panel.className='glass expLoad';
    panel.innerHTML='<h2>'+(challenge?'Before the rain':story?.branch==='drain'?'Service gallery':story?.branch==='pantry'?'Nursery pantries':story?.branch==='minims'?'Small nurses':story?.branch==='narrows'?'Fallen pod':story?.branch==='shoots'?'Piper sprouts':story?.branch==='monsoon'?'Second rain':world.city?'Forest settlement':story?.branch==='timber'?'Twig bridge':story?.branch==='east'?'East entrance':story?.branch==='highway'?'Piper highway':story?.branch==='catchment'?'Two rain trails':story?.branch==='cistern'?'Catch the rain':story?.branch==='passage'?'The crosscut':story?.branch==='mature'?'Following a harvest':story?.branch==='district'?'Following a nurse':story?.branch==='shuttle'?'Following a courier':story?.branch==='balance'?'Following relief':story?.branch==='paths'?'Following a scout':world.crossing&&['inbound','outbound'].includes(story?.branch)?'Waiting at the ford':story?.branch==='renewal'?'Changing shifts':story?.branch==='works'?'Excavating level 12':story?.branch==='diner'?'Following the worker':'Following Piper')+'</h2><span role="status"></span><button>Stop here</button>';
    document.body.append(panel);
    const stamp=panel.querySelector('span'),start=world.time;
    panel.querySelector('button').onclick=()=>panel.close();
    panel.showModal();
    try{
      while(panel.open&&!stop()&&world.time<start+7200){
        const deadline=performance.now()+32;
        do{world.tick()}while(!stop()&&world.time<start+7200&&performance.now()<deadline);
        stamp.textContent=clockTime(world.time)+' · '+(world.renewal?.active??ants.length)+' workers · '+stats.delivered+' deliveries';
        await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(!stop()&&panel.open)message('Still waiting · Advanced two hours');
    }finally{
      panel.remove();phase=0;savePoses();interpolate();dirty=true;
    }
  }
  let notified=!!world.preparation?.result;
  function run(now){
    if($('seasonSeek')?.open){requestAnimationFrame(run);return}
    const dt=prev?Math.min(.25,Math.max(0,(now-prev)/1000)):0;prev=now;
    if(!paused&&!document.hidden){
      if(overlook&&!matchMedia('(prefers-reduced-motion: reduce)').matches)sweepTime+=dt;
      phase+=rate*dt;
      const opened=stats.opened;
      while(phase>=1){savePoses();world.tick();phase--}
      if(stats.opened!==opened){
        const newest=rooms.filter(r=>r.openedAt!==undefined).sort((a,b)=>b.openedAt-a.openedAt)[0];
        message(name(newest)+' opened');
        if(wide&&$('deepList').hidden)overview();
      }
      interpolate();story?.update();dirty=true;
    }
    if(world.preparation?.result&&!notified){
      notified=true;
      message('20:00 · '+(world.preparation.result.passed?'Goals met':'Time is up')+' · Explore → Before the rain');
    }
    film?.tick(dt);
    if(walking&&!document.hidden&&!$('deepAtlas')?.open&&!$('fieldAlbum')?.open){
      if(walker.pose().moving&&!walkUI.held){
        walker.update(dt,20);dirty=true;
      }
      walkUI.update();
    }
    if(dirty||Math.hypot(tx-x,ty-y)*z>.05||Math.abs(tz-z)>.0001){
      draw(dt);dirty=false;
    }
    if($('deepAtlas')?.open)atlas.draw();
    if(toast<now)$('deepPop').hidden=true;
    requestAnimationFrame(run);
  }
  size();overview();
  // Start between the inner shafts on narrow screens. The locator shows
  // both outer shafts and the overview control still fits all four.
  if(!mode&&h>w*1.35){
    wide=false;
    aim(0,ty+130,Math.min(w/1850,(h-180)/(ty*2+130)));
  }
  if(guided||grove){
    story=deepStory({world,trace,divide:()=>$('rainOrder').click(),water:()=>$('waterOrder').click(),walkPassage:r=>startWalk(r.parent,r.join),farm:()=>$('farmOrder').click(),dispatch:()=>$('dispatchOrder').click(),court:()=>$('staffQueen').click(),relief:()=>$('relieve').click(),plan:()=>$('planRoutes').click(),line:params.has('line'),outbound:params.has('outbound'),ration:world.sustain&&params.has('ration'),piper:world.season&&params.has('piper'),newborn:emerge?ants[1209]:null,scout:session.scout,refresh:()=>{dirty=true},focus:(worker,dest)=>worker?ride(worker):visit(dest),
      seek:(stop,harvest)=>{
        speed(0);
        if(harvest)return seekHarvest(stop);
        for(let i=0;i<900&&!stop();i++)world.tick();
        phase=0;savePoses();interpolate();
        if(!stop())message('Still waiting · Advanced 15 minutes');
      }});
    if(!view&&world.monsoon&&params.has('drop'))story.monsoon();
    else if(!view)story.update(true);
  }
  if(view){
    if(view.ant)ride(ants[view.ant-1]);
    else if(view.room>=0)visit(rooms[view.room]);
    story?.restore(view);
  }
  if(enterEarly||!view&&range&&params.has('overview'))overview();
  if(!view&&world.narrows&&params.has('pod'))visit(rooms[217]);
  if(!view&&world.pantry&&params.has('shelf')){
    const r=rooms[Number(params.get('shelf'))];
    if(r?.open&&r.pantry)visit(r);
  }
  if(!view&&world.city&&params.has('vault')&&rooms[62].open)visit(rooms[62]);
  if(!view&&world.city&&params.has('veil'))visit(rooms[78]);
  if(!view&&giant&&params.has('root'))visit(rooms[76]);
  if(!view&&giant&&params.has('geode'))visit(rooms[23]);
  if(!view&&grove&&params.has('id'))ride(ants[Number(params.get('id'))-1]);
  if(mode==='dig')dig();
  if(mode==='follow')findWorker('forager');
  if(mode==='room'||mode==='ant'){
    const id=Number(params.get('id'));
    if(mode==='ant')ride(ants.find(a=>a.id===id));
    else if(rooms[id]?.open||frontier().includes(rooms[id]))visit(rooms[id]);
  }
  x=tx;y=ty;z=tz;
  if(view?view.inside:params.has('3d'))toggleView();
  speed(view||params.has('pause')?0:1);
  if(view&&parked?.active)backWalk();
  if(!view&&params.has('walk'))startWalk(Number(params.get('walk')),params.has('to')?Number(params.get('to')):undefined,Number(params.get('steps')));
  if(!view&&(params.has('atlas')||world.history&&params.has('history')))openAtlas(params.has('history'));
  else if(!view&&!walking&&params.has('cinema')){
    startFilm();
    if(params.has('clean'))film.clean(true);
  }
  if(world.expedition){
    const show=deepPaths({world,openMenu:menu,scout:session.scout,
      pause:()=>{film?.stop();speed(0)},
      order:()=>story.paths()});
    $('planRoutes').onclick=show;
    if(!view&&!walking&&!film?.on&&!$('deepAtlas')?.open&&
      (params.has('plan')||!world.balance&&!params.has('start')&&!params.has('via')))show();
  }
  if(world.balance){
    const open=deepRelief(world,()=>{menu(false);film?.stop();speed(0)},()=>story.balance());
    $('relieve').onclick=open;
    if(!view&&!walking&&!film?.on&&!$('deepAtlas')?.open&&!$('paths')?.open&&
      (params.has('staff')||!world.shuttle&&!params.has('start')&&!params.has('relief')))open();
  }
  if(world.shuttle){
    const open=deepCourt(world,()=>{menu(false);film?.stop();speed(0)},()=>story.shuttle(),ride);
    $('staffQueen').onclick=open;
    if(!view&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&
      (params.has('court')||!world.district&&!params.has('start')&&!params.has('crew')))open();
  }
  if(world.district){
    const open=deepDistrict(world,()=>{menu(false);film?.stop();speed(0)},()=>story.district());
    $('dispatchOrder').onclick=open;
    if(!view&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&
      (params.has('routes')||!world.mature&&!params.has('start')&&!params.has('dispatch')))open();
  }
  function panorama(stream=false){
    menu(false);film?.stop();visit(rooms[0]);
    if(!inside)toggleView();
    parade=stream?deepParade(rooms,ants):null;
    overlook=inside;sweepTime=0;dirty=true;
  }
  if(world.cistern){
    $('trailLook').onclick=()=>panorama();
    $('watchParade').onclick=()=>panorama(true);
    if(!view&&!walking&&!film?.on&&params.has('parade'))panorama(true);
    else if(!view&&!walking&&!film?.on&&params.has('overlook'))panorama();
    const open=deepCistern(world,()=>{menu(false);film?.stop();speed(0)},()=>story.cistern(),ride,visit);
    $('waterOrder').onclick=open;
    if(!view&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&params.has('watercrew'))open();
  }
  if(world.timber)$('timberOrder').onclick=()=>{menu(false);film?.stop();story.timber()};
  if(world.east)$('eastOrder').onclick=()=>{menu(false);film?.stop();story.east()};
  if(world.highway)$('roadOrder').onclick=()=>{menu(false);film?.stop();story.highway()};
  if(world.catchment){
    const open=deepCatchment(world,{pause:()=>{menu(false);film?.stop();speed(0)},
      focus:()=>story.catchment(),ride,visit,water:()=>$('waterOrder').click(),panorama});
    $('rainOrder').onclick=open;
    if(!view&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&params.has('basins'))open();
  }
  if(world.mature){
    const open=deepFarm(world,()=>{menu(false);film?.stop();speed(0)},()=>story.mature(),ride);
    $('farmOrder').onclick=open;
    if(!view&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&params.has('farm'))open();
  }
  if(world.preparation){
    const show=deepPreparation({world,
      pause:()=>{menu(false);film?.stop();speed(0)},
      watch:()=>{story.update();speed(rate)},
      seed:session.seed,policyChanged:()=>{story.update();dirty=true},
      visit:key=>{
        if(key==='dig'){
          if(rooms[103].open)visit(rooms[103]);else story.works();
        }else if(key==='shift')story.renewal();
        else if(rooms[220].known)visit(rooms[220]);
        else story.search();
        if(!inside)toggleView();
        speed(1);
      },
      advance:async end=>{
        await seekHarvest(()=>world.time>=end,true);
        story.update();dirty=true;
      }
    });
    $('prepOpen').onclick=show;
    if(!walking&&!$('deepAtlas')?.open&&!film?.on&&(!view||params.has('goals')))show();
  }
  if(!view&&!enterEarly&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&params.has('strata')){
    openSection(clamp(parseInt(params.get('strata'),10)||0,0,giant?12:8));
  }
  if(world.city){
    const controls={
      halt(){menu(false);film?.stop();const old=paused?0:rate;speed(0);return old},
      resume(n){speed(n);story.update();dirty=true},
      watch(id){
        if(id==='pantry'||id==='monsoon'||id==='shoots'||id==='narrows'||id==='minims'){
          story[id]();
          if(!inside)toggleView();
          return;
        }
        $(id).click();
        if(['watchWorks','eastOrder','roadOrder','timberOrder','watchLink'].includes(id)&&!inside)toggleView();
      },
      save:()=>$('expSave').click(),
      advance:async end=>{await seekHarvest(()=>world.time>=end);story.update();dirty=true}
    };
    const projects=deepProjects(session,controls);
    const roster=deepRoster(world,{pause:controls.halt,resume:controls.resume,advance:controls.advance,ride:mount,projects});
    $('cityRoster').onclick=()=>{ $('cityReturn').click();roster() };
    $('showLabor').onclick=roster;
    $('cityOpen').onclick=projects;
    $('deepList').querySelectorAll('a[href^="?deep="]:not([href="?deep=explore"])').forEach(n=>n.remove());
    $('deepList').prepend($('showLabor'),$('pinBrowse'),$('expSave'),$('expArchive'),$('expResume'),$('deepSky'),$('strataOpen'),$('startFilm'),$('resumeWalk'),$('startWalk'));
    if(!view&&!enterEarly&&!walking&&!film?.on&&!document.querySelector('dialog[open]')){
      if(params.has('labor'))roster();
      else if(params.has('projects'))projects();
    }
  }
  const openBook=deepPins(session,{
    name,jobs,cargo,
    halt(){menu(false);film?.stop();const prior=paused?0:rate;speed(0);return prior},
    resume(n){speed(n);dirty=true},
    watch(a){ride(a);if(!inside)toggleView()},
    save:()=>$('expSave').click()
  });
  $('pinOpen').onclick=$('pinBrowse').onclick=()=>openBook(follow);
  if(!view&&!enterEarly&&!walking&&!film?.on&&!document.querySelector('dialog[open]')&&params.has('book')){
    openBook(ants[Number(params.get('book'))-1]||follow);
  }
  requestAnimationFrame(run);
}
