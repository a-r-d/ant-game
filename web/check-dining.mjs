// Regression for the pantry dining policy. Replays never access a save slot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','trace','memory'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepWorld,deepResume,deepEnvelope,deepCheck}=new Function(src+';return {deepMemory,deepWorld,deepResume,deepEnvelope,deepCheck}')();
const old='{"version":1,"mode":"rainPantry","seed":2027,"manual":false,"time":38,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"],[0,"minims"],[0,"pantry"]],"view":{"ant":899,"room":-1,"inside":true,"branch":"pantry","following":true,"wide":false},"state":155719505,"check":3199133492}';
const mode='rainPantry',view=JSON.parse(old).view;
function edited(raw,change){
  const {check,...data}=JSON.parse(raw);
  change(data);
  return JSON.stringify({...data,check:deepCheck(data)});
}
function roundTrip(s){
  const save=s.save(view),b=deepResume(save);
  assert.equal(b.save(b.view),save);
  assert.deepEqual(b.world.dispatch,s.world.dispatch);
  assert.equal(b.world.reserveBrood,s.world.reserveBrood);
  assert.deepEqual(b.world.stats,s.world.stats);
  return b;
}
// A real paid shelf in progress, from the unmodified pantry adapter.
const s=deepResume(old),w=s.world;
assert.equal(s.save(s.view),old);
assert.equal(w.ants[898].cargo,'soil');
assert.deepEqual(w.dispatch,{enabled:false,floor:2});
for(const bad of [null,1,'yes',false,undefined])assert(!w.setDispatch(bad));
assert.equal(s.save(view),old);
assert(w.setDispatch(true)&&!w.setDispatch(true));
const dining=s.save(view);
assert.deepEqual(JSON.parse(dining).orders.at(-1),[38,'dining']);
assert.notEqual(JSON.parse(dining).state,JSON.parse(old).state);
assert.throws(()=>deepResume(edited(dining,d=>d.orders.pop())));
assert.throws(()=>deepResume(edited(old,d=>d.orders.push([38,'dining']))));
assert.throws(()=>deepResume(edited(dining,d=>d.orders.push([38,'dining']))));
assert.throws(()=>deepResume(edited(old,d=>d.orders.push([38,'stockUp']))));
const other=deepMemory({mode:'rainMinims'});
assert(!other.world.dispatch&&!other.world.setDispatch);
for(const a of ['dining','stockUp'])assert.throws(()=>deepEnvelope(edited(other.save(),d=>d.orders.push([0,a]))));
for(const a of ['dining:1','stockup',true,['dining']])assert.throws(()=>deepEnvelope(edited(old,d=>d.orders.push([38,a]))));
assert(roundTrip(s).world.dispatch.enabled);
assert(w.setReserveBrood(true)&&!w.dispatch.enabled);
assert(!w.setDispatch(true)&&!w.setDispatch(false));
const brood=s.save(view);
assert.deepEqual(JSON.parse(brood).orders.at(-1),[38,'reserve']);
assert.throws(()=>deepResume(edited(brood,d=>d.orders.push([38,'dining']))));
assert(roundTrip(s).world.reserveBrood);
assert(w.setReserveBrood(false)&&!w.dispatch.enabled);
assert(w.setDispatch(true)&&w.setDispatch(false));
assert.deepEqual(JSON.parse(s.save(view)).orders.at(-1),[38,'stockUp']);
assert(!roundTrip(s).world.dispatch.enabled);

// One free specialist, one garden and one pantry. Keep all incoming
// promises, including those already filling the first sixteen places.
function fixture(district,{enabled=true,free=2,stock=10,incoming=6,hungry=false}={}){
  const w=deepWorld(2027,{pantry:true}),g=w.rooms[9],n=w.rooms[11];
  w.time=1;w.grove.auto=false;w.laying(false);w.setDistrict(district);
  for(const a of w.ants)a.wait=100;
  for(const r of w.rooms){
    if(r.type==='garden')r.stock=0;
    if(r.type==='nursery'){r.brood=0;r.eggs=[]}
  }
  g.stock=free+1;g.reserved=1;
  n.brood=1;n.eggs=[{id:-1,meals:0}];n.stock=stock;n.incoming=incoming;
  n.pantry.openedAt=1;n.pantry.work=n.pantry.cut=n.pantry.need;
  if(hungry)n.hungrySince=1;
  const a=w.ants[0];a.wait=0;a.role=2;a.minim=true;a.room=n.id;a.x=n.x;a.y=n.y;
  if(enabled)assert(w.setDispatch(true));
  w.tick();
  const booked=a.job==='nurse';
  assert.equal(n.incoming,incoming+Number(booked));
  assert.equal(g.reserved,1+Number(booked));
  return booked;
}
for(const district of [0,1,2]){
  assert(!fixture(district));
  assert(fixture(district,{enabled:false}));
  assert(fixture(district,{free:3}));
  assert(fixture(district,{incoming:5}));
  assert(fixture(district,{stock:0,incoming:16,hungry:true}));
  assert(!fixture(district,{stock:16,incoming:16,free:5}));
}

// Changing a policy cannot recall the seventeenth nurse or her portion.
while(w.time<249)w.tick();
const extra=w.pantry.extra;
assert.equal(extra.slot,17);
assert.equal(extra.ant,5301);
const a=w.ants[extra.ant-1],snapshot=JSON.stringify([a.route,a.step,a.distance,a.src.id,a.dst.id,a.src.reserved,a.dst.incoming]);
assert(w.setDispatch(true));
assert.equal(JSON.stringify([a.route,a.step,a.distance,a.src.id,a.dst.id,a.src.reserved,a.dst.incoming]),snapshot);
if(process.argv.includes('--long')){
  while(w.time<660)w.tick();
  assert.equal(extra.pickupAt,540);assert.equal(extra.deliveredAt,657);
  const b=roundTrip(s);
  assert.deepEqual(b.world.pantry.extra,extra);
}
console.log('Dining policy, nursery exemptions, old pantry save and order replay passed at',w.time);
