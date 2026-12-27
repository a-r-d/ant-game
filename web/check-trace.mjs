// Run with node web/check-trace.mjs. Product serials are assigned at pickup.
// The two FIFO ranks are accounting only, never inputs to worker decisions.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['deep-layout','deep-world','deep-trace'].map(name=>
  readFileSync(new URL('./src/'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(source+'\nreturn {deepWorld,deepTrace}')();

const snapshot=w=>({
  time:w.time,stats:w.stats,priority:w.priority,rooms:w.rooms.map(({points,...r})=>r),
  ants:w.ants.map(({src,dst,...a})=>({...a,src:src?.id,dst:dst?.id})),
});
const events=trace=>trace.events.map(e=>[e.kind,e.t,e.ant,e.cargoId,e.room,e.to]);
const trace=deepTrace(2575),live=deepWorld(2027,{trace}),baseline=deepWorld();
const changed=deepTrace(2575),priority=deepWorld(2027,{trace:changed});
const seen=new Set();
for(let t=0;t<=1000;t++){
  if(t){live.tick();baseline.tick();priority.tick()}
  if(t===310)assert(priority.prioritize(68));
  if(t<309)assert.equal(trace.events.length,0);
  if(t%100===0)assert.deepEqual(snapshot(live),snapshot(baseline));
  if(t>=430&&t<490)assert.equal(trace.ahead('leaf'),live.rooms[42].leaves.indexOf(2575));
  else assert.equal(trace.ahead('leaf'),null);
  const queued=(from,to)=>t>=from&&t<to;
  assert.equal(trace.ahead('food')!==null,queued(601,779)||queued(825,829));
  assert.equal(trace.ahead('waste')!==null,queued(601,728)||queued(783,791));
  for(const e of trace.events){
    if(seen.has(e))continue;
    seen.add(e);
    assert.equal(e.t,t);
    assert.equal(e.branch,['harvest','store','collect','process'].includes(e.kind)?'leaf':
      ['nurse','feed','meal'].includes(e.kind)?'food':'waste');
    if(!e.ant)continue;
    const a=live.ants[e.ant-1];
    if(e.room!==e.to){
      assert.equal(a.cargoId,e.cargoId);
      assert.equal(a.cargo,e.branch);
      assert.equal(a.target,e.to);
    }else{
      assert.equal(a.lastDrop,t);
      assert.equal(a.lastRoom,e.room);
      assert.equal(a.lastCargo,e.cargoId);
    }
  }
}
assert.deepEqual(events(trace),[
  ['harvest',309,464,2575,0,42],['store',430,464,2575,42,42],
  ['collect',490,648,2575,42,26],['process',601,648,2575,26,26],
  ['cleaner',728,654,4079,26,29],['nurse',779,14,4229,26,27],
  ['dump',783,654,4079,29,29],['compost',791,0,4079,29,29],
  ['feed',825,14,4229,27,27],['meal',829,0,4229,27,27],
]);
// A decision while the forager is out leaves her booked load unchanged,
// but the next pickup can go to a different chamber with different workers.
assert.deepEqual(events(changed).slice(0,2),events(trace).slice(0,2));
assert.deepEqual(events(changed).slice(2),[
  ['collect',498,567,2575,42,32],['process',573,567,2575,32,32],
  ['cleaner',692,811,3982,32,41],['nurse',739,168,4137,32,84],
  ['dump',798,811,3982,41,41],['compost',807,0,3982,41,41],
  ['feed',957,168,4137,84,84],['meal',960,0,4137,84,84],
]);
const early=deepTrace(1233),first=deepWorld(2027,{trace:early});
assert.deepEqual(events(early),[['harvest',-37,44,1233,0,14]]);
while(first.time<1400)first.tick();
assert.deepEqual(events(early).slice(1),[
  ['store',143,44,1233,14,14],['collect',752,394,1233,14,26],
  ['process',947,394,1233,26,26],['cleaner',1101,252,5326,26,29],
  ['nurse',1117,81,5398,26,5],['dump',1149,252,5326,29,29],
  ['compost',1151,0,5326,29,29],['feed',1335,81,5398,5,5],
  ['meal',1339,0,5398,5,5],
]);
console.log('Deep trace matched both products, pre-roll, unobserved replay and alternate garden.');
