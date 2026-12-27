// Manual three-hour seed 2027 campaign, intentionally excluded from CI.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function create(){
  const w=deepWorld(2027,{minims:true});
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  assert(w.setMinims(true)&&w.setShoots(4)&&w.setBypass(true));
  return w;
}

function audit(w){
  const {minims:m,renewal:shift,stats:s,queen:q}=w;
  let meals=0,partial=0,brood=0,committed=0,small=0,open=0;
  for(const r of w.rooms){
    if(r.type==='garden'){meals+=r.stock;assert(r.stock>=r.reserved)}
    if(r.type!=='nursery')continue;
    if(r.open)open++;
    meals+=r.stock;brood+=r.brood;
    assert.equal(r.brood,r.eggs.length);
    assert(r.brood+r.eggIncoming<=16&&r.stock+r.incoming<=16);
    for(const e of r.eggs){
      assert(!e.minim||(!e.replaces&&e.meals>0));
      if(e.minim)committed++;
      partial+=e.meals;
    }
  }
  for(const a of w.ants){
    if(a.cargo==='food')meals++;
    if(!a.minim)continue;
    small++;assert.equal(a.role,2);assert(!a.replaces);
    assert(['resting','nurse','tender','diner','retired'].includes(a.job));
    if(a.cargo)assert.equal(a.cargo,'food');
    if(a.minimTrip){
      assert.equal(a.job,'nurse');
      assert.equal(a.src.id,a.minimTrip.source);
      assert.equal(a.dst.id,a.minimTrip.room);
    }
    assert.equal(a.shiftEnd,a.bornAt+shift.shift);
  }
  assert.equal(small,m.born);assert.equal(small+committed,m.committed);
  assert.equal(shift.active,w.ants.length-shift.retired);
  assert(s.born<=48*open+shift.retired);
  assert.equal(q.initial+q.delivered,brood+s.born);
  assert.equal(s.meals,partial+8*s.born-2*small);
  assert.equal(s.initialFood+s.processed+w.mature.extra,meals+s.meals+s.adultMeals);
}

const w=create();
const {rooms,ants,stats:s,grove:g,shoots:k,cistern:c,narrows:n,renewal:h,minims:m,queen:q}=w;
const count=(type,f)=>rooms.reduce((sum,r)=>sum+(r.type===type?f(r):0),0);
let peak=0,peakAt=0,peakQueue=0,peakBank=0,stalls=0;
function cargo(){
  const ids=new Set(),reserved=rooms.map(()=>0);
  let carried=0,underground=0,leaves=0,loaded=0,scrap=24-w.highway.picked;
  for(const a of ants){
    if(a.cargo==='leaf'){
      assert(!ids.has(a.cargoId));ids.add(a.cargoId);leaves++;
    }
    if(a.cargo==='waste')scrap++;
    if(a.job==='collector'&&a.cargo==='water')loaded++;
    if(a.job==='forager'&&a.src){
      if(a.cargo){carried++;if(a.gateCargo===a.cargoId)underground++}
      else reserved[a.src.id]++;
    }
    if(a.retiredAt)assert(!a.cargo&&!a.route&&!a.moving);
  }
  for(const r of rooms){
    if(r.type==='store'){
      assert.equal(r.stock,r.leaves.length);
      assert(r.stock>=r.reserved&&r.stock+r.incoming<=72);
      for(const id of r.leaves){assert(!ids.has(id));ids.add(id);leaves++}
    }
    if(r.type==='patch'){
      assert.equal(r.reserved,reserved[r.id]);
      assert(r.stock>=r.reserved&&r.produced<=3*r.capacity);
      if(r.reserved)assert(g.verified(r));
    }
    if(r.type==='waste'){scrap+=r.stock;assert(r.compost>=r.compostReserved)}
    if(r.type==='garden'){
      scrap+=r.waste;assert(r.stock+r.incoming<=48&&r.removal<=r.waste&&r.waste+r.incoming<=32);
      assert(r.water.length+r.waterIncoming<=c.storage);
    }
  }
  assert.equal(s.harvested,count('patch',r=>r.produced-r.stock));
  assert.equal(s.initialLeaves+s.harvested,leaves+s.processed);
  assert.equal(s.harvested,s.delivered+carried);
  assert.equal(g.crossed,s.delivered+underground);
  assert.equal(s.initialWaste+s.processed,scrap+s.composted);
  assert.equal(s.composted,count('waste',r=>r.compost)+k.compostTaken);
  assert.equal(c.collected,c.stock+c.picked+c.evaporated);
  assert.equal(c.picked,c.delivered+loaded);
  assert.equal(c.delivered,count('garden',r=>r.water.length)+c.used+k.waterTaken);
  assert.equal(c.used,c.fruited+c.expired+count('garden',r=>r.beds.filter(b=>b.waterId).length));
  assert.equal(w.crossing.stopped,w.crossing.released+w.crossing.inbound.length+w.crossing.outbound.length);
}
function traffic(){
  const ids=new Set();
  for(const queue of [n.inbound,n.outbound]){
    for(const id of queue){
      const a=ants[id-1];
      assert.equal(a.squeeze,1);
      assert.equal(a.edge,217);assert(a.src&&a.dst&&!a.retiredAt);
      assert(!ids.has(id)&&id!==n.active);ids.add(id);
      if(queue===n.inbound)assert(a.cargo==='leaf'&&a.cargoId);
      else assert(!a.cargo);
    }
  }
  if(n.active)assert.equal(ants[n.active-1].squeeze,2);
  for(const b of w.catchment.basins){
    assert(b.reserved<=b.stock&&b.stock<=b.capacity);
    for(const id of b.queue)assert(ants[id-1].drop?.source===b.source&&!ants[id-1].cargo);
  }
}
function report(){
  const jobs={};
  for(const a of ants)if(!a.retiredAt)jobs[a.job]=(jobs[a.job]||0)+1;
  console.log(JSON.stringify({t:w.time,active:h.active,moving:ants.filter(a=>a.moving).length,peak,peakAt,peakQueue,
    peakBank,jobs,retired:h.retired,replaced:h.replaced,laid:q.laid,clutch:rooms[q.room].clutch.length,born:s.born,
    minims:m.born,special:m.delivered,tired:s.tired,adult:s.adultMeals,brood:s.meals,hungry:count('nursery',r=>+(r.hungrySince!=null)),
    missed:count('nursery',r=>r.missedMeals||0),spaces:count('nursery',r=>r.open?16-r.brood-r.eggIncoming:0),
    meals:count('garden',r=>r.stock-r.reserved),shelves:count('nursery',r=>r.stock),stored:count('store',r=>r.stock),waste:count('garden',r=>r.waste),compost:s.composted,
    harvested:s.harvested,delivered:s.delivered,processed:s.processed,extra:w.mature.extra,
    water:c.delivered,used:c.used,left:count('garden',r=>r.water.length),flushes:g.flushes,stands:count('patch',r=>r.stock),
    free:count('patch',r=>g.verified(r)?r.stock-r.reserved:0),scout:g.scout?.id,reports:g.reports.length,
    narrows:[n.passedIn,n.diverted,n.peak,n.wait,n.inbound.length],shoots:k.paid,opened:s.opened,bridge:w.timber.openedAt,east:w.east.openedAt}));
}
const errors=new Set();
function check(fn){
  try{fn()}catch(e){
    const key=e.stack.split('\n').find(line=>line.includes('at '+fn.name+' '))||fn.name;
    if(!errors.has(key))console.error('t',w.time,e);
    errors.add(key);process.exitCode=1;
  }
}
for(let t=1;t<=10800;t++){
  w.tick();
  peakQueue=Math.max(peakQueue,w.catchment.basins.reduce((sum,b)=>sum+b.queue.length,0));
  peakBank=Math.max(peakBank,w.crossing.inbound.length+w.crossing.outbound.length);
  check(traffic);
  if(t%10===0){
    let moving=0;for(const a of ants)if(a.moving)moving++;
    if(moving>peak){peak=moving;peakAt=t}
  }
  if(t%30===0){check(()=>audit(w));check(cargo)}
  if(t%600===0||t===300||t===1600)report();
}
console.log('Finished',errors.size,'failed checks',rooms.filter(r=>r.type==='patch').map(r=>[r.name,r.produced,r.stock,r.reserved,r.flushes.length]));
