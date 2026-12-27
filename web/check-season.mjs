// Run node web/check-season.mjs. Small inventories and fewer founders
// exercise all three crops on real routes, without skipping any clock ticks.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const load=n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8');
const {deepLayout,deepPoint,deepPatchYield,deepTrace}=new Function(
  load('layout')+'\n'+load('trace')+'\nreturn {deepLayout,deepPoint,deepPatchYield,deepTrace}')();
const create=layout=>new Function('deepLayout','deepPoint','deepPatchYield',
  load('world')+'\nreturn deepWorld')(layout,deepPoint,deepPatchYield);
function small(seed,options){
  const game=create((...args)=>{
    const rooms=deepLayout(...args).slice(0,221);
    for(const r of rooms)if(r.type==='patch')r.capacity=3;
    return rooms;
  })(seed,options);
  game.ants.length=96;
  return game;
}

// Withhold every order until Piper produces again. The entry stock is
// visible to an observer but remains unavailable for a second harvest.
const held=small(2027,{season:true});
held.grove.auto=false;
held.relay(false);
const piper=held.rooms[217];
while(held.time<2400)held.tick();
assert.equal(piper.flush.grewAt,piper.exhaustedAt+1800);
assert(piper.known&&!held.grove.verified(piper));
assert.deepEqual([piper.stock,piper.reserved,held.stats.harvested],[3,0,3]);
assert(held.grove.send()&&!held.grove.send());
while(!held.grove.scout&&held.time<2450)held.tick();
assert.equal(held.grove.scout.src.name,'Inga'); // discovery precedes renewal

const trace=deepTrace(0),w=small(2027,{season:true,trace});
const {rooms,ants,grove,stats}=w,stands=rooms.slice(217);
assert(w.season&&w.wild&&w.giant&&grove.season);
assert.equal(grove.maxCrops,3);
assert.equal(grove.rest,1800);
const cut=new Set(),crossed=new Set(),stored=new Set();
const {pickup,deposit}=trace;
trace.pickup=(a,t)=>{
  if(a.job==='forager'){
    assert(grove.verified(a.src));
    assert(!cut.has(a.cargoId));
    cut.add(a.cargoId);
  }
  pickup(a,t);
};
trace.deposit=(a,t)=>{
  if(a.job==='forager'){
    assert(crossed.has(a.cargoId)&&!stored.has(a.cargoId));
    stored.add(a.cargoId);
  }
  deposit(a,t);
};

const deliveries=new Map(),original=new Map(),crops=new Map(stands.map(r=>[r,[r]]));
for(let t=1;t<=9000;t++){
  w.tick();
  const booked=new Uint16Array(rooms.length);
  let leaves=0;
  for(const a of ants){
    if(a.cargo==='leaf')leaves++;
    if(a.job==='forager'&&a.src&&!a.cargo)booked[a.src.id]++;
    if(a.lastGate===t){
      assert.equal(a.gateCargo,a.cargoId);
      assert(cut.has(a.cargoId)&&!crossed.has(a.cargoId));
      crossed.add(a.cargoId);
    }
  }
  let made=0,left=0;
  for(const r of stands){
    const batch=r.flush||r,history=crops.get(r);
    if(r.flush?.grewAt===t){
      assert.equal(history.at(-1).exhaustedAt+1800,t);
      assert.equal(r.flush.number,history.length+1);
      history.push(r.flush);
      assert.equal(r.flushes.at(-1),r.flush);
      assert.equal(r.flushes.length,history.length-1);
      assert(r.known&&!grove.verified(r));
    }
    if(batch.storedAt===t)deliveries.set(batch.firstLeaf,[batch.firstAnt,batch.gateAt,t,batch.firstStore]);
    if(!grove.verified(r)){
      assert.equal(r.stock,r.capacity);
      assert.equal(r.reserved,0);
      assert.equal(batch.bookedAt,undefined);
    }
    if(batch.surveyedAt===t){
      assert(!grove.verified(r));
      assert.equal(grove.scout.room,r.id);
    }
    if(batch.reportedAt===t){
      assert(batch.departedAt<batch.surveyedAt&&batch.surveyedAt<t);
      assert.equal(ants[batch.scout-1].room,0);
      const report=grove.reports.at(-1);
      assert.equal(report.room,r.id);
      assert.equal(report.flush,batch.number);
      assert.equal(report.stock,r.capacity);
    }
    if(r.flush&&batch.bookedAt)assert(batch.bookedAt>=batch.reportedAt);
    if(r.firstLeaf&&!original.has(r))original.set(r,r.firstLeaf);
    if(original.has(r))assert.equal(r.firstLeaf,original.get(r));
    assert(r.stock>=r.reserved&&r.stock<=r.capacity);
    assert.equal(r.reserved,booked[r.id]);
    assert.equal(r.produced,r.capacity*history.length);
    assert(r.crossed<=r.produced-r.stock);
    assert.equal(r.crossed===r.produced,batch.exhaustedAt!=null);
    made+=r.produced;left+=r.stock;
  }
  assert.equal(made,12+grove.regrown);
  assert.equal(made-left,stats.harvested);
  assert.equal(cut.size,stats.harvested);
  assert.equal(crossed.size,grove.crossed);
  assert.equal(stored.size,stats.delivered);
  const shelf=rooms.reduce((n,r)=>n+r.leaves.length,0);
  assert.equal(stats.initialLeaves+cut.size,shelf+leaves+stats.processed);
}
for(const [r,history] of crops){
  assert.equal(history.length,3);
  assert.equal(r.flushes[0],history[1]);
  assert.equal(r.flushes[1],history[2]);
  assert.equal(r.nextFlushAt,null);
  assert.equal(r.crossed,9);
  for(const b of history){
    assert(b.bookedAt<b.cutAt&&b.cutAt<b.gateAt&&b.gateAt<b.storedAt);
    assert(b.strippedAt<b.exhaustedAt);
    assert(stored.has(b.firstLeaf));
    assert.deepEqual(deliveries.get(b.firstLeaf),[b.firstAnt,b.gateAt,b.storedAt,b.firstStore]);
  }
}
assert.deepEqual([grove.flushes,grove.regrown,grove.reports.length],[8,24,11]);
assert.deepEqual([stats.harvested,stats.delivered,stats.processed,stats.meals],[36,36,84,1044]);
assert(!grove.send()&&!grove.scout);
assert.equal(trace.id,stands[3].firstLeaf);
assert.equal(trace.events.filter(e=>e.kind==='harvest').length,1);
assert(trace.events.some(e=>e.kind==='meal'));
console.log('Seasons · four stands, three finite crops, 36 deliveries, original cutting trace preserved.');

// The full seeded tour costs minutes on some browsers. Keep it available
// for release checks alongside the small, fully exhausted CI comparison.
if(process.argv.includes('--long')){
  const {deepMemory,deepResume}=new Function(
    ['layout','world','trace','memory'].map(load).join('\n')+
    '\nreturn {deepMemory,deepResume}')();
  const session=deepMemory({mode:'rangeSeason'}),full=session.world;
  const p=full.rooms[217],go=t=>{while(full.time<t)full.tick()};
  go(2157);
  assert.equal(p.nextFlushAt,null);
  assert.equal(p.flush.grewAt,2157);
  assert(!p.reserved&&!full.grove.verified(p));
  go(7361);
  assert.equal(full.grove.scout.id,1614);
  assert(!p.reserved&&!full.grove.verified(p));
  go(7389);
  assert(full.grove.verified(p));
  const second=p.flushes[0];
  assert.deepEqual([second.departedAt,second.surveyedAt,second.reportedAt],[7280,7361,7389]);
  go(7507);
  assert.equal(full.ants[1328].cargoId,46741);
  assert.equal(second.gateAt,7507);
  const view={ant:1329,room:-1,branch:'piper',inside:true,following:true,wide:false};
  const raw=session.save(view),restored=deepResume(raw);
  assert.equal(restored.save(view),raw);
  go(7726);
  while(restored.world.time<7726)restored.world.tick();
  assert.equal(restored.save(view),session.save(view));
  assert.deepEqual([second.firstAnt,second.firstLeaf,second.cutAt,second.storedAt,second.firstStore],
    [1329,46741,7482,7726,198]);
  go(10800);
  assert.equal(p.flushes.length,2);
  assert.equal(p.flushes[0],second);
  assert.equal(session.trace.id,2281);
  const {harvested,delivered,processed,meals}=full.stats;
  assert.deepEqual([harvested,full.grove.crossed,delivered,processed,meals],[22222,22044,21674,19553,19509]);
  console.log('Full season verified through 3 hours and resumed second harvest');
}

// Project Piper's actual offset stalk on both sides of the aspect break.
{
  const {deepCamera,deepStand,deepFlushGrowth}=new Function(['grove','lens'].map(load).join('\n')+
    '\nreturn {deepCamera,deepStand,deepFlushGrowth}')();
  const {yaw}=deepStand(stands,stands[0]);
  for(const aspect of [390/844,1152/768]){
    const {focus,crown}=deepCamera(rooms).frame(stands[0],aspect,1);
    assert.equal(crown,stands[0]);
    assert.equal(focus[0],crown.x+56*Math.cos(yaw));
    assert.equal(focus[2],crown.y+56*Math.sin(yaw));
    for(let k=0;k<24;k++){
      const t=crown.flush.grewAt;
      const bud=deepFlushGrowth(crown,k,t),leaf=deepFlushGrowth(crown,k,t+30);
      assert(leaf.width>bud.width&&leaf.length>bud.length&&leaf.fold===0);
      assert.equal(deepFlushGrowth(crown,k,t+120),null);
    }
  }
}
