import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepMemory,deepResume}=new Function(source+'\nreturn {deepWorld,deepMemory,deepResume}')();
const create=()=>deepWorld(2027,{expedition:true});
const until=(w,t)=>{while(w.time<t)w.tick()};
const parents=w=>w.expedition.choices().map(c=>c.parent);
const auto=create(),session=deepMemory({mode:'rainPaths',seed:2027});
const w=session.world,p=w.expedition,guava=w.rooms[220];
assert.deepEqual(parents(w),[0,217]);
assert.deepEqual(p.choices()[0],{parent:0,age:0,distance:862,penalty:0,score:237});
for(const id of [-2,-1,null,false,'0',217.1,218,220,999])assert(!p.mark(id));
assert(p.mark(0));assert(p.mark(-1));assert(p.mark(217));assert(!p.mark(217));
const view={branch:'paths',ant:929,inside:true,following:true};
until(w,3);until(auto,3);
assert.equal(p.preferred,-1);
assert.equal(p.lastOrder,p.last);
assert.equal(auto.expedition.last.ant,p.last.ant);
assert.equal(auto.expedition.last.parent,0);
assert.equal(p.last.parent,217);
assert.equal(p.last.ant,929);
assert.equal(w.grove.scout,w.ants[928]);
assert(w.grove.scout.route.includes(217)&&w.grove.scout.route.includes(220));
assert.equal(p.last.ordered,true);
// Marking the same known fork for the next trip neither redirects this
// one nor leaks which plant was found. The order will expire on return.
assert(p.mark(217));
let privateSurvey=false;
for(let t=4;t<164;t++){
  w.tick();
  privateSurvey||=!!guava.surveyedAt;
  assert.equal(w.grove.scout.id,929);
  assert(!guava.known&&!guava.reserved&&!guava.firstLeaf);
  assert.equal(p.last.room,undefined);assert.equal(p.last.stock,undefined);
  assert.deepEqual(parents(w),[0,217]);
}
assert(privateSurvey);
const bytes=session.save(view);
assert.deepEqual(JSON.parse(bytes).orders,[[0,'path:0'],[0,'path:-1'],[0,'path:217'],[3,'path:217']]);
const replay=deepResume(bytes);
assert.equal(replay.save(replay.view),bytes);
for(const g of [w,replay.world]){
  g.tick();
  assert.equal(g.expedition.preferred,-1);
  assert.deepEqual(g.expedition.stale,{t:164,parent:217});
  assert.equal(g.expedition.lastOrder.reportedAt,164);
  assert.equal(g.expedition.lastOrder.room,220);
  assert.equal(g.expedition.lastOrder.stock,1600);
  assert(g.rooms[220].known&&!g.grove.scout);
  assert.deepEqual(parents(g),[0,220]);
  until(g,180);
  assert.equal(g.expedition.last.departedAt,167);
  assert.equal(g.expedition.last.ordered,false);
  assert.equal(g.expedition.lastOrder.ant,929);
  assert.equal(g.expedition.lastOrder.stock,1600);
  assert(g.rooms[220].reserved>0);
}
assert.equal(session.save(view),replay.save(view));
until(auto,146);
assert.deepEqual(auto.grove.reports,[{t:146,ant:929,room:218,stock:184}]);
assert.deepEqual(parents(auto),[217,0,218]);
until(auto,600);until(w,600);
assert.deepEqual([auto.stats.harvested,auto.stats.delivered],[1083,183]);
assert.deepEqual([w.stats.harvested,w.stats.delivered],[1726,684]);

// No ordering by secret stock. Alter hidden stock and hold dispatch;
// the same public map and first manual order must be available.
const held=create(),copy=create();
held.grove.auto=false;
for(const r of held.rooms)if(r.type==='patch'&&!r.known)r.capacity=r.produced=r.stock=1;
assert.deepEqual(held.expedition.choices(),copy.expedition.choices());
assert(held.expedition.mark(217));until(held,50);
assert(!held.grove.scout&&held.expedition.preferred===217);
assert(held.grove.send());assert(!held.grove.send());
until(held,55);
assert.equal(held.expedition.lastOrder.parent,217);
assert(held.grove.scout&&!held.rooms[220].reserved);

// A real blocked return changes the public map. The ford location and
// a scout's private sighting alone cannot penalize or close a fork.
const rain=create(),e=rain.expedition;
Object.assign(rain.grove.ford,{start:0,crest:20,drain:240,end:260});
assert(e.mark(217));until(rain,104);
assert(rain.grove.scout.fordBlocked);
assert(e.mark(217));
until(rain,137);assert.deepEqual(parents(rain),[0,217]);
assert(e.choices().every(c=>c.penalty===0));
rain.tick();
assert(e.lastOrder.blocked&&!('stock' in e.lastOrder)&&!('room' in e.lastOrder));
assert.deepEqual(e.stale,{parent:217,t:138});assert.deepEqual(parents(rain),[0]);
assert(!e.mark(217)&&!rain.rooms[220].known&&!rain.rooms[220].reserved);
until(rain,259);
assert.equal(e.last.departedAt,139);assert.equal(e.last.parent,0);
assert.equal(e.lastOrder.reportedAt,138);assert.deepEqual(parents(rain),[0]);
rain.tick();
assert.deepEqual(e.choices().find(c=>c.parent===217),
  {parent:217,age:122,distance:1088,penalty:156,score:400});
console.log('Scout route orders, stale choices, private surveys, replay and flood memory passed.');

if(process.argv.includes('--long')){
  until(auto,1872);
  const [best,,shorter]=auto.expedition.choices();
  assert.deepEqual([best.parent,best.age,best.distance,best.score],[220,1496,1871,188]);
  assert.deepEqual([shorter.parent,shorter.age,shorter.distance,shorter.score],[218,749,1588,216]);
  assert.equal(auto.expedition.last.ant,409);
  assert.equal(auto.expedition.last.parent,best.parent);
  until(auto,2259);
  assert.deepEqual(auto.grove.reports.at(-1),{t:2259,ant:409,room:225,stock:2200});
  console.log('Stale report beats a shorter path and leads to a real Avocado report.');
}

if(process.argv.includes('--season')){
  until(auto,7476);
  assert.deepEqual(auto.grove.reports.map(e=>e.room),[218,220,219,221,225,223,222,226,224,227]);
  assert.deepEqual(auto.expedition.choices(),[]);
  assert(!auto.expedition.mark(217));
  until(auto,8750);
  const first=auto.rooms[217];
  assert(auto.expedition.last.renewal&&!auto.expedition.last.ordered);
  assert.equal(first.flush.number,2);
  assert.equal(first.stock,48);
  assert.equal(first.reserved,0);
  assert(!auto.grove.verified(first));
  auto.tick();
  assert(auto.grove.verified(first));
  assert.deepEqual(auto.grove.reports.at(-1),{t:8751,ant:2596,room:217,stock:48,flush:2});
  until(auto,10800);
  assert.equal(auto.stats.harvested,19935);
  assert.equal(auto.stats.delivered,19309);
  for(const patch of auto.rooms.filter(r=>r.type==='patch')){
    assert(patch.produced<=3*patch.capacity&&patch.stock>=patch.reserved);
  }
  console.log('Finite, report-gated renewals after all ten discoveries passed.');
}
