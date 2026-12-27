// Preserve old city and second-rain saves. --long follows one pair of planters.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const city='{"version":1,"mode":"rainCity","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"east","following":true,"wide":false},"state":1235557457,"check":1666586013}';
const rain='{"version":1,"mode":"rainMonsoon","seed":2027,"manual":false,"time":8,"orders":[],"view":{"ant":661,"room":-1,"inside":true,"branch":"monsoon","following":true,"wide":false},"state":1801341315,"pins":[661],"check":1508123368}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
for(const old of [city,rain]){
  const copy=deepResume(old);
  assert(!copy.world.shoots);
  assert.equal(copy.save(copy.view),old);
  invalid(old,d=>d.view.branch='shoots');
  invalid(old,d=>d.orders.push([8,'shoots:1']));
}
const mode='rainShoots';
assert.throws(()=>deepMemory({mode,seed:1}));
const s=deepMemory({mode}),w=s.world,p=w.shoots;
assert(w.city&&w.monsoon&&p);
assert.equal(JSON.parse(s.save()).view.branch,'east');
assert.equal(JSON.parse(s.save({branch:'monsoon'})).view.branch,'monsoon');
for(const bad of [0,-1,1.5,5,null,'1',true])assert.equal(w.setShoots(bad),false);
assert.equal(s.orderCount,0);
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
assert(w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true));
assert(w.setShoots(4));
const view={branch:'shoots',ant:661,inside:true,following:true};
const raw=s.save(view),copy=deepResume(raw);
assert.equal(copy.save(copy.view),raw);
assert.equal(copy.world.shoots.target,4);
for(const action of ['shoots:-1','shoots:5','shoots:02','shoots:1.5','shoots:4',null,['shoots:2']])
  invalid(raw,d=>d.orders.push([0,action]));
for(const n of [1,3,0,2])assert(copy.world.setShoots(n));
assert.equal(deepResume(copy.save(view)).world.shoots.target,2);
console.log('Exact pre-planting saves and planting order validation passed');
if(process.argv.includes('--long')){
  const c=p.clusters[0];
  while(w.time<3600&&!c.water?.deliveredAt&&!c.compost?.deliveredAt)w.tick();
  assert(c.water&&c.compost&&!c.paidAt);
  const pending=c.water.deliveredAt?c.compost:c.water;
  assert(s.togglePin(c.water.ant)&&s.togglePin(c.compost.ant));
  const focus={...view,ant:pending.ant};
  const checkpoint=s.save(focus);
  console.log('Partial',w.time,c.id,c.water.ant,c.compost.ant,'pending',pending.cargo);
  const resumed=deepResume(checkpoint),v=resumed.world;
  assert.deepEqual(resumed.pins,[c.water.ant,c.compost.ant]);
  assert.equal(resumed.save(resumed.view),checkpoint);
  assert.deepEqual(v.shoots,p);
  assert.equal(v.ants[pending.ant-1].planting,v.shoots.clusters[0][pending.cargo]);
  assert(w.setShoots(0)&&v.setShoots(0));
  while(!c.paidAt&&w.time<4000){w.tick();v.tick()}
  assert.equal(c.paidAt,Math.max(c.water.deliveredAt,c.compost.deliveredAt));
  assert(c.saved>0&&p.waterTaken>=1&&p.compostTaken>=1);
  assert.deepEqual(v.shoots,p);
  assert.equal(resumed.save(resumed.view),s.save(focus));
  console.log('Paid after resume',c.paidAt,'saved',c.saved,'water',c.water.cargoId,'compost',c.compost.cargoId);
}
