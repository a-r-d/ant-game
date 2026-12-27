// Compare two real routes on the same seed. Read the same simulation sources
// as the browser, with no renderer, manual stock mutation or scripted reports.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace,deepPatchYield}=new Function(source+
  '\nreturn {deepWorld,deepTrace,deepPatchYield}')();

for(let seed=0;seed<4096;seed++){
  const a=deepPatchYield(seed,{name:'Inga'}),b=deepPatchYield(seed,{name:'Cacao'});
  assert(a>=0&&b>=0&&(a||b));
}

function play(seed,choice,until){
  const trace=deepTrace(0),w=deepWorld(seed,{fork:true,trace});
  const {rooms,ants,stats,grove:f}=w;
  const near=rooms[97],first=rooms[choice],other=rooms[choice===98?99:98];
  assert.equal(f.choice,98);
  assert.equal(f.source,null);
  assert(!f.choose(97)&&!f.choose('99')&&!f.choose(98));
  assert(f.choose(99)&&f.choose(98));
  for(let t=1;t<=until;t++){
    if(t===210&&choice===99)assert(f.choose(99));
    w.tick();
    if(f.first===null){
      assert(!f.scout&&!f.reports.length);
    }else{
      assert.equal(f.first,choice);
      assert(near.exhaustedAt<=first.departedAt);
      assert(!f.choose(other.id));
    }
    for(const r of [first,other]){
      if(!r.surveyedAt){
        assert.equal(r.stock,null);
        assert.equal(r.capacity,null);
      }
      if(!r.reportedAt||!r.capacity){
        assert.equal(r.reserved,0);
        assert.equal(r.crossed,0);
        assert.equal(r.bookedAt,undefined);
        assert.equal(r.cutAt,undefined);
        assert.equal(r.known,!!r.reportedAt);
      }
      if(r.surveyedAt===t){
        const a=f.scout;
        assert.equal(a.id,r.scout);
        assert.equal(a.room,r.id);
        assert.equal(a.survey,r.capacity);
        assert.equal(a.cargo,null);
        assert(!r.known&&!r.exhaustedAt);
      }
      if(r.reportedAt===t){
        assert(r.surveyedAt<t);
        assert.equal(ants[r.scout-1].room,0);
        assert.deepEqual(f.reports.at(-1),{t,ant:r.scout,room:r.id,stock:r.capacity});
        if(!r.stock){
          assert.equal(r.exhaustedAt,t);
          assert.equal(r.strippedAt,undefined);
          assert(!f.scout);
        }
      }
    }
    if(!first.reportedAt)assert(!other.departedAt);
    if(other.departedAt){
      assert(first.exhaustedAt<=other.departedAt);
      assert(first.reportedAt<other.departedAt);
    }
    const source=[first,other].find(p=>p.known&&p.capacity);
    assert.equal(f.source,source?.id??null);
    assert.equal(trace.id,source?.firstLeaf??0);
    if(source?.cutAt===t){
      const a=ants[source.firstAnt-1];
      assert.equal(a.room,source.id);
      assert.equal(a.cargoId,trace.id);
      assert(source.reportedAt<t);
    }
    if(source?.gateAt===t){
      const a=ants[source.firstAnt-1];
      assert.equal(a.lastGate,t);
      assert.equal(a.gateCargo,trace.id);
    }
    if(t%50===0){
      const shelf=rooms.reduce((n,r)=>n+r.leaves.length,0);
      const carried=ants.filter(a=>a.cargo==='leaf').length;
      const cut=[near,first,other].reduce((n,r)=>n+(r.capacity===null?0:r.capacity-r.stock),0);
      assert.equal(stats.harvested,cut);
      assert.equal(stats.initialLeaves+cut,shelf+carried+stats.processed);
    }
  }
  return {f,first,other,stats,events:trace.events};
}

const detour=play(2027,98,2100),direct=play(2027,99,2100);
assert.deepEqual(detour.f.reports.map(r=>[r.room,r.t,r.stock]),[[98,411,0],[99,735,179]]);
assert.deepEqual(direct.f.reports.map(r=>[r.room,r.t,r.stock]),[[99,448,179],[98,949,0]]);
for(const run of [detour,direct]){
  assert.equal(run.f.source,99);
  assert.equal(run.stats.delivered,203);
  assert.equal(run.stats.processed,223);
  assert.equal(run.f.crossed,203);
  const leaves=run.events.filter(e=>e.branch==='leaf');
  assert.deepEqual(leaves.map(e=>e.kind),['harvest','store','collect','process']);
  assert.equal(leaves[0].room,99);
  assert.equal(new Set(leaves.map(e=>e.cargoId)).size,1);
  assert.equal(leaves[0].ant,leaves[1].ant);
  assert.equal(leaves[1].room,leaves[2].room);
  assert(run.events.some(e=>e.kind==='compost'));
}
const meal=run=>run.events.find(e=>e.kind==='meal').t;
assert.deepEqual([meal(detour),meal(direct)],[1497,910]);
const short=play(2028,98,1000),long=play(2028,99,1000);
assert.equal(short.f.source,98);
assert.equal(long.f.source,99);
assert.equal(short.first.capacity,5);
assert.equal(long.first.capacity,128);
assert(short.first.cutAt<long.first.cutAt);
const reverse=play(2026,99,800);
assert.equal(reverse.first.capacity,0);
assert.equal(reverse.f.source,98);
console.log('Fork · empty scout returns, alternate search, strict stock and first cutting verified.');
