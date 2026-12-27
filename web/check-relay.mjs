// Run node web/check-relay.mjs. Compare two dispatch policies on one layout.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();

// Isolate the eligibility rule without advancing a synthetic inventory.
// At Piper (48), eight free pieces exceed 15% and seven fall below it.
{
  const w=deepWorld(2027,{wild:true});
  const [p,i]=w.rooms.filter(r=>r.type==='patch');
  p.reserved=40;
  assert(!w.grove.canSearch());
  p.reserved=41;
  assert(w.grove.canSearch());
  p.reserved=48;
  assert(w.grove.canSearch());
  // Fully promised Piper no longer contributes to Inga's denominator.
  i.known=true;i.reserved=i.capacity-30;
  assert(!w.grove.canSearch());
  i.reserved=i.capacity-27;
  assert(w.grove.canSearch());
}

const trace=deepTrace(0),early=deepWorld(2027,{wild:true,trace}),late=deepWorld(2027,{wild:true});
const stands=early.rooms.filter(r=>r.type==='patch');
assert(early.giant&&early.grove.range&&early.wild&&early.grove.wild&&early.proactive);
assert(!early.relay('off')&&!early.relay(true)&&late.relay(false)&&!late.relay(false));
assert.equal(deepWorld(2027,{giant:true}).relay,undefined);

function audit(w){
  const {rooms,grove,stats,ants,time}=w;
  const claims=new Uint16Array(rooms.length);
  let moving=0,leaves=0,cut=0,crossed=0;
  for(const a of ants){
    if(a.moving)moving++;
    if(a.cargo==='leaf')leaves++;
    if(a.job==='forager'&&a.src){
      assert(a.src.known);
      if(!a.cargo)claims[a.src.id]++;
    }
  }
  for(const r of rooms){
    if(r.type==='store')leaves+=r.stock;
    if(r.type!=='patch')continue;
    cut+=r.capacity-r.stock;crossed+=r.crossed;
    assert.equal(r.reserved,claims[r.id]);
    assert(r.stock>=r.reserved&&r.stock<=r.capacity);
    if(!r.known)assert(!r.reserved&&r.stock===r.capacity&&!r.bookedAt);
    if(r.reportedAt===time){
      assert(!grove.scout&&!grove.canSearch()&&!grove.send());
      assert.equal(ants[r.scout-1].room,0);
      assert.deepEqual(grove.reports.at(-1),{t:time,room:r.id,ant:r.scout,stock:r.capacity});
    }
    if(r.bookedAt&&r.reportedAt)assert(r.bookedAt>=r.reportedAt);
    assert.equal(r.exhaustedAt!=null,r.crossed===r.capacity);
  }
  assert.equal(cut,stats.harvested);
  assert.equal(crossed,grove.crossed);
  assert.equal(stats.initialLeaves+cut,leaves+stats.processed);
  return moving;
}
let earlyMoves=0,lateMoves=0;
for(let t=1;t<=1800;t++){
  early.tick();late.tick();
  earlyMoves+=audit(early);
  lateMoves+=audit(late);
  if(t===3){
    assert.equal(early.grove.scout.src,stands[1]);
    assert(stands[0].stock>0&&!stands[0].exhaustedAt);
    assert(!late.grove.scout);
  }
  if(t===900)assert.equal(early.ants.filter(a=>a.moving).length,2443);
}
assert.deepEqual(early.grove.reports.map(r=>[r.room,r.t]),[[218,146],[219,389],[220,573],[221,909]]);
assert.equal(trace.id,stands[3].firstLeaf);
assert.deepEqual(trace.events.map(e=>[e.kind,e.t,e.room]),[
  ['harvest',621,220],['store',811,2],['collect',944,2],['process',1019,9],
  ['cleaner',1085,9],['nurse',1088,9],['feed',1153,11],['dump',1153,6],
  ['meal',1157,11],['compost',1158,6],
]);
assert(earlyMoves>lateMoves*2);
assert(early.stats.delivered>late.stats.delivered&&early.stats.meals>late.stats.meals);
console.log('Relay vs late',earlyMoves,lateMoves,early.stats.delivered,late.stats.delivered,early.stats.meals,late.stats.meals);

// Smaller finite stands let both searches reach the same branch in a
// short test. Shift only the storm to coincide with the outbound scout.
// She must pass through known Guava to investigate unknown Avocado.
function flood(seed){
  const trace=deepTrace(0),w=deepWorld(seed,{wild:true,rain:true,trace});
  const {grove,rooms}=w,ford=grove.ford,guava=rooms[220],avocado=rooms[225];
  grove.auto=false;
  for(const r of rooms)if(r.type==='patch')r.capacity=r.stock=2;
  Object.assign(ford,{start:9000,crest:9100,drain:9300,end:9400});
  let attempts=0,first,held=0;
  while(w.time<6000&&!avocado.known){
    if(grove.canSearch()){
      assert(grove.send()&&!grove.send());
      // Toggling the policy cannot erase a pending manual order.
      if(!grove.reports.length)assert(w.relay(false)&&grove.pending);
    }
    w.tick();
    const s=grove.scout;
    if(s&&s.src.departedAt===w.time){
      if(!grove.reports.length)assert(w.relay(true)&&s===grove.scout);
      if(s.src===avocado){
        assert(guava.known&&!avocado.known);
        assert(s.route.includes(220)&&s.route.includes(225));
        if(++attempts===1){
          first=s.id;
          Object.assign(ford,{start:w.time,crest:w.time+2,drain:w.time+1400,end:w.time+1500});
        }else assert(w.time>=ford.end);
      }
    }
    if(ford.blockedAt===w.time){
      assert.equal(s.id,first);
      assert.equal(ford.room,avocado.id);
      assert.equal(s.edge,guava.id);
      assert.equal(s.distance,ford.stop);
      assert(!avocado.known&&!avocado.surveyedAt);
      assert(w.relay(false)&&w.relay(true)&&grove.scout===s);
    }
    if(ford.reportedAt===w.time){
      assert.deepEqual(grove.reports.at(-1),{t:w.time,room:avocado.id,ant:first,blocked:true});
      assert(!avocado.known&&!avocado.scout&&!avocado.departedAt&&!avocado.reportedAt);
      assert(guava.known&&guava.reportedAt<ford.reportedAt);
    }
    if(ford.reportedAt&&w.time<ford.end){
      assert(!avocado.reserved&&!avocado.known&&!avocado.scout);
      if(!s&&!grove.canSearch())held++;
    }
    if(grove.reports.at(-1)?.t===w.time)assert(!s&&!grove.canSearch());
  }
  assert.equal(attempts,2);
  assert(held>0&&avocado.known&&avocado.reportedAt>ford.end);
  assert.equal(grove.reports.filter(r=>r.blocked).length,1);
  assert.equal(trace.id,guava.firstLeaf);
  console.log('Avocado',seed,first,ford.blockedAt,ford.reportedAt,avocado.reportedAt);
}
for(const seed of [0,2027])flood(seed);
