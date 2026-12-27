// Pins are observer state, independent of orders and the simulation ledger.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepResumeAsync,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepResumeAsync,deepCheck}')();
const nest='{"version":1,"mode":"nest","seed":2027,"manual":false,"time":0,"orders":[],"view":{"ant":3,"room":-1,"inside":true,"branch":"food","following":false,"wide":false},"state":3365544301,"check":1936320843}';
const city='{"version":1,"mode":"rainCity","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"east","following":true,"wide":false},"state":1235557457,"check":1666586013}';
const s=deepResume(nest);
assert.deepEqual(s.pins,[]);
assert.equal(s.save(s.view),nest);
const invalid=[0,-1,1.1,'1',null,true,false,{},[2],s.world.ants.length+1,Number.MAX_SAFE_INTEGER];
for(const id of [...invalid,NaN,Infinity,undefined])assert.equal(s.togglePin(id),false);
const ids=[12,3,7,11,8,2,4,s.world.ants.length];
for(const id of ids)assert.equal(s.togglePin(id),true);
const snapshot=s.pins;
assert.deepEqual(snapshot,ids);
assert.throws(()=>snapshot.push(41));
assert.equal(s.togglePin(99),false);
assert(s.togglePin(3)&&s.togglePin(99));
assert.deepEqual(snapshot,ids);
assert.deepEqual(s.pins,[12,7,11,8,2,4,ids.at(-1),99]);
assert.equal(s.world.time,0);
assert.equal(s.orderCount,0);
const pinned=s.save(s.view);
assert.equal(JSON.parse(pinned).state,JSON.parse(nest).state);
const copy=deepResume(pinned);
assert.equal(copy.save(copy.view),pinned);
for(const id of copy.pins)assert(copy.togglePin(id));
assert.equal(copy.save(copy.view),nest);
assert.equal(s.pins.length,8);
function reseal(extra){
  const {check,...body}=JSON.parse(nest);
  Object.assign(body,extra);
  return JSON.stringify({...body,check:deepCheck(body)});
}
for(const pins of [null,{},true,1,'1',[],[4,4],ids.concat(9),...invalid.map(id=>[1,id])])
  assert.throws(()=>deepResume(reseal({pins})));
assert.throws(()=>deepResume(reseal({pins:[1],other:1})));
const corrupt=JSON.parse(pinned);corrupt.pins.reverse();
assert.throws(()=>deepResume(JSON.stringify(corrupt)));
assert.throws(()=>deepResume('null'));
const project=deepResume(city);
assert.equal(project.save(project.view),city);
assert(project.togglePin(6000)&&project.togglePin(661));
assert.equal(project.orderCount,9);
const active=project.save(project.view);
const {check,pins,...body}=JSON.parse(active);
assert.deepEqual(pins,[6000,661]);
assert.equal(JSON.stringify({...body,check:deepCheck(body)}),city);
const rebuilt=await deepResumeAsync(active,async()=>{});
assert.equal(rebuilt.save(rebuilt.view),active);
assert.deepEqual(rebuilt.pins,pins);
assert.equal(rebuilt.orderCount,project.orderCount);
assert(project.togglePin(661)&&project.togglePin(6000));
for(const session of [project,rebuilt])session.world.tick();
for(const id of rebuilt.pins)assert(rebuilt.togglePin(id));
assert.equal(rebuilt.save(rebuilt.view),project.save(project.view));
// Follow a real founder through retirement. The replacement is a different ID.
const renewal=deepMemory({mode:'rangeRenewal'});
assert(renewal.togglePin(2400));
while(renewal.world.time<47)renewal.world.tick();
assert.equal(renewal.world.ants[2399].retiredAt,47);
assert.deepEqual(renewal.pins,[2400]);
const retired=deepResume(renewal.save());
assert.equal(retired.world.ants[2399].retiredAt,47);
assert.deepEqual(retired.pins,[2400]);
assert(retired.togglePin(2400)&&retired.togglePin(2400));
if(process.argv.includes('--succession')){
  while(renewal.world.time<439)renewal.world.tick();
  const next=renewal.world.ants[2399].replacement;
  assert(next>2400);
  assert.deepEqual(renewal.pins,[2400]);
  assert(renewal.togglePin(next));
  const r=deepResume(renewal.save());
  assert.equal(r.world.ants[next-1].replaces,2400);
  assert.deepEqual(r.pins,[2400,next]);
}
console.log('Legacy saves, worker stars, validation, session isolation and retirement passed');
