import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function colony(seed,level){
  const w=deepWorld(seed,{mature:true});
  w.setDistrict(2);w.setShuttle(96);w.setBalance(4);
  if(level)assert(w.setTending(level));
  return w;
}
function audit(w){
  const {mature:m,stats:s,rooms,ants}=w;
  let meals=0,active=0,tending=0,maturing=0,leaves=0,scrap=0;
  const open=new Set();
  for(const r of rooms){
    if(r.type==='store')leaves+=r.stock;
    if(r.type==='nursery')meals+=r.stock;
    if(r.type==='waste')scrap+=r.stock;
    if(r.type!=='garden')continue;
    meals+=r.stock;scrap+=r.waste;
    assert(r.reserved<=r.stock&&r.stock+r.incoming<=48);
    assert(r.waste+r.incoming<=32&&r.removal<=r.waste);
    assert(r.beds.length<=32);
    assert.equal(new Set(r.beds.map(b=>b.slot)).size,r.beds.length);
    let outstanding=0;
    for(const b of r.beds){
      active++;
      assert(!open.has(b.leaf));open.add(b.leaf);
      assert.equal(b.room,r.id);assert(b.limit>0&&b.limit<=2);
      assert(b.rounds.length<=b.limit);
      for(const [i,p] of b.rounds.entries()){
        assert(p.bookedAt>(i?b.rounds[i-1].readyAt:b.plantedAt));
        if(p.readyAt){assert(p.readyAt>=p.fruitAt);continue}
        outstanding++;
        if(p.tendedAt){
          assert.equal(p.tendedAt,p.arrivedAt+9);
          assert.equal(p.fruitAt,p.tendedAt+40);
          maturing++;
        }else{
          const a=ants[p.ant-1];
          assert.equal(a.job,'tender');assert.equal(a.bed,b);assert(!a.retiredAt&&!a.cargo);
          if(p.arrivedAt)assert.equal(a.room,r.id);
          tending++;
        }
      }
    }
    assert.equal(r.growing,outstanding);
  }
  for(const a of ants){
    if(a.cargo==='food')meals++;
    if(a.cargo==='waste')scrap++;
    if(a.cargo==='leaf')leaves++;
  }
  assert.equal(s.initialFood+s.processed+m.extra,meals+s.meals+s.adultMeals);
  assert.equal(s.initialWaste+s.processed,scrap+s.composted);
  assert.equal(s.initialLeaves+s.harvested,leaves+s.processed);
  assert.equal(m.started,m.tended+tending);
  assert.equal(m.tended,m.extra+maturing);
  assert(m.planted<=s.processed&&m.fruited<=m.planted&&m.extra<=2*m.fruited);
  assert(m.started<=2*m.planted&&m.expired+active<=m.planted);
  assert.equal(ants.length,m.founders+s.born);
  assert.equal(w.renewal.active+w.renewal.retired,ants.length);
  assert.doesNotThrow(()=>JSON.stringify(m));
}
const legacy=deepWorld(2027,{district:true});
assert(!legacy.mature&&!legacy.setTending);
assert(!legacy.rooms.some(r=>r.beds));
const w=colony(2027,2),m=w.mature;
assert.equal(m.founders,6000);
assert.equal(new Set(w.ants.map(a=>a.shiftEnd)).size,m.founders);
for(const v of [2,3,-1,null,'0',false])assert(!w.setTending(v));
const long=process.argv.includes('--long');
const end=long?10800:process.argv.includes('--tour')?1200:543;
let peak=0;
for(let t=1;t<=end;t++){
  w.tick();
  if(t%10===0)peak=Math.max(peak,w.ants.reduce((n,a)=>n+Number(!a.retiredAt&&a.moving),0));
  if(t%60===0||t===end)audit(w);
  if(t===43){
    assert.deepEqual([m.first.leaf,m.first.room,m.first.plantedAt],[45,200,42]);
    assert.equal(w.ants[508].bed,m.first);
  }
  if(t===103){
    const a=w.ants[508],b=m.first;
    assert(Math.hypot(a.x-b.x,a.y-b.y)<12);
    assert.equal(b.rounds[0].arrivedAt,t);
  }
  if(t===151)assert.equal(m.first.rounds[0].readyAt,undefined);
  if(t===152)assert.equal(m.first.rounds[0].readyAt,152);
  if(t===543){
    assert.equal(m.picked.leaf,1);
    assert.deepEqual(m.picked.rounds.map(p=>[p.ant,p.readyAt,p.nurse,p.cargoId,p.nursery,p.mealAt]),
      [[505,126,71,1800,5,539],[241,235,42,1852,5,543]]);
  }
  if(t===1200)assert.deepEqual(m.first.rounds.map(p=>[p.ant,p.readyAt,p.nurse,p.nursery,p.mealAt]),
    [[509,152,323,74,782],[76,346,681,201,1167]]);
}
// A later order leaves planted beds and booked tenders untouched.
const v=colony(53,1);
while(!v.mature.first&&v.time<300)v.tick();
const bed=v.mature.first;
assert(bed&&bed.limit===1);
assert(v.setTending(0));
const total=v.mature.planted;
while(!bed.rounds[0].readyAt&&v.time<1000)v.tick();
assert(bed.rounds[0].readyAt);
assert.equal(bed.rounds.length,1);assert.equal(v.mature.planted,total);
audit(v);
console.log('Comb, food, scrap and worker balances passed at',w.time,'with',w.renewal.active,'active,',peak,'moving at sampled peak and',m.extra,'extra portions');
