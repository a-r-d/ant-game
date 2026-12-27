// Run with node web/check-deep.mjs. Use the same sources bundled in the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['deep-layout','deep-world'].map(name=>
  readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {create,deepPoint}=new Function(source+'\nreturn {create:deepWorld,deepPoint};')();
const world=create(),replay=create(),control=create(2027,{closed:[67]});
const {rooms,ants,stats}=world;
const sum=f=>rooms.reduce((n,r)=>n+f(r),0);
const load=type=>ants.filter(a=>a.cargo===type).length;

function balanced(){
  const ids=new Set();
  function unique(id){
    assert(id>0&&!ids.has(id));
    ids.add(id);
  }
  for(const r of rooms){
    const capacity={store:72,garden:48,nursery:16,waste:48}[r.type];
    assert(r.stock>=r.reserved&&r.reserved>=0&&r.incoming>=0);
    if(capacity)assert(r.stock+r.incoming<=capacity);
    assert(r.waste>=r.removal&&r.removal>=0);
    if(r.type==='garden')assert(r.waste+r.incoming<=32);
    if(r.type==='store'){
      assert.equal(r.stock,r.leaves.length);
      r.leaves.forEach(unique);
    }
    assert(r.brood>=0&&r.brood<=16);
    assert(r.crew>=0&&r.work+r.crew<=r.need);
    assert.equal(r.open,r.work===r.need);
    if(!r.open)assert.equal(r.traffic+r.deliveries,0);
  }
  for(const a of ants){
    assert.equal(ants[a.id-1],a);
    if(a.cargo)unique(a.cargoId);
    else assert.equal(a.cargoId,0);
  }
  // A reservation still belongs to its source until the pickup.
  assert.equal(stats.initialLeaves+stats.harvested,
    sum(r=>r.leaves.length)+load('leaf')+stats.processed);
  assert.equal(stats.initialFood+stats.processed,
    sum(r=>r.type==='garden'||r.type==='nursery'?r.stock:0)+load('food')+stats.meals);
  assert.equal(stats.initialWaste+stats.processed,
    sum(r=>r.waste+(r.type==='waste'?r.stock:0))+load('waste')+stats.composted);
  assert.equal(stats.dug,sum(r=>r.spoil));
  assert.equal(stats.dug,sum(r=>r.work));
  assert.equal(stats.opened,sum(r=>+(r.need>0&&r.open)));
  assert.equal(ants.length,1200+stats.born);
}

const trail=ants[43],levels=new Set(),opened=new Set();
assert.equal(trail.id,44);
assert.equal(trail.cargoId,1233);
assert.equal(sum(r=>+r.open),65);
assert(!world.prioritize(0));
assert(!world.prioritize(65)); // Last chips already booked.
assert(!world.prioritize(68)); // Parent shaft still closed.
const prioritized=create();
assert(prioritized.prioritize(41));
let minimum=Infinity;
for(let t=0;t<=3000;t++){
  if(t)world.tick();
  if(t<=600){
    if(t){replay.tick();control.tick();prioritized.tick()}
    if(t%100===0){
      assert.deepEqual(stats,replay.stats);
      assert.deepEqual(ants.map(a=>[a.id,a.x,a.y,a.cargoId]),replay.ants.map(a=>[a.id,a.x,a.y,a.cargoId]));
    }
    for(const id of [67,68,69,70,71,72]){
      const r=control.rooms[id];
      assert(!r.open);
      assert.equal(r.work+r.crew+r.traffic+r.deliveries,0);
    }
    if(prioritized.rooms[41].work+prioritized.rooms[41].crew===prioritized.rooms[41].need)
      assert.equal(prioritized.priority,-1);
    if(t===600){
      assert(rooms[67].open&&rooms[67].traffic>0);
      assert(prioritized.rooms[41].openedAt<rooms[41].openedAt);
      assert(control.block(67,false));
    }
  }else if(!control.rooms[67].traffic)control.tick();
  if(t<143){
    assert.equal(trail.cargo,'leaf');
    assert.equal(trail.cargoId,1233);
    levels.add(rooms[trail.edge].level);
  }else if(t===143){
    assert.deepEqual([...levels],[1,2,3,4,5]);
    assert.equal(trail.room,14);
    assert.equal(trail.lastDrop,t);
    assert.equal(trail.lastRoom,14);
    assert.equal(trail.lastCargo,1233);
    assert(rooms[14].leaves.includes(1233));
  }
  for(const r of rooms){
    if(!r.need)continue;
    if(r.open&&!opened.has(r.id)){
      assert.equal(r.openedAt,t);
      assert.equal(r.work,r.need);
      assert(rooms[r.parent].open);
      opened.add(r.id);
    }
    assert.equal(r.open,opened.has(r.id));
  }
  let moving=0;
  for(const a of ants){
    if(a.moving)moving++;
    const r=rooms[a.edge];
    if(!r.open){
      assert.equal(a.job,'digger');
      assert(a.distance<=r.length*r.progress+1e-6);
      const p=deepPoint(r,a.distance),parent=rooms[r.parent];
      const offset=Math.hypot(a.x-p.x,a.y-p.y);
      // No sideways spread inside an unopened service chamber.
      if(a.distance>=Math.min(parent.rx,r.length*.4))assert(offset<16);
      if(!a.route&&!a.cargo)assert.equal(a.angle,p.angle);
    }
  }
  minimum=Math.min(minimum,moving);
  if(t%20===0)balanced();
}
assert.equal(opened.size,32);
assert(control.rooms[67].open&&control.rooms[67].traffic>0);
assert(minimum>=800);
assert(stats.born>0&&stats.processed>0&&stats.composted>0);
for(const r of rooms)if(r.type!=='gate'&&r.type!=='junction')assert(r.deliveries>0);
console.log('Cutaway ·',world.time,'seconds,',ants.length,'workers,',minimum,'minimum moving,',
  stats.dug,'spoil deposits,',stats.opened,'new spaces,',stats.processed,'cuttings processed');
