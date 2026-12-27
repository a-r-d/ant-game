// Run with node web/check-monsoon.mjs. Observe a real interruption and
// compare against dry, delayed and already committed trips.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();
const trace=deepTrace(0),world=deepWorld(2027,{rain:true,trace});
const {grove,rooms,ants,stats}=world;
const ford=grove.ford,guava=rooms[100],cassia=rooms[101];
assert.equal(ford,guava.ford);
const dry=deepWorld(2027,{range:true});
const held=deepWorld(2027,{rain:true});
const cut=new Set(),crossed=new Set(),stored=new Set();
const {pickup,deposit}=trace;
trace.pickup=(a,t)=>{
  if(a.job==='forager'){
    assert(a.src.known&&!cut.has(a.cargoId));
    cut.add(a.cargoId);
  }
  pickup(a,t);
};
trace.deposit=(a,t)=>{
  if(a.job==='forager'){
    assert(crossed.has(a.cargoId)&&!stored.has(a.cargoId));
    stored.add(a.cargoId);
  }
  deposit(a,t);
};

function audit(t){
  const reserved=new Uint16Array(rooms.length),incoming=new Uint16Array(rooms.length);
  let leaves=0,food=0,waste=0,removed=0;
  for(const a of ants){
    if(a.job==='forager'&&a.src){
      assert(a.src.known);
      incoming[a.dst.id]++;
      if(!a.cargo)reserved[a.src.id]++;
    }
    if(a.lastGate===t){
      assert.equal(a.gateCargo,a.cargoId);
      assert(cut.has(a.cargoId)&&!crossed.has(a.cargoId));
      assert(Math.hypot(a.x,a.y)<rooms[0].rx+a.speed);
      crossed.add(a.cargoId);
    }
    if(a.cargo==='leaf')leaves++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
  }
  for(const r of rooms){
    assert(r.stock>=r.reserved&&r.reserved>=0&&r.incoming>=0&&r.waste>=r.removal&&r.removal>=0);
    if(r.type==='patch'){
      assert.equal(r.reserved,reserved[r.id]);
      assert.equal(r.exhaustedAt!=null,r.crossed===r.capacity);
      removed+=r.capacity-r.stock;
      if(!r.known){
        assert.equal(r.reserved,0);
        assert.equal(r.stock,r.capacity);
        assert.equal(r.bookedAt,undefined);
      }
    }
    if(r.type==='store'){
      assert.equal(r.incoming,incoming[r.id]);
      assert.equal(r.stock,r.leaves.length);
      leaves+=r.stock;
    }
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    waste+=r.waste+(r.type==='waste'?r.stock:0);
  }
  assert.equal(cut.size,removed);
  assert.equal(stats.harvested,removed);
  assert.equal(grove.crossed,crossed.size);
  assert.equal(stats.delivered,stored.size);
  assert.equal(stats.initialLeaves+removed,leaves+stats.processed);
  assert.equal(stats.initialFood+stats.processed,food+stats.meals);
  assert.equal(stats.initialWaste+stats.processed,waste+stats.composted);
}

const scout=ants[593];
let turn;
for(let t=1;t<=10800;t++){
  world.tick();
  audit(t);
  assert.equal(ford.closed,t>=1270&&t<=1900);
  if(t<=1501)dry.tick();
  if(t<=2050){
    if(t===1424)held.grove.auto=false;
    held.tick();
  }
  if(t===1386){
    assert.deepEqual(stats,dry.stats);
    assert.deepEqual(ants.map(a=>[a.id,a.x,a.y,a.job,a.target,a.cargoId]),
      dry.ants.map(a=>[a.id,a.x,a.y,a.job,a.target,a.cargoId]));
  }
  if(t>=1274&&t<1424){
    assert.equal(grove.scout,scout);
    assert.equal(grove.reports.length,2);
    assert.equal(ford.reportedAt,undefined);
    assert.equal(cassia.departedAt,undefined);
    assert(!grove.send());
  }
  if(t===1387){
    assert.equal(scout.edge,100);
    assert.equal(scout.distance,ford.stop);
    assert(scout.fordBlocked&&ford.closed);
    turn={x:scout.x,y:scout.y,stride:scout.stride,angle:scout.angle};
  }
  if(t>1387&&t<=1391){
    assert.deepEqual([scout.x,scout.y,scout.stride],[turn.x,turn.y,turn.stride]);
    assert(Math.abs(scout.angle-turn.angle-(t-1387)*Math.PI/4)<1e-7);
  }
  if(t===1391)assert.deepEqual(scout.route,[-100,-97]);
  if(t===1392){
    assert(scout.distance<ford.stop);
    assert(Math.hypot(scout.x-turn.x,scout.y-turn.y)<1.1*scout.speed);
  }
  if(t===1424){
    assert.equal(scout.room,0);
    assert.equal(scout.cargo,null);
    assert.equal(ford.reportedAt,ford.turnedAt+Math.ceil((ford.stop+rooms[97].length)/scout.speed));
    assert.deepEqual(grove.reports.at(-1),{t,room:100,ant:594,blocked:true});
    assert.equal(guava.scout,undefined);
    assert.equal(guava.departedAt,undefined);
    assert(!grove.scout&&!grove.send());
  }
  if(t===1425){
    assert.equal(grove.scout.id,119);
    assert.equal(grove.scout.src,cassia);
    assert(held.grove.canSearch());
  }
  if(t===1501){
    assert.equal(dry.rooms[100].reportedAt,1451);
    assert.equal(dry.rooms[100].cutAt,t);
    assert(!guava.known);
  }
  if(t===1950){
    assert.equal(ford.level,0);
    assert.equal(held.grove.reports.length,3);
    assert(held.grove.send()&&!held.grove.send());
  }
  if(t===1951)assert.equal(held.grove.scout.src.id,100);
  if(t<2342)assert.equal(guava.surveyedAt,undefined);
  if(t<2399)assert(!guava.known);
}
assert.deepEqual([ford.scout,ford.departedAt,ford.blockedAt,ford.turnedAt,ford.reportedAt],
  [594,1274,1387,1391,1424]);
assert.deepEqual([cassia.reportedAt,cassia.exhaustedAt,guava.departedAt,guava.reportedAt],[1741,2152,2152,2399]);
assert.equal(grove.reports.length,11);
assert.equal(grove.reports.filter(r=>r.blocked).length,1);
assert.equal(stats.delivered,6896);
assert.equal(stats.processed,stats.initialLeaves+stats.delivered);
assert.equal(stats.meals,stats.initialFood+stats.processed);
assert.equal(stats.born,768);
assert(!grove.send());
assert.equal(trace.id,guava.firstLeaf);
assert.deepEqual(trace.events.filter(e=>e.kind==='harvest'||e.kind==='meal').map(e=>[e.t,e.room,e.ant]),
  [[2456,100,531],[2941,27,0]]);

// Move the same flood later for a control. A few carriers have reserved
// Guava before closure. Each must complete her own trip, with no new claims.
const late=deepWorld(2027,{rain:true});
Object.assign(late.grove.ford,{start:1403,crest:1503,drain:1620,end:1720});
const stand=late.rooms[100],committed=new Set(),received=new Set();
for(let t=1;t<=2350;t++){
  late.tick();
  if(t===1452){
    for(const a of late.ants)if(a.src===stand&&a.job==='forager')committed.add(a.id);
    assert(committed.size>0&&committed.size<stand.capacity);
    assert.equal(committed.size,stand.reserved);
  }
  if(t>=1453&&t<=1670){
    assert(late.grove.ford.closed);
    assert.equal(stand.capacity-stand.stock+stand.reserved,committed.size);
    for(const a of late.ants)if(a.src===stand)assert(committed.has(a.id));
  }
  if(t>=1453)for(const id of committed){
    const a=late.ants[id-1];
    if(a.lastDrop===t&&a.lastCargo===a.gateCargo&&a.lastGate>1452)received.add(id);
  }
}
assert.equal(received.size,committed.size);
assert(stand.capacity-stand.stock>committed.size);
console.log('Monsoon · ford turnaround, delayed search, committed loads and all 6,896 deliveries verified.');
