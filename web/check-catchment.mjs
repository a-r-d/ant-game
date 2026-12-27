import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(source+'\nreturn deepWorld')();
function create(share,crew=3000){
  const w=deepWorld(2027,{catchment:true});
  w.setDistrict(2);w.setBalance(4);w.setShuttle(96);w.setTending(2);
  if(crew)assert(w.setCistern(crew));
  if(share)assert(w.setCatchment(share));
  return w;
}
const keys=['capacity','stock','reserved','crew','collected','overflow','evaporated','picked','delivered','used','fruited','expired'];
function audit(w,input){
  const pools=w.catchment.basins,c=w.cistern;
  for(const key of keys)assert.equal(pools[0][key]+pools[1][key],c[key],key);
  assert.equal(c.overflow+c.collected,input);
  const ids=new Set();
  for(const b of pools){
    let reserved=0,loaded=0,stored=0,pending=0,last=0;
    for(const id of b.queue){
      const a=w.ants[id-1];
      assert.equal(a.src.id,b.source);assert.equal(a.room,b.source);
      assert(!a.cargo&&a.drop.queuedAt>=last);last=a.drop.queuedAt;
      assert(!ids.has(id));ids.add(id);
    }
    for(const a of w.ants)if(a.drop?.source===b.source){
      assert.equal(a.src.id,b.source);assert.equal(a.job,'collector');
      if(a.cargo){
        loaded++;assert.equal(a.cargo,'water');assert.equal(a.cargoId,a.drop.cargoId);
      }else{
        reserved++;
        if(a.drop.queuedAt)assert(ids.has(a.id));
      }
    }
    for(const r of w.rooms)if(r.beds){
      stored+=r.water.filter(d=>d.source===b.source).length;
      pending+=r.beds.filter(d=>d.waterSource===b.source).length;
    }
    assert(b.stock>=b.reserved&&b.stock<=b.capacity);
    assert.equal(b.reserved,reserved);assert.equal(b.crew,reserved+loaded);
    assert.equal(b.collected,b.stock+b.evaporated+b.picked);
    assert.equal(b.picked,loaded+b.delivered);assert.equal(b.delivered,stored+b.used);
    assert.equal(b.used,b.fruited+pending+b.expired);
  }
}
// A short storm starts before discovery. The order can be staged, but
// neither an outbound nor a returning scout may authorize a diversion.
const v=create(100,0),[old,far]=v.catchment.basins;
Object.assign(v.grove.ford,{start:1,crest:10,drain:220,end:255});
let surveyed=false,rain=0;
while(!v.catchment.openedAt&&v.time<220){
  v.tick();rain+=Math.floor(v.grove.ford.level*12);
  surveyed||=!!v.rooms[far.source].surveyedAt;
  assert.equal(far.stock,0);assert.equal(far.overflow,0);
}
assert(surveyed&&v.catchment.openedAt);
assert.equal(v.grove.reports[0].t,v.catchment.openedAt);
const held=old.stock;
v.tick();rain+=12;
assert.equal(old.stock,held);assert.equal(far.stock,12);
assert(v.setCatchment(0));assert(v.setCistern(600));v.tick();rain+=12;
assert.equal(far.stock,12);assert(v.setCistern(0));
const promises=v.cistern.reserved;
assert(promises>0);
while(v.time<400){
  v.tick();rain+=Math.floor(v.grove.ford.level*12);
  assert.equal(v.cistern.reserved+v.cistern.picked,promises);
}
assert(!v.setCatchment(50));audit(v,rain);
function storm(share){
  const w=create(share),s=w.catchment,[piper,inga]=s.basins;
  for(const bad of [-1,'50',true,25,share])assert(!w.setCatchment(bad));
  let peak=0,input=0;
  for(let t=1;t<=2100;t++){
    const before=s.basins.map(b=>[b.picked,b.queue.slice(0,10)]);
    w.tick();
    input+=Math.floor(12*w.grove.ford.level);
    if(t%30===0)audit(w,input);
    if(share===50&&t===1632){
      assert.deepEqual([piper.queue.length,inga.queue.length,piper.queue.at(-1)],[83,88,5709]);
    }
    if(share===50&&t===1636){
      assert.equal(inga.queue.length,92);assert.equal(inga.queue.at(-1),4933);
      console.log('Inga peak at',t,'Piper',piper.queue.length,'Inga',inga.queue.length);
    }
    if(t%10===0)peak=Math.max(peak,w.ants.reduce((sum,a)=>sum+Number(!a.retiredAt&&a.moving),0));
    for(const [i,b] of s.basins.entries()){
      const [count,ids]=before[i],served=b.picked-count;
      assert(0<=served&&served<=5);
      for(const id of ids.slice(0,served)){
        const a=w.ants[id-1];
        assert.equal(a.drop.pickupAt,t);assert.equal(a.drop.source,b.source);
        assert.equal(a.cargo,'water');
      }
      assert.deepEqual(b.queue.slice(0,ids.length-served),ids.slice(served));
    }
  }
  assert.equal(input,7464);
  assert.equal(s.openedAt,199);
  if(share===50){
    assert.equal(piper.collected+piper.overflow,3732);
    assert.equal(inga.collected+inga.overflow,3732);
    assert(peak>=5000&&piper.delivered>0&&inga.delivered>0);
    assert.notEqual(piper.first.ant,inga.first.ant);
    const d=inga.first;
    assert.deepEqual([d.ant,d.bookedAt,d.queuedAt,d.pickupAt,d.deliveredAt,d.usedAt,d.round.mealAt],
      [10,1230,1370,1377,1653,1661,1928]);
    assert.deepEqual([inga.line.ant,inga.line.ahead,inga.line.queuedAt,inga.line.pickupAt,inga.line.deliveredAt],
      [3907,30,1483,1492,1743]);
    assert.deepEqual([peak,w.cistern.delivered,w.cistern.overflow],[5974,3130,1579]);
  }else assert(!inga.picked&&!inga.collected&&!inga.crew);
  console.log(share+'% to Inga',peak,'moving,',w.cistern.delivered,'delivered,',w.cistern.overflow,'overflow');
  return w;
}
const split=storm(50);
if(process.argv.includes('--control')){
  const single=storm(0);
  assert(split.cistern.overflow<single.cistern.overflow);
  assert(split.cistern.delivered>single.cistern.delivered);
}
