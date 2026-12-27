import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld}=new Function(src+'\nreturn {deepWorld}')();

const create=()=>{
  const w=deepWorld(2027,{city:true});
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);
  assert(w.setHighway(true));
  return w;
};
const weather=w=>{
  const {start,crest,drain,end}=w.grove.ford;
  return [start,crest,drain,end];
};
const w=create(),q=w.crossing,e=w.east,b=w.timber;
assert(w.city&&w.ants.length===6000);
assert.deepEqual(weather(w),[910,1010,1540,1640]);
assert.throws(()=>deepWorld(1,{city:true}),RangeError);
for(const options of [{timber:true},{east:true},{timber:true,east:true}]){
  const old=deepWorld(2027,options);
  assert(!old.city);
  assert.deepEqual(weather(old),[1220,1320,1850,1950]);
}
assert(w.setTimber(true)&&w.setEast(true));
assert(!w.setProject(true)&&!w.setLink(true));
const alt=create();
assert(alt.setTimber(true)&&alt.setEast(true)&&alt.setEast(false)&&alt.setLink(true));
assert(!alt.setEast(true)&&!alt.setProject(true));
assert(alt.timber.enabled&&alt.link.enabled&&!alt.east.enabled);
function audit(s){
  const {rooms,ants,timber,grove,stats,east,crossing,cistern}=s;
  let twigs=0,crew=0,claims=0,leaves=0,water=0,carrying=0,underground=0,booked=0,after=0;
  const incoming=new Uint16Array(rooms.length),serials=new Set();
  for(const a of ants){
    if(a.cargo==='leaf'){
      assert(!serials.has(a.cargoId));serials.add(a.cargoId);leaves++;
    }
    if(a.twig)crew++;
    if(a.cargo==='twig')twigs++;
    if(a.cargo==='water')water++;
    if(a.job==='forager'&&a.src){
      incoming[a.dst.id]++;
      if(!a.cargo&&a.src.id===220)claims++;
      if(a.cargo){
        carrying++;
        if(a.gateCargo===a.cargoId)underground++;
      }
    }
    if(a.eastTrip){
      assert(east.openedAt&&a.eastTrip.pickupAt>=east.openedAt);
      assert.equal(a.eastTrip.cargoId,a.cargoId);booked++;
      if(a.eastTrip.gateAt)after++;
    }
  }
  for(const r of rooms){
    if(r.type==='store'){
      assert.equal(incoming[r.id],r.incoming);
      assert(r.stock+r.incoming<=72);
      assert.equal(r.stock,r.leaves.length);
      for(const id of r.leaves){assert(!serials.has(id));serials.add(id)}
      leaves+=r.stock;
    }
    if(r.type==='garden')water+=r.water.length;
  }
  assert.equal(timber.crew,crew);
  assert.equal(timber.picked,twigs+timber.laid);
  assert.equal(rooms[220].reserved,claims);
  assert.equal(stats.initialLeaves+stats.harvested,leaves+stats.processed);
  assert.equal(stats.harvested,stats.delivered+carrying);
  assert.equal(grove.crossed,stats.delivered+underground);
  assert.equal(east.planned,east.delivered+booked);
  assert.equal(east.crossed,east.delivered+after);
  assert.equal(crossing.stopped,crossing.inbound.length+crossing.outbound.length+crossing.released);
  assert.equal(cistern.collected,cistern.stock+cistern.evaporated+cistern.picked);
  assert.equal(cistern.picked,water+cistern.used);
}
function advance(s,t){
  while(s.time<t){
    s.tick();
    if(s.time%100===0||s.time===t)audit(s);
  }
}
advance(w,959);
assert.equal(w.rooms[220].stock,111);assert.equal(w.rooms[220].reserved,111);
assert(!w.grove.ford.closed&&!b.crew);
advance(w,1100);
assert.deepEqual([q.inbound.length,q.outbound.length,b.laid,w.rooms[229].work],[98,66,8,49]);
advance(w,1222);
assert.equal(b.openedAt,1222);assert.equal(q.released,0);
assert.equal(w.rooms[221].reportedAt,1221);
assert.deepEqual([b.first.ant,b.first.cargoId,b.first.laidAt,b.final.ant,b.final.cargoId],[1109,4461,1043,1691,5800]);
advance(w,1300);
assert.equal(w.ants.filter(a=>a.moving).length,5953);
advance(w,1313);
assert.equal(e.openedAt,1313);assert.equal(q.inbound.length,7);
assert(w.setLink(true)&&w.setLink(false));
advance(w,1600);
assert.equal(q.released,164);
assert.deepEqual([q.first.ant,q.first.cargoId,q.first.releasedAt,q.first.deliveredAt],[603,4135,1223,1428]);
assert.deepEqual([q.firstOut.ant,q.firstOut.deliveredAt],[2173,1600]);
assert.deepEqual([e.first.ant,e.first.cargoId,e.first.gateAt,e.first.deliveredAt],[5390,8295,1444,1534]);
console.log('City',q.peak,'held, east gate',e.delivered,'delivered, total',w.stats.delivered);
if(process.argv.includes('--long')){
  const closed=create();
  assert(closed.setEast(true));
  advance(w,1800);advance(closed,1800);advance(alt,1800);
  assert.equal(closed.crossing.first.cargoId,q.first.cargoId);
  assert.equal(closed.crossing.first.deliveredAt-q.first.deliveredAt,368);
  assert.deepEqual([w.stats.delivered,closed.stats.delivered],[2695,2568]);
  assert(!alt.east.excavated&&alt.link.excavated&&alt.link.loaded&&alt.timber.openedAt);
  console.log('Control',closed.stats.delivered,'east + deck',w.stats.delivered,
    'crosscut + deck',alt.stats.delivered,'crosscut loads',alt.link.loaded);
}
