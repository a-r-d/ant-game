// Run with --long to replay a live timber load and a pre-bridge ford checkpoint.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const east='{"version":1,"mode":"rainEast","seed":2027,"manual":false,"time":8,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"east","following":true,"wide":false},"state":3206582768,"check":3984570282}';
const ford='{"version":1,"mode":"rainCrossing","seed":1,"manual":false,"time":1350,"orders":[],"view":{"ant":685,"room":-1,"inside":true,"branch":"inbound","following":true,"wide":false},"state":734662867,"check":2136536545}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
for(const raw of [east,ford]){
  invalid(raw,d=>d.orders.push([d.time,'build']));
  invalid(raw,d=>d.view.branch='timber');
}
const previous=deepResume(east);
assert.equal(previous.save(previous.view),east);
assert(!previous.world.timber);
const mode='rainTimber',seed=1,view={...previous.view,branch:'timber'};
assert.throws(()=>deepMemory({mode,seed:2027}));
const s=deepMemory({mode,seed}),w=s.world,t=w.timber;
assert(t&&w.crossing&&!w.expedition&&!w.highway&&!w.east);
assert.equal(t,w.grove.ford.timber);
assert.equal(t.need,12);
for(const x of [false,'true',null,0,1])assert.equal(w.setTimber(x),false);
assert(w.setTimber(true)&&w.setTimber(false)&&w.setTimber(true));
assert.equal(w.setTimber(true),false);
const first=s.save(view);
assert.deepEqual(JSON.parse(first).orders,[[0,'build'],[0,'pause'],[0,'build']]);
for(const branch of ['inbound','outbound'])assert.equal(JSON.parse(s.save({...view,branch})).view.branch,branch);
for(const bad of ['build','build ',['pause'],true,null,'east','split:50','clear','west','path:217'])
  invalid(first,d=>d.orders.push([0,bad]));
invalid(first,d=>d.seed=2027);
invalid(first,d=>d.orders.pop());
invalid(first,d=>d.view.branch='east');
w.tick();
const raw=s.save(view),copy=deepResume(raw);
assert.equal(copy.save(copy.view),raw);
assert.equal(t.crew,0);
assert.equal(t.laid,0);
console.log('East checkpoint exact, timber orders and seed checked');
function audit(g){
  const {timber:b,crossing:c}=g;
  const active=b.pieces.filter(p=>p.bookedAt&&!p.laidAt);
  assert.equal(active.length,b.crew);
  assert(b.crew<=8);
  assert.equal(b.picked,b.pieces.filter(p=>p.pickupAt).length);
  assert.equal(b.laid,b.pieces.filter(p=>p.laidAt).length);
  assert.equal(b.laid===b.need,!!b.openedAt);
  assert.equal(c.stopped-c.released,c.inbound.length+c.outbound.length);
  if(g.grove.ford.closed&&!b.openedAt)assert.equal(c.released,0);
  for(const p of b.pieces)if(p.laidAt===g.time){
    const a=g.ants[p.ant-1];
    assert.equal(a.job,'backtrack');
    assert.equal(a.cargo,null);
    assert.equal(a.lastCargo,p.cargoId);
    assert.equal(a.dir,-1);
    assert(Math.abs(a.distance-g.grove.ford.stop-7*p.slot)<1e-6);
  }
  for(const p of active){
    const a=g.ants[p.ant-1];
    assert.equal(a.twig,p);
    assert.equal(a.job,'builder');
    if(p.pickupAt)assert(a.cargo==='twig'&&a.cargoId===p.cargoId);
  }
}
if(process.argv.includes('--long')){
  const old=deepResume(ford),control=old.world;
  assert.equal(old.save(old.view),ford);
  assert(!control.timber);
  assert.equal(control.ants[684].cargoId,4712);
  assert.equal(control.crossing.inbound.length,47);
  assert.equal(control.crossing.outbound.length,43);
  console.log('Ford t1350 checkpoint exact, held #4712');
  while(w.time<1269)w.tick();
  assert.equal(t.crew,0);
  while(!t.first&&w.time<1850){w.tick();audit(w)}
  assert(t.first?.pickupAt&&w.grove.ford.closed);
  const ant=t.first.ant,focus={...view,ant};
  const loaded=s.save(focus),resumed=deepResume(loaded),v=resumed.world;
  assert.equal(resumed.save(resumed.view),loaded);
  const a=w.ants[ant-1],b=v.ants[ant-1];
  const pose=x=>[x.job,x.x,x.y,x.edge,x.distance,x.dir,x.route,x.local,x.twig?.id,x.cargoId,x.cargo];
  assert.deepEqual(pose(a),pose(b));
  assert(a.cargo==='twig'&&a.cargoId===t.first.cargoId);
  console.log('Carrying timber',ant,a.cargoId,w.time);
  while(!t.openedAt&&w.time<1900){
    w.tick();v.tick();audit(w);audit(v);
    assert.deepEqual(pose(a),pose(b));
  }
  console.log('Bridge work',t.pieces.map(p=>[p.id,p.bookedAt,p.pickupAt,p.laidAt]));
  assert(t.openedAt&&w.grove.ford.closed);
  assert.equal(t.final.laidAt,t.openedAt);
  assert.equal(new Set(t.pieces.map(p=>p.cargoId)).size,t.need);
  assert.equal(new Set(t.pieces.map(p=>p.slot)).size,t.need);
  assert(t.pieces.every(p=>p.bookedAt<=p.arrivedAt&&p.arrivedAt<=p.pickupAt&&p.pickupAt<p.laidAt));
  assert.equal(s.save(focus),resumed.save(focus));
  assert.equal(w.setTimber(true),false);
  assert.equal(w.setTimber(false),false);
  while(control.time<2230)control.tick();
  while(w.time<2230)w.tick();
  for(const key of ['first','firstOut']){
    const paid=w.crossing[key],held=control.crossing[key];
    assert.equal(paid.ant,held.ant);
    assert(paid.releasedAt>=t.openedAt&&paid.releasedAt<held.releasedAt);
    assert(paid.deliveredAt<held.deliveredAt);
    console.log(key,{opened:t.openedAt,ant:paid.ant,leaf:paid.cargoId,delivered:paid.deliveredAt,old:held.deliveredAt});
  }
  assert.equal(w.crossing.first.cargoId,4712);
}
