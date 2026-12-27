import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace,deepMemory,deepResume}=new Function(source+'\nreturn {deepWorld,deepTrace,deepMemory,deepResume}')();
const trace=deepTrace(4712),loads=new Map(),arrivals=new Set(),workers=new Map();
const observer={...trace,
  pickup(a,t){
    trace.pickup(a,t);
    if(a.job!=='forager')return;
    assert(!loads.has(a.cargoId));
    loads.set(a.cargoId,[a.id,a.dst.id]);
    const trip=workers.get(a.id);
    if(trip&&!trip.id)trip.id=a.cargoId;
  },
  deposit(a,t){
    trace.deposit(a,t);
    if(a.job!=='forager')return;
    assert.deepEqual(loads.get(a.cargoId),[a.id,a.dst.id]);
    assert(!arrivals.has(a.cargoId));arrivals.add(a.cargoId);
  }
};
const w=deepWorld(1,{crossing:true,trace:observer}),banks=w.crossing;
const {rooms,ants,stats,grove}=w,guava=rooms[220],ford=grove.ford;
const back=2*ford.d-ford.stop;
const inbound=[],outbound=[],committed=new Set(),midstream=new Set();
let lastIn=0,lastOut=0;
for(let t=1;t<=2900;t++){
  w.tick();
  if(t===1269)for(const a of ants){
    if(a.src!==guava||a.job!=='forager')continue;
    committed.add(a.id);
    if(a.route&&a.edge===guava.id&&a.distance>ford.stop&&a.distance<back)midstream.add(a.id);
  }
  if(t<1269)continue;
  const stores=new Uint16Array(rooms.length);
  let claims=0,leaf=0;
  for(const a of ants){
    if(a.cargo==='leaf')leaf++;
    if(a.job==='forager'&&a.src){
      stores[a.dst.id]++;
      if(a.src===guava){
        if(!a.cargo)claims++;
        if(ford.closed)assert(committed.has(a.id));
      }
    }
    if(a.bankAt===t){
      assert(ford.closed&&a.src===guava&&a.route&&a.edge===guava.id);
      assert(!workers.has(a.id));
      const line=a.dir===1?outbound:inbound;
      line.push(a.id);
      assert(a.dir===1?!a.cargo&&a.distance<=ford.stop:a.cargo==='leaf'&&a.distance>=back);
      workers.set(a.id,{id:a.cargoId,to:a.dst.id,d:a.distance,x:a.x,y:a.y});
    }
    if(a.bankAt){
      const trip=workers.get(a.id);
      assert(a.job==='forager'&&!a.retiredAt&&a.dst.id===trip.to&&a.cargoId===trip.id);
      assert(a.distance===trip.d&&a.x===trip.x&&a.y===trip.y);
      if(t>a.bankAt)assert(!a.moving);
    }
  }
  for(const r of rooms)if(r.type==='store'){
    assert.equal(r.incoming,stores[r.id]);assert(r.stock+r.incoming<=72);
    assert.equal(r.leaves.length,r.stock);
    leaf+=r.stock;
  }
  assert.equal(guava.reserved,claims);
  assert(guava.stock>=claims);
  assert.equal(stats.initialLeaves+stats.harvested,stats.processed+leaf);
  assert.equal(stats.harvested,loads.size);assert.equal(stats.delivered,arrivals.size);
  assert.equal(banks.stopped,workers.size);
  if(t>=1901){
    if(lastIn<inbound.length)assert(!ants[inbound[lastIn++]-1].bankAt);
    if(lastOut<outbound.length)assert(!ants[outbound[lastOut++]-1].bankAt);
  }
  assert.deepEqual(banks.inbound,inbound.slice(lastIn));
  assert.deepEqual(banks.outbound,outbound.slice(lastOut));
  assert.equal(banks.released,lastIn+lastOut);
  if(t===1900){
    assert.equal(midstream.size,13);
    // Workers already between banks may complete their crossing. Number
    // 966 reaches Guava and waits on the return leg with a real leaf.
    assert(!ants[72].bankAt&&ants[72].lastGate>1269);
    assert(ants[965].bankAt&&ants[965].cargo==='leaf');
    assert.deepEqual([inbound.length,outbound.length,banks.peak],[47,51,98]);
    assert.equal(guava.stock,51);assert.equal(guava.reserved,51);
    assert.equal(banks.first.deliveredAt,undefined);
    assert.equal(banks.firstOut.pickupAt,undefined);
  }
  if(t>=2230&&[...workers.values()].every(trip=>arrivals.has(trip.id)))break;
}
assert.equal(banks.stopped,banks.released);
for(const trip of workers.values())assert(arrivals.has(trip.id));
assert.deepEqual(banks.first,{ant:685,from:220,to:42,cargoId:4712,pickupAt:1251,
  queuedAt:1270,releasedAt:1901,gateAt:1961,deliveredAt:2142});
assert.deepEqual(banks.firstOut,{ant:641,from:220,to:89,cargoId:8242,pickupAt:1927,
  queuedAt:1271,releasedAt:1901,gateAt:2017,deliveredAt:2230});
assert.deepEqual(trace.events.slice(0,2).map(e=>[e.kind,e.room,e.t,e.ant,e.cargoId]),
  [['harvest',220,1251,685,4712],['store',42,2142,685,4712]]);
console.log('Both banks cleared and 98 reserved deliveries accounted for by',w.time);

if(process.argv.includes('--long')){
  const control=deepTrace(4712),old=deepWorld(1,{works:true,renewal:true,rain:true,trace:control});
  while(old.time<1512)old.tick();
  assert.equal(old.crossing,undefined);
  assert.deepEqual(control.events.slice(0,2).map(e=>[e.kind,e.room,e.t,e.ant,e.cargoId]),
    [['harvest',220,1251,685,4712],['store',42,1512,685,4712]]);
  const prepared=deepWorld(2027,{crossing:true});
  prepared.setProject(true);prepared.setReserveBrood(true);
  while(prepared.time<1200)prepared.tick();
  assert(prepared.rooms[103].open&&prepared.rooms[220].reportedAt===483);
  assert.deepEqual([prepared.renewal.active,prepared.stats.tired,prepared.crossing.stopped],[2469,1208,0]);
  console.log('Legacy delivery and preparation deadline unchanged.');
}

if(process.argv.includes('--long')){
  const m=deepMemory({mode:'rainCrossing',seed:1});
  while(m.world.time<1340)m.world.tick();
  const view={branch:'inbound',inside:true,ant:685,following:true};
  const raw=m.save(view),resumed=deepResume(raw);
  assert.equal(resumed.save(resumed.view),raw);
  assert.equal(resumed.world.ants[684].cargoId,4712);
  assert.deepEqual(resumed.world.crossing,m.world.crossing);
  for(const session of [m,resumed]){
    while(session.world.time<2230)session.world.tick();
    assert.equal(session.world.crossing.first.deliveredAt,2142);
    assert.equal(session.world.crossing.firstOut.deliveredAt,2230);
  }
  assert.equal(m.save(),resumed.save());
  console.log('Held loads and both queues replayed through delivery.');
}
