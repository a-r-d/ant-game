// Run node web/check-deep-queen.mjs. Audit the clutch, each courier and every
// nursery feed while following two successive egg trips.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();
const w=deepWorld(2027,{queen:true,trace:deepTrace(0)});
const {queen:q,rooms,ants,stats}=w,royal=rooms[q.room];
const nurseries=rooms.filter(r=>r.type==='nursery');
assert(w.season&&w.grove.season&&royal.queen&&royal.laying);
assert.equal(q.initial,48);
assert(!w.laying(true)&&!w.laying(0));

function audit(){
  const ids=new Set(),incoming=new Uint16Array(rooms.length);
  let cargo=0,brood=0,emerged=0,feeds=0;
  const own=id=>{assert(id&&!ids.has(id));ids.add(id)};
  const slots=new Set();
  for(const e of royal.clutch){
    own(e.id);
    assert(e.slot>=0&&e.slot<12&&Number.isInteger(e.slot)&&!slots.has(e.slot));
    slots.add(e.slot);
    if(e.ant)assert.equal(ants[e.ant-1].egg,e);
  }
  for(const a of ants){
    if(a.egg){
      assert.equal(a.job,'courier');
      assert.equal(a.egg.ant,a.id);
      assert.equal(a.src,royal);
      assert.equal(a.egg.room,a.dst.id);
      assert(a.dst.open&&a.dst.type==='nursery');
      incoming[a.dst.id]++;
      if(a.cargo){
        assert.equal(a.cargo,'egg');
        assert.equal(a.egg.id,a.cargoId);
        assert(!royal.clutch.includes(a.egg));
        cargo++;
      }else assert(royal.clutch.includes(a.egg));
    }
    if(a.cargo)own(a.cargoId);
    if(a.bornAt!==undefined){
      own(a.eggId);
      if(a.eggId>0)emerged++;
    }
  }
  for(const r of rooms)for(const id of r.leaves)own(id);
  for(const r of nurseries){
    assert.equal(r.brood,r.eggs.length);
    assert.equal(r.eggIncoming,incoming[r.id]);
    assert(r.brood+r.eggIncoming<=16);
    assert(r.stock+r.incoming<=16&&r.stock>=0);
    for(const [i,e] of r.eggs.entries()){
      own(e.id);brood++;feeds+=e.meals;
      assert(e.deliveredAt<=w.time&&e.meals>=0&&e.meals<8);
      if(i)assert.equal(e.meals,0);
    }
  }
  assert.equal(q.laid,royal.clutch.length+cargo+q.delivered);
  assert.equal(q.initial+q.delivered,brood+stats.born);
  assert.equal(stats.meals,8*stats.born+feeds);
  assert.equal(q.emerged,emerged);
  assert(q.initial+q.laid<=48*nurseries.filter(r=>r.open).length);
}

const meals=[];
for(let t=1;t<=1000;t++){
  const before=nurseries.map(r=>[r.eggs[0],r.eggs[0]?.meals,r.meals,r.stock]);
  w.tick();
  audit();
  for(const [i,r] of nurseries.entries()){
    const [head,count,served,stock]=before[i];
    const fed=!!(head&&stock&&(t+r.id)%4===0);
    assert.equal(r.meals,served+Number(fed));
    if(!fed)continue;
    assert.equal(head.meals,count+1);
    if(head===q.first)meals.push(t);
    if(count<7)assert.equal(r.eggs[0],head);
    else{
      assert.equal(head.bornAt,t);
      assert.equal(head.worker,r.lastBorn);
      assert.equal(ants[head.worker-1].eggId,head.id);
      assert.equal(ants[head.worker-1].nursery,r.id);
    }
  }
  const a=ants[66];
  if(t===4)assert.equal(q.first,royal.clutch[0]);
  if(t>=40&&t<126)assert.equal(a.cargoId,50);
  if(t===40){
    assert.equal(a.room,q.room);
    assert(Math.hypot(a.x-royal.x+.27*royal.rx+28,a.y-royal.y+.02*royal.ry-5)<1e-6);
  }
  if(t===126){
    const r=rooms[11];
    assert.equal(r.eggs.at(-1),q.first);
    assert(Math.hypot(a.x-r.x-.09*r.rx,a.y-r.y-.5*r.ry)<1e-6);
  }
  if(t>=538&&t<882)assert.equal(ants[2452].cargoId,1916);
}
const first=q.first,adult=ants[first.worker-1];
assert.deepEqual([first.id,first.laidAt,first.ant,first.pickupAt,first.room,first.deliveredAt],
  [50,4,67,40,11,126]);
assert.equal(meals.length,8);
assert.deepEqual([first.firstFedAt,first.lastFedAt,first.bornAt,first.worker],[129,309,309,2453]);
assert.deepEqual([adult.eggId,adult.firstJob,adult.firstBooked,adult.firstSource,adult.firstPickup,
  adult.firstCargo,adult.firstCargoId,adult.firstDrop,adult.firstRoom,adult.firstDestination],
  [50,'courier',469,5,538,'egg',1916,882,92,92]);

// Turning laying off while #50 is in the jaws cannot recall its courier.
// All previously laid eggs remain available until laying resumes.
const paused=deepWorld(2027,{queen:true});
while(paused.time<40)paused.tick();
assert.equal(paused.ants[66].cargoId,50);
assert(paused.laying(false));
const available=paused.queen.laid;
while(paused.time<126)paused.tick();
assert.equal(paused.queen.first.deliveredAt,126);
assert.equal(paused.ants[66].lastCargo,50);
assert.equal(paused.queen.laid,available);
assert(paused.laying(true));
while(paused.time<170)paused.tick();
assert(paused.queen.laid>available);

const off=deepWorld(2027,{queen:true});
assert(off.laying(false));
while(off.time<800)off.tick();
assert.equal(off.queen.laid,0);
assert.equal(off.stats.born,off.queen.initial);
assert.equal(off.stats.meals,8*off.queen.initial);
assert(!off.ants.some(a=>a.cargo==='egg'||a.egg));
assert(off.rooms.filter(r=>r.type==='nursery').every(r=>!r.brood&&r.hungrySince===null));

// Remove food and initial cuttings before stepping and hold all scouts.
// Delivering eggs alone is insufficient for even one emergence.
const hungry=deepWorld(2027,{queen:true});
hungry.grove.auto=false;
for(const r of hungry.rooms){
  if(r.type==='patch')r.known=false;
  if(['store','garden','nursery'].includes(r.type))r.stock=0;
  r.leaves.length=0;
}
hungry.stats.initialFood=hungry.stats.initialLeaves=0;
while(hungry.time<300)hungry.tick();
assert(hungry.queen.delivered>0&&hungry.rooms[hungry.queen.room].hungrySince!==null);
assert.equal(hungry.stats.meals,0);
assert.equal(hungry.stats.born,0);
console.log('Queen · two courier journeys, FIFO maturation, empty nurseries, laying and starvation controls verified.');
