// No live storage, imported image or rendering dependency.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();
const long=process.argv.includes('--long');
function audit(w){
  const {ants,rooms,renewal:r,stats:s,queen:q}=w;
  const ids=new Set(),assigned=new Set(),pending=new Set(r.pending);
  let retired=0,replaced=0,tired=0,carried=0,food=0,waste=0,leaves=0;
  const eggs=new Map();
  for(const room of rooms){
    if(room.type==='garden'||room.type==='nursery')food+=room.stock;
    if(room.type==='waste')waste+=room.stock;
    waste+=room.waste;
    if(room.type==='store')leaves+=room.stock;
    if(room.eggs){
      assert.equal(room.brood,room.eggs.length);
      assert(room.brood+room.eggIncoming<=16);
      for(const e of room.eggs)eggs.set(e.id,e);
    }
    for(const e of room.clutch||[])eggs.set(e.id,e);
  }
  for(const a of ants){
    assert.equal(ants[a.id-1],a);
    if(a.tired)tired++;
    if(a.cargo==='leaf')leaves++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
    if(a.cargo==='egg'){eggs.set(a.egg.id,a.egg);carried++}
    if(a.retiredAt){
      assert(a.shiftEnd<=a.retiredAt&&a.lastDrop<=a.retiredAt);
      assert(a.job==='retired'&&!a.route&&!a.src&&!a.dst&&!a.local&&!a.cargo&&!a.egg&&!a.moving&&!a.tired);
      assert(a.room===a.lastRoom&&rooms[a.room].open&&['garden','store','nursery','waste'].includes(rooms[a.room].type));
      retired++;
      if(a.replacementEgg){
        assert(!assigned.has(a.replacementEgg));
        assigned.add(a.replacementEgg);
      }
      assert.equal(pending.has(a.id),!a.replacementEgg);
    }
    if(a.replaces){
      const old=ants[a.replaces-1];
      assert(old.retiredAt<a.bornAt&&old.id<a.id);
      assert.equal(old.replacement,a.id);assert.equal(old.replacementEgg,a.eggId);
      assert.equal(a.role,old.role);
      assert.equal(a.shiftEnd,a.bornAt+r.shift);
      assert(!ids.has(old.id));ids.add(old.id);replaced++;
    }
  }
  for(const e of eggs.values())if(e.replaces){
    const old=ants[e.replaces-1];
    assert(old.retiredAt<e.laidAt);
    assert.equal(old.replacementEgg,e.id);
    assert(!ids.has(old.id));ids.add(old.id);
  }
  const current=[...eggs.values()];
  assert.equal(current.length,q.initial+q.laid-s.born);
  assert.equal(s.meals,8*s.born+current.reduce((n,e)=>n+e.meals,0));
  assert.equal(carried,current.filter(e=>e.pickupAt&&!e.deliveredAt).length);
  assert.equal(s.initialLeaves+s.harvested,s.processed+leaves);
  assert.equal(s.initialFood+s.processed,s.meals+s.adultMeals+food);
  assert.equal(s.initialWaste+s.processed,s.composted+waste);
  assert.equal(tired,s.tired);
  assert.equal(r.active,ants.length-retired);
  assert.equal(ants.length,2400+s.born);
  assert.equal(r.retired,retired);
  assert.equal(r.assigned,assigned.size);
  assert.equal(r.assigned,ids.size);
  assert.equal(r.replaced,replaced);
  assert.equal(retired,assigned.size+r.pending.length);
  assert.equal(pending.size,r.pending.length);
  assert(r.active+current.length<=2400+48*rooms.filter(o=>o.open&&o.type==='nursery').length);
}
function until(w,t){
  while(w.time<t){w.tick();if(w.time%60===0)audit(w)}
  audit(w);
}
const legacy=deepWorld(2027,{sustain:true});
assert(!legacy.renewal&&legacy.ants.every(a=>!('shiftEnd' in a)));

// A paused queen cannot replace a vacancy. On resumption the next clutch
// draws down the FIFO in retirement order, with no automatic emergence.
{
  const rest=deepWorld(2027,{renewal:true});
  rest.laying(false);
  until(rest,120);
  const r=rest.renewal;
  assert(r.retired>0&&r.pending.length===r.retired&&!r.assigned&&!r.replaced&&!r.first.egg);
  const queue=r.pending.slice();
  rest.laying(true);until(rest,132);
  assert.equal(r.first.egg.replaces,queue[0]);
  assert.equal(r.first.egg.laidAt,132);
  assert.equal(r.replaced,0);
  const clutch=rest.rooms[rest.queen.room].clutch;
  assert.deepEqual(clutch.slice(0,queue.length).map(e=>e.replaces),queue.slice(0,4));
}
const trace=deepTrace(2976),w=deepWorld(2027,{renewal:true,trace}),r=w.renewal;
const old=w.ants[2399];
assert.equal(new Set(w.ants.map(a=>a.shiftEnd)).size,2400);
until(w,46);assert(old.shiftEnd<=46&&old.cargo==='soil'&&old.cargoId===168&&!r.first);
until(w,47);
assert.equal(old.lastDrop,47);assert.equal(old.room,203);
assert.deepEqual(r.first,{ant:2400,role:4,job:'digger',room:203,cargoId:168,retiredAt:47,egg:null});
until(w,56);
const egg=r.first.egg;
assert.equal(egg.id,844);assert.equal(egg.ant,472);
assert.equal(w.ants[471].egg,egg);assert.equal(egg.pickupAt,56);
until(w,409);assert(w.rooms[45].eggs.includes(egg));assert.equal(egg.deliveredAt,409);
until(w,438);assert.equal(egg.meals,7);assert(!old.replacement);
until(w,439);
assert.equal(egg.meals,8);assert.equal(egg.firstFedAt,411);assert.equal(egg.lastFedAt,439);
assert.equal(egg.worker,2461);assert.equal(egg.bornAt,439);
const adult=w.ants[2460];
assert.equal(adult.replaces,old.id);
until(w,690);
assert.equal(adult.firstBooked,483);assert.equal(adult.firstJob,'forager');
assert.equal(adult.cargoId,2976);
until(w,888);
assert.equal(adult.firstRoom,146);assert.equal(adult.firstDrop,888);
assert.deepEqual(trace.events.slice(0,2).map(e=>[e.kind,e.t,e.ant,e.room]),
  [['harvest',690,2461,220],['store',888,2461,146]]);
if(long)until(w,10800);
console.log('Retirement, replacement FIFO, eight meals, first delivery and conservation passed',
  w.time,r.active,r.retired,r.assigned,r.replaced,r.pending.length);
