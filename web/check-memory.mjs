// Exercise the exact expedition sources shipped to the browser. The save
// adapter only returns strings, so this check cannot touch a player slot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepResumeAsync,deepCheck,deepWorld,deepTrace}=
  new Function(source+'\nreturn {deepMemory,deepResume,deepResumeAsync,deepCheck,deepWorld,deepTrace}')();
function advance({world},t){
  while(world.time<t)world.tick();
}
function same(a,b){
  assert.deepEqual(a.world.stats,b.world.stats);
  assert.deepEqual(a.world.rooms,b.world.rooms);
  const workers=m=>m.world.ants.map(x=>({...x,src:x.src?.id,dst:x.dst?.id}));
  assert.deepEqual(workers(a),workers(b));
  assert.deepEqual(a.world.grove?.reports,b.world.grove?.reports);
  assert.deepEqual(a.trace?.events,b.trace?.events);
}
function roundTrip(m,view){
  const raw=m.save(view);
  const restored=deepResume(raw);
  assert.deepEqual(restored.view,view);
  assert.equal(restored.save(restored.view),raw);
  same(m,restored);
  return restored;
}
const overview={ant:0,room:-1,inside:false,wide:true,following:false,branch:'food'};
const rider={...overview,ant:1089,wide:false,inside:true,following:true};
const field=deepMemory({mode:'grove'});
advance(field,515);
assert.equal(field.world.ants[1088].cargoId,981);
const fromTrail=roundTrip(field,rider);
advance(fromTrail,645);
assert.equal(fromTrail.world.ants[1088].lastCargo,981);
assert.equal(fromTrail.world.ants[1088].lastRoom,81);
advance(field,645);
same(fromTrail,field);

// A queued dispatch is distinct from a worker who has already left.
const delayed=deepMemory({mode:'grove',manual:true});
advance(delayed,500);
assert.equal(delayed.world.stats.harvested,24);
assert(delayed.scout());
assert(!delayed.scout());
const queued=roundTrip(delayed,overview);
assert(queued.world.grove.pending);
advance(queued,510);
const scout=queued.world.grove.scout.id;
const searching=roundTrip(queued,{...rider,ant:scout});
assert(!searching.scout());
advance(searching,800);
advance(delayed,800);
same(searching,delayed);
assert.equal(searching.world.grove.reports[0].ant,scout);
assert.equal(searching.world.grove.reports[0].stock,92);
const held=deepMemory({mode:'grove'});
assert(held.scout()&&held.scout()&&held.scout());
assert(!roundTrip(held,overview).world.grove.auto);

// Three accepted commands at the same paused second. An invalid request
// must be absent from the log. Compare with a separate simulation.
const story=deepMemory({mode:'trace'});
advance(story,310);
assert(!story.world.prioritize(0));
for(const id of [68,-1,68])assert(story.world.prioritize(id));
const orderSave=story.save({...rider,ant:464});
assert.deepEqual(JSON.parse(orderSave).orders,[[310,68],[310,-1],[310,68]]);
const queuedDig=deepResume(orderSave);
const trace=deepTrace(2575),baseline={world:deepWorld(2027,{trace}),trace};
advance(baseline,310);
assert(baseline.world.prioritize(68));
advance(baseline,740);
advance(queuedDig,740);
same(queuedDig,baseline);
assert.equal(queuedDig.trace.events.find(e=>e.kind==='process').room,32);
const discarded={...rider,ant:811,branch:'waste'};
const wasteSave=queuedDig.save(discarded);
let progress=0;
const after=await deepResumeAsync(wasteSave,async (now,total)=>{
  assert(now>progress&&now<=total);
  assert.equal(total,740);
  progress=now;
});
assert.deepEqual(after.view,discarded);
assert.equal(after.save(after.view),wasteSave);
advance(after,960);
advance(baseline,960);
same(after,baseline);
assert.equal(after.trace.events.find(e=>e.kind==='meal').t,960);
const nest=deepMemory({seed:0xffffffff});
const room={...overview,wide:false,room:0,inside:true};
assert.equal(roundTrip(nest,room).seed,0xffffffff);
assert(!nest.scout());

// Recompute the outer checksum to exercise structural and replay checks.
const original=nest.save(overview);
function reseal(changes){
  const {check,...data}=JSON.parse(original);
  Object.assign(data,changes);
  return JSON.stringify({...data,check:deepCheck(data)});
}
for(const raw of ['',null,'{','[]',' '.repeat(16385),original.slice(0,-1),original.replace('nest','oops'),
  original.replace('4294967295','4294967294'),reseal({version:2}),reseal({mode:'trail'}),
  reseal({manual:true}),reseal({seed:-1}),reseal({time:7201}),reseal({time:1.2}),
  reseal({time:1,orders:[[1,41],[0,-1]]}),reseal({orders:[[1,41]]}),
  reseal({orders:[[0,'hold']]}),reseal({orders:[[0,0]]}),reseal({orders:[[0,41,0]]}),
  reseal({orders:Array(513).fill([0,-1])}),reseal({view:{...overview,ant:1}}),
  reseal({view:{...room,room:100}}),reseal({view:{...overview,inside:true}}),
  reseal({view:{...overview,branch:'waste'}}),reseal({view:{...room,inside:1}}),
  reseal({view:{...overview,wide:false,ant:1900}}),reseal({extra:1})]){
  assert.throws(()=>deepResume(raw));
}
assert.throws(()=>deepResume(reseal({state:0})),/no longer matches/);
await assert.rejects(deepResumeAsync(original.slice(1),async()=>{}));
assert.equal(nest.save(overview),original);
for(let i=0;i<513;i++)assert(nest.world.prioritize(-1));
assert.throws(()=>nest.save(overview),/Too many orders/);
assert.throws(()=>deepMemory({mode:'trace',seed:1}));
console.log('Expedition replay · carrier, queued scout, alternate dig, pooled scrap and malformed saves checked.');
