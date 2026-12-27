// Run with node web/check-natal.mjs. Observe live workers before and after each milestone.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();
const trace=deepTrace(0,1210),world=deepWorld(2027,{grove:true,trace});
const {ants,rooms,stats}=world,founders=ants.length;
const trips=[
  // Worker, emergence, nursery, assignment, job, source, destination, pickup, cargo, serial, deposit
  [1210,32,84,912,'forager',99,75,1096,'leaf',1727,1254],
  [1204,30,50,34,'digger',67,63,169,'soil',749,229],
  [1207,31,5,611,'nurse',38,39,825,'food',1426,864],
  [1250,688,84,912,'forager',99,42,1085,'leaf',1699,1265],
];
assert.equal(founders,1200);
const counts=rooms.map(()=>0);
for(let t=1;t<=1840;t++){
  const old=ants.length;
  world.tick();
  assert.equal(ants.length,founders+stats.born);
  for(const a of ants.slice(old)){
    const r=rooms[a.room];
    assert.equal(r.type,'nursery');
    assert.equal(r.meals%8,0);
    assert.equal(a.bornAt,t);
    assert.equal(a.nursery,r.id);
    assert.equal(r.lastBorn,a.id);
    assert.equal(r.emerged,++counts[r.id]);
  }
  for(const [id,birth,home,book,job,src,dst,pickup,type,serial,drop] of trips){
    const a=ants[id-1];
    if(t<birth){assert.equal(a,undefined);continue}
    assert.deepEqual([a.id,a.bornAt,a.nursery],[id,birth,home]);
    assert.equal(a.firstBooked,t<book?undefined:book);
    assert.equal(a.firstPickup,t<pickup?undefined:pickup);
    assert.equal(a.firstDrop,t<drop?undefined:drop);
    if(t<book){
      assert.deepEqual([a.room,a.job,a.edge,a.cargoId],[home,'resting',0,0]);
      if(t<birth+4)assert.equal(a.wait,3-(t-birth));
      continue;
    }
    assert.deepEqual([a.firstJob,a.firstSource,a.firstDestination],[job,src,dst]);
    if(t<drop)assert.deepEqual([a.job,a.src.id,a.dst.id],[job,src,dst]);
    if(t<pickup){assert.equal(a.cargoId,0);continue}
    assert.deepEqual([a.firstCargo,a.firstCargoId],[type,serial]);
    if(t===pickup)assert.equal(a.room,src);
    if(t<drop)assert.deepEqual([a.cargo,a.cargoId],[type,serial]);
    else assert.equal(a.firstRoom,dst);
    if(t===drop)assert.deepEqual([a.room,a.cargo,a.cargoId,a.lastCargo,a.lastDrop],[dst,null,0,serial,t]);
  }
}
assert(ants.slice(0,founders).every(a=>a.bornAt===undefined&&a.firstBooked===undefined));
assert.equal(rooms.reduce((n,r)=>n+(r.emerged||0),0),stats.born);
assert.deepEqual([ants[1200].bornAt,ants[1200].nursery],[29,11]);
// The cutting reaches a garden, its scraps get composted, and the meal
// attributed to it by the existing queue returns to the worker's own nursery.
const home=ants[1209].nursery;
assert.deepEqual(trace.events.map(e=>[e.kind,e.t,e.room,e.ant,e.cargoId]),[
  ['harvest',1096,99,1210,1727],['store',1254,75,1210,1727],
  ['collect',1409,75,458,1727],['process',1509,83,458,1727],
  ['cleaner',1711,83,615,2336],['dump',1764,86,615,2336],['compost',1766,86,0,2336],
  ['nurse',1802,83,470,2413],['feed',1837,home,470,2413],['meal',1840,home,0,2413],
]);
console.log('Verified',stats.born,'emergences, four first jobs and #1210’s cutting back to nursery',home);
