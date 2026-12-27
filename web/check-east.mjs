import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld}=new Function(src+'\nreturn {deepWorld}')();
const create=(east=true)=>{
  const w=deepWorld(2027,east?{east:true}:{highway:true});
  w.setDistrict(2);w.setBalance(4);w.setShuttle(96);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);
  return w;
};
function audit(w){
  const e=w.east,g=w.rooms[e.room],p=w.rooms[e.spur],s=w.stats;
  assert.equal(g.open,g.work===g.need);
  assert.equal(p.open,g.open&&w.rooms[p.join].known);
  assert.equal(s.dug,w.rooms.reduce((sum,r)=>sum+r.spoil,0));
  assert.equal(s.dug,w.rooms.reduce((sum,r)=>sum+r.work,0));
  assert(g.work+g.crew<=g.need);
  assert.equal(p.work+p.crew+p.need,0);
  assert.equal(g.traffic,e.crossed);
  const carried=new Set();
  let crew=0,above=0,below=0,approach=0,inside=0,leaf=0,removed=0,crossed=0;
  const claims=new Uint16Array(w.rooms.length),homes=new Uint16Array(w.rooms.length);
  for(const a of w.ants){
    if(a.src===g){
      assert.equal(a.job,'digger');assert.equal(a.dst.type,'waste');crew++;
    }
    if(a.cargo==='leaf'){
      assert(a.cargoId>0&&!carried.has(a.cargoId));
      carried.add(a.cargoId);leaf++;
    }
    if(a.route?.includes(-p.id))assert(a.eastTrip);
    if(a.job==='forager'&&a.src){
      homes[a.dst.id]++;
      if(!a.cargo)claims[a.src.id]++;
      else if(a.gateCargo===a.cargoId)below++;
      else above++;
    }
    const trip=a.eastTrip;
    if(!trip)continue;
    assert.equal(a.job,'forager');assert.equal(a.cargo,'leaf');
    assert.equal(a.cargoId,trip.cargoId);
    assert(p.open&&w.rooms[trip.from].known&&trip.pickupAt>=p.openedAt);
    assert.equal(a.dst.id,trip.to);
    assert.equal(a.src.id,trip.from);
    assert(trip.oldLength>trip.length);
    const i=a.route.indexOf(-p.id);
    assert(i>=0&&a.route[i+1]===-g.id);
    assert.equal(Math.round(a.route.reduce((sum,k)=>sum+w.rooms[Math.abs(k)].length,0)),trip.length);
    if(trip.gateAt){
      assert.equal(a.gateCargo,trip.cargoId);assert.equal(a.lastGate,trip.gateAt);
      assert(a.step>i);inside++;
    }else{assert(a.step<=i);approach++}
  }
  for(const r of w.rooms){
    if(r.type==='patch'){
      assert.equal(claims[r.id],r.reserved);
      removed+=r.produced-r.stock;crossed+=r.crossed;
    }
    if(r.type==='store'){
      assert.equal(homes[r.id],r.incoming);
      assert.equal(r.stock,r.leaves.length);
      for(const id of r.leaves){assert(!carried.has(id));carried.add(id)}
      leaf+=r.stock;
    }
  }
  assert.equal(leaf+s.processed,s.initialLeaves+s.harvested);
  assert.equal(removed,s.harvested);
  assert.equal(crossed,w.grove.crossed);
  assert.equal(above+below+s.delivered,s.harvested);
  assert.equal(below+s.delivered,crossed);
  assert.equal(crew,g.crew);
  assert.equal(e.crossed+approach,e.planned);
  assert.equal(e.delivered+inside,e.crossed);
}
assert.throws(()=>deepWorld(17,{east:true}),RangeError);
const w=create(),e=w.east,g=w.rooms[e.room],p=w.rooms[e.spur],ordinary=create(false);
assert.deepEqual([g.id,p.id,g.parent,p.parent,p.join,g.need],[229,230,181,229,221,54]);
assert(!ordinary.east&&!ordinary.setEast);
for(const r of [g,p]){
  const a=w.rooms[r.parent];
  assert.deepEqual(r.points[0],{x:a.x,y:a.y,d:0});
  assert.deepEqual(r.points.at(-1),{x:r.x,y:r.y,d:r.length});
  assert(!w.prioritize(r.id)&&!w.block(r.id));
}
assert(w.setEast(true)&&!w.setEast(true));
assert(!w.setLink(true)&&!w.setProject(true)&&!w.prioritize(100));
assert(w.setEast(false)&&w.setLink(true)&&!w.setEast(true)&&w.setLink(false));
assert(w.setEast(true));
for(let t=0;t<10;t++){w.tick();ordinary.tick()}
assert.deepEqual(w.stats,ordinary.stats);
assert.deepEqual(w.ants.map(a=>[a.job,a.x,a.y]),ordinary.ants.map(a=>[a.job,a.x,a.y]));
const long=process.argv.includes('--long');
const end=long?1700:305;
for(let t=w.time+1;t<=end;t++){
  w.tick();
  if(t%40===0||t===end||t===e.excavated||t===e.openedAt)audit(w);
  if(!w.rooms[218].known)assert(!g.crew&&!g.work&&!e.commissioned);
  if(!p.open)assert(!e.planned&&!e.crossed&&!e.delivered);
}
assert.equal(e.commissioned,w.rooms[218].reportedAt);
assert.equal(e.commissioned,291);
assert(e.site.first&&g.work+g.crew>0);
if(!long){
  assert(w.setEast(false));
  const owed=g.work+g.crew;
  for(let i=0;i<5;i++)w.tick();
  assert.equal(g.work+g.crew,owed);
  audit(w);
}else{
  assert.equal(e.excavated,e.site.final.deliveredAt);
  assert.equal(e.openedAt,Math.max(e.excavated,w.rooms[p.join].reportedAt));
  assert(!e.enabled&&!w.setEast(true));
  const r=e.first;
  assert(r.pickupAt<r.gateAt&&r.gateAt<r.enteredAt&&r.enteredAt<r.deliveredAt);
  assert(e.saved>0);
}
console.log('East entrance',w.time,e);
