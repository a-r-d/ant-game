import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function create(enabled=false,legacy=false){
  const w=deepWorld(2027,legacy?{narrows:true}:{minims:true});
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  if(enabled)w.setMinims(true);
  return w;
}

function audit(w){
  const {minims:m,renewal:shift,stats:s,queen:q}=w;
  let meals=0,partial=0,brood=0,committed=0,small=0,open=0;
  for(const r of w.rooms){
    if(r.type==='garden'){meals+=r.stock;assert(r.stock>=r.reserved)}
    if(r.type!=='nursery')continue;
    if(r.open)open++;
    meals+=r.stock;brood+=r.brood;
    assert.equal(r.brood,r.eggs.length);
    assert(r.brood+r.eggIncoming<=16&&r.stock+r.incoming<=16);
    for(const e of r.eggs){
      assert(!e.minim||(!e.replaces&&e.meals>0));
      if(e.minim)committed++;
      partial+=e.meals;
    }
  }
  for(const a of w.ants){
    if(a.cargo==='food')meals++;
    if(!a.minim)continue;
    small++;assert.equal(a.role,2);assert(!a.replaces);
    assert(['resting','nurse','tender','diner','retired'].includes(a.job));
    if(a.cargo)assert.equal(a.cargo,'food');
    if(a.minimTrip){
      assert.equal(a.job,'nurse');
      assert.equal(a.src.id,a.minimTrip.source);
      assert.equal(a.dst.id,a.minimTrip.room);
    }
    assert.equal(a.shiftEnd,a.bornAt+shift.shift);
  }
  assert.equal(small,m.born);assert.equal(small+committed,m.committed);
  assert.equal(shift.active,w.ants.length-shift.retired);
  assert(s.born<=48*open+shift.retired);
  assert.equal(q.initial+q.delivered,brood+s.born);
  assert.equal(s.meals,partial+8*s.born-2*small);
  assert.equal(s.initialFood+s.processed+w.mature.extra,meals+s.meals+s.adultMeals);
}
function run(enabled){
  const w=create(enabled),m=w.minims;
  assert(!w.setMinims(enabled)&&!w.setMinims(1));
  for(let i=1;i<=520;i++){
    w.tick();
    if(i%20===0)audit(w);
    if(!enabled)continue;
    const a=w.ants[6000];
    if(i===21)assert(a.minim&&m.first===m.commit&&a.eggId===-3);
    if(i===70)assert(a.cargo==='food'&&a.cargoId===993&&a.minimTrip===m.departure);
    if(i===120)assert(a.lastDrop===120&&a.lastRoom===11&&a.lastCargo===993);
    if(i===212)assert(!m.departure.mealAt&&w.rooms[11].eggs[0].id===1111);
    if(i===213)assert.equal(m.departure.egg,1111);
  }
  if(enabled){
    const e=m.first,t=m.departure,d=m.arrival;
    assert.deepEqual([e.firstFedAt,e.meals,e.bornAt,e.worker,e.room],[1,6,21,6001,11]);
    assert.deepEqual([t.ant,t.from,t.source,t.room,t.bookedAt,t.pickupAt,t.deliveredAt,t.mealAt],
      [6001,11,9,11,25,70,120,213]);
    assert.deepEqual([d.ant,d.cargoId,d.room,d.deliveredAt],[6020,817,201,77]);
    assert.equal(m.delivered,68);
  }else{
    assert.equal(w.ants[6000].bornAt,29);
    assert.equal(m.committed,0);assert.equal(m.first,null);assert.equal(m.departure,null);
  }
  console.log({enabled,small:m.born,specialistDeliveries:m.delivered,born:w.stats.born,
    meals:w.stats.meals,fed:w.stats.fed,delivered:w.stats.delivered,active:w.renewal.active});
}
// First bite locks each individual, including when orders are reversed.
for(const enabled of [true,false]){
  const w=create(enabled);w.tick();
  const e=w.rooms[11].eggs[0];
  assert.equal(e.minim,enabled);assert.equal(e.meals,1);
  assert(w.setMinims(!enabled));
  while(w.time<30)w.tick();
  assert.equal(e.meals,enabled?6:8);
  assert.equal(!!w.ants[e.worker-1].minim,enabled);audit(w);
}
const old=create(false,true),quiet=create();
assert(!old.minims&&!old.setMinims);
while(old.time<40){old.tick();quiet.tick()}
assert.deepEqual(old.stats,quiet.stats);
assert.deepEqual(old.ants.map(a=>[a.job,a.x,a.y,a.cargoId]),quiet.ants.map(a=>[a.job,a.x,a.y,a.cargoId]));
run(true);run(false);
