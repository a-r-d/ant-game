// One expedition is the seed and the player's orders in simulation order.
// The UI owns storage. Nothing in this module reads or writes a browser slot.
const deepReplayLimit=7200,deepOrderLimit=512,deepPinLimit=8;
function deepRequire(ok,message='Invalid expedition save'){
  if(!ok)throw Error(message);
}
function deepInt(n,min,max){
  return Number.isSafeInteger(n)&&n>=min&&n<=max;
}
function deepShape(value,fields){
  return value!==null&&typeof value==='object'&&!Array.isArray(value)&&
    Object.keys(value).length===fields.length&&fields.every(k=>Object.hasOwn(value,k));
}
function deepLivingMode(mode){return mode==='rangeLiving'||mode==='rainLiving'}
function deepPantryMode(mode){return mode==='rainPantry'||mode==='rainDrain'}
function deepMinimMode(mode){return mode==='rainMinims'||deepPantryMode(mode)}
function deepNarrowsMode(mode){return mode==='rainNarrows'||deepMinimMode(mode)}
function deepShootsMode(mode){return mode==='rainShoots'||deepNarrowsMode(mode)}
function deepMonsoonMode(mode){return mode==='rainMonsoon'||deepShootsMode(mode)}
function deepCityMode(mode){return mode==='rainCity'||deepMonsoonMode(mode)}
function deepTimberMode(mode){return mode==='rainTimber'||deepCityMode(mode)}
function deepEastMode(mode){return mode==='rainEast'||deepCityMode(mode)}
function deepHighwayMode(mode){return mode==='rainHighway'||deepEastMode(mode)}
function deepCatchmentMode(mode){return mode==='rainCatchment'||deepHighwayMode(mode)}
function deepCisternMode(mode){return mode==='rainCistern'||deepCatchmentMode(mode)}
function deepPassageMode(mode){return mode==='rainPassage'||deepCisternMode(mode)}
function deepMatureMode(mode){return mode==='rainMature'||deepPassageMode(mode)}
function deepDistrictMode(mode){return mode==='rainDistrict'||deepMatureMode(mode)}
function deepShuttleMode(mode){return mode==='rainShuttle'||deepDistrictMode(mode)}
function deepBalanceMode(mode){return mode==='rainBalance'||deepShuttleMode(mode)}
function deepPathsMode(mode){return mode==='rainPaths'||deepBalanceMode(mode)}
function deepCrossingMode(mode){return mode==='rainCrossing'||deepTimberMode(mode)||deepPathsMode(mode)}
function deepWorksMode(mode){return deepLivingMode(mode)||deepCrossingMode(mode)||mode==='rangeWorks'||mode==='rainWorks'}
function deepRenewalMode(mode){return deepLivingMode(mode)||deepCrossingMode(mode)||mode==='rangeRenewal'||mode==='rainRenewal'}
function deepSustainMode(mode){return deepRenewalMode(mode)||deepWorksMode(mode)||mode==='rangeSustain'||mode==='rainSustain'}
function deepQueenMode(mode){return deepSustainMode(mode)||mode==='rangeQueen'||mode==='rainQueen'}
function deepSeasonMode(mode){return deepQueenMode(mode)||mode==='rangeSeason'||mode==='rainSeason'}
function deepWildMode(mode){return deepSeasonMode(mode)||mode==='rangeWild'||mode==='rainWild'}
function deepGiantMode(mode){return deepWildMode(mode)||mode==='rangeXL'||mode==='rainXL'}
function deepRangeMode(mode){return mode==='range'||mode==='rain'||deepGiantMode(mode)}
function deepOptions(seed,mode,manual){
  deepRequire(deepInt(seed,0,0xffffffff)&&['nest','trace','grove','fork','emerge','range','rain','rangeXL','rainXL','rangeWild','rainWild','rangeSeason','rainSeason','rangeQueen','rainQueen',
    'rangeSustain','rainSustain','rangeWorks','rainWorks','rangeRenewal','rainRenewal','rangeLiving','rainLiving','rainCrossing','rainTimber','rainPaths','rainBalance','rainShuttle','rainDistrict','rainMature','rainPassage','rainCistern','rainCatchment','rainHighway','rainEast','rainCity','rainMonsoon','rainShoots','rainNarrows','rainMinims','rainPantry','rainDrain'].includes(mode));
  deepRequire(!['trace','emerge','rainEast','rainCity','rainMonsoon','rainShoots','rainNarrows','rainMinims','rainPantry','rainDrain'].includes(mode)||seed===2027);
  deepRequire(mode!=='rainTimber'||seed===1);
  deepRequire(typeof manual==='boolean'&&(!manual||mode==='grove'||deepRangeMode(mode)));
}
function deepAntLimit(mode){
  return deepMatureMode(mode)?8748:deepRenewalMode(mode)?5028:deepGiantMode(mode)?4128:1968;
}
function deepCheckView(view,mode,world,trace){
  deepRequire(deepShape(view,['ant','room','inside','branch','following','wide']));
  const {ant,room,inside,branch,following,wide}=view;
  deepRequire(deepInt(ant,0,deepAntLimit(mode))&&
    (deepEastMode(mode)&&room===229||deepInt(room,-1,deepGiantMode(mode)?227:deepRangeMode(mode)?107:mode==='grove'||mode==='fork'||mode==='emerge'?99:96)));
  deepRequire([wide,inside,following].every(x=>typeof x==='boolean'));
  deepRequire(mode==='rainDrain'&&branch==='drain'||deepPantryMode(mode)&&branch==='pantry'||deepMinimMode(mode)&&branch==='minims'||deepNarrowsMode(mode)&&branch==='narrows'||deepShootsMode(mode)&&branch==='shoots'||deepMonsoonMode(mode)&&branch==='monsoon'||deepTimberMode(mode)&&branch==='timber'||deepEastMode(mode)&&branch==='east'||deepHighwayMode(mode)&&branch==='highway'||deepCatchmentMode(mode)&&branch==='catchment'||deepCisternMode(mode)&&branch==='cistern'||deepPassageMode(mode)&&branch==='passage'||deepMatureMode(mode)&&branch==='mature'||deepDistrictMode(mode)&&branch==='district'||deepShuttleMode(mode)&&branch==='shuttle'||deepBalanceMode(mode)&&branch==='balance'||deepPathsMode(mode)&&branch==='paths'||deepCrossingMode(mode)&&['inbound','outbound'].includes(branch)||branch==='renewal'&&deepRenewalMode(mode)||branch==='works'&&deepWorksMode(mode)||
    branch==='diner'&&deepSustainMode(mode)||branch==='egg'&&deepQueenMode(mode)||
    branch==='piper'&&deepSeasonMode(mode)||['stands','care'].includes(branch)&&deepRangeMode(mode)||
    branch==='food'||branch==='waste'&&mode!=='nest');
  const selected=ant>0||room>=0;
  deepRequire(!(ant&&room>=0)&&!(wide&&selected)&&(!inside||selected));
  deepRequire(!following||mode!=='nest'&&selected);
  if(!world)return;
  deepRequire(ant<=world.ants.length);
  if(room>=0){
    const r=world.rooms[room];
    if(room===229)deepRequire(r?.east&&world.east?.commissioned!=null);
    deepRequire(r&&r.known!==false&&(r.open||!inside&&!r.blocked&&world.rooms[r.parent].open));
  }
  if(branch==='drain')deepRequire(world.drain);
  if(branch==='pantry')deepRequire(world.pantry);
  if(branch==='minims')deepRequire(world.minims);
  if(branch==='narrows')deepRequire(world.narrows);
  if(branch==='shoots')deepRequire(world.shoots);
  if(branch==='monsoon')deepRequire(world.monsoon);
  if(branch==='timber')deepRequire(world.timber);
  if(branch==='east')deepRequire(world.east);
  if(branch==='highway')deepRequire(world.highway);
  if(branch==='catchment')deepRequire(world.catchment);
  if(branch==='cistern')deepRequire(world.cistern);
  if(branch==='passage')deepRequire(world.link);
  if(branch==='care')deepRequire(world.triage);
  if(branch==='waste')deepRequire(trace.events.some(e=>e.kind==='process'));
}

// Match the creek save's accidental-corruption check. Replay also has to
// reproduce the inventory, each worker's assignment and all trace events.
function deepCheck(value){
  const text=JSON.stringify(value);
  let hash=2166136261;
  for(let i=0;i<text.length;i++)hash=Math.imul(hash^text.charCodeAt(i),16777619);
  return hash>>>0;
}
function deepLedger(world,trace){
  const {rooms,ants,grove,stats,time,priority}=world;
  // A bed's position derives entirely from room and slot. Leave
  // trigonometric roundoff out of the portable replay check.
  const bed=b=>b&&[b.room,b.slot,b.leaf,b.plantedAt,b.limit,b.rounds,...(world.cistern?[b.waterId]:[]),...(world.catchment?[b.waterSource]:[]),...(world.monsoon?[b.waterStorm]:[])];
  function culture({first,picked,...counts}){
    return [counts,bed(first),bed(picked),rooms.filter(r=>r.beds).map(r=>
      [r.id,r.freshAt,r.growing,r.beds.map(bed)]),ants.map(a=>a.bed?.leaf)];
  }
  const ledger=rooms.map(r=>[r.id,r.type,r.open,r.openedAt,r.blocked,r.work,r.need,r.crew,
    r.traffic,r.deliveries,r.spoil,r.reserved,r.incoming,r.removal,r.stock,r.brood,r.waste,
    r.meals,r.leaves,r.capacity,r.known,r.crossed,r.exhaustedAt,r.strippedAt,r.scout,
    r.surveyedAt,r.reportedAt,r.departedAt,r.firstLeaf,r.firstAnt,r.cutAt,r.gateAt]);
  // Quantize only for comparison. Positions and route lengths can differ
  // by the last few bits of trigonometry between browsers.
  function local(p){
    if(world.pantry&&p?.kind==='carve'||world.shoots&&p?.kind==='shoot'||world.mature&&p?.kind==='tend'||world.catchment&&p?.kind==='basin'||
       world.highway&&(p?.kind==='debris'||p?.kind==='shoulder')||
       world.timber&&(p?.kind==='twig'||p?.kind==='shoulder'||p?.kind==='exit'))
      return [p.kind,Math.round(p.x*1000),Math.round(p.y*1000)];
    return p;
  }
  const workers=ants.map(a=>[a.id,a.role,a.job,a.room,a.edge,a.step,a.dir,a.target,a.route,
    a.src?.id,a.dst?.id,a.wait,a.moving,a.cargo,a.cargoId,a.lastCargo,a.lastRoom,a.lastDrop,
    a.lastGate,a.gateCargo,a.survey,Math.round(a.x*1000),Math.round(a.y*1000),
    Math.round(a.distance*1000),Math.round(a.face*1000)]);
  return deepCheck([time,priority,stats,ledger,workers,
    grove&&[grove.auto,grove.pending,grove.crossed,grove.scout?.id,grove.reports,
      // Only include fields owned by this mode to preserve older ledgers.
      ...(world.works?[world.works]:[]),
      // Caste commitments are carried by the eggs in the queen ledger.
      // An untouched pantry must retain its original version-1 checksum.
      ...(world.dispatch?.enabled?[world.dispatch]:[]),
      ...(world.pantry?[world.pantry,rooms.map(r=>r.pantry),ants.map(a=>a.carving)]:[]),
      ...(world.minims?[world.minims,ants.map(a=>[a.minim,a.minimTrip])]:[]),
      ...(world.narrows?[world.narrows,ants.map(a=>[a.squeeze,!!a.bypassTrip])]:[]),
      ...(world.shoots?[world.shoots,rooms.map(r=>[r.compost,r.compostReserved,r.seedWater]),
        ants.map(a=>a.planting?.cluster)]:[]),
      ...(world.monsoon?[world.monsoon]:[]),
      ...(world.city?[grove.ford.start,grove.ford.crest,grove.ford.drain,grove.ford.end]:[]),
      ...(world.timber?[world.timber,ants.map(a=>a.twig?.id)]:[]),
      ...(world.crossing?[world.crossing,ants.map(a=>[a.bankAt,a.cutAt])]:[]),
      ...(world.preparation?[world.preparation]:[]),
      ...(world.expedition?[world.expedition]:[]),
      ...(world.balance?[world.balance]:[]),
      ...(world.shuttle?[world.shuttle,ants.map(a=>a.shuttle)]:[]),
      ...(world.district?[world.district,ants.map(a=>a.waitLocal)]:[]),
      ...(world.mature?[culture(world.mature)]:[]),
      ...(world.east?[world.east,ants.map(a=>a.eastTrip)]:[]),
      ...(world.highway?[world.highway,ants.map(a=>a.piece?.id)]:[]),
      ...(world.catchment?[world.catchment]:[]),
      ...(world.cistern?[world.cistern,ants.map(a=>a.drop),rooms.filter(r=>r.water).map(r=>
        [r.id,r.waterIncoming,r.water])]:[]),
      ...(world.drain?[world.drain]:[]),
      ...(world.link?[world.link,ants.map(a=>a.linkTrip)]:[]),
      ...(world.renewal?[world.renewal,ants.map(a=>[a.shiftEnd,a.retiredAt,a.replacementEgg,a.replacement,a.replaces])]:[]),
      ...(world.sustain?[world.reserveBrood,world.sustain,
        ants.map(a=>[a.effort,a.tired,a.adultMeals,a.lastMealAt])]:[]),
      ...(world.queen?[world.queen,rooms.filter(r=>r.eggs).map(r=>
        [r.id,r.eggIncoming,r.eggs,r.clutch,r.lastLaidAt]),ants.map(a=>[a.egg,a.eggId,local(a.local),a.firstDrop,a.firstRoom,a.firstCargoId])]:[]),
      ...(world.season?[grove.regrown,grove.flushes,rooms.filter(r=>r.type==='patch').map(r=>
        [r.produced,r.nextFlushAt,r.flushes])]:[]),
      ...(world.wild?[world.proactive]:[]),
      ...(world.triage?[world.relief,rooms.filter(r=>r.type==='nursery').map(r=>
        [r.lastMealAt,r.hungrySince,r.longestWait,r.missedMeals])]:[]),
      ...(grove.ford?[grove.ford.level,grove.ford.closed,grove.ford.scout,grove.ford.departedAt,
        grove.ford.blockedAt,grove.ford.turnedAt,grove.ford.reportedAt]:[]),
      ...(grove.fork?[grove.choice,grove.first,grove.source]:[])],
    trace&&[trace.id,trace.events,trace.ahead('leaf'),trace.ahead('food'),trace.ahead('waste')]]);
}

// The atlas is reconstructed by the same ticks and accepted orders on
// replay. It owns no simulation data and contributes no bytes to a save.
function deepHistory(world){
  const samples=[],orders=[];
  function current(){
    const {stats,time:t,reserveBrood:reserve}=world;
    let free=0,protectedCount=0,hungry=0,oldest=-1,wait=0;
    for(const r of world.rooms){
      if(!r.open)continue;
      if(r.type==='garden'){
        // Never count a nurse's or diner's booking as available. Show the
        // potential reserve even when it is off, so both choices are visible.
        const spare=r.stock-r.reserved;
        free+=spare;
        protectedCount+=Math.min(world.sustain.floor,spare);
      }
      if(r.type==='nursery'&&r.hungrySince!=null){
        hungry++;
        const age=t-r.hungrySince;
        if(oldest===-1||age>wait){oldest=r.id;wait=age}
      }
    }
    return {t,population:world.renewal?.active??world.ants.length,delivered:stats.delivered,
      adultMeals:stats.adultMeals,broodMeals:stats.meals,tired:stats.tired,
      hungry,oldest,wait,free,protectedCount,dining:stats.dining,reserve};
  }
  function sample(){
    if(world.time%60)return;
    // Paused orders at the minute boundary replace that point in place.
    if(samples.at(-1)?.t===world.time)samples.pop();
    samples.push(current());
    if(samples.length>21)samples.shift();
  }
  sample();
  const tick=world.tick;
  world.tick=()=>{
    tick();
    sample();
  };
  world.history={samples,orders,current};
  return ()=>{
    orders.push({t:world.time,reserve:world.reserveBrood});
    if(orders.length>deepOrderLimit)orders.shift();
    sample();
  };
}

function deepReadiness(world){
  const open=world.rooms[103].open,active=world.renewal.active;
  const guava=world.grove.reports.some(e=>e.room===220&&!e.blocked&&e.stock>0);
  return {t:world.time,open,active,guava,tired:world.stats.tired,passed:open&&active>=2450&&guava};
}
// The visitor is an optional observer, independent of the simulation
// and the saved camera target. Validate its shape before replay, then
// validate the itinerary against the actual open rooms and known trails.
function deepCheckWalk(walk,world){
  const sky=walk!=null&&Object.hasOwn(walk,'sky');
  deepRequire(deepShape(walk,sky?['point','held','active','sky']:['point','held','active'])&&
    typeof walk.held==='boolean'&&typeof walk.active==='boolean'&&
    (!sky||['day','dusk','night','cycle'].includes(walk.sky))&&
    typeof deepWalkShape==='function'&&deepWalkShape(walk.point)&&(!walk.held||walk.point.edge));
  if(world)deepRequire(typeof deepWalk==='function'&&deepWalk(world.rooms,world.grove).restore(walk.point),
    'Saved walk no longer matches these paths');
}
function deepMemory({mode='nest',seed=2027,manual=false}={}){
  deepOptions(seed,mode,manual);
  const range=deepRangeMode(mode),fork=mode==='fork',emerge=mode==='emerge',grove=mode==='grove'||fork||emerge||range;
  const trace=grove?deepTrace(0,emerge?1210:deepSustainMode(mode)?121:0):mode==='trace'?deepTrace(2575):null;
  const world=deepWorld(seed,{grove,trace,fork,range,rain:mode.startsWith('rain'),
    giant:deepGiantMode(mode),wild:deepWildMode(mode),season:deepSeasonMode(mode),queen:deepQueenMode(mode),
    sustain:deepSustainMode(mode),works:deepWorksMode(mode),renewal:deepRenewalMode(mode),crossing:deepCrossingMode(mode),timber:deepTimberMode(mode),expedition:deepPathsMode(mode),balance:deepBalanceMode(mode),shuttle:deepShuttleMode(mode),district:deepDistrictMode(mode),mature:deepMatureMode(mode),link:deepPassageMode(mode),cistern:deepCisternMode(mode),catchment:deepCatchmentMode(mode),highway:deepHighwayMode(mode),east:deepEastMode(mode),city:deepCityMode(mode),monsoon:deepMonsoonMode(mode),shoots:deepShootsMode(mode),narrows:deepNarrowsMode(mode),minims:deepMinimMode(mode),pantry:deepPantryMode(mode),drain:mode==='rainDrain'});
  const field=world.grove,orders=[],pins=[];
  // Stars belong to the observer. An ID still refers to the same worker
  // after retirement, even when a replacement has begun her shift.
  function togglePin(id){
    if(!deepInt(id,1,world.ants.length)||world.ants[id-1]?.id!==id)return false;
    const index=pins.indexOf(id);
    if(index>=0)pins.splice(index,1);
    else if(pins.length<deepPinLimit)pins.push(id);
    else return false;
    return true;
  }
  if(manual)field.auto=false;
  function record(action){
    // Keep one overflow marker. A long game stays playable and cannot
    // overwrite a good slot with a silently truncated replay.
    if(orders.length<=deepOrderLimit)orders.push([world.time,action]);
  }
  if(range){
    const care=world.care;
    world.care=enabled=>{
      if(!care(enabled))return false;
      record(enabled?'triage':'ordinary');
      return true;
    };
  }
  if(world.works){
    const setProject=world.setProject;
    world.setProject=enabled=>{
      if(!setProject(enabled))return false;
      record(enabled?'project':'disband');
      return true;
    };
  }
  if(world.sustain){
    const changed=deepHistory(world),setReserveBrood=world.setReserveBrood;
    world.setReserveBrood=enabled=>{
      if(!setReserveBrood(enabled))return false;
      record(enabled?'reserve':'share');
      changed();
      return true;
    };
  }
  if(world.dispatch){
    const set=world.setDispatch;
    world.setDispatch=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'dining':'stockUp');
      return true;
    };
  }
  if(world.pantry){
    const set=world.setPantry;
    world.setPantry=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'pantry':'shelveLater');
      return true;
    };
  }
  if(world.minims){
    const set=world.setMinims;
    world.setMinims=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'minims':'workers');
      return true;
    };
  }
  if(world.narrows){
    const set=world.setBypass;
    world.setBypass=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'bypass':'direct');
      return true;
    };
  }
  if(world.shoots){
    const set=world.setShoots;
    world.setShoots=n=>{
      if(!set(n))return false;
      record('shoots:'+n);
      return true;
    };
  }
  if(world.timber){
    const set=world.setTimber;
    world.setTimber=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'build':'pause');
      return true;
    };
  }
  if(world.east){
    const set=world.setEast;
    world.setEast=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'east':'west');
      return true;
    };
  }
  if(world.highway){
    const set=world.setHighway;
    world.setHighway=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'clear':'halt');
      return true;
    };
  }
  if(world.catchment){
    const set=world.setCatchment;
    world.setCatchment=n=>{
      if(!set(n))return false;
      record('split:'+n);
      return true;
    };
  }
  if(world.cistern){
    const set=world.setCistern;
    world.setCistern=n=>{
      if(!set(n))return false;
      record('water:'+n);
      return true;
    };
  }
  if(world.link){
    const set=world.setLink;
    world.setLink=enabled=>{
      if(!set(enabled))return false;
      record(enabled?'connect':'suspend');
      return true;
    };
  }
  if(world.mature){
    const set=world.setTending;
    world.setTending=n=>{
      if(!set(n))return false;
      record('tend:'+n);
      return true;
    };
  }
  if(world.district){
    const set=world.setDistrict;
    world.setDistrict=n=>{
      if(!set(n))return false;
      record('district:'+n);
      return true;
    };
  }
  if(world.shuttle){
    const set=world.setShuttle;
    world.setShuttle=n=>{
      if(!set(n))return false;
      record('crew:'+n);
      return true;
    };
  }
  if(world.balance){
    const set=world.setBalance;
    world.setBalance=n=>{
      if(!set(n))return false;
      record('relief:'+n);
      return true;
    };
  }
  if(world.expedition){
    const mark=world.expedition.mark;
    world.expedition.mark=parent=>{
      if(!mark(parent))return false;
      record('path:'+parent);
      return true;
    };
  }
  if(deepLivingMode(mode)){
    // Take the same reading on a live tick, during seek, or on replay.
    const plan=world.preparation={deadline:1200,result:null};
    const tick=world.tick;
    world.tick=()=>{
      tick();
      if(world.time===plan.deadline)plan.result=deepReadiness(world);
    };
  }
  if(world.queen){
    const laying=world.laying;
    world.laying=enabled=>{
      if(!laying(enabled))return false;
      record(enabled?'lay':'rest');
      return true;
    };
  }
  if(world.wild){
    const relay=world.relay;
    world.relay=enabled=>{
      if(!relay(enabled))return false;
      record(enabled?'early':'late');
      return true;
    };
  }
  const prioritize=world.prioritize;
  world.prioritize=id=>{
    if(emerge||!deepInt(id,-1,world.giant?216:96)||!prioritize(id))return false;
    record(id);
    return true;
  };
  if(fork){
    const choose=field.choose;
    field.choose=id=>{
      if(!choose(id))return false;
      record(id);
      return true;
    };
  }
  function scout(){
    if(emerge)return false;
    if(fork)return false;
    if(!field||field.pending)return false;
    if(world.season?field.finished():world.wild?!world.rooms.some(r=>r.type==='patch'&&!r.known&&!r.departedAt):
      world.rooms[range?world.rooms.length-1:98].departedAt!=null)return false;
    if(!field.auto&&field.canSearch()&&!field.send())return false;
    field.auto=!field.auto;
    record(field.auto?'resume':'hold');
    return true;
  }
  function save({ant=0,room=-1,inside=false,branch=deepCityMode(mode)?'east':'food',following=false,wide=false,walk}={}){
    deepRequire(deepInt(world.time,mode==='trace'?310:emerge?32:0,range?10800:deepReplayLimit),
      range?'Forest range saves cover three simulated hours':'Expedition saves cover the first two simulated hours');
    deepRequire(orders.length<=deepOrderLimit,'Too many orders to save this expedition');
    const view={ant,room,inside,branch,following,wide};
    deepCheckView(view,mode,world,trace);
    const data={version:1,mode,seed,manual,time:world.time,orders,view,state:deepLedger(world,trace)};
    if(pins.length)data.pins=pins;
    if(walk!==undefined){
      deepCheckWalk(walk,world);
      data.walk=walk;
    }
    const raw=JSON.stringify({...data,check:deepCheck(data)});
    deepRequire(raw.length<=16384,'Expedition snapshot is too large');
    return raw;
  }
  return {mode,seed,manual,world,trace,view:null,walk:null,scout,save,togglePin,
    hasPin(id){return pins.includes(id)},
    get pins(){return Object.freeze(pins.slice())},
    get orderCount(){return orders.length}};
}

// Validate the entire small envelope before spending time stepping a world.
// Never apply imported orders to the current session.
function deepEnvelope(raw){
  deepRequire(typeof raw==='string'&&raw.length<=16384);
  const data=JSON.parse(raw);
  const fields=['version','mode','seed','manual','time','orders','view','state','check'];
  const pinned=data!=null&&Object.hasOwn(data,'pins');
  const walking=data!=null&&Object.hasOwn(data,'walk');
  if(pinned)fields.push('pins');
  if(walking)fields.push('walk');
  deepRequire(deepShape(data,fields));
  const {version,mode,seed,manual,time,orders,view,state,check,pins,walk}=data;
  deepRequire(version===1,'Unsupported expedition save version');
  deepOptions(seed,mode,manual);
  if(walking)deepCheckWalk(walk);
  if(pinned)deepRequire(Array.isArray(pins)&&pins.length>=1&&pins.length<=deepPinLimit&&
    pins.every(id=>deepInt(id,1,deepAntLimit(mode)))&&new Set(pins).size===pins.length);
  const start=mode==='trace'?310:mode==='emerge'?32:0;
  deepRequire(deepInt(time,start,deepRangeMode(mode)?10800:deepReplayLimit)&&deepInt(state,0,0xffffffff));
  deepRequire(Array.isArray(orders)&&orders.length<=deepOrderLimit);
  let previous=start,auto=!manual;
  for(const order of orders){
    deepRequire(Array.isArray(order)&&order.length===2&&deepInt(order[0],previous,time));
    const [second,action]=order;
    previous=second;
    if(deepPantryMode(mode)&&(action==='dining'||action==='stockUp'))continue;
    if(deepPantryMode(mode)&&(action==='pantry'||action==='shelveLater'))continue;
    if(deepMinimMode(mode)&&(action==='minims'||action==='workers'))continue;
    if(deepNarrowsMode(mode)&&(action==='bypass'||action==='direct'))continue;
    if(deepShootsMode(mode)&&typeof action==='string'&&/^shoots:[0-4]$/.test(action))continue;
    if(deepTimberMode(mode)&&(action==='build'||action==='pause'))continue;
    if(deepEastMode(mode)&&(action==='east'||action==='west'))continue;
    if(deepHighwayMode(mode)&&(action==='clear'||action==='halt'))continue;
    if(deepCatchmentMode(mode)&&typeof action==='string'&&/^split:(?:0|50|100)$/.test(action))continue;
    if(deepCisternMode(mode)&&typeof action==='string'&&/^water:(?:0|600|1500|3000)$/.test(action))continue;
    if(deepPassageMode(mode)&&(action==='connect'||action==='suspend'))continue;
    if(deepMatureMode(mode)&&typeof action==='string'&&/^tend:[012]$/.test(action))continue;
    if(deepDistrictMode(mode)&&typeof action==='string'&&/^district:[012]$/.test(action))continue;
    if(deepShuttleMode(mode)&&typeof action==='string'&&/^crew:(?:0|12|48|96)$/.test(action))continue;
    if(deepBalanceMode(mode)&&typeof action==='string'&&/^relief:[0148]$/.test(action))continue;
    if(deepPathsMode(mode)&&typeof action==='string'&&/^path:(?:-1|0|21[7-9]|22[0-7])$/.test(action))continue;
    if(mode==='fork'&&(action===98||action===99))continue;
    if(deepWorksMode(mode)&&(action==='project'||action==='disband'))continue;
    if(deepSustainMode(mode)&&(action==='reserve'||action==='share'))continue;
    if(deepQueenMode(mode)&&(action==='lay'||action==='rest'))continue;
    if(deepWildMode(mode)&&(action==='early'||action==='late'))continue;
    if(deepRangeMode(mode)&&(action==='triage'||action==='ordinary'))continue;
    if(!deepInt(action,-1,deepGiantMode(mode)?216:96)){
      deepRequire((mode==='grove'||deepRangeMode(mode))&&action===(auto?'hold':'resume'));
      auto=!auto;
    }
  }
  deepCheckView(view,mode);
  deepRequire(deepCheck({version,mode,seed,manual,time,orders,view,state,...(pinned?{pins}:{}),...(walking?{walk}:{})})===check,
    'Damaged expedition save');
  return data;
}
function* deepReplay(raw){
  const {mode,seed,manual,time,orders,view,state,pins,walk}=deepEnvelope(raw);
  const session=deepMemory({mode,seed,manual});
  const {world,trace}=session;
  let next=0;
  for(;;){
    while(next<orders.length&&orders[next][0]===world.time){
      const action=orders[next++][1];
      const accepted=action==='connect'||action==='suspend'?world.setLink?.(action==='connect'):
        action==='dining'||action==='stockUp'?world.setDispatch(action==='dining'):
        action==='pantry'||action==='shelveLater'?world.setPantry(action==='pantry'):
        action==='minims'||action==='workers'?world.setMinims(action==='minims'):
        action==='bypass'||action==='direct'?world.setBypass(action==='bypass'):
        typeof action==='string'&&action.startsWith('shoots:')?world.setShoots(+action.slice(7)):
        action==='build'||action==='pause'?world.setTimber(action==='build'):
        action==='east'||action==='west'?world.setEast(action==='east'):
        action==='clear'||action==='halt'?world.setHighway(action==='clear'):
        typeof action==='string'&&action.startsWith('split:')?world.setCatchment(+action.slice(6)):
        typeof action==='string'&&action.startsWith('water:')?world.setCistern(+action.slice(6)):
        typeof action==='string'&&action.startsWith('tend:')?world.setTending(+action.slice(5)):
        typeof action==='string'&&action.startsWith('district:')?world.setDistrict(+action.slice(9)):
        typeof action==='string'&&action.startsWith('crew:')?world.setShuttle(+action.slice(5)):
        typeof action==='string'&&action.startsWith('relief:')?world.setBalance(+action.slice(7)):
        typeof action==='string'&&action.startsWith('path:')?world.expedition.mark(+action.slice(5)):
        action==='project'||action==='disband'?world.setProject(action==='project'):
        action==='reserve'||action==='share'?world.setReserveBrood(action==='reserve'):
        action==='lay'||action==='rest'?world.laying(action==='lay'):
        action==='early'||action==='late'?world.relay(action==='early'):
        action==='triage'||action==='ordinary'?world.care(action==='triage'):
        typeof action!=='number'?session.scout():
        mode==='fork'&&action>96?world.grove.choose(action):world.prioritize(action);
      deepRequire(accepted,
        'Order no longer possible in this expedition');
    }
    if(world.time===time)break;
    world.tick();
    if(world.time%8===0)yield [world.time,time];
  }
  deepRequire(next===orders.length,'Unapplied expedition order');
  deepCheckView(view,mode,world,trace);
  deepRequire(deepLedger(world,trace)===state,'Expedition replay no longer matches this save');
  // New adults are allocated during replay. Reject stars for workers
  // who never emerged in this colony before the saved time.
  if(pins)for(const id of pins)deepRequire(session.togglePin(id));
  if(walk){
    deepCheckWalk(walk,world);
    session.walk=walk;
  }
  session.view=view;
  return session;
}
function deepResume(raw){
  const steps=deepReplay(raw);
  let step=steps.next();
  while(!step.done)step=steps.next();
  return step.value;
}
async function deepResumeAsync(raw,breathe){
  const steps=deepReplay(raw);
  let start=performance.now();
  for(;;){
    const step=steps.next();
    if(step.done)return step.value;
    if(performance.now()-start>=35){
      await breathe(...step.value);
      start=performance.now();
    }
  }
}
