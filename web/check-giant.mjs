// Run node web/check-giant.mjs [--long] for a 90-minute or 3-hour replay.
// Compare both colonies at the SAME clock, not at different harvest peaks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();
const long=process.argv.includes('--long'),end=long?10800:5400;
const trace=deepTrace(0),large=deepWorld(2027,{giant:true,trace}),normal=deepWorld(2027,{range:true});
const {rooms,ants,stats,grove}=large;
const chambers=w=>w.rooms.filter(r=>r.level&&r.type!=='junction');
const largeRooms=chambers(large),sites=rooms.filter(r=>r.type==='patch');
assert(large.giant&&grove.range&&grove.giant&&!large.triage);
assert.deepEqual([normal.ants.length,chambers(normal).length,normal.rooms.length],[1200,64,108]);
assert.deepEqual([ants.length,largeRooms.length,rooms.length],[2400,144,228]);
assert.equal(largeRooms.filter(r=>r.open).length,96);
assert.equal(sites.reduce((n,r)=>n+r.capacity,0),17100);
for(const [i,r] of sites.entries()){
  const old=normal.rooms[97+i];
  assert.equal(r.name,old.name);
  assert.equal(r.capacity,old.capacity*(i<3?2:2.5));
  assert.equal(r.parent,old.parent?old.parent+120:0);
}
for(const r of rooms.slice(1)){
  assert(r.parent>=0&&r.parent<r.id);
  const p=rooms[r.parent];
  assert.deepEqual(r.points[0],{x:p.x,y:p.y,d:0});
  assert.deepEqual(r.points.at(-1),{x:r.x,y:r.y,d:r.length});
}

function audit(w){
  let leaf=0,food=0,waste=0,removed=0,crossed=0;
  const cargo=new Set();
  for(const a of w.ants)if(a.cargo){
    assert(a.cargoId>0&&!cargo.has(a.cargoId));
    cargo.add(a.cargoId);
    if(a.cargo==='leaf')leaf++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
  }
  for(const r of w.rooms){
    assert(r.stock>=r.reserved&&r.reserved>=0&&r.incoming>=0&&r.waste>=r.removal&&r.removal>=0);
    if(r.type==='patch'){
      if(!r.known)assert(r.stock===r.capacity&&!r.reserved);
      removed+=r.capacity-r.stock;
      crossed+=r.crossed;
    }
    if(r.type==='store'){
      assert.equal(r.stock,r.leaves.length);
      assert(r.stock+r.incoming<=72);
      for(const id of r.leaves){
        assert(!cargo.has(id));
        cargo.add(id);
      }
      leaf+=r.stock;
    }
    if(r.type==='garden'||r.type==='nursery'){
      assert(r.stock+r.incoming<=(r.type==='garden'?48:16));
      food+=r.stock;
    }
    waste+=r.waste+(r.type==='waste'?r.stock:0);
  }
  const s=w.stats;
  assert.equal(removed,s.harvested);
  assert.equal(crossed,w.grove.crossed);
  assert(s.delivered<=crossed&&crossed<=removed);
  assert.equal(s.initialLeaves+removed,leaf+s.processed);
  assert.equal(s.initialFood+s.processed,food+s.meals);
  assert.equal(s.initialWaste+s.processed,waste+s.composted);
}
function population(){
  return [ants.length,ants.filter(a=>a.moving).length,ants.filter(a=>a.cargo).length];
}
const worker=ants=>ants[2420];
for(let t=1;t<=end;t++){
  normal.tick();large.tick();
  if(t%100===0){audit(normal);audit(large)}
  if(t===2220){
    assert.deepEqual(population(),[2569,2104,1436]);
    assert.equal(normal.ants.filter(a=>a.cargo).length,438);
  }
  if(t===3418){
    const a=worker(ants);
    assert(a.bornAt>0&&a.moving);
    assert.deepEqual([a.src.id,a.edge,a.dst.id,a.cargo,a.cargoId],[141,142,143,'leaf',8913]);
    assert.equal(rooms[143].openedAt,3401);
  }
  if(t===3443){
    const a=worker(ants);
    assert.deepEqual([a.lastDrop,a.lastRoom,a.lastCargo],[3443,143,8913]);
    assert.equal(rooms[143].type,'garden');
  }
  if(t===5400){
    assert.deepEqual(population(),[3055,3032,944]);
    assert.deepEqual([normal.ants.length,normal.ants.filter(a=>a.moving).length],[1663,1654]);
    assert.equal(stats.opened,66);
    for(let level=1;level<=12;level++){
      const active=largeRooms.filter(r=>r.level===level&&r.open&&r.deliveries>0);
      assert.equal(active.length,12);
      assert.equal(new Set(active.map(r=>Math.floor((r.id-1)/36))).size,6);
    }
    assert.deepEqual([rooms[216].type,rooms[216].openedAt,rooms[216].deliveries],['store',4183,29]);
    assert.equal(trace.id,3859);
    assert.equal(rooms[220].firstLeaf,trace.id);
  }
  if(t===7200){
    assert.deepEqual(population(),[3436,2673,1365]);
    assert.deepEqual([normal.ants.length,normal.ants.filter(a=>a.moving).length],[1898,1837]);
    const a=ants[2485];
    assert.deepEqual([a.src.id,a.edge,a.dst.id,a.cargoId],[224,214,216,25704]);
  }
  if(t===10640)assert.deepEqual(population(),[4127,4104,1497]);
  if(t===10800){
    assert.deepEqual(population(),[4128,4019,2827]);
    assert.deepEqual([stats.harvested,stats.delivered,stats.meals,stats.born],[16423,14561,14305,1728]);
    assert.equal(normal.stats.delivered,6896);
  }
}

// The flooded branch is now room 220. It still needs a physical return.
const rain=deepWorld(2027,{giant:true,rain:true});
assert.equal(rain.grove.ford,rain.rooms[220].ford);
while(rain.time<1926)rain.tick();
assert.equal(rain.grove.ford.blockedAt,1890);
assert.deepEqual(rain.grove.reports.at(-1),{t:1926,room:220,ant:130,blocked:true});
assert(!rain.rooms[220].known);
assert(rain.care(true)&&rain.triage);
rain.tick();
audit(rain);
console.log('Giant forest · six banks, 12 levels, 144 used chambers at',end,'seconds',population());
