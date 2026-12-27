import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','world','trace','walk','bridge'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace,deepWalk,deepDeckHeight}=new Function(src+'\nreturn {deepWorld,deepTrace,deepWalk,deepDeckHeight}')();
const trace=deepTrace(4712);
const arrived=new Set(),waiting=new Map(),supports=new Set(),completed=new Set();
const w=deepWorld(1,{timber:true,trace:{...trace,
  pickup(a,t){
    trace.pickup(a,t);
    if(a.cargo==='twig'){
      assert.equal(a.job,'builder');
      assert.equal(a.twig.pickupAt,t);
      assert.equal(a.twig.cargoId,a.cargoId);
      assert(Math.hypot(a.x-a.twig.x,a.y-a.twig.y)<1e-6);
      assert(!supports.has(a.cargoId));
      supports.add(a.cargoId);
    }
    if(a.job==='forager'&&waiting.has(a.id)){
      const claim=waiting.get(a.id);
      if(!claim.cargoId)claim.cargoId=a.cargoId;
    }
  },
  deposit(a,t){
    trace.deposit(a,t);
    if(a.cargo==='twig'){
      assert(supports.has(a.cargoId)&&!completed.has(a.cargoId));
      assert.equal(a.edge,b.room);
      assert.equal(a.distance,ford.stop+7*b.laid);
      completed.add(a.cargoId);
    }
    if(a.job==='forager'&&waiting.get(a.id)?.cargoId===a.cargoId){
      assert.equal(a.dst.id,waiting.get(a.id).store);
      assert.equal(a.gateCargo,a.cargoId);
      assert(!arrived.has(a.id));arrived.add(a.id);
    }
  }
}});
const b=w.timber,q=w.crossing,ford=w.grove.ford,guava=w.rooms[b.room];
assert.equal(b,ford.timber);
assert.equal(b.pieces.length,12);
assert.equal(new Set(b.pieces.map(p=>p.id)).size,b.need);
assert.equal(b.enabled,false);
assert(w.setTimber(true)&&!w.setTimber(true));
const inbound=[],outbound=[];
const guest=deepWalk(w.rooms,w.grove);
let lastIn=0,lastOut=0;
for(let t=1;t<=2600;t++){
  w.tick();
  if(t<1270){assert.equal(b.crew+b.laid,0);continue}
  if(t===1300){assert.equal(b.crew,8);assert(w.setTimber(false))}
  if(t===1330){assert.equal(b.crew,8);assert(w.setTimber(true))}
  let crew=0,twig=0,leaf=0,claims=0;
  const incoming=new Uint16Array(w.rooms.length);
  for(const a of w.ants){
    if(a.twig){
      assert.equal(a.job,'builder');assert.equal(a.twig.ant,a.id);
      assert(!a.twig.laidAt);crew++;
      if(a.cargo){assert.equal(a.cargo,'twig');twig++}
    }
    if(a.cargo==='leaf')leaf++;
    if(a.job==='forager'&&a.src){
      incoming[a.dst.id]++;
      if(a.src===guava&&!a.cargo)claims++;
    }
    if(a.bankAt===t){
      assert(!waiting.has(a.id));
      waiting.set(a.id,{store:a.dst.id,cargoId:a.cargoId,x:a.x,y:a.y});
      (a.dir>0?outbound:inbound).push(a.id);
    }
    if(a.bankAt){
      const saved=waiting.get(a.id);
      assert.equal(a.x,saved.x);assert.equal(a.y,saved.y);
      assert.equal(a.dst.id,saved.store);assert.equal(a.cargoId,saved.cargoId);
    }
  }
  for(const r of w.rooms)if(r.type==='store'){
    assert.equal(r.incoming,incoming[r.id]);
    assert(r.stock+r.incoming<=72);leaf+=r.stock;
  }
  assert.equal(guava.reserved,claims);
  assert.equal(w.stats.initialLeaves+w.stats.harvested,w.stats.processed+leaf);
  assert.equal(crew,b.crew);assert(crew<=8);
  assert.equal(b.laid,completed.size);
  assert.equal(b.picked,supports.size);
  assert.equal(b.picked,b.laid+twig);
  assert.equal(b.laid+crew,b.pieces.filter(p=>p.bookedAt).length);
  if(!b.openedAt)assert.equal(q.released,0);
  if(t===1550){
    assert(guest.start(217));
    assert(!guest.canGo(220));
  }
  if(t===1551){
    assert(guest.canGo(220)&&guest.go(220));
    assert(w.grove.ford.closed);
    let peak=0;
    for(let step=0;guest.pose().moving&&step<1000;step++){
      const p=guest.update(.25);
      assert(!p.flooded);
      peak=Math.max(peak,deepDeckHeight(w.grove.ford,p.x,p.y));
    }
    assert(peak>3.5);assert.equal(guest.room,220);
    assert(guest.reverse());guest.update(200);assert.equal(guest.room,217);
    assert.equal(b.openedAt,t);
    assert(ford.closed&&!b.enabled&&!w.setTimber(true));
    assert.deepEqual([q.inbound.length,q.outbound.length,q.peak],[47,51,98]);
    assert.deepEqual(b.pieces.map(p=>p.slot).sort((x,y)=>x-y),Array.from({length:12},(_,i)=>i));
  }
  if(t>1551){
    if(lastIn<inbound.length)assert(!w.ants[inbound[lastIn++]-1].bankAt);
    if(lastOut<outbound.length)assert(!w.ants[outbound[lastOut++]-1].bankAt);
  }
  assert.deepEqual(q.inbound,inbound.slice(lastIn));
  assert.deepEqual(q.outbound,outbound.slice(lastOut));
  assert.equal(q.released,lastIn+lastOut);
  if(t===1900)assert(ford.closed&&q.released===98&&q.stopped===98);
  if(t>=1964&&arrived.size===98)break;
}
assert.equal(arrived.size,98);
assert.deepEqual([b.first.ant,b.first.cargoId,b.first.pickupAt,b.first.laidAt],[463,5111,1356,1372]);
assert.deepEqual([b.final.ant,b.final.cargoId,b.final.pickupAt,b.final.laidAt],[1591,6037,1529,1551]);
assert.deepEqual(q.first,{ant:685,from:220,to:42,cargoId:4712,pickupAt:1251,
  queuedAt:1270,releasedAt:1552,gateAt:1612,deliveredAt:1793});
assert.deepEqual(q.firstOut,{ant:641,from:220,to:89,cargoId:6317,pickupAt:1578,
  queuedAt:1271,releasedAt:1552,gateAt:1668,deliveredAt:1881});
assert.deepEqual(trace.events.slice(0,4).map(e=>[e.kind,e.room,e.t,e.ant,e.cargoId]),[
  ['harvest',220,1251,685,4712],['store',42,1793,685,4712],
  ['collect',42,1905,2129,4712],['process',44,1964,2129,4712]]);
console.log('Twelve twigs paid. Both banks delivered all 98 commitments by',w.time);
if(process.argv.includes('--long')){
  const off=deepWorld(1,{timber:true});
  while(off.time<2142)off.tick();
  assert.equal(off.timber.crew+off.timber.picked+off.timber.laid,0);
  assert.equal(off.timber.openedAt,null);
  assert.equal(off.crossing.first.deliveredAt,2142);
  assert.equal(off.crossing.first.cargoId,q.first.cargoId);
  assert.equal(off.crossing.first.deliveredAt-q.first.deliveredAt,349);
  console.log('Without the order the same worker delivers 349 seconds later.');
}
