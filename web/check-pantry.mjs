// Civil work on a nursery uses real soil carriers. A booking is not
// a cut, a cut is not a deposit and an order does not create food.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','trace','memory'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepEnvelope,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepEnvelope,deepCheck}')();
const mode='rainPantry',view={branch:'pantry',ant:899,inside:true,following:true};
function create(enabled=true,variant=mode){
  const s=deepMemory({mode:variant}),w=s.world;
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);w.setCistern(3000);
  w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);w.setMinims(true);
  if(enabled)assert(w.setPantry(true));
  return s;
}
const advance=(w,t)=>{while(w.time<t)w.tick()};
const old=create(false,'rainMinims'),quiet=create(false);
assert(!old.world.pantry&&!old.world.setPantry);
assert.throws(()=>old.save(view));
assert.throws(()=>deepMemory({mode,seed:3}));
for(const arg of [1,'on',false,null])assert(!quiet.world.setPantry(arg));
advance(old.world,37);advance(quiet.world,37);
assert.deepEqual(old.world.stats,quiet.world.stats);
const motion=w=>w.ants.map(a=>[a.x,a.y,a.job,a.cargoId,a.src?.id,a.dst?.id]);
assert.deepEqual(motion(old.world),motion(quiet.world));
const previous=old.save({branch:'minims'});
assert.equal(deepResume(previous).save({branch:'minims'}),previous);
const {check,...bad}=JSON.parse(previous);
bad.orders.push([37,'pantry']);
assert.throws(()=>deepEnvelope(JSON.stringify({...bad,check:deepCheck(bad)})));
const paused=create(),held=paused.world;
advance(held,38);
assert(held.setPantry(false));
const raw=paused.save(view);
const restored=deepResume(raw);
assert.equal(restored.save(restored.view),raw);
const x=restored.world,p=x.pantry,n=p.crew+p.work;
assert.equal(x.ants[898].cargo,'soil');
advance(x,130);
assert.equal(p.crew+p.work,n);
assert.equal(p.arrival.deliveredAt,80);
assert(x.setPantry(true));
function audit(w){
  const {pantry:p,rooms,ants,stats:s}=w;
  const crew=rooms.map(()=>0),cargo=rooms.map(()=>0),incoming=rooms.map(()=>0);
  let food=0,loads=0,cut=0,work=0,opened=0,spoil=0;
  for(const a of ants){
    if(a.cargo==='food')food++;
    if(a.job==='nurse'&&a.src)incoming[a.dst.id]++;
    if(!a.carving)continue;
    const c=a.carving;
    assert(!a.minim&&!a.retiredAt&&a.job==='carver'&&a.role===4);
    assert(a.src.pantry&&!a.src.pantry.openedAt&&a.src.open);
    assert(a.id===c.ant&&c.room===a.src.id&&a.dst.id===c.to&&a.dst.type==='waste');
    crew[c.room]++;loads++;
    if(a.cargo){
      cargo[c.room]++;
      assert.equal(a.cargo,'soil');assert.equal(a.cargoId,c.cargoId);
      assert.equal(c.pickupAt,c.arrivedAt+4);
    }else if(c.arrivedAt){
      const r=a.src,side=Math.sign(r.x-r.points[0].x)||1;
      assert(Math.hypot(a.x-r.x-side*.72*r.rx,a.y-r.y)<1e-6);
    }
  }
  for(const r of rooms){
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    spoil+=r.spoil;
    if(r.type!=='nursery')continue;
    assert.equal(incoming[r.id],r.incoming);
    assert(r.stock+r.incoming<=(r.pantry?.openedAt?32:16));
    assert(r.brood+r.eggIncoming<=16);
    const b=r.pantry;
    if(!b)continue;
    assert.equal(b.crew,crew[r.id]);assert.equal(b.cut,b.work+cargo[r.id]);
    assert(b.work+b.crew<=b.need);
    assert.equal(!!b.openedAt,b.work===b.need);
    if(b.openedAt)opened++;
    cut+=b.cut;work+=b.work;
  }
  assert.equal(spoil,s.dug);
  assert.equal(s.initialFood+s.processed+w.mature.extra,food+s.meals+s.adultMeals);
  assert.deepEqual([p.crew,p.work,p.cut,p.opened],[loads,work,cut,opened]);
  assert(p.crew<=48);
  if(p.extra){
    const r=rooms[p.extra.room];assert(r.pantry.openedAt<=p.extra.bookedAt);
    assert(p.extra.slot>16&&p.extra.slot<=32);
  }
}
const s=create(),w=s.world,b=w.pantry;
assert(!w.rooms[23].pantry&&!w.rooms[w.queen.room].pantry);
const end=process.argv.includes('--long')?1050:300;
let storage;
for(let t=1;t<=end;t++){
  w.tick();if(t<=140||t%10===0)audit(w);
  if(t===125)assert.equal(b.opened,0);
  if(t===126)assert.equal(w.rooms[92].pantry.openedAt,t);
  if(t===249)assert.equal(b.extra.slot,17);
  if(t===658)assert.equal(w.rooms[17].eggs[0].id,1420);
  if(!storage)for(const r of w.rooms)if(r.type==='nursery'&&r.stock>16){storage=[t,r.id];break}
}
assert.deepEqual([b.arrival.ant,b.arrival.arrivedAt,b.arrival.pickupAt,b.arrival.deliveredAt],[899,34,38,80]);
assert.deepEqual([b.opening.ant,b.opening.room,b.opening.to,b.opening.deliveredAt],[3939,92,93,126]);
assert.deepEqual([b.extra.ant,b.extra.room,b.extra.bookedAt],[5301,17,249]);
if(end>300){
  assert.deepEqual(storage,[1047,120]);
  const e=b.extra;
  assert.deepEqual([e.cargoId,e.pickupAt,e.deliveredAt,e.mealAt,e.egg],[1949,540,657,659,1420]);
}
console.log('Paid nursery shelf, capacity, food and save replay checks passed through',end);
