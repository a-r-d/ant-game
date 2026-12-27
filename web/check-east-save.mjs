// East gate orders and checkpoint compatibility. Use --long for a loaded gate crossing.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const old='{"version":1,"mode":"rainHighway","seed":2027,"manual":false,"time":9,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[9,"halt"]],"view":{"ant":661,"room":-1,"inside":true,"branch":"highway","following":true,"wide":false},"state":2515883935,"check":2346065076}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
const prior=deepResume(old);
assert(!prior.world.east);
assert.equal(prior.save(prior.view),old);
invalid(old,d=>d.orders.push([9,'east']));
invalid(old,d=>d.view.branch='east');
const mode='rainEast';
assert.throws(()=>deepMemory({mode,seed:2028}));
const s=deepMemory({mode,seed:2027}),w=s.world;
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000)&&w.setCatchment(50)&&w.setHighway(true));
const view={...prior.view,branch:'east'},gate={...view,ant:0,room:229,inside:false,following:false};
assert(w.rooms[229].east&&w.rooms[230].spur);
for(const x of [false,1,'true',0,null])assert.equal(w.setEast(x),false);
assert(w.setEast(true)&&w.setEast(false)&&w.setEast(true));
assert(!w.setEast(true));
for(const room of [228,229,230])assert.throws(()=>s.save({...gate,room}));
const first=s.save(view);
assert.deepEqual(JSON.parse(first).orders.slice(-3),[[0,'east'],[0,'west'],[0,'east']]);
for(const branch of ['highway','passage','catchment','cistern'])
  assert.equal(JSON.parse(s.save({...view,branch})).view.branch,branch);
for(const a of ['east ',['west'],'East',null,'east',229,230])invalid(first,d=>d.orders.push([0,a]));
invalid(first,d=>d.seed=0);
invalid(first,d=>d.orders.pop());
invalid(first,d=>d.view=gate);
for(let i=0;i<12;i++)w.tick();
const raw=s.save(view),restored=deepResume(raw);
assert.equal(restored.save(restored.view),raw);
assert.deepEqual(restored.world.east,w.east);
for(const g of [w,restored.world]){
  assert(g.setEast(false));
  g.tick();g.tick();
  assert(g.setEast(true));
}
assert.equal(restored.save(restored.view),s.save(view));
console.log('Highway save unchanged, east orders replayed',w.time);
if(process.argv.includes('--long')){
  while(!w.east.commissioned&&w.time<2000)w.tick();
  assert(w.east.commissioned);
  assert(!w.rooms[229].open);
  assert.equal(JSON.parse(s.save(gate)).view.room,229);
  assert.throws(()=>s.save({...gate,inside:true}));
  while(!w.ants.some(a=>a.eastTrip&&a.edge===229)&&w.time<4400)w.tick();
  const a=w.ants.find(a=>a.eastTrip&&a.edge===229);
  assert(a&&a.cargo==='leaf'&&w.east.openedAt);
  const trip=a.eastTrip;
  assert.equal(JSON.parse(s.save({...gate,inside:true})).view.room,229);
  const riding=s.save({...view,ant:a.id}),copy=deepResume(riding),v=copy.world,b=v.ants[a.id-1];
  assert.equal(copy.save(copy.view),riding);
  assert.equal(b.cargoId,trip.cargoId);
  const pose=x=>[x.x,x.y,x.distance,x.dir,x.edge,x.room,x.route,x.cargo,x.cargoId,x.eastTrip];
  assert.deepEqual(pose(a),pose(b));
  while(!trip.deliveredAt&&w.time<5000){
    w.tick();v.tick();
    assert.deepEqual(pose(a),pose(b));
  }
  assert(trip.deliveredAt);
  assert.equal(copy.save(copy.view),s.save(copy.view));
  console.log('East delivery',trip);
}
