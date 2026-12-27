// Caste selection is paid at a first meal. Check old saves, a mid-egg
// policy switch, an in-flight nurse and ordinary retirement replacements.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepEnvelope,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepEnvelope,deepCheck}')();
const old='{"version":1,"mode":"rainNarrows","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"],[0,"shoots:4"],[0,"bypass"]],"view":{"ant":382,"room":-1,"inside":true,"branch":"narrows","following":true,"wide":false},"state":2998875720,"pins":[382],"check":240328747}';
const legacy=deepResume(old);
assert.equal(legacy.save(legacy.view),old);
assert(!legacy.world.minims&&!legacy.world.setMinims);
function corrupt(raw,edit){
  const {check,...data}=JSON.parse(raw);
  edit(data);
  return JSON.stringify({...data,check:deepCheck(data)});
}
for(const order of ['minims','workers'])assert.throws(()=>deepEnvelope(corrupt(old,d=>d.orders.push([8,order]))));
assert.throws(()=>deepEnvelope(corrupt(old,d=>d.view.branch='minims')));
const mode='rainMinims';
assert.throws(()=>deepMemory({mode,seed:1}));
const s=deepMemory({mode}),w=s.world,m=w.minims;
assert(w.city&&w.monsoon&&w.shoots&&w.narrows&&m&&!m.enabled);
assert.equal(deepEnvelope(s.save()).view.branch,'east');
assert.equal(deepEnvelope(s.save({branch:'narrows'})).view.branch,'narrows');
for(const bad of [false,1,0,'on',null,undefined])assert.equal(w.setMinims(bad),false);
assert.equal(s.orderCount,0);
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
assert(w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true)&&w.setShoots(4));
const snap=s.save({branch:'minims'});
for(const bad of ['minims:1','workers ',['minims'],true])
  assert.throws(()=>deepEnvelope(corrupt(snap,d=>d.orders.push([0,bad]))));
assert.throws(()=>deepResume(corrupt(snap,d=>d.orders.push([0,'workers']))));
function audit(w){
  const {ants,rooms,stats,renewal:q,minims:m}=w;
  const incoming=new Int32Array(rooms.length),claimed=new Int32Array(rooms.length);
  let born=0,retired=0,replaced=0,committed=0,food=0;
  const replacedIds=new Set();
  for(const a of ants){
    if(a.cargo==='food')food++;
    if(a.retiredAt){
      retired++;
      assert(!a.src&&!a.dst&&!a.route&&!a.cargo&&!a.minimTrip);
    }
    if(a.replaces){
      replaced++;
      const prior=ants[a.replaces-1];
      assert(prior.retiredAt&&prior.replacement===a.id&&!a.minim&&!replacedIds.has(prior.id));
      assert.equal(prior.replacementEgg,a.eggId);
      assert.equal(a.role,prior.role);
      replacedIds.add(prior.id);
    }
    if(a.minim){
      born++;
      assert(a.bornAt>0&&a.role===2);
      assert(['resting','nurse','diner','tender','retired'].includes(a.job));
      assert(!a.cargo||a.cargo==='food');
      if(a.minimTrip){
        const t=a.minimTrip;
        assert(a.job==='nurse'&&t.ant===a.id&&t.source===a.src.id&&t.room===a.dst.id);
        if(a.cargo)assert(a.cargo==='food'&&a.cargoId===t.cargoId);
      }
    }
    if(!a.src)continue;
    if(a.job==='nurse'){
      incoming[a.dst.id]++;
      if(!a.cargo)claimed[a.src.id]++;
    }
    if(a.job==='diner')claimed[a.src.id]++;
  }
  for(const r of rooms){
    if(r.type==='garden'){
      assert.equal(claimed[r.id],r.reserved);
      assert(r.reserved<=r.stock);food+=r.stock;
    }
    if(r.type!=='nursery')continue;
    assert(r.stock+r.incoming<=16);
    assert.equal(incoming[r.id],r.incoming);
    assert.equal(r.brood,r.eggs.length);
    food+=r.stock;
    for(const e of r.eggs){
      if(e.minim){assert(!e.replaces&&e.meals>0);committed++}
      if(e.replaces)assert.equal(ants[e.replaces-1].replacementEgg,e.id);
    }
  }
  assert.equal(ants.length-retired,q.active);
  assert.equal(retired,q.retired);
  assert.equal(q.assigned+q.pending.length,retired);
  assert.equal(replaced,q.replaced);
  assert.equal(born,m.born);
  assert.equal(committed+born,m.committed);
  assert.equal(stats.initialFood+stats.processed+w.mature.extra,food+stats.adultMeals+stats.meals);
}
function check(session,view){
  const raw=session.save(view),copy=deepResume(raw);
  assert.equal(copy.save(copy.view),raw);
  assert.deepEqual(copy.world.minims,session.world.minims);
  audit(copy.world);
  return copy;
}
assert(w.setMinims(true));
while(!m.committed&&w.time<80)w.tick();
assert(m.committed&&m.commit?.minim);
const egg=m.commit;
assert.equal(egg.meals,1);
assert(w.setMinims(false));
const view={branch:'minims',room:egg.room,inside:true,following:true};
assert.deepEqual(deepEnvelope(s.save(view)).orders.slice(-2),[[0,'minims'],[w.time,'workers']]);
const early=check(s,view);
const em=early.world.minims;
assert.equal(early.world.rooms[egg.room].eggs.find(e=>e.id===egg.id),em.commit);
console.log('Committed',egg.id,'at',w.time,'room',egg.room);
while(!egg.worker&&w.time<300){w.tick();early.world.tick()}
assert(egg.worker&&egg.meals===6&&w.ants[egg.worker-1].minim);
assert.equal(s.save(view),early.save(early.view));
assert(w.setMinims(true)&&early.world.setMinims(true));
while(!m.departure?.cargoId&&w.time<700){w.tick();early.world.tick();if(w.time%30===0)audit(w)}
const trip=m.departure;
assert(trip?.cargoId&&!trip.deliveredAt);
const nurse=w.ants[trip.ant-1];
assert.equal(nurse.minimTrip,trip);
// Isolate the otherwise eight-hour shift boundary in a disposable control.
// The actual save and replay below use untouched workers and clocks.
const testWorld=early.world,expiring=testWorld.ants[trip.ant-1];
assert.equal(expiring.cargoId,trip.cargoId);
expiring.shiftEnd=testWorld.time;
while(!expiring.retiredAt&&testWorld.time<w.time+600){
  testWorld.tick();
  if(expiring.cargo)assert.equal(expiring.cargoId,trip.cargoId);
}
assert(expiring.retiredAt&&expiring.retiredAt===expiring.lastDrop);
assert.equal(expiring.lastCargo,trip.cargoId);
assert.equal(expiring.lastRoom,trip.room);
audit(testWorld);
assert(s.togglePin(trip.ant));
const focus={ant:trip.ant,branch:'minims',inside:true,following:true};
const copy=check(s,focus),v=copy.world;
assert.equal(v.ants[trip.ant-1].minimTrip,v.minims.departure);
assert.deepEqual(copy.pins,[trip.ant]);
console.log('Emerged',egg.worker,egg.bornAt,'nurse',trip.ant,'portion',trip.cargoId,'at',w.time);
assert(w.setMinims(false)&&v.setMinims(false));
while(!trip.mealAt&&w.time<950){
  w.tick();v.tick();
  if(w.time%30===0)audit(w);
}
assert(trip.deliveredAt&&trip.mealAt>=trip.deliveredAt);
assert.equal(s.save(focus),copy.save(copy.view));
audit(w);
console.log('Delivered',trip.deliveredAt,'eaten',trip.mealAt,'by egg',trip.egg,'retired',w.renewal.retired);
if(process.argv.includes('--long')){
  assert(w.setMinims(true));
  while(!w.renewal.replaced&&w.time<1600){w.tick();if(w.time%30===0)audit(w)}
  audit(w);
  assert(w.renewal.replaced>0);
  console.log('Replacement verified',w.time,w.renewal.retired,w.renewal.replaced);
}
