// Verify the old two-basin checkpoint and a live trail clearance.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepCheck}')();
const old='{"version":1,"mode":"rainCatchment","seed":2027,"manual":false,"time":6,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[6,"split:100"]],"view":{"ant":218,"room":-1,"inside":true,"branch":"catchment","following":true,"wide":false},"state":816358496,"check":1795745648}';
function invalid(raw,change){
  const {check,...body}=JSON.parse(raw);
  change(body);
  assert.throws(()=>deepResume(JSON.stringify({...body,check:deepCheck(body)})));
}
const prior=deepResume(old);
assert(!prior.world.highway);
assert.equal(prior.save(prior.view),old);
invalid(old,d=>d.orders.push([6,'clear']));
invalid(old,d=>d.view.branch='highway');
const s=deepMemory({mode:'rainHighway',seed:2027}),w=s.world;
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setCistern(3000)&&w.setCatchment(50));
const pieces=g=>g.highway.sections.flatMap(section=>section.pieces);
function audit(g){
  const scrap=pieces(g),lost=scrap.filter(p=>!p.pickupAt).length;
  const stock=g.rooms.reduce((n,r)=>n+(r.type==='garden'?r.waste:r.type==='waste'?r.stock:0),0);
  const cargo=g.ants.filter(a=>a.cargo==='waste');
  assert.equal(lost+stock+cargo.length+g.stats.composted,g.stats.initialWaste+g.stats.processed);
  for(const p of scrap)if(p.bookedAt&&!p.deliveredAt){
    const a=g.ants[p.ant-1];
    assert.equal(a.piece,p);
    assert.equal(a.job,'clearer');
    assert.equal(a.dst.id,p.to);
    if(p.pickupAt)assert(a.cargo==='waste'&&a.cargoId===p.cargoId);
  }
}
assert.equal(pieces(w).length,24);
audit(w);
for(const x of [false,0,1,{},null,'true'])assert.equal(w.setHighway(x),false);
assert(w.setHighway(true)&&w.setHighway(false)&&w.setHighway(true));
assert.equal(w.setHighway(true),false);
const view={...prior.view,branch:'highway'};
const first=s.save(view);
assert.deepEqual(JSON.parse(first).orders.slice(-3),[[0,'clear'],[0,'halt'],[0,'clear']]);
for(const branch of ['passage','catchment','cistern'])
  assert.equal(JSON.parse(s.save({...view,branch})).view.branch,branch);
for(const act of ['clear ',['halt'],'stop',true,null,'clear'])invalid(first,d=>d.orders.push([0,act]));
invalid(first,d=>d.orders.pop());
while(w.time<90&&!pieces(w).some(p=>p.pickupAt))w.tick();
const p=pieces(w).find(p=>p.pickupAt);
assert(p&&!p.deliveredAt);
view.ant=p.ant;
const a=w.ants[p.ant-1];
assert(w.setHighway(false));
const raw=s.save(view),copy=deepResume(raw),v=copy.world,b=v.ants[p.ant-1];
assert.equal(copy.save(copy.view),raw);
audit(w);audit(v);
assert.deepEqual(w.highway,v.highway);
function pose(a){
  return [a.x,a.y,a.edge,a.dir,a.distance,a.face,a.stride,a.room,a.route,a.local,a.piece?.id,a.cargoId,a.cargo];
}
assert.deepEqual(pose(a),pose(b));
const bookings=pieces(w).filter(x=>x.bookedAt).length;
console.log('Catchment bytes unchanged. Restored paused clearance',p.ant,p.cargoId,w.time);
while(!p.deliveredAt&&w.time<250){
  w.tick();v.tick();
  assert.deepEqual(pose(a),pose(b));
}
assert(p.deliveredAt);
assert.equal(pieces(w).filter(x=>x.bookedAt).length,bookings);
assert.equal(copy.save(copy.view),s.save(view));
audit(w);audit(v);
console.log('Trail waste delivered after halt',p.to,p.deliveredAt);
