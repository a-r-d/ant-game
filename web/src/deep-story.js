// A guided trip observes one real cutting. Seeking steps the whole world,
// including diggers and any earlier priorities, until the selected event.
function deepStory({divide,water,walkPassage,farm,dispatch,court,plan,relief:chooseRelief,line=false,outbound,ration,piper,newborn,trace,world,focus,seek,scout,refresh}){
  const field=world.grove;
  const [near,inga,cacao]=world.rooms.filter(r=>r.type==='patch');
  const fork=field?.fork,range=field?.range;
  const stands=world.rooms.filter(r=>r.type==='patch');
  const source=()=>world.sustain&&trace.id?world.rooms[trace.events[0].room]:range?stands[3]:newborn?world.rooms[trace.events[0].room]:fork?world.rooms[field.source]:inga;
  const ford=field?.ford;
  const currentPatch=()=>world.rooms[field.reports.findLast(r=>!r.blocked)?.room]||near;
  // Stable markers let the same seek loop observe real arrivals even when
  // several workers book jobs in the tick the scout reports.
  const stops={};
  const works=world.works&&deepWorksGuide(world);
  function expedition(){
    const far=fork?field.scout?.src||world.rooms[field.reports.at(-1)?.room]||inga:inga;
    const kind=far.reportedAt?'report':far.surveyedAt?'survey':far.departedAt?'search':
      near.exhaustedAt?'wait':near.strippedAt?'bare':near.cutAt?'first':'start';
    const key=kind+far.id;
    if(!stops[key]){
      const [t,ant,room,text]={
        start:[0,0,near.id,'Piper · near the nest'],
        first:[near.cutAt,near.firstAnt,near.id,'First Piper cutting'],
        bare:[near.strippedAt,near.lastAnt,near.id,'Last Piper cutting'],
        wait:[near.exhaustedAt,0,0,'Piper exhausted'],
        search:[far.departedAt,far.scout,0,'Scout #'+far.scout+' sent'],
        survey:[far.surveyedAt,far.scout,far.id,'Surveying '+far.name],
        report:[far.reportedAt,0,0,far.capacity===0?far.name+' is empty':'Scout #'+far.scout+' returned'],
      }[kind];
      stops[key]={kind,t,ant,room,text,patch:far,branch:'leaf',to:ant?-1:room};
    }
    return stops[key];
  }
  // A returned scout may immediately take the first load. Use stable
  // event identities so Next stop never invents a worker or a journey.
  // The scout can visit a stand before the colony knows its identity.
  // A blocked return reports the crossing alone.
  const unnamed=r=>world.expedition&&!r.known;
  function frontier(){
    const r=field.scout?.src||currentPatch();
    if(ford){
      const report=field.reports.at(-1);
      if(field.scout?.fordBlocked){
        const back=!!ford.turnedAt;
        const kind=back?'turn':'ford';
        return stops[kind]??={kind,t:back?ford.turnedAt:ford.blockedAt,ant:field.scout.id,
          text:back?'Turning back':'Flooded ford',detail:back?'Report in transit':unnamed(r)?'Route cut off':r.name+' out of reach',
          room:0,to:-1,branch:'leaf',patch:r};
      }
      if(!field.scout&&report?.blocked){
        return stops.blocked??={kind:'blocked',t:report.t,ant:0,text:'Ford impassable',
          detail:'No stock count',room:0,to:0,branch:'leaf',patch:world.rooms[report.room]};
      }
    }
    const crop=r.flush||r;
    const final=world.season?field.finished():world.wild?stands.every(p=>p.exhaustedAt!=null):r===stands.at(-1);
    if(world.season&&!field.scout&&!field.verified(r)){
      const id='rest'+r.id+crop.number;
      return stops[id]??={kind:'wait',t:r.exhaustedAt,ant:0,text:r.name+' resting',detail:'Fresh report needed',room:r.id,to:r.id,branch:'leaf',patch:r};
    }
    const kind=field.scout?(crop.surveyedAt?'survey':'search'):crop.exhaustedAt?(final?'end':'wait'):
      crop.strippedAt?'bare':crop.storedAt?'stored':crop.gateAt?'crossed':crop.cutAt?'first':crop.reportedAt?'report':'start';
    const key=r.id+kind+(crop.departedAt||0);
    if(!stops[key]){
      const [t,ant,text,detail]={
        start:[0,0,r.name,r.capacity+' cuttings'],
        search:[crop.departedAt,crop.scout,'Scout #'+crop.scout,unnamed(r)?'Beyond the trail':(r.flush?'Revisit ':'To ')+r.name],
        survey:[crop.surveyedAt,crop.scout,unnamed(r)?'Surveying a new stand':'Surveying '+r.name,'Report pending'],
        report:[crop.reportedAt,0,r.name+(r.flush?' renewed':' found'),r.capacity+' cuttings'],
        first:[crop.cutAt,crop.firstAnt,'First '+r.name+' leaf','Cutting #'+crop.firstLeaf],
        crossed:[crop.gateAt,crop.firstAnt,'Through the gate','Cutting #'+crop.firstLeaf],
        stored:[crop.storedAt,0,r.name+' delivered','Leaf store '+crop.firstStore],
        bare:[crop.strippedAt,crop.lastAnt,r.name+' stripped','Last load in transit'],
        wait:[crop.exhaustedAt,0,r.name+' exhausted',field.auto?'Search due':'Send a scout'],
        end:[crop.exhaustedAt,0,'All stands exhausted',field.crossed+' at gate']
      }[kind];
      const room=kind==='stored'?crop.firstStore:['search','crossed','wait','end'].includes(kind)?0:r.id;
      stops[key]={kind,t,ant,text,detail,room,to:ant?-1:room,branch:'leaf',patch:r};
    }
    return stops[key];
  }
  // Pin Piper's second crop even while another scout heads out.
  // Markers point at the actual scouting and cargo records, independent
  // of the current frontier or a later third crop.
  function secondHarvest(){
    const crop=near.flushes[0];
    function marker(kind,t,text,detail,ant=0,room=near.id){
      const key='piper:'+kind;
      return stops[key]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf',patch:near};
    }
    if(!near.exhaustedAt)return marker('opening',0,'First crop','Watch the last carrier');
    if(!crop)return marker('rest',near.exhaustedAt,'Piper rests','30 minutes to new leaves');
    if(!crop.departedAt)return marker('wait',crop.grewAt,'Piper unfolds','Awaiting a scout');
    if(!crop.surveyedAt)return marker('search',crop.departedAt,'Scout #'+crop.scout,'Back to Piper',crop.scout);
    if(!crop.reportedAt)return marker('survey',crop.surveyedAt,'Checking Piper','Report pending',crop.scout);
    if(!crop.firstLeaf)return marker('report',crop.reportedAt,'Piper renewed',near.capacity+' cuttings',0,0);
    const leaf='Cutting #'+crop.firstLeaf;
    if(!crop.gateAt)return marker('first',crop.cutAt,leaf,'Carrier #'+crop.firstAnt,crop.firstAnt);
    if(!crop.storedAt)return marker('crossed',crop.gateAt,'Through the gate',leaf,crop.firstAnt);
    return marker('end',crop.storedAt,leaf,'Stored in '+crop.firstStore,0,crop.firstStore);
  }
  function pantryStop(){
    const m=world.pantry,a=m.arrival,b=m.opening,d=m.extra;
    function mark(kind,t,text,detail,ant=0,room=world.queen.room){
      return stops['shelf:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!m.first)return m.enabled?mark('start',0,'Pantry crew','Finding a nursery'):
      mark('end',null,'Standard shelves','Dig to add 16 meal slots');
    if(!a)return mark('going',m.first.bookedAt,'Digger #'+m.first.ant,'To nursery '+m.first.room,m.first.ant);
    if(!a.pickupAt)return mark('dig',a.arrivedAt,'Digger #'+a.ant,'Carving in '+a.room,a.ant);
    if(!a.deliveredAt)return mark('haul',a.pickupAt,'Soil #'+a.cargoId,'Waste vault '+a.to,a.ant);
    if(!b)return mark('removed',a.deliveredAt,'First load out','Nursery '+a.room,0,a.room);
    if(!d)return mark('built',b.deliveredAt,'Pantry '+b.room,'8 loads out · 32 slots',0,b.room);
    if(!d.pickupAt)return mark('order',d.bookedAt,'Nurse #'+d.ant,'Slot '+d.slot+' in '+d.room,d.ant);
    const food='Portion #'+d.cargoId;
    if(!d.deliveredAt)return mark('carry',d.pickupAt,food,'From '+d.source+' to '+d.room,d.ant);
    if(!d.mealAt)return mark('stored',d.deliveredAt,food,'Stored in '+d.room,0,d.room);
    return mark('end',d.mealAt,food,'Fed brood #'+d.egg,0,d.room);
  }
  function minimStop(){
    const m=world.minims,e=m.commit,f=m.first,d=m.departure;
    function mark(kind,t,text,detail,ant=0,room=world.queen.room){
      return stops['minim:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!e)return m.enabled?mark('start',0,'Small nurses','Awaiting a first meal'):
      mark('end',null,'Standard brood','Choose Small for six meals');
    if(!f)return mark('fed',e.firstFedAt,'First meal','Nursery '+e.room+' · Six to grow',0,e.room);
    if(!d)return mark('born',f.bornAt,'Minim #'+f.worker,'Emerged in '+f.room,f.worker);
    const title='Minim #'+d.ant;
    if(!d.pickupAt)return mark('going',d.bookedAt,title,'To garden '+d.source,d.ant);
    const ration='Portion #'+d.cargoId;
    if(!d.deliveredAt)return mark('bringing',d.pickupAt,title,ration+' → '+d.room,d.ant);
    if(!d.mealAt)return mark('stock',d.deliveredAt,ration,'In nursery '+d.room,0,d.room);
    return mark('end',d.mealAt,ration,'Fed brood in '+d.room,0,d.room);
  }
  function narrowStop(){
    const n=world.narrows;
    function mark(kind,t,text,detail,a=0,room=217){
      return stops['pinch:'+kind]??={kind,t,text,detail,ant:a,room,to:a?-1:room,branch:'leaf',patch:near};
    }
    const trip=n.first;
    if(!trip){
      if(near.exhaustedAt)return mark('end',near.exhaustedAt,'Piper picked','No loaded queue');
      return mark('pod',0,'Fallen pod','Watch the gap');
    }
    const leaf='Leaf #'+trip.cargoId;
    if(!trip.enteredAt)return mark('line',trip.queuedAt,leaf,'Waiting for a gap',trip.ant);
    if(!trip.exitedAt)return mark('gap',trip.enteredAt,leaf,'Through the gap',trip.ant);
    if(!trip.gateAt)return mark('clear',trip.exitedAt,leaf,'Clear of the pod',trip.ant);
    if(!trip.deliveredAt)return mark('inside',trip.gateAt,leaf,'Through the gate',trip.ant);
    return mark('end',trip.deliveredAt,leaf,'Stored in '+trip.to,0,trip.to);
  }
  function shootStop(){
    if(near.flushes[0])return secondHarvest();
    const s=world.shoots,c=s.clusters[0],water=c.water,dry=c.compost;
    function mark(kind,t,text,detail,ant=0,room=near.id){
      return stops['shoots:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf',patch:near};
    }
    if(!near.exhaustedAt)return mark('crop',0,'First crop','Watch Piper empty');
    if(!water)return s.target?mark('rest',near.exhaustedAt,'Piper rests','Needs rain and compost'):
      mark('off',near.exhaustedAt,'Piper rests','Choose beds in Projects');
    if(!water.pickupAt)return mark('pair',water.bookedAt,'Planter #'+water.ant,'Garden '+water.from,water.ant,water.from);
    if(!water.deliveredAt){
      const load='Water #'+water.cargoId;
      if(dry.deliveredAt)return mark('ready',dry.deliveredAt,load,'Compost in place',water.ant);
      return mark('drop',water.pickupAt,load,'Back to Piper',water.ant);
    }
    if(!dry.deliveredAt)return mark('dry',water.deliveredAt,'Planter #'+dry.ant,'Bringing compost',dry.ant);
    const t=Math.max(...s.clusters.map(b=>b.paidAt||0));
    return mark('bed'+s.paid,t,s.paid===1?'First bed planted':s.paid+' beds planted',clockTime(s.saved)+' saved');
  }
  function eastStop(){
    const {site,commissioned,excavated,openedAt,departure:d}=world.east;
    const r=world.rooms[site.room],{pickup,arrival,first}=site;
    function stop(kind,t,text,detail,ant=0,room=r.parent){
      return stops['east:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(d){
      const load='Leaf #'+d.cargoId+' · #'+d.ant;
      if(d.deliveredAt)return stop('end',d.deliveredAt,'Delivered #'+d.cargoId,'Store '+d.to,0,d.to);
      if(d.enteredAt)return stop('below',d.enteredAt,load,'Under the east bank',d.ant);
      if(d.gateAt)return stop('through',d.gateAt,load,Math.round(d.oldLength-d.length)+' units shorter',d.ant);
      const a=world.ants[d.ant-1];
      if(a.edge===world.east.spur&&a.distance<=142)return stop('mouth',null,load,'At the eastern arch',d.ant);
      return stop('load',d.pickupAt,load,'Taking the new trail',d.ant);
    }
    if(openedAt)return stop('join',openedAt,'Cassia connected','East trail open',0,r.id);
    if(excavated)return stop('opened',excavated,'Daylight','Awaiting eastern trail',0,r.id);
    if(pickup?.deliveredAt)return stop('vault',pickup.deliveredAt,'Soil #'+pickup.cargoId,'At vault '+pickup.to,0,pickup.to);
    if(pickup)return stop('soil',pickup.pickupAt,'Soil #'+pickup.cargoId,'To vault '+pickup.to,pickup.ant);
    if(arrival)return stop('face',arrival.t,'Digger #'+arrival.ant,'Digging toward daylight',arrival.ant);
    if(first)return stop('crew',first.bookedAt,'Digger #'+first.ant,'To gallery '+r.parent,first.ant);
    if(commissioned!=null)return stop('order',commissioned,'Inga reported','Awaiting the first crew');
    return stop('start',null,'East entrance','Awaiting scout report');
  }
  function roadStop(){
    const h=world.highway,p=h.arrival,d=h.haul;
    function stop(kind,t,text,detail,ant=0,room=0){
      return stops['road:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!p)return h.first?stop('hire',h.first.bookedAt,'Crew #'+h.first.ant,'To Piper trail',h.first.ant):
      stop('start',null,'Clear the highway','8 workers · 24 loads');
    if(!p.pickupAt)return stop('loosen',p.arrivedAt,'Worker #'+p.ant,'Litter '+p.id,p.ant);
    if(!p.deliveredAt)return stop('haul',p.pickupAt,'Scrap #'+p.cargoId,'To vault '+p.to,p.ant);
    if(!h.opened)return stop('vault',p.deliveredAt,'Scrap #'+p.cargoId,'In vault '+p.to,0,p.to);
    if(!d)return stop('first',h.sections[0].openedAt,'First section open','35% faster here');
    const cargo=(d.cargo==='leaf'?'Leaf #':'Water #')+d.cargoId;
    if(!d.enteredAt)return stop('load',d.pickupAt,cargo,'Worker #'+d.ant,d.ant);
    if(!d.exitedAt)return stop('fast',d.enteredAt,cargo,'On the highway',d.ant);
    if(!d.deliveredAt)return stop('exit',d.exitedAt,cargo,(d.savedMs/1000).toFixed(1)+' s saved',d.ant);
    if(h.opened===3)return stop('end',h.sections[2].openedAt,'Highway open','3 sections · 24 loads');
    if(h.opened===2)return stop('two',h.sections[1].openedAt,'Second section open','192 units cleared');
    return stop('drop',d.deliveredAt,cargo,'In room '+d.to,0,d.to);
  }
  function waterStop(){
    const {source,limit,stock}=world.cistern;
    const split=world.catchment;
    const d=branch==='monsoon'?world.monsoon.first:branch==='catchment'?split.basins[1].first:world.cistern.first;
    const key=branch+':'+(d?.source??source)+':';
    function stop(kind,t,text,detail,ant=0,room=d?.room??source){
      return stops[key+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!d&&branch==='monsoon'){
      const m=world.monsoon;
      if(world.time>=m.end&&!stock)return stop('end',m.end,'Storm over','No new collection');
      if(!limit)return stop('off',null,'Collection off','Choose a water crew');
      return m.prior?stop('rain',m.start,'Second rain','Awaiting a collector'):
        stop('forecast',null,'Second rain','Starts at '+clockTime(m.start));
    }
    if(!d&&branch==='catchment'){
      const b=split.basins[1];
      if(world.time>=(world.monsoon?.end??ford.end)&&!b.stock)return stop('end',null,'Storm over','No eastern collection');
      if(!split.openedAt)return stop('reporting',null,'Scout trails','Waiting for Inga');
      if(!limit)return stop('off',null,'Collection off','Choose a water crew',0,b.source);
      if(!split.share&&!b.stock)return stop('west',null,'Only Piper','Choose Both or Inga',0,b.source);
      return stop('cloud',split.openedAt,'Inga reported','Awaiting a collector',0,b.source);
    }
    if(!d){
      if(world.time>=(world.monsoon?.end??ford.end)&&!stock)return stop('end',null,'Basin dry','The storm has passed');
      return limit?stop('cloud',null,'Piper basin','Waiting for rain'):stop('dry',null,'Collection off','Choose a crew');
    }
    if(!d.pickupAt&&d.queuedAt)return stop('queue',d.queuedAt,'Collector #'+d.ant,'Joined the queue',d.ant);
    if(!d.pickupAt)return stop('fetch',d.bookedAt,'Collector #'+d.ant,'To '+world.rooms[d.source??source].name,d.ant);
    const drop='Water #'+d.cargoId;
    if(!d.deliveredAt)return stop('water',d.pickupAt,drop,'To garden '+d.room,d.ant);
    if(!d.usedAt)return stop('pool',d.deliveredAt,drop,'In garden '+d.room);
    const p=d.round,leaf='Leaf #'+d.leaf;
    if(d.expiredAt)return stop('end',d.expiredAt,leaf,'Bed expired');
    if(!p)return stop('wet',d.usedAt,leaf,drop);
    if(!p.arrivedAt)return stop('tender',p.bookedAt,'Tender #'+p.ant,leaf,p.ant);
    if(!p.tendedAt)return stop('tend',p.arrivedAt,leaf,'Tending the bed',p.ant);
    if(!p.readyAt){
      if(world.time>=p.fruitAt)return stop('full',p.fruitAt,leaf,'Waiting for shelf space');
      return stop('grow',p.tendedAt,leaf,'Watered fruit growing');
    }
    if(p.worker)return stop('end',p.mealAt,'Fed #'+p.worker,drop,p.worker);
    if(!p.pickupAt)return stop('fruit',p.readyAt,leaf,'Watered harvest');
    if(!p.deliveredAt)return stop('nurse',p.pickupAt,'Nurse #'+p.nurse,'Portion #'+p.cargoId,p.nurse);
    if(!p.mealAt)return stop('nursery',p.deliveredAt,'Nursery '+p.nursery,'Received #'+p.cargoId,0,p.nursery);
    return stop('end',p.mealAt,'Brood fed',drop,0,p.nursery);
  }
  function passageStop(){
    const {site,excavated}=world.link,r=world.rooms[site.room];
    const d=world.drain?.first||world.link.departure;
    const {pickup,arrival,first}=site;
    function stop(kind,t,text,detail,ant=0,room=r.parent){
      return stops['cut:'+(world.drain&&d?d.cargoId+':':'')+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(d){
      const load=(d===world.drain?.first?'Scrap ':'')+'#'+d.cargoId+' · Worker #'+d.ant;
      if(world.drain&&d.deliveredAt){
        if(d!==world.drain.first)return stop('supplied',d.deliveredAt,'Delivered #'+d.cargoId,'Room '+d.to,0,d.to);
        if(d.compostedAt)return stop('end',d.compostedAt,'Composted #'+d.cargoId,'Vault '+d.to,0,d.to);
        return stop('heap',d.deliveredAt,'Scrap #'+d.cargoId,'In vault '+d.to,0,d.to);
      }
      if(d.deliveredAt)return stop('end',d.deliveredAt,'Delivered #'+d.cargoId,'Room '+d.to,0,d.to);
      if(d.exitedAt)return stop('exit',d.exitedAt,load,'To room '+d.to,d.ant);
      if(d.enteredAt){
        const a=world.ants[d.ant-1],along=a.dir>0?a.distance:r.length-a.distance;
        if(along>=r.length*.36)return stop('agate',null,load,'Through the agate seam',d.ant);
      }
      if(d.enteredAt)return stop('cross',d.enteredAt,load,'Saved '+(d.oldLength-d.length)+' units',d.ant);
      return stop('load',d.pickupAt,load,d===world.drain?.first?'Down to vault '+d.to:'Bound for crosscut',d.ant);
    }
    if(excavated)return stop('opened',excavated,'Breakthrough','Rooms '+r.parent+' ↔ '+r.join);
    if(site.seam)return stop('seam',site.seam.t,'Digger #'+site.seam.ant,'Exposing agate',site.seam.ant);
    if(pickup?.deliveredAt)return stop('vault',pickup.deliveredAt,'Soil #'+pickup.cargoId,'At vault '+pickup.to,0,pickup.to);
    if(pickup)return stop('soil',pickup.pickupAt,'Soil #'+pickup.cargoId,'To vault '+pickup.to,pickup.ant);
    if(arrival)return stop('bite',arrival.t,'Digger #'+arrival.ant,'Starting in room '+r.parent,arrival.ant);
    if(first)return stop('crew',first.bookedAt,'Digger #'+first.ant,'To the crosscut',first.ant);
    return stop('plan',null,world.drain?'Service gallery':'Connect two shafts','Rooms '+r.parent+' ↔ '+r.join);
  }
  function harvestStop(){
    const {first,level}=world.mature;
    const r=first?.room??world.rooms.find(r=>r.type==='garden'&&r.open).id;
    function stop(kind,t,text,detail,ant=0,room=r){
      return stops['culture:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!first)return level?
      stop('plant',null,'Fresh cuttings','Awaiting a tender'):
      stop('none',null,'Tending off','Select a harvest');
    const p=first.rounds[0],leaf='Leaf #'+first.leaf;
    if(!p.arrivedAt)return stop('onWay',p.bookedAt,'Tender #'+p.ant,'Garden '+r,p.ant);
    if(!p.tendedAt)return stop('prune',p.arrivedAt,leaf,'Tending the bed',p.ant);
    if(!p.readyAt){
      if(world.time>=p.fruitAt)return stop('full',p.fruitAt,leaf,'Waiting for shelf space');
      if(world.time>=p.fruitAt-4)return stop('ripe',p.fruitAt-4,leaf,'Almost ripe');
      return stop('grow',p.tendedAt,leaf,'Fungus growing');
    }
    if(p.worker)return stop('end',p.mealAt,'Fed #'+p.worker,leaf,p.worker);
    if(!p.pickupAt)return stop('ready',p.readyAt,'Harvested','Garden '+r);
    if(!p.deliveredAt)return stop('loaded',p.pickupAt,'Portion #'+p.cargoId,'Nurse #'+p.nurse,p.nurse);
    if(!p.mealAt)return stop('fed',p.deliveredAt,'Nursery '+p.nursery,'Received #'+p.cargoId,0,p.nursery);
    return stop('end',p.mealAt,'Brood fed','Ate #'+p.cargoId,0,p.nursery);
  }
  function districtStop(){
    const {first,mode}=world.district;
    function stop(kind,t,text,detail,room,ant=0){
      return stops['district:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!first)return mode?
      stop('pending',null,'First shortcut','Next skips the wait',world.queen.room):
      stop('usual',null,'Usual routes','Choose a route policy',world.queen.room);
    const {ant,source,room,distance,ordinaryDistance,bookedAt,pickupAt,cargoId,deliveredAt,mealAt}=first;
    if(!pickupAt)return stop('shorter',bookedAt,'Nurse #'+ant,(ordinaryDistance-distance)+' units shorter',source,ant);
    if(!deliveredAt)return stop('portion',pickupAt,'Portion #'+cargoId,'To nursery '+room,room,ant);
    if(!mealAt)return stop('drop',deliveredAt,'Nursery '+room,'Received #'+cargoId,room);
    return stop('end',mealAt,'Brood fed','Ate #'+cargoId+' in '+room,room);
  }
  function courierStop(){
    const {first,arrival,departure}=world.shuttle;
    const trip=first||arrival||departure;
    const q=world.queen;
    function stop(kind,t,text,detail,ant=0,room=q.room){
      return stops['crew:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!trip){
      const egg=q.first;
      if(egg?.deliveredAt)return stop('firstDrop',egg.deliveredAt,'Egg #'+egg.id,'Nursery '+egg.room,egg.ant,egg.room);
      if(egg?.pickupAt)return stop('carry',egg.pickupAt,'Courier #'+egg.ant,'Egg #'+egg.id+' to '+egg.room,egg.ant);
      return stop('begin',0,'At the clutch','Awaiting a courier');
    }
    const {ant,previous,leftAt,returnedAt,egg}=trip;
    if(!returnedAt)return stop('return',leftAt,'Back to the queen','Delivered #'+previous,ant);
    if(!egg)return stop('back',returnedAt,'Courier #'+ant,'Returned to queen',ant);
    if(!egg.pickupAt)return stop('booked',egg.bookedAt,'Courier #'+ant,'Collecting #'+egg.id,ant);
    if(!egg.deliveredAt)return stop('again',egg.pickupAt,'Egg #'+egg.id,'To nursery '+egg.room,ant);
    if(!egg.bornAt){
      if(!egg.meals)return stop('cradle',egg.deliveredAt,'Nursery '+egg.room,'Received #'+egg.id,0,egg.room);
      return stop('feed'+egg.meals,egg.lastFedAt,egg.meals+' / 8 meals','Egg #'+egg.id,0,egg.room);
    }
    return stop('end',egg.bornAt,'Worker #'+egg.worker,'From egg #'+egg.id,egg.worker,egg.room);
  }
  function balanceStop(){
    const {first,limit}=world.balance;
    function event(kind,t,text,detail,room,ant=0){
      return stops['balance:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    // Keep the first assignment alive across orders, even after relief
    // is suspended. A delivery only puts the portion in the meal queue.
    if(!first)return limit?
      event('available',null,'Awaiting a call','Next skips the wait',world.queen.room):
      event('standby',null,'Regular crews','Set relief to enlist help',world.queen.room);
    const {ant,role,source,room,bookedAt,pickupAt,cargoId,deliveredAt,mealAt}=first;
    const worker=['Forager','Gardener','Nurse','Cleaner'][role]+(role===2?' on call':' on relief');
    if(!pickupAt)return event('called',bookedAt,worker,'To garden '+source,source,ant);
    if(!deliveredAt)return event('carrying',pickupAt,'Portion #'+cargoId,'To nursery '+room,room,ant);
    if(!mealAt)return event('served',deliveredAt,'Nursery '+room,'Received #'+cargoId,room);
    return event('eaten',mealAt,'Brood fed','Ate #'+cargoId+' in '+room,room);
  }
  function pathStop(){
    const last=world.expedition.last;
    if(field.scout||!last)return frontier();
    const key='returned:'+last.departedAt;
    const room=last.blocked?0:last.room;
    return stops[key]??={kind:'returned',t:last.reportedAt,ant:0,room,to:room,branch:'leaf',
      text:last.blocked?'Ford blocked':world.rooms[room].name+' · '+last.stock+' cuttings',
      detail:'Report from #'+last.ant};
  }
  function timberStop(){
    const b=world.timber,d=b.departure,p=b.arrival,l=b.first,r=world.rooms[b.room];
    const trip=world.crossing.first;
    function event(kind,t,text,detail,ant=0,room=r.known?r.id:b.source){
      return stops['wood:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(trip?.releasedAt){
      const {ant,cargoId,releasedAt,gateAt,deliveredAt,to}=trip;
      const label='Leaf #'+cargoId;
      if(deliveredAt)return event('end',deliveredAt,label,'Stored in '+to,0,to);
      if(gateAt)return event('gate',gateAt,label,'At the entrance',ant);
      const via=b.openedAt&&b.openedAt<releasedAt&&ford.closed;
      const a=world.ants[ant-1];
      if(via&&a.edge===r.id&&a.distance<ford.d+15&&a.distance>ford.stop)
        return event('mid',world.time,label,'Across the twigs',ant);
      if(via&&(a.edge!==r.id||a.distance<=ford.stop))
        return event('land',world.time,label,'Off the bridge',ant);
      return event('cross',releasedAt,label,via?'On the bridge':'Water receded',ant);
    }
    if(b.openedAt)return event('built',b.openedAt,'Bridge complete','Both banks connected');
    if(world.time>=ford.end&&!trip)return event('end',ford.end,'Water receded','Ford passable');
    if(!b.enabled&&!b.crew&&trip)return event('hold',trip.queuedAt,'Worker #'+trip.ant,'Waiting with #'+trip.cargoId,trip.ant);
    if(b.laid===11){
      const last=b.pieces.find(t=>t.pickupAt&&!t.laidAt);
      if(last)return event('last',world.time,'Builder #'+last.ant,'Final twig #'+last.cargoId,last.ant);
    }
    if(b.laid>=6)return event('half',b.pieces.find(t=>t.slot===5).laidAt,'Halfway across',r.known?'Building toward Guava':'Building to the far bank');
    if(b.laid)return event('laid',b.pieces.find(t=>t.slot===0).laidAt,'First span','Work on the near bank');
    if(l)return event('twig',l.pickupAt,'Twig #'+l.cargoId,'To the near bank',l.ant);
    if(p)return event('lift',p.arrivedAt,'Builder #'+p.ant,'Lifting twig '+p.id,p.ant);
    if(d)return event('hire',d.bookedAt,'Builder #'+d.ant,'To Piper',d.ant);
    return event('plan',null,'Bridge the ford','12 twigs from Piper',0,b.source);
  }
  function crossingStop(){
    const banks=world.crossing,out=branch==='outbound';
    const trip=out?banks.firstOut:banks.first;
    function event(kind,t,text,detail,room,ant=0){
      const key=branch+':'+kind;
      return stops[key]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!trip){
      const r=world.rooms[220];
      if(world.time>=ford.end)return event('end',ford.end,'No workers held','This bank stayed clear',r.known?r.id:0);
      return event('approach',0,'Waiting for traffic','Water rises at '+clockTime(ford.start),r.known?r.id:0);
    }
    const {ant,to,from,queuedAt,releasedAt,pickupAt,gateAt,deliveredAt,cargoId}=trip;
    const leaf='Cutting #'+cargoId,worker='Forager #'+ant;
    if(deliveredAt)return event('end',deliveredAt,leaf,'Delivered by #'+ant,to);
    if(gateAt)return event('gate',gateAt,leaf,'Through the entrance',0,ant);
    if(!releasedAt)return event('bank',queuedAt,worker,out?'Heading to '+world.rooms[from].name:leaf,from,ant);
    if(out&&pickupAt)return event('cut',pickupAt,leaf,'Returning with #'+ant,from,ant);
    return event('release',releasedAt,worker,world.timber?.openedAt&&ford.closed?'Bridge open':'Ford reopened',from,ant);
  }
  // Follow one egg's own courier, nursery queue and emerging worker.
  // Stable keys advance the tour only when this individual changes.
  function firstEgg(shift=false){
    const q=world.queen,retired=shift&&world.renewal.first,egg=shift?retired?.egg:q.first;
    function event(kind,t,text,detail,room=q.room,ant=0){
      const key=(shift?'shift:':'egg:')+kind;
      return stops[key]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(shift&&!retired)return event('duty',0,'The first shift','Waiting for a last delivery');
    if(shift&&!egg&&q.laying)return event('retire',retired.retiredAt,'Retired #'+retired.ant,retired.cargoId?'Delivered #'+retired.cargoId:'Tending complete',retired.room,retired.ant);
    if(!egg)return q.laying?event('clutch',0,'The queen','Waiting for an egg'):
      event('resting',world.time,'Queen resting','Resume to lay eggs');
    if(!egg.pickupAt)return event('laid',egg.laidAt,'Egg #'+egg.id,'In the clutch');
    if(!egg.deliveredAt)return event('pickup',egg.pickupAt,'Courier #'+egg.ant,'To nursery '+egg.room,q.room,egg.ant);
    if(!egg.bornAt){
      if(!egg.meals)return event('cradle',egg.deliveredAt,'Nursery '+egg.room,'Waiting for food',egg.room);
      const stage=egg.meals<3?'Egg':'Larva';
      return event('feed'+egg.meals,egg.lastFedAt,stage+' · '+egg.meals+' / 8','Meals for egg #'+egg.id,egg.room);
    }
    const adult=world.ants[egg.worker-1];
    const name='Worker #'+egg.worker;
    if(!adult.firstBooked)return event('emerging',egg.bornAt,name,'From egg #'+egg.id,egg.room,egg.worker);
    if(!adult.firstPickup)return event('firstJob',adult.firstBooked,name,'First duty · '+adult.firstJob,egg.room,egg.worker);
    const load=({leaf:'Leaf',food:'Fungus',waste:'Scrap',soil:'Soil',egg:'Egg'})[adult.firstCargo]+' #'+adult.firstCargoId;
    if(!adult.firstDrop)return event('firstLoad',adult.firstPickup,name,load,egg.room,egg.worker);
    return event('end',adult.firstDrop,load,'Delivered by #'+egg.worker,adult.firstRoom);
  }
  function waiting(){
    return world.rooms.filter(r=>r.hungrySince!=null).sort((a,b)=>a.hungrySince-b.hungrySince);
  }
  function firstDinner(){
    const trip=world.sustain.first;
    function event(kind,t,text,detail,room,ant=0){
      return stops['dinner:'+kind]??={kind,t,text,detail,ant,room,to:ant?-1:room,branch:'leaf'};
    }
    if(!trip)return event('readyMeal',0,'Waiting for a worker','Next skips the wait',world.queen.room);
    const {ant,room,bookedAt,ateAt,pickupAt,cargoId,deliveredAt,destination}=trip;
    if(!ateAt)return event('seeking',bookedAt,'Hungry worker #'+ant,'To garden '+room,room,ant);
    if(!pickupAt)return event('fed',ateAt,'Worker #'+ant+' ate','Fungus from garden '+room,room,ant);
    if(!deliveredAt)return event('work',pickupAt,'Load #'+cargoId,'Carried by #'+ant,destination,ant);
    return event('end',deliveredAt,'Delivered #'+cargoId,'Worker #'+ant+' at room '+destination,destination);
  }
  let seen,careStop;
  function relief(){
    const trip=world.relief;
    const kind=!trip?'queue':trip.mealAt?'eaten':trip.deliveredAt?'arrived':trip.pickupAt?'portion':'assigned';
    if(seen!==trip||careStop?.kind!==kind){
      seen=trip;
      const nursery=trip?.room??waiting()[0]?.id??world.rooms.find(r=>r.open&&r.type==='nursery').id;
      const ant=kind==='assigned'||kind==='portion'?trip.ant:0;
      const [t,text,detail]=!trip?[world.time,'Waiting for a nurse','New bookings only']:{
        assigned:[trip.bookedAt,'Nurse #'+ant,'Reassigned #'+trip.original+' → #'+nursery],
        portion:[trip.pickupAt,'Portion #'+trip.cargoId,'To nursery '+nursery],
        arrived:[trip.deliveredAt,'Nursery '+nursery,'Portion delivered'],
        eaten:[trip.mealAt,'Meal consumed','Nursery '+nursery]
      }[kind];
      careStop={kind,t,text,detail,ant,room:nursery,to:ant?-1:nursery,branch:'leaf'};
    }
    return careStop;
  }
  const panel=document.createElement('section');
  panel.id='leafStory';panel.className=world.sustain?'glass sustain':'glass';
  panel.innerHTML=`
    <button id="storyFocus" title="Return to this cutting">
      <small>Cutting #${trace.id}</small>
      <strong></strong><span></span>
    </button>
    <div id="storySplit" hidden>
      <small>Oldest first</small>
      <button data-product="food">Food</button><button data-product="waste">Scrap</button>
    </div>
    <button id="storyNext" class="hot">Next stop ›</button>
    <button id="storyOrder" title="Send the next available diggers to branch 68" hidden>Dig #68 first</button>`;
  $('deepFrame').append(panel);
  const milestones=[];
  if(works){
    const stages=document.createElement('div');
    stages.id='worksProgress';
    for(const site of world.works.sites){
      const r=world.rooms[site.room],label=document.createElement('span');
      label.textContent=r.type==='junction'?'L'+r.level:'Garden';
      stages.append(label);
      milestones.push({r,label});
    }
    panel.insertBefore(stages,$('storySplit'));
  }
  const split=$('storySplit'),title=panel.querySelector('strong'),queue=panel.querySelector('span');
  const buttons=panel.querySelectorAll('[data-product]');
  const badge=panel.querySelector('small');
  const orderButton=$('storyOrder');
  let status,decision,reports;
  if(fork){
    decision=document.createElement('div');
    decision.id='trailChoice';
    decision.innerHTML='<small>Search first · ant lengths</small>';
    for(const patch of [inga,cacao]){
      const button=document.createElement('button');
      button.id='route'+patch.name;
      button.textContent=patch.name+' · '+Math.round(patch.length/12);
      button.onclick=()=>{field.choose(patch.id);update();refresh()};
      decision.append(button);
    }
    reports=document.createElement('span');
    reports.id='trailReports';
    panel.insertBefore(decision,$('storyNext'));
    panel.append(reports);
  }
  if(field){
    status=document.createElement('button');
    status.id='groveStatus';panel.append(status);
    orderButton.title=range?'Hold or resume the next scout search':'Control the next search after Piper runs out';
    status.onclick=()=>{
      if(branch==='works'){
        const r=world.rooms[world.works.stage];
        if(!r){focus(null,world.rooms[108]);following=false;return}
        const crew=world.ants.filter(a=>a.src===r&&a.job==='digger');
        const worker=crew.find(a=>deepDigPhase(a,0)>=0)||crew.find(a=>a.edge===r.id)||crew[0];
        focus(worker,world.rooms[r.parent]);following=false;return;
      }
      if(atBank()&&current().kind==='bank'){
        line=!line;update(true);refresh();return;
      }
      if(branch==='paths'||branch==='diner'||branch==='renewal'||atBank()){update(true);return}
      if(branch==='egg'){
        focus(null,world.rooms[world.queen.room]);following=false;return;
      }
      if(branch==='pantry'||branch==='minims'){update(true);return}
      if(branch==='narrows'){
        focus(null,near);following=false;refresh();return;
      }
      if(branch==='shoots'&&current().kind==='wait'&&!field.auto&&!field.pending){scout();update();return}
      if(branch==='shoots'||branch==='timber'||branch==='east'||branch==='highway'||branch==='monsoon'||branch==='catchment'||branch==='cistern'){update(true);return}
      if((branch==='drain'||branch==='passage')){
        const inside=a=>a.route&&a.edge===world.link.room;
        const a=world.ants.find(a=>a.cargo&&inside(a))||world.ants.find(inside);
        if(a)focus(a);else update(true);
        return;
      }
      if(branch==='mature'||branch==='district'){update(true);return}
      if(branch==='shuttle'){
        focus(null,world.rooms[world.queen.room]);following=false;return;
      }
      if(branch==='balance'){
        focus(null,waiting()[0]||world.rooms[balanceStop().room]);
        following=false;return;
      }
      if(branch==='care'){
        focus(null,waiting()[0]||world.rooms[relief().room]);
        following=false;return;
      }
      const scout=field.scout;
      focus(scout,scout?null:currentPatch());
      following=false;
    };
  }
  let weatherNote;
  if(ford){
    weatherNote=document.createElement('span');
    weatherNote.id='trailReports';
    panel.append(weatherNote);
  }
  let toggle;
  if(range){
    toggle=document.createElement('button');
    toggle.id='rangeSwitch';
    panel.append(toggle);
    toggle.onclick=()=>{branch=branch==='stands'?'food':'stands';update(true)};
  }
  const atBank=()=>branch==='inbound'||branch==='outbound';
  let branch=world.drain?'drain':world.pantry?'pantry':world.minims?'minims':world.narrows?'narrows':world.shoots?'shoots':world.city?'east':world.timber?'timber':world.east?'east':world.highway?'highway':world.catchment?'catchment':world.cistern?'cistern':world.link?'passage':world.mature?'mature':world.district?'district':world.shuttle?'shuttle':world.balance?'balance':world.expedition?'paths':world.crossing?(outbound?'outbound':'inbound'):world.renewal?'renewal':works?'works':ration?'food':piper?'piper':world.sustain?'diner':world.queen?'egg':world.triage?'care':range&&trace.events.some(e=>e.kind==='meal')?'stands':'food',following=true,last=null;
  const phrases={gate:'Through the gate',harvest:'Leaf on the move',store:'Leaf store',collect:'Bound for fungus',process:'Processed in garden',
    cleaner:'Scrap in transit',dump:'Scrap delivered',compost:'Composted',nurse:'Nurse on the move',
    feed:'Food delivered',meal:'Meal consumed'};
  function current(){
    if(branch==='pantry')return pantryStop();
    if(branch==='minims')return minimStop();
    if(branch==='narrows')return narrowStop();
    if(branch==='shoots')return shootStop();
    if(branch==='timber')return timberStop();
    if(branch==='east')return eastStop();
    if(branch==='highway')return roadStop();
    if(branch==='monsoon'||branch==='catchment'||branch==='cistern')return waterStop();
    if((branch==='drain'||branch==='passage'))return passageStop();
    if(branch==='mature')return harvestStop();
    if(branch==='district')return districtStop();
    if(branch==='shuttle')return courierStop();
    if(branch==='balance')return balanceStop();
    if(branch==='paths')return pathStop();
    if(atBank())return crossingStop();
    if(branch==='renewal')return firstEgg(true);
    if(branch==='works')return works.current();
    if(branch==='diner')return firstDinner();
    if(branch==='egg')return firstEgg();
    if(branch==='piper')return secondHarvest();
    if(branch==='care')return relief();
    if(world.sustain&&branch==='food'&&!trace.id){
      return stops.ration??={kind:'ration',t:0,text:'Forager #121',detail:'Waiting for a cutting',
        room:0,to:-1,ant:121,branch:'leaf'};
    }
    if(range&&(branch==='stands'||!trace.id))return frontier();
    const e=trace.events.findLast(e=>e.branch==='leaf'||e.branch===branch);
    if(newborn&&!e){
      const a=newborn;
      const [kind,t,text]=a.firstBooked!==undefined?['booked',a.firstBooked,'First trip to '+world.rooms[a.firstSource].name]:
        world.time>=a.bornAt+4?['ready',a.bornAt+4,'Waiting for work']:['birth',a.bornAt,'Breaking free'];
      return stops[kind]??={kind,t,text,room:a.nursery,to:-1,ant:a.id,branch:'leaf'};
    }
    if(field&&!e)return expedition();
    if(field&&e.kind==='harvest'){
      const carrier=world.sustain?world.ants[e.ant-1]:newborn;
      const gate=carrier?(carrier.gateCargo===trace.id&&carrier.lastGate):source().gateAt;
      if(gate)return stops.gate??={...e,kind:'gate',room:0,t:gate};
    }
    return e;
  }
  function update(force=false){
    const e=current();
    if(!e)return;
    const divided=e.kind==='process'||e.branch!=='leaf';
    split.hidden=!divided;
    for(const b of buttons)b.setAttribute('aria-pressed',String(branch===b.dataset.product));
    const carried=e.room!==e.to||e.kind==='workerMeal';
    const ahead=trace.ahead(divided?branch:'leaf');
    const done=e.kind==='workerMeal'||e.kind==='resting'||e.kind==='eaten'||e.kind==='end'||e.kind==='meal'||e.kind==='compost';
    const t=e.t===null?'':e.t<0?'Before start':clockTime(e.t);
    const suffix=' · #'+(carried?e.ant:e.room);
    const text=e.kind==='workerMeal'?'Fed worker #'+e.ant:newborn&&e.kind==='meal'&&e.room===newborn.nursery?'Fed her birth nursery':e.text||phrases[e.kind]+suffix;
    const detail={birth:'Nursery '+newborn?.nursery,ready:'Next skips the wait',booked:'Forager #'+newborn?.id,start:near?.capacity+' cuttings',first:'Heading underground',bare:'Waiting for gate count',
      wait:field?.pending?'Dispatch queued':'Send a scout to resume',search:'To '+e.patch?.name,survey:'No recruitment yet',
      report:e.patch?.capacity===0?'Switching trails':e.patch?.capacity+' at '+e.patch?.name};
    const note=e.t===null?e.detail:e.kind==='workerMeal'?t+' · Garden '+e.room:e.text?t+' · '+(e.detail||detail[e.kind]):t+(ahead==null?(carried?' → room '+e.to:''):' · '+ahead+' ahead');
    if(title.textContent!==text)title.textContent=text;
    if(queue.textContent!==note)queue.textContent=note;
    $('storyNext').hidden=done||(e.kind==='wait'||e.kind==='blocked')&&!field.auto&&!field.pending;
    if(works)$('worksProgress').hidden=branch!=='works';
    if(branch==='works'){
      for(const {r,label} of milestones){
        label.style.setProperty('--dug',Math.round(100*r.work/r.need)+'%');
        label.classList.toggle('open',r.open);
        label.title=(r.type==='junction'?'Gallery ':'Garden ')+r.id+' · '+r.work+' / '+r.need;
      }
      const {stage,enabled}=world.works;
      const site=world.rooms[stage];
      badge.textContent=site?'Level '+site.level+' · '+(site.type==='junction'?'Gallery ':'Garden ')+stage:'Level 12 · Garden 108';
      status.textContent=works.status();
      orderButton.hidden=!site;
      orderButton.textContent=enabled?'Release crew':'Prioritize';
      orderButton.title='Favor nearby diggers for the route to garden 108';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(world.link?.enabled||world.east?.enabled){orderButton.hidden=true;status.textContent=world.east?.enabled?'Pause east dig first':'Pause crosscut first'}
    }else if(branch==='pantry'){
      const m=world.pantry;
      badge.textContent=m.enabled?'Pantries · 8 loads each':'Pantries · On hold';
      status.textContent=m.opened+' built · '+m.crew+' digging · '+m.work+' loads';
      if(!m.enabled&&!m.crew&&!m.opened)$('storyNext').hidden=true;
      orderButton.hidden=false;
      orderButton.textContent=m.enabled?'Hold':'Dig';
      orderButton.title='Each pantry adds 16 meal slots. Assigned diggers finish their loads.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='minims'){
      const m=world.minims;
      badge.textContent=m.enabled?'Small nurses · 6 meals':'Standard · 8 meals';
      status.textContent=m.born+' small nurses born · '+m.delivered+' deliveries';
      orderButton.hidden=false;
      orderButton.textContent=m.enabled?'Standard':'Small';
      orderButton.title='Change future first meals. Existing workers, committed brood and replacements keep their roles.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='narrows'){
      const n=world.narrows;
      badge.textContent=n.enabled?'Piper · Shoulder open':'Piper · Narrow trail';
      status.textContent='Pod · '+n.inbound.length+' in · '+n.outbound.length+' out waiting';
      orderButton.hidden=false;
      orderButton.textContent=n.enabled?'Direct':'Divert';
      orderButton.title='Route future outbound foragers around the pod. Queued workers hold their places.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='shoots'){
      const s=world.shoots,count=Math.max(s.target,s.booked);
      badge.textContent=count?'Piper beds · '+s.paid+' / '+count:'Piper shoots';
      status.textContent=e.kind==='wait'&&!field.auto&&!field.pending?'Send scout':near.flushes[0]?s.saved?clockTime(s.saved)+' saved':'Natural harvest':
        !count?'No beds ordered':s.booked>s.paid?s.booked-s.paid===1?'One pair en route':(s.booked-s.paid)+' pairs en route':
        near.nextFlushAt?'New leaves at '+clockTime(near.nextFlushAt):'Waiting for bare stems';
      orderButton.hidden=false;
      orderButton.textContent='Projects';
      orderButton.title='Choose up to four beds for Piper. Booked pairs finish their trips.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='timber'){
      const b=world.timber,q=world.crossing;
      badge.textContent='Twig bridge · '+b.laid+' / '+b.need;
      status.textContent=b.openedAt||q.first?q.inbound.length+' in · '+q.outbound.length+' out waiting':
        b.crew+' builders · '+b.picked+' collected';
      orderButton.hidden=b.laid+b.crew>=b.need||(!world.monsoon||world.monsoon.prior)&&world.time>ford.crest&&!ford.closed;
      orderButton.textContent=b.enabled?'Pause crew':'Build bridge';
      orderButton.title='Up to eight workers build from Piper twigs. Promised pieces still travel.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='east'){
      const h=world.east,r=world.rooms[h.room];
      badge.textContent='East entrance';
      status.textContent=h.openedAt?h.crossed+' through · '+h.delivered+' stored':
        r.work+' / '+r.need+' loads · '+r.crew+' assigned';
      orderButton.hidden=r.open||r.work+r.crew>=r.need;
      orderButton.textContent=h.enabled?'Pause dig':'Dig east';
      orderButton.title='Commission the eastern entrance after an Inga report. Current diggers finish their trips.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!r.open&&!r.crew&&!h.enabled){
        $('storyNext').hidden=true;
        if(world.works.enabled||world.link.enabled||world.priority!==-1){
          orderButton.hidden=true;status.textContent='Release other dig orders first';
        }
      }
    }else if(branch==='highway'){
      const h=world.highway;
      badge.textContent='Piper highway · '+h.opened+' / 3';
      status.textContent=h.opened===3?Math.floor(h.savedMs/1000).toLocaleString('en-US')+' worker-seconds saved':
        h.delivered+' / 24 loads · '+h.crew+' assigned';
      orderButton.hidden=h.opened===3;
      orderButton.textContent=h.enabled?'Pause crew':'Clear road';
      orderButton.title='Prioritize up to eight workers over regular trips. Existing loads continue.';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!h.enabled&&!h.crew&&h.opened<3&&!['load','fast','exit'].includes(e.kind))$('storyNext').hidden=true;
    }else if(branch==='catchment'){
      const {openedAt,share,basins:[p,i]}=world.catchment;
      badge.textContent=world.time>=(world.monsoon?.end??ford.end)?'After the rain':share===50?'Both basins':share?'Inga only':'Piper only';
      status.textContent=openedAt?'Queued · '+p.queue.length+' west / '+i.queue.length+' east':'Piper · '+p.stock+' drops';
      orderButton.hidden=false;
      orderButton.textContent='Basins';
      orderButton.title='Divide new rain and inspect both trails';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(['off','west'].includes(e.kind)||e.kind==='pool'&&!world.mature.level&&!world.rooms[i.first.room].beds.length)$('storyNext').hidden=true;
    }else if(branch==='monsoon'){
      const m=world.monsoon,c=world.cistern;
      badge.textContent='Storm 2 · '+m.delivered+' drops in';
      status.textContent=m.prior?m.used+' used · '+m.fruited+' portions':'Rain in '+clockTime(m.start-world.time);
      orderButton.hidden=false;
      orderButton.textContent='Water crew';
      orderButton.title='Change the water crew or inspect the cups';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!c.limit&&!m.first)$('storyNext').hidden=true;
      if(e.kind==='pool'&&!world.mature.level&&!world.rooms[m.first.room].beds.length){
        status.textContent='Enable tending for new beds';
        $('storyNext').hidden=true;
      }
    }else if(branch==='cistern'){
      const c=world.cistern;
      badge.textContent=c.crew+' collectors · '+c.delivered+' drops in';
      status.textContent=c.stock+' in basin · '+c.fruited+' portions';
      orderButton.hidden=false;
      orderButton.textContent='Water crew';
      orderButton.title='Manage collection and inspect the water supply';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!c.limit&&!c.first)$('storyNext').hidden=true;
      if(e.kind==='pool'&&!world.mature.level&&!world.rooms[c.first.room].beds.length){
        status.textContent='Enable tending for new beds';
        $('storyNext').hidden=true;
      }
    }else if((branch==='drain'||branch==='passage')){
      const p=world.link,r=world.rooms[p.room],busy=world.works.enabled||world.east?.enabled||world.priority!==-1;
      badge.textContent=(world.drain?'Service gallery · ':'Crosscut · ')+r.parent+' ↔ '+r.join;
      status.textContent=r.open&&world.drain?world.drain.delivered+(world.drain.delivered===1?' scrap load · ':' scrap loads · ')+world.drain.saved+' units saved':r.open?p.crossings+' crossings · '+p.loaded+' loaded':
        busy?'Release other project':r.work+' / '+r.need+' loads · '+r.crew+' assigned';
      orderButton.hidden=!r.open&&(busy||r.work+r.crew>=r.need);
      orderButton.textContent=r.open?'Walk across':p.enabled?'Pause dig':'Dig across';
      orderButton.title=r.open?'Walk the open gallery':'Existing crews finish their loads';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!r.open&&!p.enabled&&r.work+r.crew<r.need)$('storyNext').hidden=true;
    }else if(branch==='mature'){
      const {level,first,tended,extra}=world.mature;
      badge.textContent=['New beds off','One harvest','Two harvests'][level];
      status.textContent=tended+' tended · '+extra+' extra portions';
      orderButton.hidden=false;
      orderButton.textContent='Tending';
      orderButton.title='Set the harvest limit for new beds';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!first&&!level)$('storyNext').hidden=true;
    }else if(branch==='district'){
      const {mode,first}=world.district;
      badge.textContent='Supply · '+deepDistrictNames[mode];
      status.textContent=first?first.distance+' vs '+first.ordinaryDistance+' units':world.renewal.active+' active · '+world.stats.tired+' tired';
      orderButton.hidden=false;
      orderButton.textContent='Routes';
      orderButton.title='Compare assignments and choose a policy';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!first&&!mode)$('storyNext').hidden=true;
    }else if(branch==='shuttle'){
      const {limit,first,crew,reused}=world.shuttle;
      badge.textContent=limit?'Queen’s crew · '+limit:'Queen’s crew · Off';
      status.textContent=crew.length+' on duty · '+reused+(reused===1?' repeat trip':' repeat trips');
      orderButton.hidden=false;
      orderButton.textContent='Set crew';
      orderButton.title='Assign returning couriers';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!first&&(!limit||!world.queen.laying))$('storyNext').hidden=true;
    }else if(branch==='balance'){
      const {limit,first}=world.balance;
      const hungry=waiting();
      badge.textContent=limit?'Nursery relief · '+limit:'Nursery relief · Off';
      status.textContent=hungry.length?hungry.length+' waiting · oldest '+clockTime(world.time-hungry[0].hungrySince):'No missed feeds pending';
      orderButton.hidden=false;
      orderButton.textContent='Set relief';
      orderButton.title='Choose when extra workers answer nursery calls';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!first&&!limit)$('storyNext').hidden=true;
    }else if(branch==='paths'){
      const {preferred,last,stale}=world.expedition;
      const via=i=>i?world.rooms[i].name:'Entrance';
      badge.textContent=last?(last.ordered?'Your route':'Auto')+' · via '+via(last.parent):'Scout routes';
      status.textContent=preferred>=0?'Next via '+via(preferred):stale&&world.time-stale.t<15?'Order expired · Auto':field.finished()?'Survey complete':
        field.scout?'Awaiting report':'Automatic · '+field.reports.length+(field.reports.length===1?' report':' reports');
      orderButton.hidden=false;
      orderButton.textContent='Choose fork';
      orderButton.title='Compare routes and choose the next departure';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
      if(!field.scout&&(!field.auto&&!field.pending||field.finished()))$('storyNext').hidden=true;
    }else if(atBank()){
      const q=world.crossing;
      badge.textContent=branch==='inbound'?'At the ford · Homebound':'At the ford · Outbound';
      const action=e.kind==='bank'?(line?'Close up':'See line'):'Waiting';
      status.textContent=action+' · '+q.inbound.length+' in / '+q.outbound.length+' out';
      orderButton.hidden=false;
      orderButton.textContent=branch==='inbound'?'Outbound':'Homebound';
      orderButton.title='Follow a real forager on the opposite bank';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(branch==='renewal'){
      const {retired,replaced,active,first}=world.renewal;
      badge.textContent=first?'Shift change · #'+first.ant+(first.egg?.worker?' → #'+first.egg.worker:''):'Changing shifts';
      status.textContent=active+' active · '+retired+' retired · '+replaced+' replaced';
      orderButton.hidden=false;
      orderButton.textContent=world.queen.laying?'Rest queen':'Resume laying';
      orderButton.title='Let the queen rest or resume egg laying';
      toggle.hidden=true;
      if(weatherNote)weatherNote.hidden=true;
    }else if(field){
      const caption=e.kind==='ration'?'Trace the first load':branch==='diner'?(world.reserveBrood?'Brood reserve · 4 per garden':'Worker meals · Shared'):branch==='egg'?(world.queen.first?'Queen · egg #'+world.queen.first.id:'Queen’s nursery'):branch==='piper'?'Piper · second harvest':branch==='care'?'Nursery triage':range&&e.patch?(world.wild?(world.proactive?'Early scout':'Last load'):ford?'Rainy season':'Forest range')+' · '+stands.filter(r=>r.known).length+' / '+stands.length:newborn?'Worker #'+newborn.id+' · '+(trace.id?'leaf #'+trace.id:'nursery '+newborn.nursery):trace.id?source().name+' · cutting #'+trace.id:fork?'First search · seed '+field.seed:'Surface expedition';
      if(range){
        if(ford){
          const fordTarget=world.rooms[ford.room]||stands[3];
          const note=ford.reportedAt&&!fordTarget.known?
            (world.expedition?'Ford':fordTarget.name)+' blocked · '+clockTime(ford.reportedAt)+
              (field.scout?' / '+(unnamed(field.scout.src)?'Scout #'+field.scout.id:field.scout.src.name):''):
            fordTarget.known&&ford.reportedAt?fordTarget.name+' reached · '+clockTime(fordTarget.reportedAt):
            world.time>=ford.start&&world.time<ford.end?'Rain over the forest':'';
          weatherNote.hidden=!note;
          if(weatherNote.textContent!==note)weatherNote.textContent=note;
        }
        toggle.hidden=!trace.id&&branch!=='diner'&&branch!=='care'&&branch!=='egg';
        const action=branch==='stands'?(world.expedition&&!trace.id?'Awaiting a cutting':'Trace '+source().name+' #'+trace.id):'Follow the frontier';
        if(toggle.textContent!==action)toggle.textContent=action;
      }
      if(fork){
        decision.hidden=field.first!==null;
        for(const patch of [inga,cacao])$('route'+patch.name).setAttribute('aria-pressed',String(field.choice===patch.id));
        const journal=field.reports.map(r=>world.rooms[r.room].name+' '+r.stock+' · '+clockTime(r.t)).join(' / ');
        reports.hidden=!journal;
        if(reports.textContent!==journal)reports.textContent=journal;
      }
      if(badge.textContent!==caption)badge.textContent=caption;
      const active=currentPatch();
      const remaining=active.stock;
      const hungry=branch==='care'?waiting():null;
      const free=world.wild?stands.reduce((sum,r)=>sum+((world.season?field.verified(r):r.known)?r.stock-r.reserved:0),0):0;
      const supply=branch==='diner'?world.stats.tired+' tired · '+world.stats.adultMeals+' worker meals · '+world.stats.born+' born':branch==='egg'?world.queen.laid+' laid · '+world.queen.delivered+' delivered · '+world.queen.emerged+' adults':hungry?(hungry.length?hungry.length+' waiting · oldest '+clockTime(world.time-hungry[0].hungrySince):'No missed feeds pending'):field.scout?'Follow scout #'+field.scout.id+(world.wild?' · '+free+' free':''):
        world.wild?active.name+' · '+free+' free · '+field.crossed+' home':
        active.name+' · '+remaining+' left · '+field.crossed+' through gate';
      if(status.textContent!==supply)status.textContent=supply;
      const dispatched=world.season?field.finished():world.wild?stands.every(r=>r.known||r.departedAt):!!(range?stands.at(-1):inga).departedAt;
      orderButton.hidden=branch!=='diner'&&branch!=='egg'&&(branch==='care'||!!newborn||fork||dispatched||field.pending);
      orderButton.title=branch==='diner'?'Keep four free portions per garden for nurses. Existing reservations stand.':branch==='egg'?'Change future laying only':'Control the next scout';
      const action=branch==='diner'?(world.reserveBrood?'Share all':'Reserve 4'):branch==='egg'?(world.queen.laying?'Rest queen':'Resume eggs'):field.auto?'Hold scout':field.canSearch()?'Send scout':'Auto scout';
      if(orderButton.textContent!==action)orderButton.textContent=action;
    }else{
      const r=world.rooms[68];
      orderButton.hidden=divided||r.open||r.work+r.crew>=r.need||!world.rooms[r.parent].open;
      const order=world.priority===68?'Clear priority':'Dig #68 first';
      if(orderButton.textContent!==order)orderButton.textContent=order;
    }
    if(force||following&&e!==last){
      focus(carried?world.ants[e.ant-1]:null,world.rooms[e.room]);
      following=true;
    }
    panel.classList.toggle('detached',!following);
    last=e;
  }
  for(const button of buttons)button.onclick=()=>{branch=button.dataset.product;update(true)};
  $('storyFocus').onclick=()=>update(true);
  $('storyOrder').onclick=()=>{
    if(branch==='pantry'){world.setPantry(!world.pantry.enabled);update();refresh();return}
    if(branch==='minims'){world.setMinims(!world.minims.enabled);update();refresh();return}
    if(branch==='narrows'){world.setBypass(!world.narrows.enabled);update();refresh();return}
    if(branch==='shoots'){document.getElementById('cityOpen').click();return}
    if(branch==='timber'){
      world.setTimber(!world.timber.enabled);
      update(true);refresh();return;
    }
    if(branch==='east'){
      world.setEast(!world.east.enabled);
      update();refresh();return;
    }
    if(branch==='highway'){
      world.setHighway(!world.highway.enabled);
      update();refresh();return;
    }
    if(branch==='catchment'){divide();return}
    if(branch==='monsoon'||branch==='cistern'){water();return}
    if((branch==='drain'||branch==='passage')){
      const p=world.link,r=world.rooms[p.room];
      if(r.open)walkPassage(r);
      else{world.setLink(!p.enabled);update();refresh()}
      return;
    }
    if(branch==='mature'){farm();return}
    if(branch==='district'){dispatch();return}
    if(branch==='shuttle'){court();return}
    if(branch==='balance'){chooseRelief();return}
    if(branch==='paths'){plan();return}
    if(atBank()){branch=branch==='inbound'?'outbound':'inbound';update(true);return}
    if(branch==='works'){
      world.setProject(!world.works.enabled);
      refresh();
    }else if(branch==='diner'){
      world.setReserveBrood(!world.reserveBrood);
      refresh();
    }
    else if(branch==='egg'||branch==='renewal')world.laying(!world.queen.laying);
    else if(field)scout();
    else world.prioritize(world.priority===68?-1:68);
    update();
  };
  $('storyNext').onclick=async ()=>{
    const before=current();
    const pending=seek(()=>before!==current(),branch==='pantry'||branch==='minims'||branch==='narrows'||branch==='shoots'||branch==='timber'||branch==='east'||branch==='highway'||branch==='monsoon'||branch==='catchment'||branch==='cistern'||(branch==='drain'||branch==='passage')||branch==='mature'||branch==='district'||branch==='shuttle'||branch==='balance'||branch==='paths'||atBank()||branch==='renewal'||branch==='works'||branch==='diner'||branch==='piper'&&['opening','rest','wait'].includes(before.kind));
    if(pending)await pending;
    update(true);
  };
  return {
    pantry(){branch='pantry';update(true);refresh()},
    minims(){branch='minims';update(true);refresh()},
    narrows(){branch='narrows';update(true);refresh()},
    shoots(){branch='shoots';update(true);refresh()},
    timber(){branch='timber';update(true);refresh()},
    east(){branch='east';update(true);refresh()},
    highway(){branch='highway';update(true);refresh()},
    catchment(){branch='catchment';update(true);refresh()},
    monsoon(){branch='monsoon';update(true);refresh()},
    cistern(){branch='cistern';update(true);refresh()},
    passage(){branch=world.drain?'drain':'passage';update(true);refresh()},
    mature(){branch='mature';update(true);refresh()},
    district(){branch='district';update(true);refresh()},
    shuttle(){branch='shuttle';update(true);refresh()},
    balance(){branch='balance';update(true);refresh()},
    paths(){branch='paths';update(true);refresh()},
    banks(){branch='inbound';update(true);refresh()},
    renewal(){branch='renewal';update(true);refresh()},
    works(){branch='works';update(true);refresh()},
    diner(){branch='diner';update(true);refresh()},
    egg(){branch='egg';update(true);refresh()},
    piper(){branch='piper';update(true);refresh()},
    search(){branch='stands';update(true);refresh()},
    care(enabled){
      if(world.triage!==enabled)world.care(enabled);
      branch=enabled?'care':'stands';
      update(true);refresh();
    },
    update,release(){following=false;panel.classList.add('detached')},
    get line(){return atBank()&&line&&current().kind==='bank'&&following},
    get branch(){return branch},get following(){return following},
    restore(view){
      branch=view.branch;
      // Preserve the exact selection even if the worker has since
      // finished her leg. The next event can still take over normally.
      following=false;update();following=view.following;panel.classList.toggle('detached',!following);
    }
  };
}
