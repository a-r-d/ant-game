import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepMemory,deepResume}=new Function(src+'\nreturn {deepWorld,deepMemory,deepResume}')();
const long=process.argv.includes('--long');
function create(limit){
  const w=deepWorld(2027,limit===undefined?{balance:true}:{shuttle:true});
  w.setBalance(4);
  if(limit)assert(w.setShuttle(limit));
  return w;
}
function audit(w){
  const {ants,rooms,queen:q,shuttle:p,stats:s}=w;
  const clutch=rooms[q.room].clutch,crew=new Set(p.crew),incoming=new Int32Array(rooms.length);
  assert.equal(crew.size,p.crew.length);
  assert(p.reused<=p.returned&&p.returned<=p.sent);
  let abroad=0,carried=0,brood=0,food=0;
  for(const a of ants){
    assert.equal(crew.has(a.id),!!a.shuttle);
    if(a.shuttle){
      assert(!a.retiredAt);
      assert.equal(a.shuttle.ant,a.id);
      if(a.job==='returning'){
        assert.equal(a.dst.id,q.room);
        assert(!a.egg&&!a.cargo);
        if(a.route)abroad++;
        else assert.equal(a.room,q.room);
      }else{
        assert.equal(a.job,'courier');
        assert(a.shuttle.returnedAt&&a.shuttle.egg);
      }
    }
    if(a.cargo==='food')food++;
    if(!a.egg)continue;
    assert.equal(a.egg.ant,a.id);
    incoming[a.egg.room]++;
    if(a.cargo){
      assert.equal(a.egg.id,a.cargoId);
      assert(!clutch.includes(a.egg));carried++;
    }else assert(clutch.includes(a.egg));
  }
  assert.equal(p.sent-p.returned,abroad);
  assert.equal(clutch.length,new Set(clutch.map(e=>e.slot)).size);
  assert(clutch.length<=12);
  for(const r of rooms){
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    if(r.type!=='nursery')continue;
    assert.equal(r.eggIncoming,incoming[r.id]);
    assert.equal(r.eggs.length,r.brood);
    assert(r.brood+r.eggIncoming<=16);
    brood+=r.brood;
  }
  assert.equal(s.initialFood+s.processed,food+s.meals+s.adultMeals);
  assert.equal(q.laid,clutch.length+carried+q.delivered);
  assert.equal(q.initial+q.delivered,brood+s.born);
  assert.equal(w.renewal.active+w.renewal.retired,ants.length);
  assert.doesNotThrow(()=>JSON.stringify(p));
}
const w=create(96),p=w.shuttle,base=create(),off=create(0);
assert(!base.shuttle&&!base.setShuttle);
for(const value of [null,1,72,'12',false,96])assert.equal(w.setShuttle(value),false);
for(let t=1;t<=(long?10800:657);t++){
  w.tick();base.tick();
  if(t<=300){
    off.tick();
    assert.deepEqual(off.stats,base.stats);
    assert.deepEqual(off.queen,base.queen);
    assert.equal(off.shuttle.sent,0);
  }
  if(t%60===0||t===657)audit(w);
  const a=w.ants[66];
  if(t===128){
    assert.deepEqual(p.departure,{ant:67,from:11,previous:50,leftAt:128});
    assert(a.route&&a.job==='returning'&&!a.cargo);
  }
  if(t===197){
    assert.equal(p.departure,p.arrival);assert.equal(p.arrival.returnedAt,t);
    assert.equal(a.room,w.queen.room);assert(!a.route&&!a.egg);
  }
  if(t===198){
    assert.equal(p.first,p.arrival);assert.equal(a.egg,p.first.egg);assert.equal(a.egg.bookedAt,t);
  }
  if(t===204){assert.equal(a.cargoId,1369);assert.equal(p.first.egg.pickupAt,t)}
  if(t===290){assert.equal(p.first.egg.deliveredAt,t);assert.equal(a.room,11)}
  if(t===657){
    assert.equal(p.first.egg.firstFedAt,525);
    assert.equal(p.first.egg.bornAt,t);
    assert.equal(p.first.egg.worker,2488);
    assert.equal(w.ants[2487].eggId,1369);
  }
}
// Stop orders release no bookings and cannot pull a worker off an edge.
for(const stop of [150,205]){
  const v=create(12);
  for(let i=0;i<stop;i++)v.tick();
  assert(v.setShuttle(48)&&v.setShuttle(0));
  const a=v.ants[66];
  if(stop===150)assert(a.route&&a.job==='returning');
  else assert.equal(a.cargoId,1369);
  while(v.time<300)v.tick();
  assert.equal(v.shuttle.departure.returnedAt,197);
  if(stop===205)assert.equal(v.shuttle.first.egg.deliveredAt,290);
  assert(!a.shuttle);audit(v);
}
if(long){
  for(const v of [base,w])console.log(v.time,v.queen.laid,v.stats.born,v.renewal.active,v.stats.tired);
}
console.log('Courier returns, repeat eggs, meal balances and retirement counts passed at',w.time);


// Reconstruct the same worker as she walks back, then reload the new
// egg after a stop order. Neither the route nor the cargo may reset.
const session=deepMemory({mode:'rainShuttle',seed:2027}),live=session.world;
const view={branch:'shuttle',ant:67,inside:true,following:true};
assert(live.setShuttle(96)&&live.setBalance(4));
while(live.time<154)live.tick();
const bytes=session.save(view),copy=deepResume(bytes);
assert.equal(copy.save(copy.view),bytes);
assert.equal(copy.world.ants[66].shuttle,copy.world.shuttle.departure);
for(const g of [live,copy.world]){
  while(g.time<204)g.tick();
  assert(g.setShuttle(0));
}
const loaded=session.save(view);
assert.equal(copy.save(copy.view),loaded);
const replay=deepResume(loaded);
assert.equal(replay.world.ants[66].egg,replay.world.shuttle.first.egg);
for(const g of [live,replay.world]){
  while(g.time<290)g.tick();
  assert.equal(g.shuttle.first.egg.deliveredAt,290);
  audit(g);
}
assert.equal(replay.save(replay.view),session.save(view));
