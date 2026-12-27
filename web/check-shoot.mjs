import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function create(shoots=true){
  const w=deepWorld(2027,shoots?{shoots:true}:{monsoon:true});
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  return w;
}
// Tiny booking fixtures isolate shortages and reservations. Put a single
// stored drop on a shelf, make at most two hands free and let a real vault
// compost its last scrap before either trip may start.
function fixture({wet=true,organic=true,workers=2,journal=false}={}){
  const w=create(),p=w.rooms[217];
  const water=w.rooms[78],waste=w.rooms[110];
  w.laying(false);w.grove.auto=false;w.setShoots(1);
  for(const a of w.ants)a.wait=200;
  for(const r of w.rooms)if(r.type==='waste')r.stock=0;
  p.stock=0;p.exhaustedAt=1;p.nextFlushAt=1801;
  if(organic)waste.stock=1;
  if(wet){
    const d={cargoId:999999,source:217,room:water.id,deliveredAt:0};
    water.water.push(d);
    if(journal)w.cistern.first=d;
  }
  for(let i=0;i<workers;i++)w.ants[i].wait=0;
  w.time=1;w.tick();
  return w;
}
for(const shortage of [{wet:false},{organic:false},{workers:1},{journal:true}]){
  const w=fixture(shortage);
  assert.equal(w.shoots.booked,0);
  assert.equal(w.rooms[217].nextFlushAt,1801);
  assert.equal(w.rooms[78].seedWater,0);
  assert.equal(w.rooms[110].compostReserved,0);
}
{
  const w=fixture(),s=w.shoots;
  assert.equal(s.booked,1);assert.equal(w.stats.composted,1);
  assert.equal(w.rooms[78].seedWater,1);
  assert.equal(w.rooms[110].compostReserved,1);
  assert(w.setShoots(0));
  while(!s.paid&&w.time<1100)w.tick();
  assert.equal(s.paid,1);
  assert.equal(s.first.water.cargoId,999999);
  assert.equal(s.saved,120);assert.equal(s.booked,1);
}
const w=create(),p=w.rooms[217],s=w.shoots;
assert(!create(false).shoots);
assert.equal(s.target,0);
for(const n of [-1,5,1.5,'1',true,0])assert(!w.setShoots(n));
for(const n of [1,2,3,4])assert(w.setShoots(n)&&!w.setShoots(n));
function audit(){
  let water=0,compost=0,carried=0,stored=0;
  const c=w.cistern;
  for(const r of w.rooms){
    if(r.water){
      assert.equal(r.seedWater,r.water.filter(d=>d.cluster).length);
      assert(r.water.length+r.waterIncoming<=c.storage);
      water+=r.water.length;
    }
    if(r.type==='waste'){
      assert(r.compost>=r.compostReserved&&r.compostReserved>=0);
      compost+=r.compost;
    }
    if(r.type==='store')stored+=r.stock;
  }
  const loads=new Set();
  for(const a of w.ants){
    if(a.cargo==='leaf')carried++;
    if(!a.planting)continue;
    const d=a.planting;
    assert.equal(d.ant,a.id);assert.equal(a.src.id,d.from);assert.equal(a.dst.id,217);
    assert.equal(a.job,'planter');assert(!a.retiredAt&&!d.deliveredAt);
    if(a.cargo){
      assert.equal(a.cargo,d.cargo);
      assert.equal(a.cargoId,d.cargoId);
      assert(!loads.has(d.cargoId));loads.add(d.cargoId);
    }
  }
  const protectedDrops=[c.first,c.arrival,c.harvest];
  for(const b of w.catchment.basins)protectedDrops.push(b.first,b.arrival,b.harvest,b.line);
  for(const d of protectedDrops)assert(!d?.cluster);
  assert.equal(w.stats.composted,compost+s.compostTaken);
  assert.equal(c.delivered,water+c.used+s.waterTaken);
  assert.equal(w.stats.initialLeaves+w.stats.harvested,carried+stored+w.stats.processed);
  assert.equal(s.paid,s.clusters.filter(k=>k.paidAt).length);
  assert.equal(s.saved,s.clusters.reduce((n,k)=>n+k.saved,0));
  for(const k of s.clusters){
    if(!k.water){assert(!k.compost);continue}
    assert.notEqual(k.water.ant,k.compost.ant);
    assert.equal(k.water.bookedAt,k.compost.bookedAt);
    assert(k.water.drop.deliveredAt<=k.water.bookedAt);
    if(k.water.pickupAt)assert.equal(k.water.cargoId,k.water.drop.cargoId);
    assert.equal(!!k.paidAt,!!(k.water.deliveredAt&&k.compost.deliveredAt));
    if(k.paidAt)assert.equal(k.paidAt,Math.max(k.water.deliveredAt,k.compost.deliveredAt));
  }
}
for(let t=1;t<=1944;t++){
  w.tick();
  if(t%60===0||s.clusters.some(k=>k.paidAt===t))audit();
  for(const k of s.clusters)for(const load of [k.water,k.compost]){
    if(load?.deliveredAt!==t)continue;
    const a=w.ants[load.ant-1];
    assert.equal(a.lastCargo,load.cargoId);assert.equal(a.lastRoom,217);
    assert(Math.hypot(a.x-k.x,a.y-k.y)<1e-6);
    assert.equal(a.job,'backtrack');
  }
  if(t===1217){
    assert.equal(s.clusters[0].compost.deliveredAt,t);
    assert.equal(s.saved,0);assert.equal(p.nextFlushAt,2054);
  }
  if(t===1327)assert.deepEqual([s.paid,s.saved,p.nextFlushAt],[4,480,1574]);
  if(t>=1574&&t<1784){
    assert.equal(p.stock,48);assert.equal(p.reserved,0);assert(!w.grove.verified(p));
  }
}
audit();
const b=p.flushes[0];
assert.equal(s.naturalAt,2054);
assert.deepEqual([b.grewAt,b.scout,b.departedAt,b.surveyedAt,b.reportedAt],[1574,348,1574,1762,1784]);
assert.deepEqual([b.bookedAt,b.firstAnt,b.firstLeaf,b.cutAt,b.gateAt,b.firstStore,b.storedAt],
  [1784,2242,15091,1868,1891,111,1944]);
assert.equal(p.produced,2*p.capacity);assert(!w.setShoots(0));
console.log('Four paired clusters, first reported second-crop delivery',b.storedAt);
if(process.argv.includes('--long')){
  const off=create();
  while(off.time<2054)off.tick();
  assert(!off.shoots.booked&&!off.shoots.paid);
  assert.equal(off.rooms[217].flush.grewAt,s.naturalAt);
  assert.equal(off.rooms[217].produced,p.produced);
  console.log('No work, normal second crop at',s.naturalAt);
}
