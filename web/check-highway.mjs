import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepPoint}=new Function(src+'\nreturn {deepWorld,deepPoint}')();
function create(road=true,seed=2027){
  const w=deepWorld(seed,road?{highway:true}:{catchment:true});
  w.setDistrict(2);w.setBalance(4);w.setShuttle(96);w.setTending(2);w.setCistern(3000);w.setCatchment(50);
  return w;
}
function audit(w){
  const h=w.highway,s=w.stats,all=h.sections.flatMap(r=>r.pieces);
  assert.equal(all.length,24);
  let waste=all.filter(p=>!p.pickupAt).length;
  let food=0,crew=0;
  const incoming=new Int32Array(w.rooms.length);
  for(const a of w.ants){
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
    if(a.src&&['cleaner','clearer'].includes(a.job))incoming[a.dst.id]++;
    if(!a.piece)continue;
    const p=a.piece;
    assert(!a.retiredAt&&a.job==='clearer'&&p.ant===a.id);
    assert.equal(a.src.id,h.room);assert.equal(a.dst.id,p.to);
    assert.equal(a.face,p.d);
    if(p.pickupAt){
      assert.equal(a.cargo,'waste');assert.equal(a.cargoId,p.cargoId);
    }else assert(!a.cargo);
    crew++;
  }
  for(const r of w.rooms){
    if(r.type==='garden')waste+=r.waste;
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    if(r.type==='waste'){
      assert.equal(incoming[r.id],r.incoming);
      assert(r.stock+r.incoming<=48);
      waste+=r.stock;
    }
  }
  assert.equal(s.initialFood+s.processed+w.mature.extra,food+s.meals+s.adultMeals);
  assert.equal(s.initialWaste+s.processed,waste+s.composted);
  assert.equal(h.crew,crew);
  assert.equal(h.picked,all.filter(p=>p.pickupAt).length);
  assert.equal(h.delivered,all.filter(p=>p.deliveredAt).length);
  assert.equal(h.opened,h.sections.filter(r=>r.openedAt).length);
  for(const r of h.sections){
    assert.equal(r.done,r.pieces.filter(p=>p.deliveredAt).length);
    assert.equal(!!r.openedAt,r.done===8);
  }
}
const w=create(),h=w.highway,trail=w.rooms[h.room];
assert.equal(trail.highway,h);
assert(!w.setHighway(false)&&!w.setHighway(1));
assert(w.setHighway(true));
let boosted=0,ordinary=0;
const end=process.argv.includes('--storm')?1550:620;
for(let t=1;t<=end;t++){
  const paid=h.opened;
  const onTrail=w.ants.filter(a=>a.route&&!a.local&&!a.wait&&a.edge===h.room)
    .map(a=>[a,a.route,a.distance,a.speed*(a.cargo ? .88:1)*(a.tired ? .7:1)]);
  w.tick();
  if(t%30===0||t===end)audit(w);
  for(const section of h.sections)for(const p of section.pieces){
    if(p.arrivedAt===t){
      const q=deepPoint(trail,p.d),a=w.ants[p.ant-1];
      assert(Math.hypot(a.x-q.x+p.side*Math.sin(q.angle),a.y-q.y-p.side*Math.cos(q.angle))<1e-6);
    }
    if(p.pickupAt===t){
      const a=w.ants[p.ant-1];
      assert.equal(t,p.arrivedAt+5);
      assert.equal(a.distance,p.d);
      assert.equal(a.dir,-1);
    }
  }
  if(h.opened===paid)for(const [a,route,before,budget] of onTrail){
    if(route!==a.route||a.edge!==h.room)continue;
    const lo=Math.min(before,a.distance),hi=Math.max(before,a.distance);
    const covered=Math.max(0,Math.min(hi,68+96*paid)-Math.max(lo,68));
    const elapsed=hi-lo-covered+covered/1.35;
    assert(Math.abs(elapsed-budget)<1e-6);
    if(covered)boosted++;else ordinary++;
  }
}
assert(ordinary&&boosted);
assert.deepEqual(h.sections.map(s=>s.openedAt),[202,398,614]);
assert.deepEqual([h.delivered,h.crew,h.enabled],[24,0,false]);
assert.equal(new Set(h.sections.flatMap(s=>s.pieces.map(p=>p.cargoId))).size,24);
assert(!w.setHighway(true));
assert.deepEqual(h.haul,{ant:2844,cargo:'leaf',cargoId:1297,from:217,to:111,pickupAt:211,
  enteredAt:242,exitedAt:248,savedMs:2164,deliveredAt:344});
// No order keeps all litter on the shoulders. A suspension lets current
// commitments finish, then waits for a new order to start the next stage.
const v=create(true,17),base=create(false,17);
for(let i=0;i<12;i++){v.tick();base.tick()}
assert.deepEqual(v.stats,{...base.stats,initialWaste:base.stats.initialWaste+24});
assert(!base.highway&&!base.setHighway);
assert(v.setHighway(true));
while(v.highway.crew<8&&v.time<60)v.tick();
assert.equal(v.highway.crew,8);
assert(v.setHighway(false));
while(v.highway.crew&&v.time<600)v.tick();
assert.deepEqual([v.highway.delivered,v.highway.opened],[8,1]);
assert(!v.highway.sections[1].pieces.some(p=>p.ant));
assert(v.setHighway(true));audit(v);
console.log('Piper highway, exact paid distance and material balances passed at',end,h.savedMs,'worker-ms saved');
