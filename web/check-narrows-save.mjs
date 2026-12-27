// Check that pausing the bypass never rewrites a delivery or an older expedition.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck,deepEnvelope}=new Function(src+';return {deepMemory,deepResume,deepCheck,deepEnvelope}')();
const old='{"version":1,"mode":"rainShoots","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"],[0,"shoots:4"]],"view":{"ant":382,"room":-1,"inside":true,"branch":"shoots","following":true,"wide":false},"state":1994644076,"pins":[382],"check":2848783812}';
const legacy=deepResume(old);
assert.equal(legacy.save(legacy.view),old);
assert(!legacy.world.narrows&&!legacy.world.setBypass);
function corrupt(raw,edit){
  const {check,...data}=JSON.parse(raw);
  edit(data);
  return JSON.stringify({...data,check:deepCheck(data)});
}
for(const order of ['bypass','direct']){
  assert.throws(()=>deepEnvelope(corrupt(old,d=>d.orders.push([8,order]))));
}
assert.throws(()=>deepEnvelope(corrupt(old,d=>d.view.branch='narrows')));
const mode='rainNarrows';
assert.throws(()=>deepMemory({mode,seed:1}));
const s=deepMemory({mode}),w=s.world,n=w.narrows;
assert(w.city&&w.monsoon&&w.shoots&&n&&!n.enabled);
assert.equal(deepEnvelope(s.save()).view.branch,'east');
assert.equal(deepEnvelope(s.save({branch:'shoots'})).view.branch,'shoots');
for(const bad of [false,1,0,'on',null,undefined])assert.equal(w.setBypass(bad),false);
assert.equal(s.orderCount,0);
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
assert(w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true)&&w.setShoots(4));
const snap=s.save({branch:'narrows'});
for(const bad of ['bypass:1','direct ',['bypass'],true])
  assert.throws(()=>deepEnvelope(corrupt(snap,d=>d.orders.push([0,bad]))));
assert.throws(()=>deepResume(corrupt(snap,d=>d.orders.push([0,'direct']))));
function audit(w){
  const {narrows:n,rooms,ants,stats:s}=w;
  const queued=new Set([...n.inbound,...n.outbound]);
  assert.equal(queued.size,n.inbound.length+n.outbound.length);
  const incoming=new Int32Array(rooms.length),claimed=new Int32Array(rooms.length);
  const leaves=new Set();
  let carried=0,food=0,waiting=0,handled=0,active=0;
  for(const a of ants){
    if(a.squeeze===1){waiting++;assert(queued.has(a.id)&&!a.retiredAt)}
    if(a.squeeze===2){active++;assert.equal(a.id,n.active)}
    if(a.squeeze===3)assert(a.dir===1&&!a.cargo);
    if(a.bypassTrip)assert.equal(a.bypassTrip,n.bypass);
    if(a.cargo==='leaf'){
      assert(!leaves.has(a.cargoId));leaves.add(a.cargoId);
    }
    if(a.cargo==='food')food++;
    if(a.job!=='forager'||!a.src)continue;
    assert(!a.retiredAt&&a.src.known);
    incoming[a.dst.id]++;
    if(!a.cargo)claimed[a.src.id]++;
    else{
      carried++;
      if(a.gateCargo===a.cargoId)handled++;
    }
  }
  assert.equal(active,n.active?1:0);
  assert.equal(waiting,queued.size);
  for(const id of n.inbound)assert.equal(ants[id-1].cargo,'leaf');
  for(const id of n.outbound)assert(!ants[id-1].cargo);
  for(const r of rooms){
    if(r.type==='store'){
      assert.equal(r.incoming,incoming[r.id]);
      assert.equal(r.stock,r.leaves.length);
      assert(r.incoming+r.stock<=72);
      for(const id of r.leaves){assert(!leaves.has(id));leaves.add(id)}
    }
    if(r.type==='patch'){
      assert.equal(r.reserved,claimed[r.id]);
      assert(r.reserved<=r.stock);
    }
    if(r.type==='nursery'||r.type==='garden')food+=r.stock;
  }
  assert.equal(s.initialFood+s.processed+w.mature.extra,food+s.meals+s.adultMeals);
  assert.equal(s.initialLeaves+s.harvested,s.processed+leaves.size);
  assert.equal(s.harvested,s.delivered+carried);
  assert.equal(w.grove.crossed,s.delivered+handled);
}
const waiting=()=>n.inbound.find(id=>w.ants[id-1].cargo==='leaf');
while(w.time<900&&!waiting()){
  w.tick();
  if(w.time%30===0)audit(w);
}
const id=waiting();
assert(id,'No loaded forager in queue');
const a=w.ants[id-1],leaf=a.cargoId,store=a.dst.id;
assert(s.togglePin(id));
const focus={branch:'narrows',ant:id,inside:true,following:true};
const base=s.save(focus),control=deepResume(base);
assert.equal(control.save(control.view),base);
assert.deepEqual(control.world.narrows,n);
assert.equal(control.world.ants[id-1].cargoId,leaf);
audit(w);
console.log('Queued',w.time,id,leaf,store,n.inbound.length,n.outbound.length);
assert(w.setBypass(true));
assert(!w.setBypass(true));
assert.equal(a.cargoId,leaf);
const on=s.save(focus);
assert.deepEqual(deepEnvelope(on).orders.at(-1),[w.time,'bypass']);
const copy=deepResume(on),v=copy.world;
assert.equal(copy.save(copy.view),on);
assert.deepEqual(copy.pins,[id]);
assert.deepEqual(v.narrows,n);
const end=w.time+480;
let delivered,closed,diversion;
while(w.time<end){
  w.tick();v.tick();control.world.tick();
  if(!diversion&&n.bypass&&!n.bypass.exitedAt){
    const trip=n.bypass;
    const travel={...focus,ant:trip.ant};
    const file=s.save(travel),again=deepResume(file),worker=again.world.ants[trip.ant-1];
    assert.equal(again.save(again.view),file);
    assert.equal(worker.squeeze,3);
    assert.equal(worker.bypassTrip,again.world.narrows.bypass);
    assert.deepEqual(worker.bypassTrip,trip);
    assert(again.world.setBypass(false));
    while(again.world.time<w.time+30&&!again.world.narrows.bypass.exitedAt)again.world.tick();
    assert(again.world.narrows.bypass.exitedAt);
    diversion=trip.ant;
    console.log('Mid-detour',w.time,diversion,'finished after switch',again.world.narrows.bypass.exitedAt);
  }
  if(w.time%10===0)for(const state of [w,v,control.world])audit(state);
  if(!delivered&&a.lastCargo===leaf){
    assert.equal(a.lastRoom,store);
    delivered=a.lastDrop;
  }
  if(!closed&&n.diverted>0&&delivered){
    assert(w.setBypass(false)&&v.setBypass(false));
    closed=w.time;
  }
  if(closed&&w.time>=closed+10)break;
}
assert(delivered&&closed&&diversion);
assert.equal(control.world.narrows.diverted,0);
assert(n.diverted>0&&n.wait<control.world.narrows.wait);
assert.equal(n.first.cargoId,leaf);
assert.equal(n.first.deliveredAt,delivered);
for(const state of [w,v,control.world])audit(state);
const final=s.save(focus);
assert.deepEqual(deepEnvelope(final).orders.at(-1),[closed,'direct']);
assert.equal(final,copy.save(copy.view));
const restored=deepResume(final);
assert.equal(restored.save(restored.view),final);
console.log('Delivered',delivered,'diverted',n.diverted,'wait',n.wait,'direct wait',control.world.narrows.wait,'exact replay',w.time);
if(process.argv.includes('--long')){
  const straight=control.world;
  const first=structuredClone(straight.narrows.first);
  assert(first.deliveredAt);
  while(straight.time<420){
    straight.tick();
    if(straight.time%30===0)audit(straight);
  }
  // The subsequent gardener journey uses the same leaf ID but is a
  // separate delivery. It must not move the forager's first deposit.
  assert.deepEqual(straight.narrows.first,first);
  console.log('First store deposit stable through',straight.time);
}
