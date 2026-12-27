// Run with node web/check-grove.mjs. Audit the actual bundled simulation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['deep-layout','deep-world','deep-trace'].map(name=>
  readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();

const trace=deepTrace(0);
const world=deepWorld(2027,{grove:true,trace});
const {rooms,ants,stats,grove}=world;
const patches=rooms.filter(r=>r.type==='patch');
const [near,far,last]=patches;
assert.deepEqual(patches.map(r=>r.name),['Piper','Inga','Cacao']);
assert.deepEqual(patches.map(r=>r.known),[true,false,false]);
assert.equal(stats.harvested,0);

// Follow every ID through same-tick handoffs too. A spent ID must never
// reappear, even if the pool totals would still balance.
function inside(a,r){
  assert(Math.hypot((a.x-r.x)/r.rx,(a.y-r.y)/r.ry)<1);
}
const owner=new Map(),crossed=new Set(),cut=new Map();
for(const r of rooms)for(const id of r.leaves)owner.set(id,r);
assert.equal(owner.size,stats.initialLeaves);
const {pickup,deposit}=trace;
trace.pickup=(a,t)=>{
  const {cargoId:id,src}=a;
  assert.equal(a.room,src.id);
  if(a.job==='gardener')assert.equal(owner.get(id),src);
  else assert(!owner.has(id));
  if(a.job==='forager'){
    assert.equal(src.type,'patch');
    assert(src.known);
    inside(a,src);
    assert.equal(a.dst.type,'store');
    cut.set(id,src);
  }
  owner.set(id,a);
  pickup(a,t);
};
trace.deposit=(a,t)=>{
  const {cargoId:id,dst}=a;
  assert.equal(owner.get(id),a);
  if(a.job==='forager')assert(crossed.has(id));
  owner.set(id,a.job==='forager'?dst:null);
  deposit(a,t);
};

function audit(){
  const booked=new Uint16Array(rooms.length),incoming=new Uint16Array(rooms.length);
  const loads={leaf:0,food:0,waste:0,soil:0};
  for(const a of ants){
    if(a.job==='forager'&&a.src){
      if(!a.cargo)booked[a.src.id]++;
      incoming[a.dst.id]++;
      assert(a.src.known);
    }
    if(a.cargo){
      loads[a.cargo]++;
      assert.equal(owner.get(a.cargoId),a);
    }
    if(a.lastGate===world.time){
      // Any time left in this tick can carry her a few steps below ground.
      assert(Math.hypot(a.x,a.y)<=rooms[0].rx+a.speed);
      assert.equal(a.gateCargo,a.cargoId);
      assert.equal(cut.get(a.cargoId),a.src);
      assert(!crossed.has(a.cargoId));
      crossed.add(a.cargoId);
    }
  }
  let leaves=0,food=0,waste=0,removed=0;
  const shelved=new Set();
  for(const r of rooms){
    assert(r.stock>=r.reserved&&r.reserved>=0);
    if(r.type==='patch'){
      assert.equal(r.reserved,booked[r.id]);
      removed+=r.capacity-r.stock;
      if(!r.known)assert.equal(r.stock,r.capacity);
    }
    if(r.type==='store'){
      assert.equal(r.incoming,incoming[r.id]);
      assert(r.stock+r.incoming<=72);
      assert.equal(r.stock,r.leaves.length);
      for(const id of r.leaves){
        assert(!shelved.has(id));
        shelved.add(id);
        assert.equal(owner.get(id),r);
      }
      leaves+=r.stock;
    }
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    waste+=r.waste+(r.type==='waste'?r.stock:0);
  }
  assert.equal(removed,stats.harvested);
  assert.equal(cut.size,removed);
  assert.equal(crossed.size,grove.crossed);
  assert(stats.delivered<=grove.crossed);
  assert.equal(stats.initialLeaves+removed,leaves+loads.leaf+stats.processed);
  assert.equal(stats.initialFood+stats.processed,food+loads.food+stats.meals);
  assert.equal(stats.initialWaste+stats.processed,waste+loads.waste+stats.composted);
}

const control=deepWorld(2027,{grove:true});
control.grove.auto=false;
const replay=deepWorld(2027,{grove:true});
assert(!control.grove.send());
for(let t=1;t<=2100;t++){
  world.tick();
  audit();
  // At 30 minutes one cutting still waits on a shelf on this longer
  // Cacao route. Keep counting until it too has been processed.
  if(t===1800){
    assert.equal(stats.processed,299);
    assert.equal(rooms.reduce((n,r)=>n+r.leaves.length,0),1);
  }
  const s=grove.scout;
  if(s){
    assert.equal(s.job,'scout');
    assert.equal(s.cargo,null);
    assert.equal(s.id,s.src.scout);
    assert(!s.src.known);
    assert(!grove.send());
    if(s.src.surveyedAt===t){
      inside(s,s.src);
      assert.equal(s.room,s.src.id);
      assert.equal(s.survey,s.src.stock);
    }
  }
  for(const r of [far,last]){
    const report=grove.reports.find(e=>e.room===r.id);
    assert.equal(r.known,!!report);
    if(!report)assert.equal(r.reserved,0);
    if(report?.t===t){
      assert.equal(report.ant,r.scout);
      inside(ants[report.ant-1],rooms[0]);
      assert.equal(ants[report.ant-1].room,0);
      assert.equal(report.stock,r.capacity);
      assert(r.departedAt<r.surveyedAt&&r.surveyedAt<t);
    }
  }
  for(const r of patches){
    assert.equal(r.stock===0,r.strippedAt!=null);
    assert.equal(r.crossed===r.capacity,r.exhaustedAt!=null);
    if(r.stock===0&&!r.exhaustedAt){
      assert(!s&&!grove.pending);
      assert(!grove.send());
    }
  }
  // Withhold the scout, drain the near patch and wait through the time
  // Inga would normally be known. Manually release one scout only.
  if(t<=800){
    control.tick();
    if(t===500){
      assert.equal(control.stats.harvested,near.capacity);
      assert.equal(control.stats.delivered,near.capacity);
      assert(!control.grove.scout&&!control.grove.reports.length);
      assert(control.grove.send());
      assert(!control.grove.send());
    }
  }
  if(t<=850){
    replay.tick();
    if(t%50===0){
      assert.deepEqual(replay.stats,stats);
      assert.deepEqual(replay.grove.reports,grove.reports);
      assert.deepEqual(replay.ants.map(a=>a.cargoId),ants.map(a=>a.cargoId));
    }
  }
}
assert.equal(control.grove.reports.length,1);
assert(control.grove.reports[0].t>500);
assert(control.stats.harvested>near.capacity);
assert.equal(grove.reports.length,2);
assert(!grove.send());
assert(near.exhaustedAt<=far.departedAt&&far.exhaustedAt<=last.departedAt);
for(const r of patches){
  assert(r.bookedAt<r.cutAt&&r.cutAt<r.strippedAt&&r.strippedAt<r.exhaustedAt);
  assert.equal(r.crossed,r.capacity);
}
assert.equal(stats.delivered,280);
assert.equal(stats.processed,stats.initialLeaves+stats.delivered);
assert.equal(trace.id,far.firstLeaf);
assert.equal(far.gateAt,519);
assert.deepEqual(trace.events.filter(e=>e.branch==='leaf').map(e=>
  [e.kind,e.t,e.ant,e.cargoId,e.room,e.to]),[
  ['harvest',476,1089,981,98,81],['store',645,1089,981,81,81],
  ['collect',797,1051,981,81,83],['process',843,1051,981,83,83],
]);
assert(trace.events.some(e=>e.kind==='meal'&&e.room===84));
assert(trace.events.some(e=>e.kind==='compost'&&e.room===86));
console.log('Grove · 280 finite cuttings delivered, two returned scouts, delayed search and first Inga meal verified.');
