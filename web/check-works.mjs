import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','trace','works','lens','furnish'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepTrace,deepWorksGuide,deepStockSlot,deepCamera}=new Function(source+'\nreturn {deepWorld,deepTrace,deepWorksGuide,deepStockSlot,deepCamera}')();
const long=process.argv.includes('--long');
function until(w,t){while(w.time<t)w.tick()}

// No orders: all existing state, including the random job choices, is
// identical to sustain. Strip only the independent project observer.
const control=deepWorld(2027,{works:true}),plain=deepWorld(2027,{sustain:true});
assert.equal(plain.works,undefined);
assert.equal(control.works.enabled,false);
assert.equal(control.works.stage,100);
until(control,120);until(plain,120);
const {works,setProject,...ordinary}=control;
assert.equal(JSON.stringify(ordinary)===JSON.stringify(plain),true);
assert.equal(control.rooms[100].work,20);

// Manual priorities can resume after cancellation. Neither order moves
// a worker or cancels a booked trip, even when she already has a load.
{
  const w=deepWorld(2027,{works:true});
  assert(w.prioritize(26));
  assert(!w.setProject('on'));assert(w.setProject(true));assert(!w.setProject(true));
  assert.equal(w.priority,-1);assert(!w.prioritize(26));
  until(w,6);
  const a=w.ants[98];assert.equal(a.cargo,'soil');
  const booked=JSON.stringify([a,w.rooms[100].crew]);
  assert(w.setProject(false));assert(w.prioritize(26));
  assert.equal(JSON.stringify([a,w.rooms[100].crew]),booked);
  until(w,68);
  assert.equal(w.works.sites[0].pickup.deliveredAt,68);
  assert.equal(a.lastCargo,62);
}
{
  const w=deepWorld(2027,{works:true});
  assert(w.block(100));assert(w.setProject(true));until(w,90);
  assert.equal(w.rooms[100].work,0);assert.equal(w.works.stage,100);
  assert.equal(w.works.sites[0].first,null);
  assert(w.stats.dug>0);assert(w.block(100,false));
}

const trace=deepTrace(9783),w=deepWorld(2027,{works:true,trace}),p=w.works;
assert(w.setProject(true));
const [first]=p.sites;
assert.deepEqual(p.sites.map(s=>s.room),[100,103,106,108]);
const garden=w.rooms[108],guide=deepWorksGuide(w);
let stop=guide.current();
const visits=[stop.t];
for(let t=1;t<=(long?3000:120);t++){
  w.tick();
  const marker=guide.current();
  if(marker!==stop){
    visits.push(marker.t);
    assert.equal(marker.t,t);
    assert(marker.ant?w.ants[marker.ant-1]:w.rooms[marker.room].open);
    stop=marker;
  }
  const stage=p.sites.find(s=>!w.rooms[s.room].open)?.room??-1;
  assert.equal(p.stage,stage);assert.equal(p.enabled,stage!==-1);
  for(const site of p.sites){
    const r=w.rooms[site.room];
    assert(r.work+r.crew<=r.need);
    assert.equal(r.progress,r.work/r.need);
    if(!w.rooms[r.parent].open)assert.equal(site.first,null);
    if(site.first?.bookedAt===t){
      const a=w.ants[site.first.ant-1];
      assert(a.src===r&&a.job==='digger'&&!a.cargo&&a.dst.id===site.first.to);
    }
    if(site.arrival?.t===t){
      const a=w.ants[site.arrival.ant-1];
      assert(a.room===r.id&&a.wait===3&&!a.cargo&&a.dst.id===site.arrival.to);
    }
    if(site.pickup?.pickupAt===t){
      const a=w.ants[site.pickup.ant-1];
      assert(a.src===r&&a.cargo==='soil'&&a.cargoId===site.pickup.cargoId);
      assert.equal(t,site.arrival.t+4);
    }
    for(const event of [site.pickup,site.soil,site.final])if(event?.deliveredAt===t){
      const a=w.ants[event.ant-1];
      assert.equal(a.lastDrop,t);assert.equal(a.lastRoom,event.to);
      assert.equal(a.lastCargo,event.cargoId);assert.equal(w.rooms[event.to].type,'waste');
    }
    if(site.final)assert.equal(r.openedAt,site.final.deliveredAt);
    if(t%60===0)assert.equal(r.crew,w.ants.filter(a=>a.job==='digger'&&a.src===r).length);
  }
  if(!garden.open)assert(!garden.incoming&&!garden.deliveries&&!p.leaf&&!p.deposit);
  if(p.leaf?.pickupAt===t){
    const a=w.ants[p.leaf.ant-1];
    assert(a.cargo==='leaf'&&a.dst===garden&&a.src.id===p.leaf.from);
    assert.equal(a.cargoId,p.leaf.cargoId);
    assert.equal(p.leaf.deliveredAt,undefined);
  }
  if(p.deposit?.deliveredAt===t){
    const comb=deepStockSlot(garden,0,12,.58);
    for(const aspect of [390/844,1152/768]){
      const f=deepCamera(w.rooms).frame({...garden,comb},aspect,1);
      assert(f.vp.every(Number.isFinite));
      assert(Math.hypot(f.focus[0]-garden.x-comb[0],f.focus[2]-garden.y-comb[1])<3);
    }
    assert.equal(garden.deliveries,1);assert.equal(garden.stock,1);
  }
}
assert.deepEqual(visits.slice(0,6),[0,1,2,6,68,89]);
assert.deepEqual(first.first,{ant:99,bookedAt:1,to:93});
assert.equal(first.pickup.deliveredAt,68);
assert.equal(first.soil.deliveredAt,55);
assert.equal(first.final.deliveredAt,89);
if(long){
  assert.equal(stop.kind,'end');
  assert.deepEqual(visits.slice(-3),[2690,2701,2796]);
  assert.deepEqual(p.sites.map(s=>s.final.deliveredAt),[89,907,1846,2690]);
  assert.equal(w.setProject(true),false);
  assert.deepEqual(p.leaf,{ant:2229,from:95,to:108,cargoId:9783,pickupAt:2701,deliveredAt:2796});
  assert.equal(p.deposit.deliveredAt,2796);
  assert.deepEqual(trace.events.filter(e=>['collect','process'].includes(e.kind)).map(e=>[e.ant,e.room,e.t]),
    [[2229,95,2701],[2229,108,2796]]);
  until(control,3000);
  assert.deepEqual([w.stats.opened,w.stats.born,control.stats.opened,control.stats.born],[51,304,48,323]);
  until(control,3914);
  assert.equal(control.rooms[108].openedAt,3733);
  assert.equal(control.works.deposit.deliveredAt,3914);
}
console.log('Deep garden project, trajectory, soil, first supply and control passed.');
