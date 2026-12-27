// Compare the original settlement with the same orders over two storms.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld}=new Function(src+'\nreturn {deepWorld}')();
function create(options){
  const w=deepWorld(2027,options);
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  return w;
}
const w=create({monsoon:true}),m=w.monsoon,c=w.cistern,f=w.grove.ford;
assert(w.city&&w.timber&&w.east);
const old=create({city:true});
assert(!old.monsoon);
for(let i=0;i<20;i++){old.tick();w.tick()}
assert.deepEqual(w.stats,old.stats);
assert.deepEqual(w.cistern,old.cistern);
assert.deepEqual(w.grove.ford,old.grove.ford);
assert.deepEqual(w.ants.map(a=>[a.job,a.route,a.x,a.y]),old.ants.map(a=>[a.job,a.route,a.x,a.y]));
assert.deepEqual([m.start,m.crest,m.drain,m.end],[3600,3700,4230,4330]);
const end=process.argv.includes('--long')?7200:4330;
let rain=0,wet=0,firstRain,stock,oldDrop;
function audit(){
  assert.equal(c.collected+c.overflow,rain);
  assert.equal(m.collected+m.overflow,wet);
  assert.equal(c.collected,c.stock+c.picked+c.evaporated);
  let booked=0,picked=0,stored=0,beds=0,held=0,oldStock=0,total=0,produced=0;
  for(const a of w.ants){
    if(a.drop){
      assert.equal(a.job,'collector');
      if(a.drop.storm===2){
        assert(a.drop.bookedAt>m.start);
        if(a.cargo)picked++;else booked++;
      }else if(!a.cargo)oldStock++;
    }
    if(a.cargo==='leaf')held++;
  }
  for(const r of w.rooms){
    if(r.water){
      assert(r.water.length+r.waterIncoming<=c.storage);
      for(const d of r.water)if(d.storm===2)stored++;
      for(const b of r.beds)if(b.waterStorm===2)beds++;
    }
    if(r.type==='store')held+=r.stock;
    if(r.type==='patch'){
      assert(r.stock>=r.reserved&&r.reserved>=0);
      assert.equal(r.produced,r.capacity*(r.flushes.length+1));
      assert(r.produced<=3*r.capacity);
      total+=r.stock;produced+=r.produced;
    }
  }
  for(const r of w.catchment.basins){
    assert(r.stock>=r.reserved&&r.stock<=r.capacity);
    assert.equal(r.stock+r.picked+r.evaporated,r.collected);
  }
  assert.equal(produced,total+w.stats.harvested);
  assert.equal(held+w.stats.processed,w.stats.initialLeaves+w.stats.harvested);
  assert.equal(m.booked,booked+m.picked);
  assert.equal(m.picked,picked+m.delivered);
  assert.equal(m.delivered,stored+m.used);
  assert.equal(m.used,beds+m.expired+m.fruited);
  if(m.prior){
    assert.equal(c.stock-oldStock+m.evaporated+m.picked,m.collected);
    assert.equal(m.prior.collected+m.collected,c.collected);
    assert.equal(m.prior.overflow+m.overflow,c.overflow);
    assert.equal(m.prior.collected+m.prior.overflow,firstRain);
  }
  assert.equal(w.renewal.active,6000+w.stats.born-w.renewal.retired);
}
function log(){
  const s=w.stats,r=w.renewal;
  console.log(w.time,'delivered',s.delivered,'processed',s.processed,'meals',s.meals,
    'adult',s.adultMeals,'born',s.born,'retired',r.retired,'active',r.active,
    'tired',s.tired,'replaced',r.replaced,'moving',w.ants.filter(a=>a.moving).length,
    'extra',w.mature.extra,'flushes',w.grove.flushes,'water',c.collected,c.picked,c.delivered,c.used,c.fruited,
    'second',m.collected,m.picked,m.delivered,m.used,m.fruited,m.expired);
}
while(w.time<end){
  w.tick();
  const t=w.time;
  rain+=Math.floor(f.level*12);
  if(t>=m.start)wet+=Math.floor(f.level*12);
  if(t===1640){
    firstRain=rain;
    assert.equal(w.timber.openedAt,1222);
    assert.equal(w.east.openedAt,1313);
    assert.equal(w.crossing.stopped,164);
    assert(w.setCatchment(100)&&w.setCatchment(50));
  }
  if(t===3599){
    stock=c.stock;
    oldDrop=w.rooms.flatMap(r=>r.water||[])[0];
    assert(!m.prior&&!f.closed);
  }
  if(t===3600){
    assert.equal(f.start,m.start);
    assert.equal(c.stock,stock);
    assert(m.prior&&oldDrop&&!oldDrop.storm);
    assert.equal(m.prior.start,910);
    assert.equal(m.prior.end,1640);
  }
  if(t===3650)assert(f.closed&&w.timber.openedAt===1222);
  if(t===4281)assert(!f.closed);
  if(t===4330){
    assert(!w.setCatchment(100));
    assert.equal(wet,firstRain);
    assert.equal(w.crossing.stopped,164);
    assert(m.first&&m.arrival&&m.delivered>0);
  }
  if(t%60===0||t===end)audit();
  if(t%600===0||t===4330||t===end)log();
  if(t===m.first?.deliveredAt||t===m.harvest?.round?.readyAt||t===m.harvest?.round?.mealAt)
    console.log('proof',m.first,m.harvest);
}
if(end===7200){
  const d=m.first,p=d.round;
  assert.deepEqual([d.ant,d.cargoId,d.pickupAt,d.room,d.deliveredAt,d.usedAt,d.leaf],
    [93,28550,3803,177,4149,5215,18218]);
  assert.deepEqual([p.ant,p.tendedAt,p.readyAt,p.worker,p.mealAt],[13,5227,5380,4849,5723]);
  assert.deepEqual([m.collected,m.overflow,m.delivered,m.used,m.fruited],[4561,2903,2865,739,554]);
}
console.log('Two storms',rain,'second',JSON.stringify(m));
