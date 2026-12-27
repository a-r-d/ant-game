// Two existing expeditions retain their exact ledgers. Use --long for the first city flood.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const east='{"version":1,"mode":"rainEast","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"east","following":true,"wide":false},"state":3206582768,"check":3984570282}';
const timber='{"version":1,"mode":"rainTimber","seed":1,"manual":false,"time":8,"orders":[[0,"build"],[8,"pause"]],"view":{"ant":685,"room":-1,"inside":true,"branch":"timber","following":true,"wide":false},"state":218431618,"check":3748088190}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
for(const raw of [east,timber]){
  const original=deepResume(raw);
  assert.equal(original.save(original.view),raw);
  assert(!original.world.city);
  assert.equal(original.world.grove.ford.start,1220);
  invalid(raw,d=>d.orders.push([8,raw===east?'build':'east']));
  invalid(raw,d=>d.view.branch=raw===east?'timber':'east');
}
const mode='rainCity';
assert.throws(()=>deepMemory({mode,seed:1}));
function start(){
  const s=deepMemory({mode,seed:2027}),w=s.world;
  assert(w.city&&w.east&&w.timber&&w.highway&&w.catchment&&w.link);
  assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
  assert(w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true));
  assert.equal(s.orderCount,9);
  return s;
}
const s=start(),w=s.world;
assert.equal(JSON.parse(s.save()).view.branch,'east');
const view={ant:661,inside:true,branch:'timber',following:true};
const gate={ant:0,room:229,branch:'east'};
for(const id of [228,229,230])assert.throws(()=>s.save({...gate,room:id}));
assert(!w.setProject(true)&&!w.setLink(true)&&!w.setTimber(true));
assert.equal(s.orderCount,9);
assert(w.setEast(false)&&w.setLink(true));
assert(!w.setEast(true)&&!w.setProject(true));
assert(w.setLink(false)&&w.setProject(true));
assert(!w.setEast(true)&&!w.setLink(true));
assert(w.setProject(false)&&w.setEast(true));
assert(w.setTimber(false)&&w.setHighway(false)&&w.setCistern(600)&&w.setCatchment(100));
const route=w.expedition.choices()[0].parent;
assert(w.expedition.mark(route)&&w.setReserveBrood(true)&&w.care(true)&&w.laying(false)&&w.relay(false));
for(let i=0;i<8;i++)w.tick();
assert(w.setTimber(true)&&w.setHighway(true)&&w.laying(true));
const raw=s.save(view),data=JSON.parse(raw);
assert.equal(s.orderCount,data.orders.length);
assert.deepEqual(data.orders.slice(9,15).map(o=>o[1]),['west','connect','suspend','project','disband','east']);
invalid(raw,d=>d.orders.splice(9,1));
invalid(raw,d=>d.orders.push([8,'build']));
invalid(raw,d=>d.seed=1);
invalid(raw,d=>d.view=gate);
invalid(raw,d=>d.time=10801);
const copy=deepResume(raw);
assert.equal(copy.save(copy.view),raw);
assert.equal(copy.orderCount,s.orderCount);
for(const g of [w,copy.world]){
  assert(g.setEast(false)&&g.setLink(true));
  for(let i=0;i<9;i++)g.tick();
}
assert.equal(copy.save(copy.view),s.save(view));
while(s.orderCount<512)assert(w.setTimber(!w.timber.enabled));
const limit=s.save(view),full=deepResume(limit);
assert.equal(full.save(full.view),limit);
assert(w.setTimber(!w.timber.enabled));
assert.throws(()=>s.save(view));
console.log('Two legacy saves, mixed city orders and 512 order boundary passed',limit.length);
if(process.argv.includes('--long')){
  const session=start(),g=session.world;
  while(g.time<1000)g.tick();
  const c=g.crossing,b=g.timber,r=g.rooms[229];
  assert(g.grove.ford.closed&&c.first?.cargoId&&c.inbound.length&&c.outbound.length);
  assert(b.crew>0&&g.east.commissioned&&r.work>0&&!r.open);
  assert.equal(JSON.parse(session.save(gate)).view.room,229);
  assert.throws(()=>session.save({...gate,inside:true}));
  const checkpoint=session.save({...view,ant:c.first.ant,branch:'inbound'});
  const resumed=deepResume(checkpoint),v=resumed.world;
  assert.equal(resumed.save(resumed.view),checkpoint);
  assert.deepEqual(v.crossing,c);
  assert.deepEqual(v.timber,b);
  assert.deepEqual(v.east,g.east);
  console.log('Restored both projects',g.time,b.crew,r.work,c.inbound.length,c.outbound.length);
  for(const colony of [g,v]){
    assert(colony.setTimber(false)&&colony.setEast(false));
    for(let i=0;i<30;i++)colony.tick();
    assert(colony.setTimber(true));
  }
  assert.equal(resumed.save(resumed.view),session.save(resumed.view));
}
