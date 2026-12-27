// One colony, one clock. All orders pass through the same replay-aware
// setters as their individual guides. This sheet pauses the clock until the player advances or returns.
function deepProjects(session,{halt,resume,watch,save,advance}){
  const w=session.world,{rooms,grove,link,works,east,highway,timber,cistern,catchment,mature,shoots}=w;
  const page=document.createElement('dialog');
  page.id='cityPanel';page.setAttribute('aria-labelledby','cityTitle');
  page.innerHTML=`
    <div id="cityBody">
      <header><div><small>Forest settlement · <time></time></small><h2 id="cityTitle">Colony projects</h2></div>
        <div id="cityCounts"></div><button id="cityRoster">Workers</button><button id="cityExit" aria-label="Return to colony">×</button></header>
      <div class="cityScene"><canvas aria-hidden="true"></canvas><div id="cityWeather"></div></div>
      <div class="cityGroups">
        <section><h3>Below ground <em>One route priority</em></h3><div id="cityDigs"></div></section>
        <section><h3>Forest floor <em>Separate crews</em></h3><div id="cityTrails"></div></section>
      </div>
      ${w.monsoon?`<div id="cityStorm"><span></span>
        <button data-watch="rainOrder">Inspect cups</button>
        <button data-watch="monsoon">Follow drop</button></div>`:''}
      <div id="citySupply">
        <label>Water carriers<select id="cityWater"><option value="0">Off</option><option>600</option><option>1500</option><option>3000</option></select></label>
        <label>Rain goes to<select id="citySplit"><option value="50">Both cups</option><option value="0">Piper</option><option value="100">Second cup</option></select></label>
        <label>Extra harvests<select id="cityBeds"><option value="0">Off</option><option value="1">One</option><option value="2">Two</option></select></label>
        <button data-watch="waterOrder">Water crew</button><button data-watch="farmOrder">Fungus beds</button>
      </div>
      <p id="cityNote" role="status"></p>
    </div>
    <footer><button id="citySave">Save</button><button data-watch="strataOpen">Depth view</button>
      <button id="cityStep">+2 min</button><button class="cityHot" id="cityReturn">Return</button></footer>`;
  document.body.append(page);
  const $=id=>page.querySelector('#city'+id);
  const f=grove.ford,cut=rooms[link.room],gate=rooms[east.room];
  let prior=0;
  function render(status=''){
    const old=document.activeElement?.id;
    page.querySelector('time').textContent=clockTime(w.time);
    $('Counts').innerHTML='<b>'+w.renewal.active.toLocaleString('en-US')+' workers</b> · '+w.ants.filter(a=>a.moving).length.toLocaleString('en-US')+' moving';
    $('Weather').textContent=w.time<f.start?'Rain in '+clockTime(f.start-w.time):
      f.closed?(timber.openedAt?'Bridge open · High water':(w.crossing.inbound.length+w.crossing.outbound.length)+' waiting at the ford'):
      w.time<f.end?'Rain · Ford passable':'After the storm';
    deepCityRibbon(page.querySelector('canvas'),w);
    $('Split').options[2].textContent=catchment.openedAt===null?'Second cup':'Inga';
    const full=session.orderCount>=deepOrderLimit;
    const busy=east.enabled||link.enabled||works.enabled||w.priority!==-1;
    const blocked=!rooms[cut.parent].open||!rooms[cut.join].open;
    const sites=works.sites.map(s=>rooms[s.room]);
    const sum=key=>sites.reduce((n,r)=>n+r[key],0);
    const m=w.monsoon;
    const after=(!m||m.prior)&&w.time>f.crest&&!f.closed;
    if(m){
      if(!m.prior&&w.time>=f.end)$('Weather').textContent='Rain returns in '+clockTime(m.start-w.time);
      $('Storm').querySelector('span').textContent=m.prior?
        'Storm 2 · '+m.collected+' caught · '+m.delivered+' stored · '+m.fruited+' portions':
        'Second rain at '+clockTime(m.start)+' · Earlier drops stay in line';
    }
    const shelves=w.pantry;
    let pantry='';
    if(shelves){
      const open=rooms.filter(r=>r.type==='nursery'&&r.open);
      const count=k=>open.reduce((n,r)=>n+r[k],0);
      const hungry=open.filter(r=>r.hungrySince!=null).length;
      pantry='<article><div><h4>Nursery pantries <i>'+shelves.opened+' built</i></h4>'+
        '<p>8 soil loads per nursery add 16 meal slots. '+shelves.crew+' digging · '+shelves.work+' loads removed</p>'+
        '<p>'+count('stock')+' stored + '+count('incoming')+' on the way / '+16*(open.length+shelves.opened)+' slots · '+hungry+' waiting for food</p></div>'+
        '<button data-watch="pantry">Watch</button><button id="cityShelves" aria-pressed="'+shelves.enabled+'"'+
        (full?' disabled':'')+'>'+(shelves.enabled?'Pause':'Dig')+'</button></article>';
    }
    if(w.dispatch){
      const guard=w.dispatch.enabled;
      pantry+='<article><div><h4>Garden meals <i>'+(w.reserveBrood?'Brood first':guard?'Share':'Fill')+'</i></h4>'+
        '<p>'+(w.reserveBrood?'Turn off the brood reserve in Explore to share meals.':
          'Share keeps the last two free portions for adults and ordinary or urgent feeds once a pantry has 16 meals booked or stored.')+'</p>'+
        '<p>'+w.stats.adultMeals+' adult meals · '+w.stats.tired+' tired</p></div>'+
        '<button id="cityDining" aria-pressed="'+guard+'"'+(full||w.reserveBrood?' disabled':'')+'>'+(guard?'Fill':'Share')+'</button></article>';
    }
    const nursing=w.minims;
    const policy=nursing?'<article><div><h4>Small nurses <i>'+nursing.born+' born</i></h4>'+
      '<p>Choose at first meal · 6 meals for small nurses, 8 for regular workers. Small nurses cannot dig or forage.</p>'+
      '<p>'+nursing.committed+' committed · '+nursing.delivered+' portions delivered</p></div>'+
      '<button data-watch="minims">Watch</button><button id="citySmall" aria-pressed="'+nursing.enabled+'"'+
      (full?' disabled':'')+'>'+(nursing.enabled?'Standard':'Small')+'</button></article>':'';
    const squeeze=w.narrows;
    const pod=squeeze?'<article><div><h4>Fallen pod <i>'+squeeze.peak+' peak queue</i></h4>'+
      '<p>'+squeeze.inbound.length+' inbound · '+squeeze.outbound.length+' outbound waiting · '+squeeze.diverted+' diverted</p>'+
      '<p>Send new outbound foragers around the pod.</p></div>'+
      '<button data-watch="narrows">Watch</button><button id="cityDetour" aria-pressed="'+squeeze.enabled+'"'+
      (full?' disabled':'')+'>'+(squeeze.enabled?'Direct':'Divert')+'</button></article>':'';
    let sprouts='';
    if(shoots){
      const {clusters,paid,booked,target,saved}=shoots;
      const done=!!rooms[shoots.room].flush;
      const delivered=key=>clusters.filter(c=>c[key]?.deliveredAt!=null).length;
      const goal=Math.max(booked,target);
      const progress=done?'Second crop grown':booked?
        delivered('water')+' water · '+delivered('compost')+' compost delivered':
        'Pair 1 water with 1 compost per bed';
      const effect=saved?saved+'s saved':done?'No time saved':'Up to 2 min earlier per bed';
      sprouts='<article id="citySprouts"><div><h4>Piper sprouts <i>'+(goal?paid+' / '+goal+' ready':'Off')+'</i></h4>'+
        '<p id="cityShootProgress">'+progress+' · '+effect+'</p>'+
        '<progress aria-label="Piper beds supplied" max="'+(goal||4)+'" value="'+paid+'"></progress></div>'+
        '<button data-watch="shoots" aria-label="Watch Piper sprouts">Watch</button>'+
        '<label>Beds<select id="cityShoots" aria-label="Piper bed target" aria-describedby="cityShootProgress"'+
        (done||full?' disabled':'')+'><option value="0">Off</option><option>1</option><option>2</option><option>3</option><option>4</option></select></label></article>';
    }
    const action=(id,title,n,total,job,info,who,lock=false)=>{
      const done=n===total;
      const text=done?'Done':job.enabled?'Pause':lock?'Held':'Start';
      return '<article><div><h4>'+title+' <i>'+n+' / '+total+'</i></h4><p>'+info+'</p>'+
        '<progress value="'+n+'" max="'+total+'"></progress></div>'+
        '<button data-watch="'+who+'" aria-label="Watch '+title+'">Watch</button>'+
        '<button id="city'+id+'" aria-label="'+text+' '+title+'" aria-pressed="'+!!job.enabled+
        '"'+(done||lock||full?' disabled':'')+'>'+text+'</button></article>';
    };
    $('Digs').innerHTML=pantry+policy+action('East','East entrance',gate.work,gate.need,east,
      gate.open?east.delivered+' cuttings stored via the east gate':
      east.commissioned==null?'Dig a second way home after a scout report':gate.crew+' assigned · Shorter eastern returns',
      'eastOrder',!east.enabled&&(busy||gate.work+gate.crew>=gate.need))+
      action('Cut',w.drain?'Service gallery':'Agate crosscut',cut.work,cut.need,link,cut.open?link.crossings+' crossings':
        blocked?'Waiting for both galleries':cut.crew+' assigned · Join galleries '+cut.parent+' and '+cut.join,
        'watchLink',!link.enabled&&(busy||blocked||cut.work+cut.crew>=cut.need))+
      action('Deep','Deep garden',sum('work'),sum('need'),works,
        works.stage===-1?'Garden 108 is open':sum('crew')+' assigned · Open garden 108 on level 12',
        'watchWorks',!works.enabled&&busy);
    $('Trails').innerHTML=pod+action('Road','Piper highway',highway.delivered,24,highway,
      highway.opened+' of 3 sections clear · 35% faster there','roadOrder')+
      action('Bridge','Twig bridge',timber.laid,12,timber,timber.openedAt?'Both banks connected':
        after?'Water receded':timber.crew+' building · Cross during the flood','timberOrder',
        after||!timber.enabled&&timber.laid+timber.crew>=timber.need)+sprouts+
      '<div class="cityLedger"><b>'+w.stats.delivered.toLocaleString('en-US')+' cuttings stored</b> · '+cistern.delivered+' drops delivered'+(shoots?' · ':'<br>')+
        w.stats.born+' emerged · '+w.stats.tired+' tired</div>';
    if(shelves)$('Shelves').onclick=()=>{
      w.setPantry(!shelves.enabled);
      render(shelves.enabled?'Up to 48 diggers will carve shelves.':'Assigned diggers finish their loads. Open pantries stay in use.');
    };
    if(w.dispatch)$('Dining').onclick=()=>{
      w.setDispatch(!w.dispatch.enabled);
      render(w.dispatch.enabled?'Existing orders stand. Extra bookings now wait at low stock.':'All free portions can supply the extended shelves.');
    };
    if(nursing)$('Small').onclick=()=>{
      w.setMinims(!nursing.enabled);render('New first meals now raise '+(nursing.enabled?'small nurses.':'regular workers.'));
    };
    if(squeeze)$('Detour').onclick=()=>{
      w.setBypass(!squeeze.enabled);render(squeeze.enabled?'New outbound foragers take the shoulder.':'New outbound foragers join the queue.');
    };
    if(shoots){
      const el=$('Shoots');
      el.value=shoots.target;
      el.onchange=()=>render(w.setShoots(+el.value)?
        'Each bed needs one water trip and one compost trip. Assigned pairs finish both trips.':'Setting unchanged.');
    }
    for(const [id,job,fn] of [['East',east,w.setEast],['Cut',link,w.setLink],['Deep',works,w.setProject],
      ['Road',highway,w.setHighway],['Bridge',timber,w.setTimber]]){
      $(id).onclick=()=>render(fn(!job.enabled)?(job.enabled?'Order placed.':'Paused. Workers finish their current loads.'):'That crew is already committed.');
    }
    for(const [id,value,fn] of [['Water',cistern.limit,w.setCistern],['Split',catchment.share,w.setCatchment],['Beds',mature.level,w.setTending]]){
      const el=$(id);el.value=value;
      el.disabled=full||id==='Split'&&w.time>=(m?.end??f.end);
      el.onchange=()=>render(fn(+el.value)?'New assignments use this setting. Current loads continue.':'Setting unchanged.');
    }
    $('Note').textContent=full?'Order limit reached. Save before making further changes.':
      session.orderCount>480?(deepOrderLimit-session.orderCount)+' orders left in this save.':
      status||(w.priority!==-1?'Release room '+w.priority+' in Excavation to switch digs.':
      'Pause a dig to choose another. Crews finish loads already assigned.');
    $('Step').disabled=w.time>=10800;
    $('Save').disabled=w.time>10800||session.orderCount>deepOrderLimit;
    if(old&&page.open)page.querySelector('#'+old)?.focus({preventScroll:true});
  }
  function close(play=true){
    page.close();resume(play?prior:0);
  }
  function open(){
    if(page.open)return;
    prior=halt();page.showModal();render();$('Body').scrollTop=0;
  }
  page.oncancel=e=>{e.preventDefault();close()};
  $('Exit').onclick=$('Return').onclick=()=>close();
  $('Save').onclick=()=>{close();save()};
  $('Step').onclick=async()=>{
    const was=prior;close(false);
    await advance(Math.min(10800,w.time+120));
    open();prior=was;
  };
  page.onclick=e=>{
    const id=e.target.closest('[data-watch]')?.dataset.watch;
    if(id){close(false);watch(id)}
  };
  window.addEventListener('resize',()=>{if(page.open)deepCityRibbon(page.querySelector('canvas'),w)});
  return open;
}
