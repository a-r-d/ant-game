// The cutaway expedition has its own clock and never reads the free-play slot.
// A task books both ends before departure. A piece can be waiting on a shelf,
// promised to a worker, or actually on her back, but never in two places.
function deepWorld(seed=2027,{closed=[],trace,grove=false,fork=false,range=false,rain=false,giant=false,wild=false,season=false,queen=false,sustain=false,works=false,renewal=false,crossing=false,expedition=false,balance=false,shuttle=false,district=false,mature=false,link=false,cistern=false,catchment=false,highway=false,east=false,timber=false,city=false,monsoon=false,shoots=false,narrows=false,minims=false,pantry=false,drain=false}={}){
  if(drain)pantry=true;
  if(pantry)minims=true;
  if(minims)narrows=true;
  if(narrows)shoots=true;
  if(shoots)monsoon=true;
  if(monsoon)city=true;
  if(city)east=timber=true;
  if(timber)crossing=true;
  if(east){
    if(seed!==2027)throw new RangeError("The east entrance requires seed 2027");
    highway=true;
  }
  if(highway)catchment=true;
  if(catchment)cistern=true;
  if(cistern)link=true;
  if(link)mature=true;
  if(mature)district=true;
  if(district)shuttle=true;
  if(shuttle)balance=true;
  if(balance)expedition=true;
  if(expedition)crossing=true;
  if(crossing)rain=works=renewal=true;
  if(renewal)sustain=true;
  if(works)sustain=true;
  if(sustain)queen=true;
  if(queen)season=true;
  if(season)wild=true;
  if(wild)giant=true;
  if(rain||giant)range=true;
  if(range){grove=true;fork=false}
  if(fork)grove=true;
  const rooms=deepLayout(seed,grove,fork,range,giant,wild),ants=[],gate=rooms[0],fronts=[];
  const cut=link?deepLink(rooms,drain):null;
  if(drain&&!cut)throw Error('No safe service gallery for this layout');
  if(cut)rooms.push(cut);
  // A surveyed spur on the east side of this seed's outermost gallery.
  // It is an edge to Cassia, never another stock or a scouting target.
  const shaft=east?eastArc(rooms[181],{x:2690,y:0,rx:108,ry:52},rooms[181].x+95,rooms[181].y-125,2690,153):null;
  const spur=east?eastArc(shaft,rooms[221],2690,-294,1680,-202):null;
  function eastArc(a,b,x1,y1,x2,y2){
    const points=[{x:a.x,y:a.y,d:0}],id=rooms.length,n=b.id?300:100;
    let length=0;
    for(let i=1;i<=n;i++){
      const t=i/n,u=1-t;
      const x=a.x*u**3+3*x1*t*u*u+3*x2*t*t*u+b.x*t**3;
      const y=a.y*u**3+3*y1*t*u*u+3*y2*t*t*u+b.y*t**3;
      const p=points.at(-1);
      length+=Math.hypot(x-p.x,y-p.y);
      points.push({x,y,d:length});
    }
    const r={id,parent:a.id,level:0,open:false,x:b.x,y:b.y,rx:b.rx,ry:b.ry,points,length,
      ...(b.id?{type:'junction',spur:true,join:b.id}:{type:'gate',east:true})};
    rooms.push(r);return r;
  }
  const active={gate:[],patch:[],junction:[],garden:[],store:[],nursery:[],waste:[]};
  const stats={harvested:0,delivered:0,processed:0,fed:0,born:0,composted:0,dug:0,opened:0,
    meals:0,dumped:0,initialLeaves:0,initialFood:0,initialWaste:0};
  let state=seed>>>0,serial=0;
  const random=()=>((state=Math.imul(1664525,state)+1013904223>>>0)/4294967296);
  // The grove starts before the first harvest. Other expeditions have a 143 s head start.
  const world={rooms,ants,stats,time:grove?0:-143,priority:-1,tick,prioritize,block};
  const founders=mature?6000:giant?2400:1200;
  const beds=mature?world.mature={founders,level:0,planted:0,started:0,tended:0,
    fruited:0,extra:0,expired:0,first:null,picked:null}:null;
  // Each fresh leaf can support at most two additional flushes. A new
  // instruction only changes the beds planted after that order.
  if(beds){
    world.setTending=level=>{
      if(![0,1,2].includes(level)||level===beds.level)return false;
      beds.level=level;
      return true;
    };
    for(const r of rooms)if(r.type==='garden'){r.beds=[];r.growing=0}
  }
  const requests=[];
  function plant(r,a){
    if(!beds.level||r.beds.length>=32)return;
    let slot=0;
    while(r.beds.some(b=>b.slot===slot))slot++;
    const angle=slot*Math.PI/16;
    r.beds.push({leaf:a.cargoId,room:r.id,plantedAt:world.time,slot,limit:beds.level,
      x:r.x+.82*r.rx*Math.cos(angle),y:r.y+.82*r.ry*Math.sin(angle),rounds:[]});
    beds.planted++;
  }
  function grow(){
    requests.length=0;
    for(const r of active.garden){
      for(let i=r.beds.length-1;i>=0;i--){
        const b=r.beds[i],p=b.rounds.at(-1);
        if(p&&!p.readyAt){
          // Ripe fruit stays on the bed until a shelf space opens.
          if(!p.fruitAt||world.time<p.fruitAt||r.stock+r.incoming>=48)continue;
          p.readyAt=world.time;
          if(b.rounds.length===1)beds.fruited++;
          beds.extra++;beds.picked??=b;
          if(b.waterStorm===2)second.fruited++;
          if(b.waterId){tank.fruited++;if(split)cup(b.waterSource).fruited++}
          if(b===beds.first||b===beds.picked||observedDrop(b))p.ahead=r.stock;
          r.freshAt=world.time;r.growing--;r.stock++;noMealsAt=-1;
          if(b.rounds.length===b.limit&&!(tank&&irrigate(r,b)))r.beds.splice(i,1);
          continue;
        }
        if(world.time-(p?.readyAt??b.plantedAt)>120){
          const drop=observedDrop(b);
          if(b.waterStorm===2)second.expired++;
          if(b.waterId){tank.expired++;if(split)cup(b.waterSource).expired++}
          if(drop)drop.expiredAt=world.time;
          r.beds.splice(i,1);beds.expired++;
        }else requests.push(b);
      }
    }
  }
  function tend(a){
    if(!requests.length||a.role===4)return false;
    let best=Infinity,index=-1;
    for(let i=0;i<requests.length;i++){
      const b=requests[i],r=rooms[b.room];
      const wait=world.time-(b.rounds.at(-1)?.readyAt??b.plantedAt);
      const distance=routes[a.room][b.room].length;
      if(distance>2700&&wait<20)continue;
      const cost=distance-20*wait;
      if(cost<best){best=cost;index=i}
    }
    if(index<0)return false;
    const b=requests.splice(index,1)[0],r=rooms[b.room];
    b.rounds.push({ant:a.id,from:a.room,bookedAt:world.time});
    const drop=observedDrop(b);
    if(drop)drop.round=b.rounds.at(-1);
    beds.first??=b;beds.started++;
    r.growing++;a.bed=b;a.src=a.dst=r;a.job='tender';
    go(a,r.id);
    if(a.room===r.id)arrive(a);
    return true;
  }
  // Match the existing FIFO meal convention for the two observed beds.
  // Reservations still belong to the shelf until a real withdrawal.
  function fruitEvent(b,kind,r,a){
    if(!b)return;
    for(const p of b.rounds){
      if(!p.readyAt||p.mealAt)continue;
      if(kind==='feed'){
        if(p.cargoId===a.cargoId){
          p.nursery=r.id;p.deliveredAt=world.time;p.ahead=r.stock;
        }
      }else if(kind==='meal'){
        if(p.nursery===r.id){
          if(p.ahead)p.ahead--;
          else p.mealAt=world.time;
        }
      }else if(!p.cargoId&&b.room===r.id){
        if(p.ahead)p.ahead--;
        else if(kind==='eat'){p.worker=a.id;p.mealAt=world.time}
        else{p.nurse=a.id;p.cargoId=a.cargoId;p.pickupAt=world.time}
      }
    }
  }
  function portion(kind,r,a){
    fruitEvent(beds.first,kind,r,a);
    if(beds.picked!==beds.first)fruitEvent(beds.picked,kind,r,a);
    if(tank){
      const {harvest,arrival,first}=tank;
      // The same drop may be first in several categories, and its bed
      // may already be tracked. Advance each observed queue just once.
      const drops=[harvest,arrival,first];
      if(second?.prior)drops.push(second.first,second.arrival,second.harvest);
      if(split)for(const c of split.basins)drops.push(c.harvest,c.arrival,c.first,c.line);
      for(let i=0;i<drops.length;i++){
        const d=drops[i];
        if(!d?.round||drops.indexOf(d)!==i)continue;
        if(d.leaf===beds.first?.leaf||d.leaf===beds.picked?.leaf)continue;
        fruitEvent({room:d.room,rounds:[d.round]},kind,r,a);
      }
    }
  }
  // With thousands of waiting workers, avoid rescanning an identical
  // failed district search until new stock or space could have appeared.
  const misses=beds?new Uint32Array(rooms.length*8):null;
  let revision=1;
  if(sustain){
    world.sustain={effort:1500,floor:4,first:null};
    world.reserveBrood=false;
    world.setReserveBrood=enabled=>{
      if(typeof enabled!=='boolean'||enabled===world.reserveBrood)return false;
      world.reserveBrood=enabled;
      if(enabled&&world.dispatch)world.dispatch.enabled=false;
      return true;
    };
    Object.assign(stats,{adultMeals:0,dining:0,tired:0,tiredSeconds:0});
  }
  // Workers keep their permanent IDs. The queue is vacancies in order
  // of retirement, not a second pool of assignable ants.
  const shifts=renewal?world.renewal={shift:28800,active:0,retired:0,assigned:0,
    replaced:0,pending:[],first:null}:null;
  // Triage changes only future bookings. A new order also starts a new
  // observation period, without touching portions already on the trail.
  if(range){
    world.triage=false;world.relief=null;
    world.care=enabled=>{
      if(typeof enabled!=='boolean'||enabled===world.triage)return false;
      world.triage=enabled;world.relief=null;
      return true;
    };
  }
  for(const r of rooms){
    if(range&&r.type==='nursery'){
      r.lastMealAt=r.hungrySince=null;
      r.longestWait=r.missedMeals=0;
    }
    r.need=r.open?0:Math.max(28,Math.round(r.length/9));
    r.work=r.crew=r.traffic=r.deliveries=r.spoil=r.reserved=r.incoming=r.removal=0;
    r.stock=r.brood=r.waste=r.meals=0;
    r.leaves=[];
    if(r.type==='nursery')r.emerged=r.lastBorn=0;
    r.progress=r.open?1:0;
    r.blocked=!r.open&&closed.includes(r.id);
    if(!r.open)continue;
    active[r.type].push(r);
    if(r.type==='patch')r.stock=r.capacity;
    if(r.type==='store'){
      r.stock=grove?2:54;
      stats.initialLeaves+=r.stock;
      for(let i=0;i<r.stock;i++)r.leaves.push(++serial);
    }
    if(r.type==='garden'){
      r.stock=28;r.waste=16;
      stats.initialFood+=r.stock;stats.initialWaste+=r.waste;
    }
    if(r.type==='nursery'){
      r.stock=12;r.brood=8+Math.floor(8*random());
      stats.initialFood+=r.stock;
    }
    if(r.type==='waste'){
      r.stock=18;stats.initialWaste+=r.stock;
    }
  }
  const small=minims?world.minims={enabled:false,committed:0,born:0,delivered:0,
    commit:null,first:null,departure:null,arrival:null}:null;
  if(small)world.setMinims=enabled=>{
    if(typeof enabled!=='boolean'||small.enabled===enabled)return false;
    small.enabled=enabled;return true;
  };
  const shelves=pantry?world.pantry={enabled:false,crew:0,cut:0,work:0,opened:0,
    first:null,arrival:null,opening:null,extra:null}:null;
  if(shelves){
    for(const r of rooms)if(r.type==='nursery'&&r!==active.nursery[0]&&r.id!==23){
      r.pantry={room:r.id,need:8,crew:0,cut:0,work:0,openedAt:null};
    }
    world.setPantry=enabled=>{
      if(typeof enabled!=='boolean'||enabled===shelves.enabled)return false;
      shelves.enabled=enabled;
      return true;
    };
  }
  const foodCap=r=>r.pantry?.openedAt?32:16;
  // Extra pantry orders compete with ordinary feeding. At low stock
  // leave the final two unpromised portions for adult meals or primary
  // nursery demand. An overdue brood meal still takes precedence.
  const dispatch=shelves?world.dispatch={enabled:false,floor:2}:null;
  if(dispatch)world.setDispatch=enabled=>{
    if(typeof enabled!=='boolean'||enabled===dispatch.enabled||world.reserveBrood)return false;
    dispatch.enabled=enabled;
    return true;
  };
  function holdExtra(src,dst){
    return dispatch?.enabled&&dst.pantry?.openedAt&&dst.stock+dst.incoming>=16&&
      dst.hungrySince==null&&src.stock-src.reserved<=dispatch.floor;
  }
  // Existing excavators work a wall in an occupied nursery. An order
  // reserves a cut, never a portion of food or a place for another egg.
  function carve(a){
    if(a.role!==4||shelves.crew>=48||a.tired)return false;
    let src,dst,best=Infinity;
    for(const r of active.nursery){
      const p=r.pantry;
      if(!p||!r.brood||p.work+p.crew>=p.need)continue;
      const d=routes[a.room][r.id].length;
      if(d<best){best=d;src=r}
    }
    if(!src)return false;
    best=Infinity;
    for(const r of active.waste){
      const d=routes[src.id][r.id].length;
      if(d<best){best=d;dst=r}
    }
    if(!dst)return false;
    a.carving={ant:a.id,room:src.id,to:dst.id,bookedAt:world.time};
    shelves.first??=a.carving;shelves.crew++;src.pantry.crew++;
    a.job='carver';a.src=src;a.dst=dst;
    go(a,src.id);
    if(a.room===src.id)arrive(a);
    return true;
  }
  const royal=queen?active.nursery[0]:null;
  if(queen){
    let initial=0;
    for(const r of rooms)if(r.type==='nursery'){
      r.eggIncoming=0;r.eggs=[];
      // Negative serials mark brood already present before the clock starts.
      r.brood=r.open?2:0;
      while(r.eggs.length<r.brood)r.eggs.push({id:-(++initial),deliveredAt:0,meals:0});
    }
    royal.queen=royal.laying=true;royal.clutch=[];royal.lastLaidAt=null;
    world.queen={room:royal.id,laying:true,initial,laid:0,delivered:0,emerged:0,first:null};
    world.laying=enabled=>{
      if(typeof enabled!=='boolean'||enabled===royal.laying)return false;
      world.queen.laying=royal.laying=enabled;
      return true;
    };
  }
  // The last carrier still reports exhaustion at the entrance. A relay
  // can search earlier without writing that report or releasing claims.
  const patches=active.patch;
  // A flooded crossing only affects dispatch after the scout has brought
  // word home. Keep that route on the map and try it again after drainage.
  const ford=rain?patches.find(r=>r.name==='Guava'):null;
  const water=rain?ford.ford={...deepPoint(ford,.48*ford.length),d:.48*ford.length,
    stop:.48*ford.length-42,start:1220,crest:1320,drain:1850,end:1950,level:0,closed:false}:null;
  // In the larger campaign Guava's first crop is already gone by the
  // usual storm. The same rainfall comes 310 seconds earlier while
  // workers are still carrying those cutting orders across the ford.
  if(city){
    world.city=true;
    Object.assign(water,{start:910,crest:1010,drain:1540,end:1640});
  }
  // The second storm feeds the same two cups. Counters below refer to
  // the second rain alone, even if a drop from the first is still in a
  // worker's jaws or at the front of a garden's FIFO.
  const second=monsoon?world.monsoon={start:3600,crest:3700,drain:4230,end:4330,
    prior:null,collected:0,overflow:0,evaporated:0,booked:0,picked:0,delivered:0,
    used:0,fruited:0,expired:0,first:null,arrival:null,harvest:null}:null;
  function returnRain(){
    const {start,crest,drain,end}=water;
    const prior=second.prior={start,crest,drain,end,active:shifts.active,born:stats.born,
      retired:shifts.retired,delivered:stats.delivered,processed:stats.processed,
      collected:tank.collected,overflow:tank.overflow,used:tank.used,fruited:tank.fruited};
    // A ford report belongs to a particular blockage. Preserve the
    // history but don't forbid a new survey because of the old water.
    for(const key of ['room','scout','departedAt','blockedAt','turnedAt','reportedAt']){
      if(water[key]!=null){prior[key]=water[key];delete water[key]}
    }
    for(const key of ['start','crest','drain','end'])water[key]=second[key];
  }
  // The finite loose wood beside Piper belongs to this ford. The river
  // continues to rise and drain even when a paid span carries traffic.
  const bridge=timber?world.timber=water.timber={room:ford.id,source:patches[0].id,
    enabled:false,need:12,laid:0,openedAt:null,crew:0,picked:0,
    pieces:[],departure:null,arrival:null,first:null,final:null}:null;
  if(bridge){
    const trail=patches[0],round=x=>Math.round(1000*x)/1000;
    for(let i=0;i<bridge.need;i++){
      const d=trail.length-24-8*Math.floor(i/2),p=deepPoint(trail,d),side=i%2?-20:20;
      bridge.pieces.push({id:i+1,x:round(p.x-side*Math.sin(p.angle)),
        y:round(p.y+side*Math.cos(p.angle)),angle:round(p.angle)});
    }
    world.setTimber=enabled=>{
      if(typeof enabled!=='boolean'||bridge.enabled===enabled||bridge.openedAt||
         enabled&&((!second||second.prior)&&world.time>water.crest&&!water.closed||bridge.crew+bridge.laid===bridge.need))return false;
      bridge.enabled=enabled;
      return true;
    };
  }
  function build(a){
    if(!water.closed||!ford.known||bridge.crew>=8||bridge.laid+bridge.crew===bridge.need)return false;
    const r=patches[0];
    // Never bring a crew across the flood. Favor workers already near
    // this bank, then let distant workers help if a stage is still open.
    if(chains[a.room].includes(ford.id)||routes[a.room][r.id].length>(world.time<water.crest?2300:3000))return false;
    const p=bridge.pieces[bridge.laid+bridge.crew++];
    p.ant=a.id;p.bookedAt=world.time;bridge.departure??=p;
    a.job='builder';a.twig=p;a.src=r;a.dst=ford;
    go(a,r.id);
    if(a.room===r.id)arrive(a);
    return true;
  }
  function lay(a){
    const p=a.twig;
    trace?.deposit(a,world.time);
    p.slot=bridge.laid++;p.laidAt=world.time;bridge.crew--;
    if(bridge.laid===bridge.need){
      bridge.openedAt=world.time;bridge.final=p;bridge.enabled=false;
    }
    if(a.bornAt!==undefined&&a.firstDrop===undefined){
      a.firstDrop=world.time;a.firstRoom=ford.id;
    }
    a.lastCargo=a.cargoId;a.lastDrop=world.time;a.lastRoom=ford.id;
    a.cargo=null;a.cargoId=0;a.twig=null;
    // Turn at the exact construction front. Re-entering the edge at
    // Guava would teleport the worker to the opposite bank.
    a.job='backtrack';a.dir=-1;a.step=0;a.target=gate.id;
    a.route=routes[ford.id][gate.id].edges;
    const pose={...a};place(pose);
    chamberWalk(a,'shoulder',pose.x,pose.y);
  }
  // By the known Piper trail, rain collects in a finite leaf cup.
  // Promised water is protected, but uncovered surplus drains away.
  const tank=cistern?world.cistern={limit:0,source:patches[0].id,capacity:2400,storage:128,
    collected:0,overflow:0,evaporated:0,stock:0,reserved:0,crew:0,picked:0,delivered:0,
    used:0,fruited:0,expired:0,first:null,arrival:null,harvest:null}:null;
  if(tank){
    world.setCistern=limit=>{
      if(![0,600,1500,3000].includes(limit)||tank.limit===limit)return false;
      tank.limit=limit;
      return true;
    };
    for(const r of rooms)if(r.type==='garden'){r.water=[];r.waterIncoming=0}
  }
  const split=catchment?world.catchment={share:0,openedAt:null,remainder:0,
    basins:patches.slice(0,2).map(r=>({source:r.id,capacity:tank.capacity/2,stock:0,reserved:0,
      queue:[],peak:0,peakAt:null,line:null,crew:0,collected:0,overflow:0,evaporated:0,picked:0,delivered:0,
      used:0,fruited:0,expired:0,first:null,arrival:null,harvest:null}))}:null;
  if(split)world.setCatchment=share=>{
    if(![0,50,100].includes(share)||share===split.share||world.time>=(second?.end??water.end))return false;
    split.share=share;
    return true;
  };
  function cup(source){return split.basins[source===tank.source?0:1]}
  function rainShare(incoming){
    const [near,far]=split.basins;
    // Divide the original integer rain budget, carrying an odd half
    // forward. A pending choice cannot divert an unreported drop.
    const parts=split.openedAt===null?0:split.share*incoming+split.remainder;
    const east=Math.floor(parts/100);
    split.remainder=parts%100;
    for(const b of split.basins){
      const rain=b===far?east:incoming-east,caught=Math.min(b.capacity-b.stock,rain);
      if(second?.prior){second.collected+=caught;second.overflow+=rain-caught}
      for(const bin of [b,tank]){
        bin.collected+=caught;bin.stock+=caught;bin.overflow+=rain-caught;
      }
    }
    if(world.time>=water.end)for(let i=0;i<3;i++){
      const b=near.stock-near.reserved>=far.stock-far.reserved?near:far;
      if(b.stock===b.reserved)break;
      b.evaporated++;b.stock--;tank.evaporated++;tank.stock--;
      if(second?.prior)second.evaporated++;
    }
  }
  // Stable lanes keep a worker on the same side while advancing to
  // the rim. Walk the final stretch from the trail at normal speed.
  const lanes=5;
  function lineUp(a,index){
    const d=a.drop,r=a.src,row=Math.floor(index/lanes);
    if(d.row===row)return;
    d.row=row;
    // When pressure fills the apron, the tail follows the existing
    // curved path back toward the entrance. Keep lanes on their side.
    const side=(d.lane-(lanes-1)/2)*7;
    if(row>=19){
      const p=deepPoint(r,tail(r,row));
      chamberWalk(a,'basin',p.x+Math.sin(p.angle)*side,p.y-Math.cos(p.angle)*side);
      return;
    }
    const x=r.x+(r===patches[0]?-9:20),y=r.y+40;
    const point=deepPoint(r,r.length-135);
    const angle=Math.atan2(point.y-y,point.x-x),u=Math.cos(angle),v=Math.sin(angle);
    const depth=Math.sqrt(400-side*side)+8*Math.min(11,row)+
      (row<=11?0:32*(row-11)/(row+1));
    chamberWalk(a,'basin',x+u*depth-v*side,y+v*depth+u*side);
  }
  function tail(r,row){
    return Math.max(20,r.length-135-7*Math.max(0,row-19));
  }
  function queueWater(a,r){
    const b=cup(r.id),d=a.drop;
    a.room=r.id;a.route=null;r.traffic++;
    d.queuedAt=world.time;d.lane=(b.picked+b.queue.length)%lanes;
    lineUp(a,b.queue.length);b.queue.push(a.id);
    if(b.queue.length>b.peak){b.peak=b.queue.length;b.peakAt=world.time}
    if(!b.line&&b.queue.length>30){d.ahead=b.queue.length-1;b.line=d}
  }
  function serveWater(){
    for(const b of split.basins){
      let served=0;
      while(b.queue.length&&served<lanes){
        const a=ants[b.queue[0]-1];
        if(a.local||a.drop.row!==0)break;
        b.queue.shift();served++;
        collect(a);
      }
      if(served)for(let i=0;i<b.queue.length;i++)lineUp(ants[b.queue[i]-1],i);
    }
  }
  function rainfall(){
    const incoming=Math.floor(water.level*12);
    if(split)return rainShare(incoming);
    const caught=Math.min(tank.capacity-tank.stock,incoming);
    tank.collected+=caught;tank.stock+=caught;tank.overflow+=incoming-caught;
    if(world.time>=water.end){
      const lost=Math.min(3,tank.stock-tank.reserved);
      tank.evaporated+=lost;tank.stock-=lost;
    }
  }
  let fullAt=-1;
  function fetchWater(a){
    if(tank.crew>=tank.limit||tank.reserved>=tank.stock||world.time===fullAt)return false;
    let dst=null,low=Infinity;
    for(const r of active.garden){
      const held=r.water.length+r.waterIncoming;
      if(held<tank.storage&&held<low){low=held;dst=r}
    }
    if(!dst){fullAt=world.time;return false}
    let b;
    if(split){
      const [near,far]=split.basins;
      b=near.stock-near.reserved>=far.stock-far.reserved?near:far;
    }
    const src=rooms[b?.source??tank.source];
    tank.crew++;tank.reserved++;dst.waterIncoming++;
    a.drop={ant:a.id,from:a.room,room:dst.id,bookedAt:world.time};
    if(b){
      b.crew++;b.reserved++;a.drop.source=src.id;b.first??=a.drop;
    }
    // The 1960-second dry interval removes up to 5880 unreserved
    // drops (capacity 2400). Older promises retain their original tags.
    if(second?.prior){
      a.drop.storm=2;second.booked++;second.first??=a.drop;
    }
    tank.first??=a.drop;
    a.job='collector';a.src=src;a.dst=dst;
    go(a,src.id);
    if(a.room===src.id)arrive(a);
    return true;
  }
  // A watered cutting gets one final chance to fruit. A new tender
  // must still reach the physical bed and finish another round.
  function irrigate(r,b){
    if(b.waterId||r.water.length<=(r.seedWater??0))return false;
    // Water promised to Piper remains on its shelf until pickup.
    const drop=r.seedWater?r.water.splice(r.water.findIndex(d=>!d.cluster),1)[0]:r.water.shift();
    b.waterId=drop.cargoId;b.limit++;tank.used++;
    if(drop.storm===2){b.waterStorm=2;second.used++;second.harvest??=drop}
    drop.usedAt=world.time;drop.leaf=b.leaf;drop.slot=b.slot;
    if(split){
      const bsrc=cup(drop.source);
      bsrc.used++;bsrc.harvest??=drop;b.waterSource=drop.source;
    }
    tank.harvest??=drop;
    return true;
  }
  function observedDrop(b){
    if(!b.waterId)return;
    if(b.waterStorm===2)for(const d of [second.first,second.arrival,second.harvest])if(d?.cargoId===b.waterId)return d;
    for(const d of [tank.harvest,tank.first,tank.arrival])if(d?.cargoId===b.waterId)return d;
    if(split){
      const c=cup(b.waterSource);
      for(const d of [c.harvest,c.first,c.arrival,c.line])if(d?.cargoId===b.waterId)return d;
    }
  }
  function reachable(r){
    return !water||!!bridge?.openedAt||!water.reportedAt||world.time>=water.end||!chains[r.id].includes(ford.id);
  }
  function unexplored(r){
    return !r.known&&reachable(r)&&(!expedition||r.parent===0||rooms[r.parent].known);
  }
  // Knowledge of a trail survives exhaustion, but the previous report
  // says nothing about a new crop. Keep unverified leaves off the ledger
  // used for dispatch until the scout returns to the entrance.
  function verified(r){return r.known&&(!r.flush||r.flush.reportedAt!=null)}
  // Compare only the immediate exits of surveyed stands and the gate.
  // A scout in the field cannot refresh the map. No candidate needs a
  // yield, a live water reading or a privately observed survey count.
  function rating(r,parent){
    const report=field.reports.findLast(e=>e.room===parent||rooms[e.room].parent===parent);
    const age=world.time-(report?.t??0);
    const distance=Math.round(routes[0][r.id].length);
    const penalty=!bridge?.openedAt&&water.reportedAt&&chains[r.id].includes(ford.id)?
      Math.max(0,180-Math.floor((world.time-water.reportedAt)/5)):0;
    // Round trip at twenty units per second, with up to 150 seconds
    // added for a recently checked fork. Ties are stable across browsers.
    const score=Math.ceil(distance/10)+Math.max(0,150-Math.floor(age/8))+penalty;
    return {parent,age,distance,penalty,score};
  }
  function candidates(){
    return patches.filter(unexplored).map(r=>({r,choice:rating(r,r.parent)}))
      .sort((a,b)=>a.choice.score-b.choice.score||a.choice.distance-b.choice.distance||a.r.id-b.r.id);
  }
  function choices(){
    const exits=new Map();
    for(const {choice} of candidates())if(!exits.has(choice.parent))exits.set(choice.parent,choice);
    return [...exits.values()];
  }
  function mark(parent){
    if(parent===paths.preferred||parent!==-1&&!choices().some(c=>c.parent===parent))return false;
    paths.preferred=parent;paths.stale=null;
    return true;
  }
  function expire(){
    const parent=paths.preferred;
    if(parent!==-1&&!patches.some(r=>r.parent===parent&&unexplored(r))){
      paths.stale={parent,t:world.time};paths.preferred=-1;
    }
  }
  const paths=expedition?world.expedition={preferred:-1,mark,choices,last:null,lastOrder:null,stale:null}:null;
  function revisit(){
    return plots?.saved>0&&piper.flush?.number===2&&!piper.flush.reportedAt;
  }
  function nextStand(){
    if(shoots&&revisit())return piper;
    const first=patches.find(unexplored);
    if(first||!season)return first;
    let oldest=null;
    for(const r of patches)if(r.flush&&!verified(r)&&reachable(r)&&
      (!oldest||r.flush.grewAt<oldest.flush.grewAt))oldest=r;
    return oldest;
  }
  function canSearch(){
    // Hold each relay report on screen for its own tick, including
    // an empty or impassable return that leaves no work to book.
    if((wild||fork||rain&&field.reports.at(-1)?.blocked)&&field.reports.at(-1)?.t===world.time)return false;
    // Availability is cheap. Compute rankings only at dispatch or when
    // the player asks to see the map, never once per idle worker.
    if(field.scout||field.pending||!nextStand())return false;
    if(shoots&&revisit())return true;
    if(!world.proactive)return patches.every(r=>!verified(r)||(r.flush||r).exhaustedAt!=null);
    // Ignore unseen stock and remove fully booked stands from both
    // totals. Old reservations must not inflate the next threshold.
    let free=0,capacity=0;
    for(const r of patches)if(verified(r)&&r.stock>r.reserved){
      free+=r.stock-r.reserved;
      capacity+=r.capacity;
    }
    return free*100<=capacity*15;
  }
  function send(){
    if(!canSearch())return false;
    field.pending=true;
    return true;
  }
  const field=grove?{reports:[],scout:null,auto:true,pending:false,send,canSearch,crossed:0}:null;
  if(field)world.grove=field;
  if(range)field.range=true;
  if(giant)world.giant=field.giant=true;
  if(wild){
    world.wild=field.wild=world.proactive=true;
    world.relay=enabled=>{
      if(typeof enabled!=='boolean'||enabled===world.proactive)return false;
      // Any pending manual dispatch and any scout already away continue.
      world.proactive=enabled;
      return true;
    };
  }
  if(season){
    world.season=true;
    field.finished=()=>patches.every(r=>r.flush?.number===field.maxCrops&&r.flush.exhaustedAt!=null);
    Object.assign(field,{season:true,rest:1800,maxCrops:3,flushes:0,regrown:0,verified});
    for(const r of patches)Object.assign(r,{produced:r.capacity,nextFlushAt:null,flush:null,flushes:[]});
  }
  if(rain)Object.assign(field,{rain:true,ford:water});
  if(fork){
    Object.assign(field,{seed,fork:true,choice:patches[1].id,first:null,source:null,
      choose(id){
        if(field.first!==null||field.choice===id||!patches.some(r=>r.id===id&&!r.known))return false;
        field.choice=id;
        return true;
      }});
  }
  function launch(a){
    let r=fork&&field.first===null?rooms[field.choice]:nextStand();
    if(shoots&&revisit()){
      // This single paid revisit does not spend a marked frontier order.
      paths.last={...rating(r,r.id),ant:a.id,departedAt:world.time,ordered:false,renewal:true};
    }else if(paths){
      expire();
      const options=candidates();
      const marked=options.find(c=>c.choice.parent===paths.preferred);
      const next=marked||options[0];
      // No accessible unexplored exit: nextStand has already picked the
      // oldest eligible finite flush. It needs a new scout report too.
      if(next)r=next.r;
      paths.last={...(next?.choice??rating(r,r.id)),ant:a.id,departedAt:world.time,
        ordered:!!marked,renewal:!next};
      if(marked)paths.lastOrder=paths.last;
      paths.preferred=-1;
    }
    if(fork&&field.first===null)field.first=r.id;
    if(fork||rain||season)a.survey=null;
    if(r===ford&&!water.departedAt){
      water.scout=a.id;water.departedAt=world.time;
    }
    field.pending=false;field.scout=a;
    const batch=r.flush||r;
    batch.departedAt=world.time;batch.scout=a.id;
    a.job='scout';a.src=r;a.dst=gate;
    go(a,r.id);
  }
  // The same paid-for journeys resume after the ford drains. A queue
  // contains worker IDs, never copies of workers, claims or cargo.
  const banks=crossing?world.crossing={inbound:[],outbound:[],stopped:0,released:0,
    peak:0,first:null,firstOut:null}:null;
  function queueAt(a,line){
    line.push(a.id);a.bankAt=world.time;
    banks.stopped++;banks.peak=Math.max(banks.peak,banks.inbound.length+banks.outbound.length);
    const key=a.cargo?'first':'firstOut';
    if(!banks[key]){
      const trip=banks[key]={ant:a.id,from:a.src.id,to:a.dst.id,queuedAt:world.time};
      if(a.cargo){trip.cargoId=a.cargoId;trip.pickupAt=a.cutAt}
    }
  }
  function release(line,trip){
    if(!line.length)return;
    const a=ants[line.shift()-1];
    if(trip.ant===a.id)trip.releasedAt=world.time;
    if(city)a.bankAt=undefined;else delete a.bankAt;
    banks.released++;
  }
  function arrivalMark(a,key){
    if(!banks)return;
    for(const trip of [banks.first,banks.firstOut])
      if(trip?.cargoId===a.cargoId&&trip.ant===a.id)trip[key]=world.time;
  }
  function atGate(a){
    if(neck)laneMark(a,'gateAt');
    arrivalMark(a,'gateAt');
    const r=a.src;
    field.crossed++;r.crossed++;
    a.lastGate=world.time;a.gateCargo=a.cargoId;
    const batch=a.flush||r;
    if(r.crossed===(season?r.produced:r.capacity)){
      batch.exhaustedAt=world.time;
      if(season&&(batch.number??1)<field.maxCrops)r.nextFlushAt=world.time+field.rest;
      if(shoots&&r===piper&&batch===r)plots.naturalAt=r.nextFlushAt;
    }
    if(a.cargoId===batch.firstLeaf)batch.gateAt=world.time;
  }
  // Signed child IDs encode direction. These are the same curved edges the
  // renderer cuts into the soil. A worker never shortcuts across a wall.
  const chains=rooms.map(r=>{
    const chain=[];
    while(r.parent!==-1){chain.push(r.id);r=rooms[r.parent]}
    return chain;
  });
  let routes=chains.map(a=>chains.map(b=>{
    let i=a.length,j=b.length;
    while(i&&j&&a[i-1]===b[j-1]){i--;j--}
    const edges=a.slice(0,i).map(n=>-n).concat(b.slice(0,j).reverse());
    return {edges,length:edges.reduce((n,e)=>n+rooms[Math.abs(e)].length,0)};
  }));
  // The twenty-four loose fragments exist before any worker sets out.
  // They join the ordinary waste and compost ledger only once, carrying
  // the original piece number until pickup gives the load a serial.
  const piper=highway?patches[0]:null;
  // Four pairs of workers can bring forward the second crop of Piper.
  // Neither the amount per crop nor the number of crops is increased.
  const plots=shoots?world.shoots=piper.shoots={
    room:piper.id,target:0,booked:0,paid:0,saved:0,naturalAt:null,first:null,
    waterTaken:0,compostTaken:0,
    clusters:Array.from({length:4},(_,i)=>({id:i+1,x:piper.x-24+16*i,y:piper.y-28-(i%2)*5,
      water:null,compost:null,paidAt:null,saved:0}))
  }:null;
  if(shoots){
    for(const r of rooms){
      if(r.type==='garden')r.seedWater=0;
      if(r.type==='waste')r.compost=r.compostReserved=0;
    }
    world.setShoots=n=>{
      if(!Number.isInteger(n)||n<0||n>4||n===plots.target||piper.flush)return false;
      plots.target=n;
      return true;
    };
  }
  function plantPair(){
    const s=plots;
    if(s.booked>=s.target||!piper.nextFlushAt||piper.flush||field.pending||field.auto&&canSearch())return;
    // Protect every journal's observed drops, including both catchments.
    const protectedDrops=[tank.first,tank.arrival,tank.harvest,second.first,second.arrival,second.harvest];
    for(const cup of split.basins)protectedDrops.push(cup.first,cup.arrival,cup.harvest,cup.line);
    let garden,drop,vault;
    const trail=r=>routes[r.id][piper.id].length;
    for(const r of active.garden){
      if(r.water.length<=r.seedWater||garden&&trail(r)>=trail(garden))continue;
      const d=r.water.find(d=>!d.cluster&&!protectedDrops.includes(d));
      if(d){garden=r;drop=d}
    }
    if(!garden)return;
    for(const r of active.waste)if(r.compost>r.compostReserved&&(!vault||trail(r)<trail(vault)))vault=r;
    if(!vault)return;
    // Price both journeys before promising either material. Use tired
    // pace as a lower bound and leave time for pickup and the last walk.
    function available(r,other){
      let pick=null,low=piper.nextFlushAt-world.time-12;
      for(const a of ants){
        if(a===other||a.minim||a.retiredAt||a.src||a.cargo||a.route||a.local||a.wait||a.tired||a.shuttle)continue;
        const eta=(routes[a.room][r.id].length+trail(r)/.88+90)/(a.speed*.7);
        if(eta<low){pick=a;low=eta}
      }
      return pick;
    }
    const wet=available(garden);
    if(!wet)return;
    const dry=available(vault,wet);
    if(!dry)return;
    const cluster=s.clusters[s.booked++];
    drop.cluster=cluster.id;garden.seedWater++;vault.compostReserved++;
    function assign(a,r,cargo){
      const load=cluster[cargo]={ant:a.id,cluster:cluster.id,cargo,from:r.id,to:piper.id,bookedAt:world.time};
      if(cargo==='water')load.drop=drop;
      a.src=r;a.dst=piper;a.job='planter';a.planting=load;
      go(a,r.id);
      if(a.room===r.id)arrive(a);
    }
    assign(wet,garden,'water');
    assign(dry,vault,'compost');
  }
  function payShoot(a){
    const s=plots,p=a.planting,c=s.clusters[p.cluster-1];
    p.deliveredAt=world.time;
    if(c.water.deliveredAt&&c.compost.deliveredAt){
      c.paidAt=world.time;s.paid++;s.first??=c;
      if(!piper.flush&&piper.nextFlushAt>world.time){
        c.saved=Math.min(120,piper.nextFlushAt-world.time-1);
        piper.nextFlushAt-=c.saved;s.saved+=c.saved;
      }
    }
    a.planting=null;
  }
  const road=highway?world.highway=piper.highway={room:piper.id,enabled:false,since:null,crew:0,
    opened:0,picked:0,delivered:0,savedMs:0,first:null,arrival:null,haul:null,
    sections:[68,164,260].map((start,j)=>({start,end:start+96,done:0,openedAt:null,
      pieces:Array.from({length:8},(_,i)=>({id:1+8*j+i,d:start+6+i*12,side:i%2?-17:17}))}))}:null;
  // Single-file passage for cutting teams. The shoulder is a longer
  // route out, never a shortcut home or a reason to rebook a cutting.
  const neck=narrows?world.narrows=piper.narrows={room:piper.id,enabled:false,
    inbound:[],outbound:[],active:0,last:0,passedIn:0,passedOut:0,diverted:0,
    wait:0,peak:0,first:null,bypass:null}:null;
  if(neck)world.setBypass=enabled=>{
    if(typeof enabled!=='boolean'||enabled===neck.enabled)return false;
    neck.enabled=enabled;return true;
  };
  function openLane(){
    const n=neck;
    if(!n.active){
      // Start with cargo. Alternate if both ends are waiting.
      const line=n.inbound.length&&(!n.outbound.length||n.last!==-1)?n.inbound:n.outbound;
      if(line.length){
        n.active=line.shift();
        const a=ants[n.active-1];n.last=a.dir;a.squeeze=2;
        if(n.first?.cargoId===a.cargoId)n.first.enteredAt=world.time;
      }
    }
    n.wait+=n.inbound.length+n.outbound.length;
  }
  function queueLane(a){
    const n=neck;
    a.squeeze=1;
    (a.dir>0?n.outbound:n.inbound).push(a.id);
    n.peak=Math.max(n.peak,n.outbound.length+n.inbound.length);
    if(a.dir<0)n.first??={ant:a.id,cargoId:a.cargoId,queuedAt:world.time,
      from:a.src.id,to:a.dst.id,pickupAt:a.cutAt};
  }
  function laneMark(a,key){
    if(neck.first?.ant===a.id&&neck.first.cargoId===a.cargoId)neck.first[key]=world.time;
    if(a.bypassTrip)a.bypassTrip[key]=world.time;
  }
  if(road){
    stats.initialWaste+=24;
    world.setHighway=enabled=>{
      if(typeof enabled!=='boolean'||enabled===road.enabled||road.opened===3)return false;
      road.enabled=enabled;
      if(enabled)road.since=world.time;
      return true;
    };
  }
  function clearTrail(a){
    if(road.crew>=8||a.room===piper.id)return false;
    const s=road.sections[road.opened];
    const p=s.pieces.find(v=>!v.ant);
    if(!p)return false;
    // Give available entrance workers first call, then admit distant
    // crews if the surface team is occupied.
    if(world.time-road.since<90&&routes[a.room][0].length>2200)return false;
    let dst=null,best=Infinity;
    for(const r of active.waste){
      if(r.stock+r.incoming>=48)continue;
      const length=routes[0][r.id].length;
      if(length<best){best=length;dst=r}
    }
    if(!dst)return false;
    Object.assign(p,{ant:a.id,from:a.room,to:dst.id,bookedAt:world.time});
    road.first??=p;road.crew++;dst.incoming++;
    a.src=piper;a.dst=dst;a.job='clearer';a.piece=p;a.face=p.d;
    go(a,piper.id);
    return true;
  }
  function dumpLitter(a){
    const p=a.piece,s=road.sections[road.opened];
    p.deliveredAt=world.time;road.delivered++;road.crew--;a.piece=null;
    if(++s.done===s.pieces.length){
      s.openedAt=world.time;road.opened++;
      road.since=world.time;
      if(road.opened===road.sections.length)road.enabled=false;
    }
  }
  // The highway opens in order. Spend the tick's walking budget in
  // three possible parts: approach, paid stretch, then ordinary trail.
  function roadStep(a,limit,budget,speed){
    const lo=road.sections[0].start,hi=road.sections[road.opened-1].end;
    const dir=a.dir,entry=dir>0?lo:hi,exit=dir>0?hi:lo;
    const total=Math.abs(limit-a.distance);
    const approach=Math.min(total,Math.max(0,dir*(entry-a.distance)));
    const stretch=Math.min(total,Math.max(0,dir*(exit-a.distance)))-approach;
    if(stretch<=0||approach>=budget)return [Math.min(total,budget),Math.min(total,budget)];
    const paid=Math.min(stretch,(budget-approach)*1.35);
    const gain=paid-paid/1.35;
    const step=Math.min(total,budget+gain);
    const saved=Math.round(1000*gain/speed);
    road.savedMs+=saved;
    const h=road.haul;
    if(h&&h.ant===a.id&&h.cargoId===a.cargoId){
      h.enteredAt??=world.time;h.savedMs+=saved;
      if(paid===stretch)h.exitedAt=world.time;
    }
    return [step,Math.max(0,step-gain)];
  }
  // One player-directed branch, using the same fronts, diggers and spoil
  // trips as ordinary excavation. Its history also records unaided work.
  const project=works?world.works={enabled:false,stage:100,since:null,
    sites:[100,103,106,108].map(room=>({room,first:null,arrival:null,pickup:null,soil:null,final:null})),
    leaf:null,deposit:null}:null;
  if(project){
    world.setProject=enabled=>{
      if(typeof enabled!=='boolean'||project.enabled===enabled||project.stage===-1)return false;
      if(enabled&&(passage?.enabled||port?.enabled))return false;
      if(enabled)world.priority=-1;
      project.enabled=enabled;
      project.since=enabled?world.time:null;
      return true;
    };
  }
  const passage=cut?world.link={room:cut.id,enabled:false,since:null,excavated:null,planned:0,crossings:0,loaded:0,
    site:{room:cut.id,first:null,arrival:null,pickup:null,soil:null,final:null},
    departure:null,first:null}:null;
  if(link&&!cut)world.link=null;
  // Track actual cleaner trips on the new route, separately from any
  // empty journeys and through traffic it happens to shorten.
  const service=drain?world.drain={room:cut.id,from:cut.parent,to:cut.join,
    crewSeconds:0,blocked:0,planned:0,crossed:0,delivered:0,saved:0,
    first:null,arrival:null}:null;
  function directWaste(a){
    return service&&a.job==='cleaner'&&a.linkTrip?.from===service.from&&a.linkTrip.to===service.to;
  }
  if(passage)world.setLink=enabled=>{
    if(typeof enabled!=='boolean'||passage.enabled===enabled||cut.open)return false;
    if(enabled&&(project.enabled||port?.enabled||world.priority!==-1||cut.blocked||
        !rooms[cut.parent].open||!rooms[cut.join].open||cut.work+cut.crew>=cut.need))return false;
    passage.enabled=enabled;
    if(enabled)passage.since=world.time;
    refresh();
    return true;
  };
  // Digging can start on the Inga report. The outside trail stays
  // closed until a scout actually returns from Cassia, in either order.
  const port=east?world.east={room:shaft.id,spur:spur.id,enabled:false,since:null,
    commissioned:null,excavated:null,openedAt:null,planned:0,crossed:0,delivered:0,saved:0,
    site:{room:shaft.id,first:null,arrival:null,pickup:null,soil:null,final:null},
    departure:null,first:null}:null;
  if(port){
    spur.need=0;
    world.setEast=enabled=>{
      if(typeof enabled!=='boolean'||port.enabled===enabled||shaft.open)return false;
      if(enabled&&(project.enabled||passage.enabled||world.priority!==-1||shaft.blocked||
          spur.blocked||shaft.work+shaft.crew>=shaft.need))return false;
      port.enabled=enabled;
      if(enabled)port.since=world.time;
      updateEast();
      return true;
    };
  }
  function updateEast(){
    if(port.enabled&&patches[1].known)port.commissioned??=world.time;
    if(!spur.open&&shaft.open&&rooms[spur.join].known){
      spur.open=true;spur.progress=1;spur.openedAt=port.openedAt=world.time;
    }
    refresh();revision++;
  }
  // Keep scouts and outgoing workers on the ordinary trails. Only a
  // laden return through Cassia can take the one-way shortcut. Compare
  // with the original route, including any paid underground crosscut.
  function viaEast(from,to){
    if(!spur.open||!chains[from].includes(spur.join))return Infinity;
    return routes[from][spur.join].length+spur.length+shaft.length+routes[shaft.parent][to].length;
  }
  // The original passages form a tree. With one new edge every shortest
  // route either uses that edge just once or keeps the old tree path.
  // Build from the untouched table. Workers already walking hold their
  // original edge arrays until they actually reach their destinations.
  function connect(){
    passage.enabled=false;passage.excavated=world.time;
    const {parent:left,join:right,id,length}=cut,tree=routes;
    routes=tree.map((row,i)=>row.map((direct,j)=>{
      if(i===id||j===id)return direct;
      const across=row[left].length+length+tree[right][j].length;
      const back=row[right].length+length+tree[left][j].length;
      if(Math.min(across,back)>=direct.length)return direct;
      const [u,v,edge]=across<=back?[left,right,id]:[right,left,-id];
      return {edges:[...row[u].edges,edge,...tree[v][j].edges],length:Math.min(across,back),
        oldLength:direct.length,dir:Math.sign(edge)};
    }));
    revision++;
  }
  const siteFor=id=>id===shaft?.id?port.site:id===cut?.id?passage.site:project?.sites.find(site=>site.room===id);
  function refresh(){
    fronts.length=0;
    for(const r of rooms)if(!r.open&&!r.blocked&&rooms[r.parent].open&&
        (r!==cut||passage.enabled)&&r!==spur&&(r!==shaft||port.enabled&&port.commissioned!=null))fronts.push(r);
  }
  function block(id,closed=true){
    const r=rooms[id];
    if(!r||r===cut||r===shaft||r===spur||r.open||r.crew)return false;
    r.blocked=closed;
    if(closed&&world.priority===id)world.priority=-1;
    refresh();
    return true;
  }
  function prioritize(id){
    if(project?.enabled||passage?.enabled||port?.enabled||id===shaft?.id||id===spur?.id||id===cut?.id)return false;
    const r=rooms[id];
    if(id!==-1&&(!fronts.includes(r)||r.work+r.crew>=r.need))return false;
    world.priority=id;
    return true;
  }
  function expose(r){
    r.open=true;r.openedAt=world.time;
    if(r===shaft){
      port.enabled=false;port.excavated=world.time;
      updateEast();
    }else if(r===cut)connect();
    else active[r.type].push(r);
    stats.opened++;
    if(r.id===project?.stage){
      project.stage=project.sites.find(site=>!rooms[site.room].open)?.room??-1;
      if(project.stage===-1)project.enabled=false;
      project.since=project.enabled?world.time:null;
    }
    if(world.priority===r.id)world.priority=-1;
    refresh();
  }
  // Scatter endpoints inside chambers, consistently on every visit. The
  // offsets fade to directional lanes along each gallery.
  function place(a,lateral=a.lane){
    const r=rooms[a.edge],p=rooms[r.parent];
    const pos=deepPoint(r,a.distance);
    const start=Math.max(0,1-a.distance/Math.min(r.drain?p.ry-16:p.rx,r.length*.4));
    // A gallery under construction has no room at its far end yet.
    // Keep diggers within their lanes until the last soil load is home.
    const end=r.open?Math.max(0,1-(r.length-a.distance)/Math.min(r.drain?r.ry:r.rx,r.length*.4)):0;
    // Retrace the last few steps in the same lane. Switching lanes at
    // the turn would move the scout sideways by up to 30 world units.
    if(r===piper&&road.opened){
      const lo=road.sections[0].start,hi=road.sections[road.opened-1].end;
      lateral*=1+.4*Math.max(0,Math.min(1,(a.distance-lo)/40,(hi-a.distance)/40));
    }
    const retrace=a.fordBlocked&&r===ford||r.drain&&a.job==='digger'&&a.src===r;
    let lane=lateral*(retrace?1:a.dir)*(1-start-end);
    if(neck&&r===piper&&a.distance>108&&a.distance<212){
      const t=Math.min(1,(a.distance-108)/36,(212-a.distance)/36);
      const side=a.squeeze===3?38:a.job==='forager'?-4:Math.min(lane,-11);
      lane+=(side-lane)*t;
    }
    const x=pos.x+(.72*a.u)*(start*p.rx+end*r.rx)-lane*Math.sin(pos.angle);
    const y=pos.y+(.72*a.v)*(start*p.ry+end*r.ry)+lane*Math.cos(pos.angle);
    a.angle=Math.atan2(y-a.y,x-a.x);a.x=x;a.y=y;
  }
  const jobs=['forager','gardener','nurse','cleaner','digger','courier'];
  function add(room,role,delay){
    const angle=6.283185*random(),rad=Math.sqrt(random()),u=rad*Math.cos(angle),v=rad*Math.sin(angle);
    ants.push({id:ants.length+1,role,job:'resting',u,v,lane:1+random()*14,
      x:room.x+.72*u*room.rx,y:room.y+.72*v*room.ry,angle,
      speed:16+random()*9,stride:0,moving:false,wait:delay,cargo:null,cargoId:0,
      room:room.id,edge:0,distance:0,target:room.id,route:null,step:0,dir:1,
      src:null,dst:null,face:0});
    if(sustain){
      // Founders arrive at different points in their feeding cycle.
      // Adults emerging here start rested. Neither draws from the RNG.
      const a=ants[ants.length-1];
      if(shifts){
        // Stagger the founders across one eight-hour shift. Multiplication
        // by 1637 permutes the starting positions independently of the RNG.
        a.shiftEnd=world.time===0?1+Math.floor(shifts.shift*((a.id*1637)%founders)/founders):world.time+shifts.shift;
        shifts.active++;
      }
      Object.assign(a,{effort:world.time===0?(a.id*577)%world.sustain.effort:0,
        tired:false,adultMeals:0,lastMealAt:null});
      // City workers change roles many times. Keep one property layout for
      // every worker, including new adults and retired workers. An unused
      // field still reads as undefined. Other expeditions keep sparse records.
      if(city){
        a.local=a.bed=a.egg=a.shuttle=a.drop=a.piece=a.twig=undefined;
        a.flush=a.bankAt=a.cutAt=a.fordBlocked=a.survey=a.waitLocal=undefined;
        a.eastTrip=a.linkTrip=a.gateCargo=a.lastGate=undefined;
        a.lastDrop=a.lastCargo=a.lastRoom=a.retiredAt=undefined;
        a.replacement=a.replacementEgg=a.replaces=a.eggId=a.bornAt=a.nursery=undefined;
        a.firstBooked=a.firstJob=a.firstSource=a.firstDestination=undefined;
        a.firstPickup=a.firstCargo=a.firstCargoId=a.firstRoom=a.firstDrop=undefined;
      }
    }
  }
  function go(a,id){
    // Observe successful assignments only. A newborn can be the scout,
    // in which case her first transport may belong to a later assignment.
    if(a.bornAt!==undefined&&a.firstBooked===undefined){
      a.firstBooked=world.time;a.firstJob=a.job;
      a.firstSource=a.src.id;a.firstDestination=a.dst.id;
    }
    if(a.waitLocal!=null)a.waitLocal=null;
    let path=routes[a.room][id];
    if(port&&a.cargo==='leaf'){
      const length=viaEast(a.room,id);
      if(length<path.length){
        const outside=routes[a.room][spur.join],inside=routes[shaft.parent][id];
        a.eastTrip={ant:a.id,from:a.room,to:id,cargoId:a.cargoId,pickupAt:world.time,
          oldLength:Math.round(path.length),length:Math.round(length)};
        port.planned++;port.departure??=a.eastTrip;
        path={edges:[...outside.edges,-spur.id,-shaft.id,...inside.edges],length};
      }
    }
    if(path.dir&&a.cargo&&a.cargo!=='soil'){
      a.linkTrip={ant:a.id,from:a.room,to:id,cargo:a.cargo,cargoId:a.cargoId,pickupAt:world.time,
        oldLength:Math.round(path.oldLength),length:Math.round(path.length),dir:path.dir};
      passage.planned++;passage.departure??=a.linkTrip;
      if(directWaste(a)){service.planned++;service.first??=a.linkTrip}
    }
    if(road?.opened&&!road.haul&&(a.cargo==='leaf'||a.cargo==='water')&&path.edges.includes(-piper.id)){
      road.haul={ant:a.id,cargo:a.cargo,cargoId:a.cargoId,from:a.room,to:id,pickupAt:world.time,savedMs:0};
    }
    a.target=id;a.route=path.edges;a.step=0;
    if(a.route.length)enter(a);
  }
  function enter(a){
    const edge=a.route[a.step];
    a.dir=Math.sign(edge);a.edge=Math.abs(edge);
    a.distance=edge>0?0:(a.edge===a.src.id&&(a.job==='digger'||a.piece)?a.face:rooms[a.edge].length);
  }
  // Walk the last few body lengths between the gallery endpoint, the
  // laying site and the cradle. Never snap a worker onto the clutch.
  function chamberWalk(a,kind,x,y){
    a.local={kind,x,y};
  }
  function localStep(a){
    const {kind,x,y}=a.local;
    const dx=x-a.x,dy=y-a.y,d=Math.hypot(dx,dy),step=Math.min(d,a.speed*(a.cargo ? .88 : 1)*(sustain&&a.tired ? .7 : 1));
    if(step){
      a.angle=Math.atan2(dy,dx);a.x+=dx*step/d;a.y+=dy*step/d;
      a.stride+=step;a.moving=true;
    }
    if(step===d){
      a.local=null;
      if(kind==='carve'){
        a.carving.arrivedAt=world.time;shelves.arrival??=a.carving;
        a.angle=a.x>a.src.x?0:Math.PI;a.wait=3;
      }else if(kind==='shoot')arrive(a,true);
      else if(kind==='twig'){
        a.twig.arrivedAt=world.time;bridge.arrival??=a.twig;a.wait=3;
      }else if(kind==='debris'){
        a.piece.arrivedAt=world.time;road.arrival??=a.piece;
        a.wait=4;
      }else if(kind==='tend'){
        a.bed.rounds.at(-1).arrivedAt=world.time;
        a.angle=Math.atan2(a.bed.y-a.y,a.bed.x-a.x);a.wait=8;
      }else if(kind==='pickup'||kind==='drop')arrive(a,true);
      else if(shifts&&!a.route&&!a.src&&!a.cargo&&world.time>=a.shiftEnd){
        if(a.shuttle)releaseCourier(a);
        retire(a);
      }else if(pool&&!a.route)returnCourier(a);
    }
  }
  function endpoint(a,r){
    chamberWalk(a,'exit',r.x+.72*a.u*r.rx,r.y+.72*a.v*r.ry);
  }
  function arrive(a,atCradle=false){
    const r=rooms[a.target];
    a.room=r.id;a.route=null;
    if(a.carving&&!a.cargo){
      const side=Math.sign(r.x-r.points[0].x)||1;
      chamberWalk(a,'carve',r.x+side*.72*r.rx,r.y);
      return;
    }
    if(a.planting&&a.cargo&&!atCradle){
      const c=plots.clusters[a.planting.cluster-1];
      chamberWalk(a,'shoot',c.x,c.y);
      return;
    }
    if(a.job==='builder'){
      chamberWalk(a,'twig',a.twig.x,a.twig.y);
      return;
    }
    if(a.job==='backtrack'){
      a.src=a.dst=null;a.job='resting';
      if(world.time>=a.shiftEnd)retire(a);
      return;
    }
    if(a.job==='courier'&&!atCradle){
      if(a.cargo)chamberWalk(a,'drop',r.x+.09*r.rx,r.y+.5*r.ry);
      else chamberWalk(a,'pickup',r.x-.27*r.rx-28,r.y-.02*r.ry+5);
      return;
    }
    if(a.piece&&!a.cargo){
      const p=deepPoint(r,a.face),side=a.piece.side;
      chamberWalk(a,'debris',p.x-side*Math.sin(p.angle),p.y+side*Math.cos(p.angle));
      return;
    }
    if(r.open)r.traffic++;
    if(a.job==='tender'){
      chamberWalk(a,'tend',r.x+.9*(a.bed.x-r.x),r.y+.9*(a.bed.y-r.y));
      return;
    }
    if(a.job==='returning'){
      a.shuttle.returnedAt=world.time;
      pool.arrival??=a.shuttle;pool.returned++;
      if(world.time>=a.shiftEnd){
        releaseCourier(a);retire(a);
      }
      return;
    }
    if(sustain&&a.job==='diner'){
      if(beds){portion('eat',r,a);revision++}
      trace?.consume(r,world.time,a);
      r.stock--;r.reserved--;stats.dining--;stats.tired--;stats.adultMeals++;
      a.effort=0;a.tired=false;a.adultMeals++;a.lastMealAt=world.time;
      const trip=world.sustain.first;
      if(trip?.ant===a.id&&!trip.ateAt)trip.ateAt=world.time;
      a.wait=4;a.src=a.dst=null;a.job='resting';
      return;
    }
    if(a.job==='scout'){
      if(r===gate){
        const patch=a.src,batch=patch.flush||patch;
        if(a.fordBlocked){
          // The scout never reached the leaves. Report a route condition,
          // not a survey result or an exhausted plant.
          field.reports.push({t:world.time,ant:a.id,room:patch.id,blocked:true});
          water.reportedAt=world.time;a.fordBlocked=false;
          delete batch.departedAt;delete batch.scout;
        }else{
          const report={t:world.time,ant:a.id,room:patch.id,stock:a.survey};
          if(patch.flush)report.flush=batch.number;
          field.reports.push(report);
          patch.known=true;batch.reportedAt=world.time;
          if(port&&(patch===patches[1]||patch.id===spur.join))updateEast();
          if(split&&patch===patches[1]&&report.stock>0)split.openedAt??=world.time;
          if(fork){
            if(a.survey===0)patch.exhaustedAt=world.time;
            else if(field.source===null)field.source=patch.id;
          }
        }
        if(paths){
          const report=field.reports.at(-1);
          paths.last.reportedAt=report.t;
          if(report.blocked)paths.last.blocked=true;
          else{paths.last.room=report.room;paths.last.stock=report.stock}
          expire();
        }
        if(beds)revision++;
        field.scout=null;a.src=a.dst=null;a.job='resting';
      }else{
        if(fork&&r.capacity===null)r.capacity=r.stock=deepPatchYield(seed,r);
        (r.flush||r).surveyedAt=world.time;a.survey=r.stock;a.wait=2;
      }
      return;
    }
    if(!a.cargo){
      if(a.job==='digger'){
        a.angle=deepPoint(r,a.face).angle;
        const site=siteFor(r.id);
        if(r===cut&&r.progress>=.42)site.seam??={ant:a.id,t:world.time};
        if(site)site.arrival??={ant:a.id,t:world.time,to:a.dst.id};
      }
      a.wait=a.job==='digger'?3:1;
      return;
    }
    if(sustain){
      const trip=world.sustain.first;
      if(trip?.ant===a.id&&trip.cargoId===a.cargoId&&!trip.deliveredAt)trip.deliveredAt=world.time;
    }
    if(a.linkTrip){
      const t=a.linkTrip;
      t.deliveredAt=world.time;
      if(directWaste(a)){
        service.delivered++;service.saved+=t.oldLength-t.length;
        t.ahead=r.stock;service.arrival??=t;
      }
      a.linkTrip=null;
    }
    if(beds)revision++;
    if(road?.haul&&a.id===road.haul.ant&&a.cargoId===road.haul.cargoId)road.haul.deliveredAt=world.time;
    if(a.eastTrip){
      const trip=a.eastTrip;
      trip.deliveredAt=world.time;port.delivered++;
      port.saved+=trip.oldLength-trip.length;
      a.eastTrip=null;
    }
    if(neck&&a.job==='forager'){laneMark(a,'deliveredAt');a.bypassTrip=null}
    trace?.deposit(a,world.time);
    r.deliveries++;
    switch(a.job){
      case 'planter':payShoot(a);break;
      case 'forager':{
        if(banks){
          arrivalMark(a,'deliveredAt');
          if(city)a.cutAt=undefined;else delete a.cutAt;
        }
        const batch=a.flush||a.src;
        if(range&&a.cargoId===batch.firstLeaf){
          batch.storedAt=world.time;
          batch.firstStore=r.id;
        }
        if(a.flush)a.flush=null;
        r.incoming--;r.stock++;r.leaves.push(a.cargoId);stats.delivered++;break;
      }
      case 'collector':
        tank.crew--;tank.delivered++;r.waterIncoming--;
        a.drop.deliveredAt=world.time;
        if(a.drop.storm===2){second.delivered++;second.arrival??=a.drop}
        if(split){
          const b=cup(a.drop.source);
          b.crew--;b.delivered++;b.arrival??=a.drop;
        }
        tank.arrival??=a.drop;
        r.water.push(a.drop);a.drop=null;break;
      case 'gardener':
        r.incoming--;r.stock++;r.waste++;stats.processed++;
        if(beds)plant(r,a);
        if(project&&r.id===108){
          // A short route can overtake the first gardener. Record both
          // the first processing and the fate of the first cutting lifted.
          project.deposit??={ant:a.id,from:a.src.id,to:r.id,cargoId:a.cargoId,deliveredAt:world.time};
          if(project.leaf.cargoId===a.cargoId)project.leaf.deliveredAt=world.time;
        }
        if(sustain)noMealsAt=-1;
        break;
      case 'clearer':
        dumpLitter(a);
        r.incoming--;r.stock++;stats.dumped++;break;
      case 'cleaner':
        r.incoming--;r.stock++;stats.dumped++;break;
      case 'courier':
        r.eggIncoming--;r.eggs.push(a.egg);r.brood++;
        a.egg.deliveredAt=world.time;world.queen.delivered++;a.egg=null;
        endpoint(a,r);
        break;
      case 'nurse':
        if(a.minim){
          const t=a.minimTrip;
          t.deliveredAt=world.time;t.ahead=r.stock;
          small.delivered++;small.arrival??=t;a.minimTrip=null;
        }
        if(shelves?.extra?.cargoId===a.cargoId){
          shelves.extra.deliveredAt=world.time;shelves.extra.ahead=r.stock;
        }
        if(beds)portion('feed',r,a);
        if(zone?.first?.cargoId===a.cargoId){
          zone.first.deliveredAt=world.time;zone.first.ahead=r.stock;
        }
        if(plan?.first?.cargoId===a.cargoId){
          plan.first.deliveredAt=world.time;plan.first.ahead=r.stock;
        }
        if(world.relief?.cargoId===a.cargoId){
          // Like the cutting trace, attribute pooled food in FIFO order.
          world.relief.deliveredAt=world.time;world.relief.ahead=r.stock;
        }
        r.incoming--;r.stock++;stats.fed++;break;
      case 'carver':{
        const p=a.src.pantry;
        a.carving.deliveredAt=world.time;
        r.spoil++;stats.dug++;
        p.crew--;p.work++;shelves.crew--;shelves.work++;
        if(p.work===p.need){
          p.openedAt=world.time;shelves.opened++;shelves.opening??=a.carving;
        }
        a.carving=null;
        break;
      }
      case 'digger':{
        const face=a.src;
        r.spoil++;stats.dug++;
        face.crew--;face.work++;face.progress=face.work/face.need;
        // Only the solid span between the two existing chambers is
        // excavated. Keep a visible plug until the final load is home.
        if(face===shaft&&face.work<face.need){
          const start=rooms[face.parent].rx-16,end=face.length-face.ry-36;
          face.progress=(start+(end-start)*face.progress)/face.length;
        }else if(face===cut&&face.work<face.need){
          const axis=face.drain?'ry':'rx';
          const start=rooms[face.parent][axis]-16,end=face.length-rooms[face.join][axis]-36;
          face.progress=(start+(end-start)*face.progress)/face.length;
        }
        const site=siteFor(face.id);
        if(site){
          const load={ant:a.id,cargoId:a.cargoId,to:r.id,deliveredAt:world.time};
          if(site.pickup.cargoId===a.cargoId)site.pickup.deliveredAt=world.time;
          site.soil??=load;
          if(face.work===face.need)site.final=load;
        }
        if(face.work===face.need)expose(face);
        break;
      }
    }
    if(a.bornAt!==undefined&&a.firstDrop===undefined){
      a.firstDrop=world.time;a.firstRoom=r.id;
    }
    a.lastCargo=a.cargoId;a.lastRoom=r.id;a.lastDrop=world.time;
    a.src=a.dst=null;a.cargo=null;a.cargoId=0;
    if(a.job==='planter'){
      // Follow the existing trail back to safety before retiring or
      // accepting another assignment.
      a.job='backtrack';a.src=r;a.dst=gate;go(a,gate.id);endpoint(a,r);
      return;
    }
    // Only a completed delivery in a working chamber ends a shift. An
    // egg courier still has to walk out of the cradle before stepping down.
    if(shifts&&world.time>=a.shiftEnd&&!a.local)retire(a);
  }
  function retire(a){
    shifts.first??={ant:a.id,role:a.role,job:a.job,room:a.room,cargoId:a.job==='tender'?0:a.lastCargo,
      retiredAt:world.time,egg:null};
    shifts.active--;shifts.retired++;shifts.pending.push(a.id);
    if(a.tired){a.tired=false;stats.tired--}
    a.retiredAt=world.time;a.job='retired';a.moving=false;
  }
  function collect(a){
    const r=a.src;
    if(beds)revision++;
    if(a.job==='tender'){
      const p=a.bed.rounds.at(-1);
      p.tendedAt=world.time;p.fruitAt=world.time+40;beds.tended++;
      a.src=a.dst=a.bed=null;endpoint(a,r);
      return;
    }
    if(a.job==='scout'){
      go(a,gate.id);
      return;
    }
    if(a.planting){
      const load=a.planting;
      if(load.cargo==='water'){
        const index=r.water.indexOf(load.drop);
        if(index<0)throw Error('Missing reserved water');
        r.water.splice(index,1);r.seedWater--;plots.waterTaken++;
        a.cargoId=load.drop.cargoId;
      }else{
        r.compost--;r.compostReserved--;plots.compostTaken++;
        a.cargoId=++serial;
      }
      load.pickupAt=world.time;load.cargoId=a.cargoId;
    }else if(a.job==='courier'){
      r.clutch.splice(r.clutch.indexOf(a.egg),1);
      a.cargoId=a.egg.id;a.egg.pickupAt=world.time;
    }else if(a.job==='gardener'){
      r.stock--;r.reserved--;
      a.cargoId=r.leaves.shift();
    }else{
      a.cargoId=++serial;
      if(a.job==='collector'){
        if(split){
          const b=cup(a.drop.source);
          b.reserved--;b.stock--;b.picked++;
        }
        tank.reserved--;tank.stock--;tank.picked++;
        if(a.drop.storm===2)second.picked++;
        a.drop.pickupAt=world.time;a.drop.cargoId=a.cargoId;
      }
      if(a.job==='nurse'){
        r.stock--;r.reserved--;
        if(a.minim){
          a.minimTrip.pickupAt=world.time;a.minimTrip.cargoId=a.cargoId;
        }
        const ration=shelves?.extra;
        if(ration?.ant===a.id&&!ration.pickupAt){
          ration.pickupAt=world.time;ration.cargoId=a.cargoId;
        }
        if(beds)portion('pickup',r,a);
        const tripLocal=zone?.first;
        if(tripLocal?.ant===a.id&&!tripLocal.cargoId){
          tripLocal.pickupAt=world.time;tripLocal.cargoId=a.cargoId;
        }
        const first=plan?.first;
        if(first?.ant===a.id&&!first.cargoId){
          first.pickupAt=world.time;first.cargoId=a.cargoId;
        }
        const trip=world.relief;
        if(trip&&trip.ant===a.id&&trip.cargoId===undefined){
          trip.pickupAt=world.time;trip.cargoId=a.cargoId;
        }
      }
      if(a.job==='cleaner'){r.waste--;r.removal--}
      if(a.job==='forager'){
        stats.harvested++;
        if(banks){
          a.cutAt=world.time;
          const trip=banks.firstOut;
          if(trip?.ant===a.id&&!trip.cargoId){
            trip.pickupAt=world.time;trip.cargoId=a.cargoId;
          }
        }
        if(field){
          r.stock--;r.reserved--;
          const batch=a.flush||r;
          if(!batch.firstLeaf){
            batch.firstLeaf=a.cargoId;batch.firstAnt=a.id;batch.cutAt=world.time;
            if(!a.flush&&(fork?r.id===field.source:r===patches[range?3:1]))trace?.choose?.(a.cargoId);
          }
          if(!r.stock){batch.strippedAt=world.time;batch.lastAnt=a.id}
        }
      }
    }
    if(a.piece){
      a.piece.pickupAt=world.time;a.piece.cargoId=a.cargoId;road.picked++;
    }
    if(a.twig){
      a.twig.pickupAt=world.time;a.twig.cargoId=a.cargoId;
      bridge.picked++;bridge.first??=a.twig;
    }
    if(a.carving){
      a.carving.pickupAt=world.time;a.carving.cargoId=a.cargoId;
      a.src.pantry.cut++;shelves.cut++;
    }
    a.cargo=a.carving?'soil':a.planting?a.planting.cargo:a.twig?'twig':a.piece?'waste':a.job==='collector'?'water':['leaf','leaf','food','waste','soil','egg'][jobs.indexOf(a.job)];
    if(a.bornAt!==undefined&&a.firstPickup===undefined){
      a.firstPickup=world.time;a.firstCargo=a.cargo;a.firstCargoId=a.cargoId;
    }
    if(sustain){
      const trip=world.sustain.first;
      if(trip?.ant===a.id&&trip.ateAt&&!trip.cargoId){
        trip.cargoId=a.cargoId;trip.pickupAt=world.time;trip.destination=a.dst.id;
      }
    }
    if(project){
      if(a.job==='digger'){
        const site=siteFor(a.src.id);
        if(site)site.pickup??={ant:a.id,cargoId:a.cargoId,pickupAt:world.time,to:a.dst.id};
      }
      if(a.job==='gardener'&&a.dst.id===108)
        project.leaf??={ant:a.id,cargoId:a.cargoId,pickupAt:world.time,from:a.src.id,to:a.dst.id};
    }
    if(neck&&a.bypassTrip){a.bypassTrip.cargoId=a.cargoId;a.bypassTrip.pickupAt=world.time}
    trace?.pickup(a,world.time);
    go(a,a.dst.id);
    if(a.piece){
      // Walk back from the exact shoulder to the return lane before
      // advancing on the trail. The return starts at the same arc length.
      const pose={...a};place(pose);chamberWalk(a,'shoulder',pose.x,pose.y);
    }
    if(a.carving||a.twig||split&&a.drop)endpoint(a,r);
    if(a.job==='courier'){
      if(a.src===a.dst)arrive(a);
      else endpoint(a,a.src);
    }
  }
  function walk(a){
    if(a.bankAt)return;
    // Turn on the bank over four ticks. Start the return partway along
    // the edge without calling enter(), which would start at the plant.
    if(a.fordBlocked&&!water.turnedAt){
      a.angle+=Math.PI/4;
      if(world.time===water.blockedAt+4){
        water.turnedAt=world.time;
        a.target=gate.id;a.route=routes[ford.id][gate.id].edges;a.step=0;a.dir=-1;
      }
      return;
    }
    const speed=a.speed*(a.cargo ? .88 : 1)*(sustain&&a.tired ? .7 : 1);
    let left=speed;
    while(left>0&&a.route){
      const r=rooms[a.edge];
      // A shaft can lengthen on the way here. Recheck the actual dig
      // face until arrival. A loaded worker always returns from her cut.
      if(a.dir>0&&!r.open){
        a.face=r.drain&&!r.work?rooms[r.parent].ry-16:r.length*r.progress;
      }
      const stop=r===ford&&water.closed&&!bridge?.openedAt&&a.job==='scout'&&a.dir>0&&a.distance<=water.stop;
      let limit=stop?water.stop:a.dir<0?0:(r.open?r.length:a.face);
      if(a.piece&&r===piper&&a.dir===1)limit=a.face;
      const fitting=a.twig&&a.cargo&&r===ford;
      if(fitting)limit=water.stop+7*bridge.laid;
      const cupTrail=split&&a.drop&&!a.cargo&&r===a.src&&a.dir===1;
      if(cupTrail)limit=Math.max(a.distance,tail(r,Math.floor(cup(r.id).queue.length/lanes)));
      let line=null;
      if(banks&&r===ford&&water.closed&&!bridge?.openedAt&&a.job==='forager'){
        const shore=a.dir>0?water.stop:2*water.d-water.stop;
        // Workers already in the stream finish. New arrivals bunch up
        // behind their own bank, following their existing traffic lanes.
        if((shore-a.distance)*a.dir>=0){
          line=a.dir>0?banks.outbound:banks.inbound;
          const rank=line.length;
          // Space the first arrivals, compress the tail into the approach.
          // Never back a worker up if the line grew in the same tick.
          const offset=rank<45?3*rank:135+65*(rank-45)/(rank+10);
          const available=(shore-a.distance)*a.dir;
          limit=a.distance+a.dir*Math.max(0,available-offset);
        }
      }
      // 4 commits to the main approach, 1 queues, 2 owns the gap,
      // 3 takes the shoulder. Once chosen the itinerary survives orders.
      let laneStop=false,scale=1;
      if(neck&&r===piper&&a.job==='forager'&&(a.dir>0?!a.cargo:a.cargo==='leaf')){
        const d=a.distance;
        if(a.dir>0&&d<108){limit=108;laneStop=true}
        else if(a.dir>0&&d<212||a.dir<0&&d>144){
          if(!a.squeeze&&a.dir>0&&d===108){
            if(neck.enabled){
              a.squeeze=3;
              if(!neck.bypass)a.bypassTrip=neck.bypass={ant:a.id,enteredAt:world.time,
                from:a.src.id,to:a.dst.id};
            }else a.squeeze=4;
          }
          if(a.squeeze===3){
            limit=d<144?144:d<176?176:212;laneStop=true;
            // Charge the diagonal approach and merge by their hypotenuse.
            if(d<144||d>=176)scale=Math.hypot(36,38-a.lane)/36;
          }else if(a.squeeze!==2&&(a.dir>0?d<=144:d>=176)){
            const q=a.dir>0?neck.outbound:neck.inbound;
            const rank=a.squeeze===1?q.indexOf(a.id):q.length;
            const front=a.dir>0?144:176;
            const gap=Math.min(32,rank*5);
            limit=d+a.dir*Math.max(0,a.dir*(front-d)-gap);laneStop=true;
          }
        }
      }
      const remaining=Math.abs(limit-a.distance);
      let step=Math.min(left/scale,remaining),cost=step;
      if(r===piper&&road.opened)[step,cost]=roadStep(a,limit,left/scale,speed/scale);
      if(scale!==1)cost*=scale;
      a.distance+=a.dir*step;a.stride+=step*scale;left=step===remaining?Math.max(0,left-cost):0;
      if(step>0){
        if(r===cut&&r.open&&a.linkTrip&&!a.linkTrip.enteredAt){
          a.linkTrip.enteredAt=world.time;
          passage.first??=a.linkTrip;
        }
        let lateral=a.lane;
        if(line&&step===remaining){
          // Stagger four abreast at the bank. Bound the last sidestep
          // by the worker's stride so a late arrival never jumps lanes.
          const berth=[7,15,-1,-9][line.length%4];
          lateral+=Math.max(-step,Math.min(step,berth-lateral));
        }
        place(a,lateral);a.moving=true;
      }
      if(neck&&r===piper){
        if(a.squeeze===2&&(a.dir>0?a.distance>=176:a.distance<=144)){
          if(a.dir>0)neck.passedOut++;
          else{neck.passedIn++;if(neck.first.cargoId===a.cargoId)neck.first.exitedAt=world.time}
          a.squeeze=0;neck.active=0;
        }
        if(laneStop&&step===remaining){
          if(a.squeeze===3){
            if(limit===212){
              neck.diverted++;a.squeeze=0;
              if(a.bypassTrip)a.bypassTrip.exitedAt=world.time;
            }
          }else if(limit!==108){
            if(a.squeeze!==1)queueLane(a);
            return;
          }
          continue;
        }
      }
      if(step===remaining){
        if(fitting){lay(a);return}
        if(cupTrail){queueWater(a,r);return}
        if(line){
          a.angle=deepPoint(r,a.distance).angle+(a.dir<0?Math.PI:0);
          queueAt(a,line);return;
        }
        if(stop){
          // A search beyond Guava can also encounter this crossing.
          // Preserve the failed destination and scout even after a retry.
          if(wild)Object.assign(water,{room:a.src.id,scout:a.id,departedAt:(a.src.flush||a.src).departedAt});
          water.blockedAt=world.time;a.fordBlocked=true;
          return;
        }
        if(r===spur){
          atGate(a);port.crossed++;
          a.eastTrip.gateAt=world.time;port.first??=a.eastTrip;
        }else if(r===shaft&&a.eastTrip)a.eastTrip.enteredAt=world.time;
        if(r===cut&&r.open){
          passage.crossings++;r.traffic++;
          if(a.linkTrip){a.linkTrip.exitedAt=world.time;passage.loaded++}
          if(directWaste(a))service.crossed++;
        }
        if(++a.step<a.route.length){
          // A branch can pass through several spent stands before the gate.
          if(field&&a.cargo==='leaf'&&a.dir<0&&r.type==='patch'&&r.parent===gate.id)atGate(a);
          rooms[a.dir<0?r.parent:(r.join??r.id)].traffic++;
          enter(a);
        }
        else arrive(a);
      }
    }
  }
  // Prefer nearby shelves but include outstanding loads when comparing
  // pressure. A busy chamber can redirect workers before it overflows.
  function select(list,from,score){
    let best=null,high=-Infinity;
    for(const r of list){
      const value=score(r);
      if(value<0)continue;
      const rank=value-routes[from][r.id].length*.009+random()*3;
      if(rank>high){high=rank;best=r}
    }
    return best;
  }
  // Compare against the actual ordinary choice on this tick. Keep its
  // random draws and the original source garden even when we redirect.
  function triage(a,src,ordinary,preview=false){
    let best=ordinary,high=0;
    for(const r of active.nursery){
      // Redirect toward empty, occupied rooms that have missed a meal,
      // only from a queue with more portions already promised. A new
      // nursery with no brood retains its ordinary first provisioning.
      if(!r.brood||r.stock||r.hungrySince===null||r.incoming>=ordinary.incoming||r.incoming>=foodCap(r))continue;
      const wait=world.time-r.hungrySince;
      const travel=routes[src.id][r.id].length/(a.speed*.88);
      // Give a growing brood one feeding interval per free brood slot.
      // Discount for nurses already committed and a long loaded carry.
      const rank=(wait+4*(16-r.brood))/(1+r.incoming)-travel*.1;
      if(rank>high){high=rank;best=r}
    }
    if(!preview&&best!==ordinary&&!world.relief){
      world.relief={ant:a.id,source:src.id,room:best.id,original:ordinary.id,bookedAt:world.time,
        wait:world.time-best.hungrySince,
        incoming:best.incoming,stock:best.stock,brood:best.brood};
    }
    return best;
  }
  const zone=district?world.district={mode:0,first:null}:null;
  if(zone)world.setDistrict=mode=>{
    if(![0,1,2].includes(mode)||zone.mode===mode)return false;
    if(zone.mode===2)for(const a of ants)if(a.waitLocal!=null)a.waitLocal=null;
    zone.mode=mode;
    return true;
  };
  // Try nearby work for twenty seconds. No route is permanently excluded.
  function localOnly(a){
    return zone?.mode===2&&world.time-(a.waitLocal??world.time)<20;
  }
  function localPair(a,role,patch){
    const from=role===0?[patch]:role===1?active.store:active.garden;
    const to=role===0?active.store:role===1?active.garden:role===2?active.nursery:active.waste;
    const local=localOnly(a),weight=zone.mode===2?32:35;
    let src,dst,best=Infinity;
    for(const r of from){
      const free=role===3?r.waste-r.removal:r.stock-r.reserved;
      if(free<1)continue;
      // The surface trail to the verified stand is mandatory for every
      // store. Apply the local budget only to the two indoor legs.
      const empty=routes[a.room][r.id].length;
      // Give nearby workers six seconds to claim the fresh shelf.
      const fresh=zone.mode===2&&role===2&&world.time-r.freshAt<6;
      if(fresh&&empty>1800)continue;
      if(local&&(role===0?routes[a.room][0].length:empty)>2700)continue;
      const origin=role===0&&zone.mode===2?0:r.id;
      for(const v of to){
        const spare=(role===0?72-v.stock:role===1?Math.min(48-v.stock,32-v.waste):
          role===2?v.brood?foodCap(v)-v.stock:0:48-v.stock)-v.incoming;
        if(spare<1||role===2&&holdExtra(r,v))continue;
        let carry=routes[origin][v.id].length;
        if(role===0&&spur?.open){
          // Mode two normally excludes the shared outside trip. Subtract
          // that same fixed distance for both alternatives.
          carry=Math.min(carry,viaEast(r.id,v.id)-(origin===0?routes[0][r.id].length:0));
        }
        if(fresh&&carry>1800)continue;
        if(local&&carry>2700)continue;
        // Prefer free stock and open slots. A missing meal can justify
        // a longer walk, particularly if no nurse is already en route.
        const urgency=role===2&&v.hungrySince!==null?Math.min(6000,10*(world.time-v.hungrySince)/(v.incoming+1)):0;
        const cost=empty+carry/.88-weight*(free+spare)-urgency;
        if(cost<best){best=cost;src=r;dst=v}
      }
    }
    return {src,dst};
  }
  // Compare a nurse's primary assignment with the ordinary selection
  // at this exact decision. Previewing it must not advance the RNG.
  function compareNurse(a,src,dst){
    if(zone.first||a.role!==2||a.tired)return;
    const saved=state;
    const garden=select(active.garden,a.room,r=>r.stock-r.reserved-1);
    let nursery=select(active.nursery,garden.id,r=>!r.brood||holdExtra(garden,r)?-1:foodCap(r)-1-r.stock-r.incoming);
    state=saved;
    if(!nursery)return;
    if(world.triage)nursery=triage(a,garden,nursery,true);
    const length=(r,s)=>Math.round(routes[a.room][r.id].length+routes[r.id][s.id].length);
    const distance=length(src,dst),ordinaryDistance=length(garden,nursery);
    if(ordinaryDistance-distance<300)return;
    zone.first={mode:zone.mode,ant:a.id,from:a.room,source:src.id,room:dst.id,bookedAt:world.time,
      distance,ordinarySource:garden.id,ordinaryRoom:nursery.id,ordinaryDistance};
  }
  function book(a,role,src,dst){
    const key=beds&&!dst&&zone.mode&&role<4?8*a.room+role+(localOnly(a)?4:0):-1;
    if(key>=0&&misses[key]===revision)return false;
    if(!dst&&zone?.mode&&role>=1&&role<=3){
      ({src,dst}=localPair(a,role));
      if(dst&&role===2){
        if(world.triage)dst=triage(a,src,dst);
        compareNurse(a,src,dst);
      }
    }else if(!dst)switch(role){
      case 0:
        // Only new reservations are held. Existing trips keep both ends.
        src=field?patches.find(r=>verified(r)&&r.stock>r.reserved&&
          !((water?.closed&&!bridge?.openedAt||banks?.outbound.length||banks?.inbound.length)&&chains[r.id].includes(ford.id))):gate;
        if(!src){if(key>=0)misses[key]=revision;return false}
        dst=zone?.mode?localPair(a,role,src).dst:select(active.store,0,r=>71-r.stock-r.incoming);
        break;
      case 1:
        src=select(active.store,a.room,r=>r.stock-r.reserved-1);
        if(src)dst=select(active.garden,src.id,r=>Math.min(47-r.stock,31-r.waste)-r.incoming);
        break;
      case 2:
        src=select(active.garden,a.room,r=>r.stock-r.reserved-1);
        if(src)dst=select(active.nursery,src.id,r=>queen&&!r.brood||holdExtra(src,r)?-1:foodCap(r)-1-r.stock-r.incoming);
        if(dst&&world.triage)dst=triage(a,src,dst);
        break;
      case 3:
        src=select(active.garden,a.room,r=>r.waste-r.removal-1);
        if(src)dst=select(active.waste,src.id,r=>47-r.stock-r.incoming);
        break;
      case 4:
        src=select(fronts,a.room,r=>{
          // Start the next priority on the tick after breakthrough.
          // Give local crews three minutes before admitting distant ones.
          // Otherwise a remote booking can lock the last bite for minutes.
          const local=project?.enabled&&r.id===project.stage&&world.time>project.since;
          if(local&&world.time-project.since<=180&&routes[a.room][r.parent].length>1400)return -1;
          const preferred=local||r===cut||r===shaft||r.id===world.priority;
          // Keep the short face narrow enough for successive paid cuts
          // and offer the first shifts to workers near the east bank.
          if(r.drain&&world.time-passage.since<900&&routes[a.room][r.parent].length>1800)return -1;
          if(r.work+r.crew>=r.need||r.crew>=(r.drain?12:preferred?34:20))return -1;
          return (preferred?200:0)+48-r.crew;
        });
        if(src)dst=select(active.waste,src.parent,()=>0);
        break;
    }
    if(!dst||role===2&&holdExtra(src,dst)){if(key>=0)misses[key]=revision;return false}
    if(role===4){
      src.crew++;
      const site=siteFor(src.id);
      if(site)site.first??={ant:a.id,bookedAt:world.time,to:dst.id};
      if(src.id===world.priority&&src.work+src.crew===src.need)world.priority=-1;
    }else{
      dst.incoming++;
      if(role===0&&field){
        src.reserved++;
        // Keep the original batch attached through delivery, even if a
        // later flush appears while this worker is still underground.
        if(src.flush)a.flush=src.flush;
        const batch=a.flush||src;
        if(!batch.approach){batch.approach=a.id;batch.bookedAt=world.time}
      }
      if(role===3)src.removal++;
      else if(role!==0)src.reserved++;
    }
    if(shelves&&role===2&&!shelves.extra&&dst.stock+dst.incoming>16){
      shelves.extra={ant:a.id,from:a.room,source:src.id,room:dst.id,bookedAt:world.time,
        slot:dst.stock+dst.incoming};
    }
    if(a.minim){
      a.minimTrip={ant:a.id,from:a.room,source:src.id,room:dst.id,bookedAt:world.time};
      small.departure??=a.minimTrip;
    }
    a.src=src;a.dst=dst;a.job=jobs[role];
    go(a,src.id);
    if(a.room===a.target)arrive(a);
    return true;
  }
  // Empty returnees use the same tunnels, effort and shift clock as
  // loaded couriers. Each place covers the walk and one repeat delivery.
  const pool=shuttle?world.shuttle={limit:0,crew:[],sent:0,returned:0,reused:0,
    departure:null,arrival:null,first:null}:null;
  if(pool)world.setShuttle=limit=>{
    if(![0,12,48,96].includes(limit)||pool.limit===limit)return false;
    pool.limit=limit;
    return true;
  };
  function releaseCourier(a){
    pool.crew.splice(pool.crew.indexOf(a.id),1);
    a.shuttle=null;
    if(a.job==='returning'){
      a.src=a.dst=null;a.job='resting';
    }
  }
  function returnCourier(a){
    if(!pool||a.src||a.cargo||a.job!=='courier')return;
    if(a.shuttle)releaseCourier(a);
    if(pool.crew.length>=pool.limit||a.tired||!royal.laying||a.room===royal.id||
       field.pending||field.auto&&canSearch())return;
    a.shuttle={ant:a.id,from:a.room,previous:a.lastCargo,leftAt:world.time};
    pool.departure??=a.shuttle;pool.sent++;pool.crew.push(a.id);
    a.job='returning';a.src=rooms[a.room];a.dst=royal;
    go(a,royal.id);
  }
  function standby(){
    let ready=null;
    for(let i=pool.crew.length-1;i>=0;i--){
      const a=ants[pool.crew[i]-1];
      if(a.job!=='returning'||a.route)continue;
      const since=a.shuttle.returnedAt;
      if(world.time>=a.shiftEnd||!royal.laying||pool.crew.length>pool.limit||world.time-since>=48){
        releaseCourier(a);
        if(world.time>=a.shiftEnd)retire(a);
      }else if(!ready||since<=ready.shuttle.returnedAt)ready=a;
    }
    return ready;
  }
  function tendQueen(){
    const ready=pool&&standby();
    const q=world.queen;
    // Never promise more adults than the open nurseries can support.
    if(q.laying&&world.time%16===4){
      const count=Math.min(4,12-royal.clutch.length,48*active.nursery.length+(shifts?.retired??0)-q.initial-q.laid);
      for(let i=0;i<count;i++){
        let slot=0;
        while(royal.clutch.some(e=>e.slot===slot))slot++;
        const egg={id:++serial,slot,laidAt:world.time,meals:0};
        // Fill the oldest vacancy before assigning any new growth.
        // The egg still needs a real courier, a cradle and eight meals.
        if(shifts?.pending.length){
          egg.replaces=shifts.pending.shift();shifts.assigned++;
          ants[egg.replaces-1].replacementEgg=egg.id;
          if(egg.replaces===shifts.first.ant)shifts.first.egg=egg;
        }
        royal.clutch.push(egg);royal.lastLaidAt=world.time;
        q.laid++;q.first??=egg;
      }
    }
    const egg=royal.clutch.find(e=>!e.ant);
    if(!egg)return;
    // Balance occupied + reserved cradles before using distance to break ties.
    let dst=null,best=Infinity;
    for(const r of active.nursery){
      const used=r.brood+r.eggIncoming;
      if(used>=16||r===royal&&egg===q.first)continue;
      const score=used*20000+routes[royal.id][r.id].length;
      if(score<best){best=score;dst=r}
    }
    if(!dst)return;
    let carrier=ready;
    best=Infinity;
    if(!carrier)for(const a of ants){
      if(a.retiredAt||a.minim||a.route||a.local||a.wait||a.src||a.cargo)continue;
      const eta=routes[a.room][royal.id].length/a.speed;
      if(eta<best){best=eta;carrier=a}
    }
    if(!carrier)return;
    const a=carrier;
    if(ready){
      a.shuttle.egg=egg;pool.reused++;
      pool.first??=a.shuttle;
    }
    dst.eggIncoming++;egg.ant=a.id;egg.room=dst.id;egg.bookedAt=world.time;
    a.job='courier';a.src=royal;a.dst=dst;a.egg=egg;
    go(a,royal.id);
    if(a.room===royal.id)arrive(a);
  }
  // Diners and nurses compete for the same garden portions. A booking
  // survives a policy change. Empty gardens never strand a tired worker.
  let noMealsAt=-1;
  function dine(a){
    if(noMealsAt===world.time)return false;
    const floor=world.reserveBrood?world.sustain.floor:0;
    let dst=null,best=Infinity;
    for(const r of active.garden){
      if(r.stock-r.reserved<=floor)continue;
      const d=routes[a.room][r.id].length;
      if(d<best){best=d;dst=r}
    }
    if(!dst){noMealsAt=world.time;return false}
    if(zone?.mode===2&&world.time-dst.freshAt<6&&best>1800)return false;
    if(best>2700&&localOnly(a))return false;
    dst.reserved++;stats.dining++;
    a.job='diner';a.src=a.dst=dst;
    if(a.room!==dst.id)world.sustain.first??={ant:a.id,room:dst.id,bookedAt:world.time};
    go(a,dst.id);
    if(a.room===dst.id)arrive(a);
    return true;
  }
  const plan=balance?world.balance={limit:0,sent:0,switches:0,first:null}:null;
  if(plan)world.setBalance=limit=>{
    if(![0,1,4,8].includes(limit)||plan.limit===limit)return false;
    plan.limit=limit;
    return true;
  };
  // Offer one urgent job per second before ordinary assignments. The
  // ceiling applies to extra calls only. It never cancels promised food.
  function staff(){
    if(field.pending||field.auto&&canSearch())return;
    let dst=null,src=null,a=null,high=-Infinity,best=Infinity;
    for(const r of active.nursery){
      if(!r.brood||r.hungrySince===null||r.stock||r.incoming>=plan.limit)continue;
      const wait=world.time-r.hungrySince,space=16-r.brood-r.eggIncoming;
      // A full cradle adds one feeding interval of pressure per four
      // occupied slots. Discount queues already served by other nurses.
      const rank=Math.floor((wait+64)/(r.incoming+1))+16-space-4*r.incoming;
      if(rank>high){high=rank;dst=r}
    }
    if(!dst)return;
    for(const r of active.garden){
      if(r.stock<=r.reserved)continue;
      const d=routes[r.id][dst.id].length;
      if(d<best){best=d;src=r}
    }
    if(!src)return;
    best=Infinity;
    for(const ant of ants){
      if(ant.retiredAt||ant.route||ant.local||ant.wait||ant.src||ant.cargo||ant.tired||ant.role===4)continue;
      const eta=Math.round((routes[ant.room][src.id].length+routes[src.id][dst.id].length/.88)/ant.speed);
      if(eta<best){best=eta;a=ant}
    }
    if(!a)return;
    plan.sent++;
    if(a.role!==2)plan.switches++;
    plan.first??={ant:a.id,role:a.role,from:a.room,source:src.id,room:dst.id,bookedAt:world.time,
      wait:world.time-dst.hungrySince,incoming:dst.incoming,brood:dst.brood,
      space:16-dst.brood-dst.eggIncoming,free:src.stock-src.reserved,limit:plan.limit};
    book(a,2,src,dst);
  }
  function tick(){
    world.time++;
    if(service){
      const r=rooms[service.from];
      service.crewSeconds+=cut.crew;
      if(r.waste+r.incoming>=32)service.blocked++;
    }
    // Cooldown starts at the last gate crossing. All prior stock has
    // been cut and returned, so no claim or load is replaced here.
    if(season)for(const r of patches)if(r.nextFlushAt===world.time){
      r.nextFlushAt=null;
      // Append, never reuse: earlier deliveries remain available to the
      // journal and to the replay ledger after another crop appears.
      r.flush={number:r.flushes.length+2,grewAt:world.time};
      r.flushes.push(r.flush);
      r.stock=r.capacity;r.produced+=r.capacity;
      field.flushes++;field.regrown+=r.capacity;
    }
    if(water){
      const wasClosed=water.closed;
      if(second&&world.time===second.start)returnRain();
      const {start,crest,drain,end}=water;
      water.level=Math.max(0,Math.min(1,(world.time-start)/(crest-start),(end-world.time)/(end-drain)));
      water.closed=water.level>=.5;
      if(tank)rainfall();
      if(bridge&&world.time>water.crest&&!water.closed&&(!second||second.prior||wasClosed))bridge.enabled=false;
      if(banks&&(!water.closed||bridge?.openedAt)){
        // Admit one worker from each bank per second, in arrival order.
        release(banks.inbound,banks.first);
        release(banks.outbound,banks.firstOut);
      }
    }
    for(const r of active.waste)if(r.stock&&(world.time+r.id)%4===0){
      trace?.consume(r,world.time);
      // Attribute pooled scraps in deposit order, including any
      // ordinary loads already waiting in the same vault.
      if(service&&r.id===service.to&&service.arrival){
        const age=t=>{
          if(!t.deliveredAt||t.compostedAt)return;
          if(t.ahead)t.ahead--;
          else t.compostedAt=world.time;
        };
        age(service.arrival);
        if(service.first!==service.arrival)age(service.first);
      }
      r.stock--;stats.composted++;
      if(shoots)r.compost++;
    }
    // Fungus carried to a nursery sustains its brood. Each nursery supports
    // a bounded cohort. At capacity the workers continue feeding the colony.
    for(const r of active.nursery){
      if(queen&&!r.brood)continue;
      if(range&&r.hungrySince!==null)r.longestWait=Math.max(r.longestWait,world.time-r.hungrySince);
      if((world.time+r.id)%4!==0)continue;
      if(!r.stock){
        if(range&&r.brood){
          r.hungrySince??=world.time;r.missedMeals++;
        }
        continue;
      }
      if(range){
        r.lastMealAt=world.time;r.hungrySince=null;
        const tripLocal=zone?.first;
        if(tripLocal?.room===r.id&&tripLocal.deliveredAt&&!tripLocal.mealAt){
          if(tripLocal.ahead)tripLocal.ahead--;
          else tripLocal.mealAt=world.time;
        }
        const first=plan?.first;
        if(first?.room===r.id&&first.deliveredAt&&!first.mealAt){
          if(first.ahead)first.ahead--;
          else first.mealAt=world.time;
        }
        const trip=world.relief;
        if(trip&&trip.room===r.id&&trip.deliveredAt&&!trip.mealAt){
          if(trip.ahead)trip.ahead--;
          else trip.mealAt=world.time;
        }
      }
      const extra=shelves?.extra;
      if(extra?.room===r.id&&extra.deliveredAt&&!extra.mealAt){
        if(extra.ahead)extra.ahead--;
        else{extra.mealAt=world.time;extra.egg=r.eggs[0].id}
      }
      if(small?.arrival){
        // The first to leave may take the longer path. Follow both
        // portions through the same nursery FIFO, counting a shared one once.
        function consume(t){
          if(t.room!==r.id||!t.deliveredAt||t.mealAt)return;
          if(t.ahead)t.ahead--;
          else{t.mealAt=world.time;t.egg=r.eggs[0].id}
        }
        consume(small.arrival);
        if(small.departure!==small.arrival)consume(small.departure);
      }
      if(beds)portion('meal',r);
      trace?.consume(r,world.time);
      r.stock--;r.meals++;stats.meals++;
      if(!queen&&r.meals%2===1&&r.brood<16)r.brood++;
      if(queen){
        const egg=r.eggs[0];
        // The first real portion locks in a growth path. An adult
        // replacing a retired worker always inherits the ordinary role.
        if(small&&!egg.meals&&!egg.replaces){
          egg.minim=small.enabled;
          if(egg.minim){egg.room=r.id;small.committed++;small.commit??=egg}
        }
        egg.firstFedAt??=world.time;egg.lastFedAt=world.time;egg.meals++;
      }
      const ready=queen?r.eggs[0].meals===(r.eggs[0].minim?6:8):r.meals%8===0;
      if(ready&&r.brood&&stats.born<48*active.nursery.length+(shifts?.retired??0)){
        r.brood--;stats.born++;add(r,stats.born%5,4);
        const newborn=ants[ants.length-1];
        newborn.bornAt=world.time;newborn.nursery=r.id;
        r.emerged++;r.lastBorn=newborn.id;
        if(queen){
          const egg=r.eggs.shift();
          egg.bornAt=world.time;egg.worker=newborn.id;newborn.eggId=egg.id;
          if(egg.minim){
            newborn.minim=true;newborn.role=2;
            small.born++;small.first??=egg;
          }
          if(egg.id>0)world.queen.emerged++;
          if(egg.replaces){
            const prior=ants[egg.replaces-1];
            newborn.role=prior.role;newborn.replaces=prior.id;
            prior.replacement=newborn.id;shifts.replaced++;
          }
        }
      }
    }
    if(split)serveWater();
    if(beds){revision++;grow()}
    if(queen)tendQueen();
    if(plan?.limit)staff();
    // Give the specialists first refusal on unbooked nurse work.
    // Otherwise six thousand lower worker IDs take every new opening.
    if(small?.born)for(let i=founders;i<ants.length;i++){
      const a=ants[i];
      if(a.minim&&!a.retiredAt&&!a.tired&&!a.wait&&!a.src&&!a.local&&!a.route)book(a,2);
    }
    if(shoots)plantPair();
    if(neck)openLane();
    for(const a of ants){
      if(a.retiredAt)continue;
      if(sustain&&a.tired)stats.tiredSeconds++;
      a.moving=false;
      if(a.local)localStep(a);
      else if(a.route)walk(a);
      else if(a.wait)a.wait--;
      else if(a.job==='returning'||split&&a.drop&&!a.cargo)continue;
      else if(a.src)collect(a);
      else if(a.minim){
        // Small nurses can work fungus but cannot move leaves, spoil,
        // water or eggs. Rest if both light jobs are fully subscribed.
        if(!(a.tired&&dine(a))&&!book(a,2)&&!tend(a)){
          if(zone.mode===2)a.waitLocal??=world.time;
          a.wait=3;a.job='resting';
        }
      }
      else if(field&&(field.pending||field.auto&&canSearch()))launch(a);
      else if(sustain&&a.tired&&dine(a))continue;
      else if(beds&&tend(a))continue;
      else if(bridge?.enabled&&build(a))continue;
      else if(road?.enabled&&clearTrail(a))continue;
      else if(shelves?.enabled&&carve(a))continue;
      else if(!book(a,a.role)){
        // Finished crews can work elsewhere without moving any loads that
        // were already booked to other chambers.
        const start=(a.id+world.time)&3;
        for(let i=0;i<4;i++)if(book(a,(start+i)%4))break;
        // Spare hands only: never divert an earlier booking.
        if(!a.src&&tank&&fetchWater(a))continue;
        if(!a.src){
          if(zone?.mode===2)a.waitLocal??=world.time;
          a.wait=3;a.job='resting';
        }
      }
      if(sustain&&a.moving&&!a.tired&&a.lastMealAt!==world.time&&++a.effort>=world.sustain.effort){
        a.tired=true;stats.tired++;
      }
    }
  }
  refresh();
  const open=rooms.filter(r=>r.open&&r.type!=='patch'),deep=active.junction.filter(r=>r.level===(giant?9:6));
  for(let i=0;i<founders;i++){
    const role=i%20<7?0:i%20<10?1:i%20<13?2:i%20<16?3:4;
    const room=role===4?deep[i%deep.length]:
      open[Math.floor(random()*open.length)];
    add(room,role,Math.floor(random()*48));
  }
  while(world.time<0)tick();
  return world;
}
