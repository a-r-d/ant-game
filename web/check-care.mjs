// Run with node web/check-care.mjs. No renderer or storage is required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld}=new Function(source+'\nreturn {deepWorld}')();
for(const options of [{},{grove:true},{fork:true}])assert.equal(deepWorld(2027,options).care,undefined);

const off=deepWorld(2027,{range:true}),on=deepWorld(2027,{range:true});
assert.equal(on.triage,false);
assert(!on.care(false)&&!on.care('on'));
const bookings=w=>w.ants.filter(a=>a.job==='nurse'&&a.src).map(a=>[a.id,a.src.id,a.dst.id,a.cargoId]);
function audit(w){
  const incoming=new Uint16Array(w.rooms.length),reserved=new Uint16Array(w.rooms.length);
  let food=0,severe=0;
  for(const a of w.ants){
    if(a.job!=='nurse'||!a.src)continue;
    incoming[a.dst.id]++;
    if(a.cargo){
      assert.equal(a.cargo,'food');
      food++;
    }else reserved[a.src.id]++;
  }
  for(const r of w.rooms){
    if(r.type==='garden'){
      assert.equal(r.reserved,reserved[r.id]);
      assert(r.stock>=r.reserved);
      food+=r.stock;
    }
    if(r.type!=='nursery')continue;
    assert.equal(r.incoming,incoming[r.id]);
    assert(r.stock>=0&&r.stock+r.incoming<=16);
    food+=r.stock;
    if(!r.brood){
      assert.equal(r.hungrySince,null);
      assert.equal(r.missedMeals,0);
    }
    if(r.hungrySince!==null){
      assert(r.open&&r.brood>0);
      assert.equal(r.hungrySince,r.lastMealAt+4);
      assert(r.longestWait>=w.time-r.hungrySince);
      if(w.time-r.hungrySince>=120)severe++;
    }
  }
  assert.equal(food+w.stats.meals,w.stats.initialFood+w.stats.processed);
  return severe;
}
let normal=0,priority=0;
for(let t=1;t<=2400;t++){
  off.tick();on.tick();
  normal+=audit(off);priority+=audit(on);
  if(t===500){
    const jobs=bookings(on);
    assert(on.care(true)&&on.triage&&!on.care(true));
    assert.deepEqual(bookings(on),jobs);
  }
  const trip=on.relief,worker=on.ants[1027],other=off.ants[1027];
  assert.equal(off.relief,null);
  if(t<552)assert.equal(trip,null);
  if(t===552){
    assert.deepEqual(trip,{ant:1028,source:77,room:84,original:78,bookedAt:552,wait:32,
      incoming:2,stock:0,brood:16});
    assert.deepEqual([worker.src.id,worker.dst.id,other.src.id,other.dst.id],[77,84,77,78]);
  }
  if(t===554){
    assert.deepEqual([trip.pickupAt,trip.cargoId,worker.cargoId,other.cargoId],[554,1062,1062,1062]);
  }
  if(t===601)assert.deepEqual([other.lastCargo,other.lastRoom],[1062,78]);
  if(t===650){
    assert.deepEqual([trip.deliveredAt,worker.lastCargo,worker.lastRoom,trip.ahead],[650,1062,84,1]);
  }
  // One older portion is ahead of this one. Both nurseries eat at 652.
  if(t===652){
    assert.equal(trip.mealAt,undefined);
    assert.equal(trip.ahead,0);
    assert.equal(on.rooms[84].meals,39);
    assert.equal(off.rooms[84].meals,39);
  }
  if(t===656)assert.deepEqual([trip.mealAt,on.rooms[84].meals,off.rooms[84].meals],[656,40,39]);
  if(t===688)assert.equal(off.rooms[84].meals,40);
}
const worst=w=>Math.max(...w.rooms.filter(r=>r.type==='nursery').map(r=>r.longestWait));
assert.deepEqual([worst(off),worst(on),normal,priority],[536,336,3236,2812]);
assert.deepEqual([off.stats.meals,on.stats.meals],[1099,1140]);

// Disable during a carry, then start a new observation period. Neither
// change can revoke a reservation or relabel the portion in flight.
const rain=deepWorld(2027,{rain:true});
assert(rain.care(true));
while(rain.time<554)rain.tick();
const jobs=bookings(rain),ant=rain.ants[rain.relief.ant-1];
assert.equal(ant.cargoId,1062);
assert(rain.care(false)&&rain.relief===null&&rain.care(true)&&rain.relief===null);
assert.deepEqual(bookings(rain),jobs);
while(rain.time<650)rain.tick();
assert.deepEqual([ant.lastCargo,ant.lastRoom,ant.lastDrop],[1062,84,650]);
assert(rain.relief.bookedAt>554&&rain.relief.cargoId!==1062);
console.log('Nursery care · same portion, two destinations, coverage and live toggle verified.');
