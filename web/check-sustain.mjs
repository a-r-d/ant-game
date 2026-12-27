import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace}=new Function(src+'\nreturn {deepWorld,deepTrace}')();
const long=process.argv.includes('--long');

// A booked meal still physically occupies the shelf until it is eaten.
function audit(w){
  const s=w.stats,bookings=new Int32Array(w.rooms.length);
  let tired=0,walks=0,eaten=0,food=0,carried=0;
  for(const a of w.ants){
    assert(a.effort>=0&&a.effort<=w.sustain.effort);
    assert.equal(a.tired,a.effort===w.sustain.effort);
    tired+=+a.tired;eaten+=a.adultMeals;
    if(a.job==='diner'){
      assert(a.tired&&a.src===a.dst&&a.dst.type==='garden'&&a.route&&!a.cargo);
      bookings[a.dst.id]++;walks++;
    }
    if(a.job==='nurse'&&a.src&&!a.cargo)bookings[a.src.id]++;
    if(a.cargo==='food')carried++;
  }
  for(const r of w.rooms){
    if(r.type==='garden'){
      assert.equal(r.reserved,bookings[r.id]);
      assert(r.reserved>=0&&r.reserved<=r.stock);
    }
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
  }
  assert.equal(s.tired,tired);assert.equal(s.dining,walks);assert.equal(s.adultMeals,eaten);
  assert.equal(s.initialFood+s.processed,food+carried+s.meals+eaten);
}

// A four-portion garden with only one idle worker. No nurse can compete
// for the test shelf. With the reserve on, she continues ordinary work.
function fixture(){
  const w=deepWorld(2027,{sustain:true});
  const garden=w.rooms.find(r=>r.open&&r.type==='garden');
  const a=w.ants.find(b=>b.role===0&&b.room===garden.parent);
  for(const r of w.rooms)if(r.type==='garden'){
    w.stats.initialFood-=r.stock;r.stock=0;
  }
  garden.stock=4;w.stats.initialFood+=4;
  for(const b of w.ants)b.wait=500;
  a.wait=0;a.effort=w.sustain.effort;a.tired=true;w.stats.tired=1;
  return {w,a,garden};
}
{
  const {w,a,garden}=fixture();
  assert.equal(w.setReserveBrood('yes'),false);
  assert.equal(w.setReserveBrood(true),true);
  assert.equal(w.setReserveBrood(true),false);
  w.tick();audit(w);
  assert.equal(garden.reserved,0);assert.equal(a.job,'forager');
  assert(a.route&&a.tired);
}
{
  const {w,a,garden}=fixture();
  w.tick();audit(w);
  assert.equal(garden.reserved,1);assert.equal(a.job,'diner');
  assert(w.setReserveBrood(true));
  for(let i=0;i<500&&!a.lastMealAt;i++)w.tick();
  audit(w);
  assert.equal(a.room,garden.id);assert.equal(garden.stock,3);
  assert.equal(a.effort,0);assert.equal(a.adultMeals,1);
}
const control=deepWorld(2027,{queen:true});
assert(!('sustain' in control)&&!('adultMeals' in control.stats)&&!('effort' in control.ants[0]));

function run(reserve){
  const trace=deepTrace(0,121),w=deepWorld(2027,{sustain:true,trace});
  assert(w.queen&&w.season&&!w.reserveBrood);
  if(reserve)assert(w.setReserveBrood(true));
  const end=long?1200:680;
  while(w.time<end){
    w.tick();
    if(w.time%40===0)audit(w);
    if(w.time===107){
      assert.deepEqual(w.sustain.first,{ant:1097,room:165,bookedAt:43,ateAt:107});
      assert.equal(w.ants[1096].effort,0);
    }
  }
  assert.equal(trace.id,1023);
  if(long)assert.deepEqual([w.stats.born,w.stats.meals,w.stats.tired,w.stats.adultMeals],
    reserve?[149,1288,1262,93]:[132,1132,1031,313]);
  const events=trace.events.map(e=>[e.kind,e.t,e.ant,e.room]);
  assert.deepEqual(events.slice(0,3),[['harvest',68,121,217],['store',160,121,111],['collect',310,806,111]]);
  assert.deepEqual(events.filter(e=>['workerMeal','meal'].includes(e[0])),
    reserve?[['meal',638,0,126]]:[['workerMeal',546,772,119]]);
  assert.equal(events.filter(e=>e[0]==='compost').length,1);
  if(long){
    const first=w.sustain.first;
    assert.equal(first.pickupAt,730);assert.equal(first.deliveredAt,reserve?907:878);
  }
  return w.stats;
}
const crews=run(false),brood=run(true);
assert(crews.adultMeals>brood.adultMeals);
assert(crews.tiredSeconds<brood.tiredSeconds);
if(long)assert(brood.born>crews.born&&brood.meals>crews.meals);
console.log('Adult feeding, brood reserve, FIFO, work and food conservation passed.');
