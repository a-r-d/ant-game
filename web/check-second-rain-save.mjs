// Preserve existing city checkpoints. --long reloads a collector carrying second-storm water.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const city='{"version":1,"mode":"rainCity","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"east","following":true,"wide":false},"state":1235557457,"check":1666586013}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
const old=deepResume(city);
assert(!old.world.monsoon);
assert.equal(old.save(old.view),city);
invalid(city,d=>d.view.branch='monsoon');
assert.throws(()=>old.save({branch:'monsoon'}));
const mode='rainMonsoon';
assert.throws(()=>deepMemory({mode,seed:1}));
const s=deepMemory({mode,seed:2027}),w=s.world,m=w.monsoon;
assert(w.city&&w.timber&&w.east&&m);
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000));
assert(w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true));
assert.equal(JSON.parse(s.save()).view.branch,'east');
while(w.time<8)w.tick();
assert.deepEqual(w.stats,old.world.stats);
const view={...old.view,branch:'monsoon'};
const raw=s.save(view),restored=deepResume(raw);
assert.equal(restored.save(restored.view),raw);
assert.deepEqual(restored.world.monsoon,m);
invalid(raw,d=>d.seed=1);
invalid(raw,d=>d.view.branch='storm');
invalid(raw,d=>d.orders.push([8,'split:50']));
invalid(raw,d=>d.mode='rainCity');
assert(!m.prior);
console.log('Original city checkpoint exact, second-rain branch and seed validation passed');
if(process.argv.includes('--long')){
  const f=w.grove.ford;
  while(w.time<2000)w.tick();
  assert(w.time>f.end&&w.time<m.start);
  assert(w.setCatchment(0));
  assert.equal(w.setCatchment(0),false);
  const [near,far]=w.catchment.basins;
  const totals=[near.collected,far.collected];
  console.log('Dry interval split',w.time,w.catchment.share,totals);
  while(w.time<m.start-1)w.tick();
  assert.equal(m.prior,null);
  const prior=f.start;
  w.tick();
  assert.equal(m.prior.start,prior);
  assert.equal(f.start,m.start);
  while(w.time<m.end&&!w.ants.some(a=>a.cargo==='water'&&a.drop?.storm===2))w.tick();
  const a=w.ants.find(a=>a.cargo==='water'&&a.drop?.storm===2);
  assert(a&&a.drop.source===near.source);
  assert.equal(far.collected,totals[1]);
  assert.equal(near.collected-totals[0],m.collected);
  const trip=a.drop,watch={...view,ant:a.id};
  const checkpoint=s.save(watch);
  assert.deepEqual(JSON.parse(checkpoint).orders.at(-1),[2000,'split:0']);
  console.log('Second rain',w.time,'collector',a.id,'drop',trip.cargoId,'garden',trip.room);
  const copy=deepResume(checkpoint),v=copy.world,b=v.ants[a.id-1],other=b.drop;
  assert.equal(copy.save(copy.view),checkpoint);
  assert.deepEqual(v.monsoon,m);
  assert.equal(v.catchment.share,0);
  const pose=x=>[x.id,x.x,x.y,x.edge,x.distance,x.route,x.cargoId,x.drop];
  assert.deepEqual(pose(a),pose(b));
  while(w.time<m.end||!trip.deliveredAt&&w.time<m.end+600){
    w.tick();v.tick();
    if(!trip.deliveredAt)assert.deepEqual(pose(a),pose(b));
  }
  assert(trip.deliveredAt);
  assert.deepEqual(trip,other);
  assert.equal(w.setCatchment(50),false);
  assert.equal(v.setCatchment(50),false);
  assert.equal(far.collected,totals[1]);
  assert.equal(near.collected-totals[0],m.collected);
  assert.deepEqual(v.monsoon,m);
  assert.equal(s.save(watch),copy.save(copy.view));
  console.log('Resumed across second storm',w.time,'delivery',trip.deliveredAt,'collected',m.collected,'used',m.used,'fruit',m.fruited);
}
