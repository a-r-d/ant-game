// Check the old single cistern and new rain allocation in separate worlds.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
// Before the catchment change, including a crew order while paused at 12 s.
const old='{"version":1,"mode":"rainCistern","seed":2027,"manual":false,"time":12,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[12,"water:600"]],"view":{"ant":218,"room":-1,"inside":true,"branch":"cistern","following":true,"wide":false},"state":178370914,"check":2793635805}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
const legacy=deepResume(old);
assert(!legacy.world.catchment);
assert.equal(legacy.save(legacy.view),old);
invalid(old,d=>d.orders.push([12,'split:50']));
invalid(old,d=>d.view.branch='catchment');
const s=deepMemory({mode:'rainCatchment'}),w=s.world;
const view={...legacy.view,branch:'catchment'};
assert(w.cistern&&w.catchment&&w.link);
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
for(const v of [null,false,true,'50',51,49.999,-1,200])assert.equal(w.setCatchment(v),false);
const orders=['crew:96','relief:4','district:2','tend:2','water:3000'].map(x=>[0,x]);
function split(n){
  assert(w.setCatchment(n));
  assert.equal(w.setCatchment(n),false);
  orders.push([w.time,'split:'+n]);
}
assert.equal(w.catchment.share,0);
split(50);split(100);
for(let i=0;i<6;i++)w.tick();
assert(w.setCistern(600));orders.push([6,'water:600']);
split(0);split(50);
const raw=s.save(view);
assert.deepEqual(JSON.parse(raw).orders,orders);
for(const branch of ['passage','cistern'])assert.equal(JSON.parse(s.save({...view,branch})).view.branch,branch);
for(const bad of ['split:050','split:25','split:0.0','split:100 ','split:','split:+50',['split:0'],null,'split:50']){
  invalid(raw,d=>d.orders.push([6,bad]));
}
invalid(raw,d=>d.orders.at(-1)[1]='split:100');
// A queue amendment cannot be hidden by the aggregate tank balance.
const line=w.catchment.basins[0].queue;
line.push(218);
assert.notEqual(JSON.parse(s.save(view)).state,JSON.parse(raw).state);
line.pop();
const resumed=deepResume(raw);
assert.equal(resumed.save(resumed.view),raw);
assert.deepEqual(resumed.world.catchment,w.catchment);
for(const a of [w,resumed.world]){
  assert(a.setCatchment(100));
  for(let i=0;i<6;i++)a.tick();
}
assert.equal(resumed.save(resumed.view),s.save(view));
console.log('Cistern checkpoint unchanged, catchment orders validated and replayed');
