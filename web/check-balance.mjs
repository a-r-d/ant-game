import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepMemory,deepResume}=new Function(source+'\nreturn {deepWorld,deepMemory,deepResume}')();
const create=()=>deepWorld(2027,{balance:true});
const long=process.argv.includes('--long');

function audit(w){
  const s=w.stats,reserved=new Int32Array(w.rooms.length),incoming=reserved.slice();
  let food=0;
  for(const a of w.ants){
    if(a.retiredAt)assert(!a.cargo&&!a.src);
    if(a.job==='diner')reserved[a.src.id]++;
    if(a.job!=='nurse'||!a.src)continue;
    assert(a.src.open&&a.dst.open&&a.src.type==='garden'&&a.dst.type==='nursery');
    incoming[a.dst.id]++;
    if(!a.cargo)reserved[a.src.id]++;
    else{assert.equal(a.cargo,'food');food++}
  }
  for(const r of w.rooms){
    if(r.type==='garden'){
      assert.equal(r.reserved,reserved[r.id]);
      assert(r.reserved<=r.stock);
      food+=r.stock;
    }
    if(r.type==='nursery'){
      assert.equal(r.incoming,incoming[r.id]);
      assert(r.stock>=0&&r.stock+r.incoming<=16);
      assert(r.brood+r.eggIncoming<=16);
      food+=r.stock;
    }
  }
  assert.equal(s.initialFood+s.processed,food+s.meals+s.adultMeals);
}

// Isolate the decision in a crowded nest. One worker is ready, the rest
// are resting. No unreserved meals means no special booking, even in famine.
function fixture(){
  const w=create();
  w.queen.laying=w.grove.auto=false;
  const a=w.ants.find(a=>a.role===0);
  for(const b of w.ants)b.wait=b===a?0:2000;
  const [x,y]=w.rooms.filter(r=>r.type==='nursery'&&r.open);
  for(const r of [x,y]){r.stock=0;r.hungrySince=0}
  for(const r of w.rooms)if(r.type==='garden')r.stock=0;
  const g=w.rooms.find(r=>r.open&&r.type==='garden');
  w.setBalance(4);
  return {w,x,y,g,a};
}
{
  const {w}=fixture();
  w.tick();assert.equal(w.balance.sent,0);
}
for(const scenario of ['older','fuller','incoming']){
  const {w,x,y,g,a}=fixture();g.stock=1;
  if(scenario==='older')y.hungrySince=-50;
  if(scenario==='fuller')y.eggIncoming=1;
  if(scenario==='incoming')x.incoming=1;
  w.tick();
  assert.equal(w.balance.first.room,y.id);
  assert.equal(a.job,'nurse');assert.equal(a.src,g);assert.equal(a.dst,y);
  assert.equal(g.reserved,1);assert.equal(y.incoming,1);
  assert(w.setBalance(0));
  while(!w.balance.first.deliveredAt&&w.time<1500){
    for(const b of w.ants)if(b!==a)b.wait=2000;
    w.tick();
  }
  assert(w.balance.first.deliveredAt);assert.equal(w.balance.sent,1);
  assert.equal(g.reserved,0);assert.equal(y.incoming,0);
}

const w=create(),base=deepWorld(2027,{expedition:true});
assert(!base.balance&&!base.setBalance);
for(const v of [0,2,-1,9,true,'4',undefined])assert.equal(w.setBalance(v),false);
assert(w.setBalance(8)&&w.setBalance(1)&&w.setBalance(4));
assert.equal(w.setBalance(4),false);
function metrics(w){
  const r=w.rooms.filter(r=>r.type==='nursery');
  return [Math.max(...r.map(v=>v.longestWait)),r.reduce((n,v)=>n+v.missedMeals,0),
    w.stats.meals,w.stats.adultMeals,w.stats.tired,w.stats.born];
}
for(let t=1;t<=(long?1200:668);t++){
  w.tick();base.tick();
  if(t%30===0)audit(w);
  if(t===609){
    assert.equal(w.balance.first,null);
    assert.deepEqual(w.stats,base.stats);
    assert.deepEqual(w.grove.reports,base.grove.reports);
  }
  if(t===610)assert.deepEqual(w.balance.first,{ant:1382,role:0,from:57,source:50,room:183,
    bookedAt:610,wait:25,incoming:0,brood:2,space:13,free:1,limit:4});
  if(t===1136)assert.equal(w.balance.first.ahead,1);
  if(t>=610&&t<1136){
    const a=w.ants[1381];
    assert.equal(a.job,'nurse');assert.equal(a.role,0);
    assert.equal(a.src.id,50);assert.equal(a.dst.id,183);
    if(t>=668){assert.equal(a.cargoId,3374);assert.equal(a.cargo,'food')}
    else assert(!a.cargo);
  }
}
audit(w);audit(base);
const first=w.balance.first;
assert.equal(first.pickupAt,668);assert.equal(first.cargoId,3374);
if(long){
  assert.equal(first.deliveredAt,1136);assert.equal(first.mealAt,1141);
  assert.deepEqual([w.balance.sent,w.balance.switches],[38,33]);
  assert.deepEqual(metrics(base),[388,3713,1124,229,1164,130]);
  assert.deepEqual(metrics(w),[296,3678,1134,206,1195,129]);
}
console.log('Worker selection, scarce food, reassignments and reservation balances passed at',w.time);


// Pause with a real portion on the worker, turn off future calls and
// verify that the loaded worker, the reservations and the guide survive.
if(long){
  const session=deepMemory({mode:'rainBalance',seed:2027});
  const live=session.world;
  assert(live.setBalance(4));
  while(live.time<668)live.tick();
  assert(live.setBalance(0));
  const bytes=session.save({branch:'balance',inside:true,following:true,ant:1382});
  assert.deepEqual(JSON.parse(bytes).orders,[[0,'relief:4'],[668,'relief:0']]);
  const replay=deepResume(bytes);
  assert.equal(replay.save(replay.view),bytes);
  for(const g of [live,replay.world]){
    const n=g.balance.sent;
    assert.equal(g.ants[1381].cargoId,3374);
    while(g.time<1136)g.tick();
    assert.equal(g.balance.first.deliveredAt,1136);
    assert.equal(g.balance.first.ahead,0);
    assert.equal(g.balance.first.mealAt,undefined);
    g.tick();
    assert.equal(g.balance.sent,n);
    assert.equal(g.balance.first.mealAt,1137);
    audit(g);
  }
  assert.equal(session.save(replay.view),replay.save(replay.view));
}
