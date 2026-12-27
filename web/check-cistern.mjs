import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function create(seed,enabled=true){
  const w=deepWorld(seed,enabled?{cistern:true}:{link:true});
  w.setDistrict(2);w.setBalance(4);w.setShuttle(96);w.setTending(2);
  return w;
}
function audit(w,rain){
  const c=w.cistern,s=w.stats,ids=new Set(),inbound=new Int32Array(w.rooms.length);
  let food=0,crew=0,approach=0,loaded=0,stored=0,pending=0;
  for(const a of w.ants){
    if(a.cargo==='food')food++;
    if(!a.drop)continue;
    const d=a.drop;
    assert.equal(d.ant,a.id);
    assert(!a.retiredAt&&a.job==='collector'&&a.src.id===c.source&&a.dst.id===d.room);
    crew++;inbound[d.room]++;
    if(a.cargo){
      assert.equal(a.cargo,'water');assert.equal(a.cargoId,d.cargoId);
      assert(d.pickupAt>d.bookedAt&&!ids.has(d.cargoId));
      ids.add(d.cargoId);loaded++;
    }else{assert(!d.cargoId);approach++}
  }
  for(const r of w.rooms){
    if(r.type==='nursery')food+=r.stock;
    if(r.type!=='garden')continue;
    food+=r.stock;stored+=r.water.length;
    assert(r.stock+r.incoming<=48);
    assert.equal(r.waterIncoming,inbound[r.id]);
    assert(r.water.length+r.waterIncoming<=c.storage);
    for(const d of r.water){
      assert(d.deliveredAt>d.pickupAt&&!d.usedAt&&d.room===r.id&&!ids.has(d.cargoId));
      ids.add(d.cargoId);
    }
    for(const b of r.beds)if(b.waterId){
      assert(!ids.has(b.waterId)&&b.limit<=3&&b.rounds.length<=b.limit);
      ids.add(b.waterId);pending++;
    }
  }
  assert.equal(c.collected+c.overflow,rain);
  assert(c.stock<=c.capacity&&c.stock>=c.reserved);
  assert.equal(c.collected,c.stock+c.picked+c.evaporated);
  assert.equal(c.crew,crew);assert.equal(c.reserved,approach);
  assert.equal(c.picked,c.delivered+loaded);
  assert.equal(c.delivered,c.used+stored);
  assert.equal(c.used,c.fruited+pending+c.expired);
  assert.equal(s.initialFood+s.processed+w.mature.extra,food+s.meals+s.adultMeals);
}
const w=create(2027),c=w.cistern;
for(const v of [0,1,42,3001,'600',true,null])assert(!w.setCistern(v));
assert(w.setCistern(3000));
let rain=0,peak=0;
const long=process.argv.includes('--long');
for(let t=1;t<=(long?3600:2100);t++){
  w.tick();rain+=Math.floor(12*w.grove.ford.level);
  if(t%60===0)audit(w,rain);
  if(t%10===0){
    const moving=w.ants.reduce((n,a)=>n+Number(!a.retiredAt&&a.moving),0);
    peak=Math.max(peak,moving);
    if(t===1550)assert.equal(moving,5948);
    if(t===1800)assert.equal(moving,5797);
  }
  if(t===1228)assert.equal(c.first,null);
  if(t>=1229&&t<1618){
    const a=w.ants[217];
    assert.equal(a.drop,c.first);assert.equal(a.src.id,217);assert.equal(a.dst.id,3);
    if(t>=1441)assert.equal(a.cargoId,6499);
    else assert(!a.cargo);
  }
  if(t===1807)assert(!c.first.round.readyAt);
  if(t===1948)assert.equal(c.first.round.readyAt,t);
}
assert.equal(peak,5948);
assert.equal(c.arrival,c.harvest);
assert.deepEqual([c.harvest.ant,c.harvest.cargoId,c.harvest.round.worker,c.harvest.round.mealAt],
  [1243,5784,4156,1635]);
assert.deepEqual(c.first,{ant:218,from:99,room:3,bookedAt:1229,pickupAt:1441,cargoId:6499,
  deliveredAt:1618,usedAt:1626,leaf:3318,slot:13,round:{ant:1923,from:17,bookedAt:1627,
    arrivedAt:1758,tendedAt:1767,fruitAt:1807,readyAt:1948,ahead:0,worker:1725,mealAt:2093}});
assert.deepEqual([rain,c.collected,c.overflow],[7464,5993,1471]);
if(long)assert.deepEqual([c.crew,c.stock,c.evaporated,c.delivered],[0,0,1098,4895]);

// Advance the same storm in a short control. With collection off, even
// a flooded cup has no effect on the existing passage jobs or ledger.
const v=create(17),base=create(17,false);
assert(!base.cistern&&!base.setCistern);
for(const x of [v,base])Object.assign(x.grove.ford,{start:1,crest:8,drain:28,end:38});
let input=0;
for(let t=1;t<=14;t++){
  v.tick();base.tick();input+=Math.floor(12*v.grove.ford.level);
  assert.deepEqual(v.stats,base.stats);assert.deepEqual(v.queen,base.queen);
}
assert(v.setCistern(1500)&&v.setCistern(600));
v.tick();input+=Math.floor(12*v.grove.ford.level);
const promised=v.cistern.crew;
assert(promised>0&&promised<=600);
assert(v.setCistern(0));
while((v.cistern.crew||v.cistern.stock||v.time<38)&&v.time<1400){
  v.tick();input+=Math.floor(12*v.grove.ford.level);
  assert.equal(v.cistern.crew+v.cistern.delivered,promised);
}
audit(v,input);
assert.deepEqual([v.cistern.stock,v.cistern.crew,v.cistern.delivered],[0,0,promised]);
console.log('Finite rain, loaded routes, FIFO meals and release passed at',w.time,'with',peak,'moving at sampled peak');
