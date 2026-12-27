// Run with node web/check-deep-range.mjs. Audit every expedition through depletion.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','trace'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepLayout,deepTrace}=new Function(source+
  '\nreturn {deepWorld,deepLayout,deepTrace}')();

for(const seed of [0,2027,4294967295]){
  const rooms=deepLayout(seed,true,false,true),segments=[];
  assert.deepEqual(rooms.slice(0,100),deepLayout(seed,true));
  // Shared endpoints are junctions. Away from them, no actual crossings.
  const side=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for(const r of rooms.slice(97)){
    const start=rooms[r.parent];
    assert(r.parent<r.id);
    assert.deepEqual(r.points[0],{x:start.x,y:start.y,d:0});
    assert.deepEqual(r.points.at(-1),{x:r.x,y:r.y,d:r.length});
    for(let i=1;i<r.points.length;i++){
      const a=r.points[i-1],b=r.points[i];
      assert(b.d>a.d);
      for(const [c,d] of segments){
        if(side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0)assert.fail('Intersecting trail '+r.id);
      }
      segments.push([a,b]);
    }
  }
}

const trace=deepTrace(0),world=deepWorld(2027,{grove:true,range:true,trace});
const {rooms,ants,stats,grove}=world,stands=rooms.slice(97);
assert.equal(stands.length,11);
assert(grove.range);
const arrivals=new Map(),cut=new Map(),crossed=new Set(),delivered=new Set();
const {pickup,deposit}=trace;
trace.pickup=(a,t)=>{
  if(a.job==='forager'){
    assert(!cut.has(a.cargoId));
    assert(a.src.known&&a.src.id===a.room);
    assert.equal(a.dst.type,'store');
    cut.set(a.cargoId,a.src);
  }
  pickup(a,t);
};
trace.deposit=(a,t)=>{
  if(a.job==='forager'){
    assert(crossed.has(a.cargoId)&&!delivered.has(a.cargoId));
    assert.equal(a.gateCargo,a.cargoId);
    delivered.add(a.cargoId);
  }
  deposit(a,t);
};

function audit(t){
  let leaves=0,food=0,waste=0,removed=0;
  const booked=new Uint16Array(rooms.length);
  for(const a of ants){
    if(a.job==='forager'&&a.src){
      assert(a.src.known);
      if(!a.cargo)booked[a.src.id]++;
    }
    if(a.lastGate===t){
      assert.equal(a.gateCargo,a.cargoId);
      assert.equal(cut.get(a.cargoId),a.src);
      assert(!crossed.has(a.cargoId));
      assert(Math.hypot(a.x,a.y)<rooms[0].rx+a.speed);
      crossed.add(a.cargoId);
    }
    if(a.cargo==='leaf')leaves++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
  }
  for(const r of rooms){
    assert(r.stock>=r.reserved&&r.reserved>=0&&r.incoming>=0&&r.waste>=r.removal&&r.removal>=0);
    if(r.type==='patch'){
      assert.equal(r.reserved,booked[r.id]);
      assert(r.crossed<=r.capacity-r.stock);
      assert.equal(r.crossed===r.capacity,r.exhaustedAt!=null);
      assert.equal(r.stock===0,r.strippedAt!=null);
      removed+=r.capacity-r.stock;
      // Both empty scout and loaded carrier must traverse every parent
      // segment. The scout observes two wait ticks and a turn before walking.
      if(r.surveyedAt===t-3||r.cutAt===t){
        const route=[];
        let length=0;
        for(let p=r;p.id;p=rooms[p.parent]){route.push(-p.id);length+=p.length}
        const carrying=r.cutAt===t;
        const a=ants[(carrying?r.firstAnt:r.scout)-1];
        assert.deepEqual(a.route.slice(0,route.length),route);
        const ticks=Math.ceil(length/(a.speed*(carrying ? .88 : 1)));
        arrivals.set(r.id+(carrying?'gate':'report'),t+ticks);
      }
      if(r.gateAt===t)assert.equal(arrivals.get(r.id+'gate'),t);
      if(r.reportedAt===t)assert.equal(arrivals.get(r.id+'report'),t);
      if(r.id!==97){
        assert.equal(r.known,r.reportedAt!=null);
        if(!r.known){
          assert.equal(r.stock,r.capacity);
          assert.equal(r.reserved,0);
          assert.equal(r.bookedAt,undefined);
        }
        if(r.surveyedAt===t){
          assert.equal(grove.scout.id,r.scout);
          assert.equal(grove.scout.room,r.id);
          assert(!r.known);
        }
        if(r.reportedAt===t){
          assert(r.departedAt<r.surveyedAt&&r.surveyedAt<t);
          assert.equal(ants[r.scout-1].room,0);
          assert.deepEqual(grove.reports.at(-1),{t,ant:r.scout,room:r.id,stock:r.capacity});
        }
      }
      if(r.strippedAt&&!r.exhaustedAt)assert(!grove.scout&&!grove.canSearch());
    }
    if(r.type==='store'){
      assert.equal(r.stock,r.leaves.length);
      assert(r.stock+r.incoming<=72);
      leaves+=r.stock;
    }
    if(r.type==='garden'||r.type==='nursery')food+=r.stock;
    waste+=r.waste+(r.type==='waste'?r.stock:0);
  }
  assert.equal(removed,stats.harvested);
  assert.equal(cut.size,removed);
  assert.equal(crossed.size,grove.crossed);
  assert.equal(delivered.size,stats.delivered);
  assert.equal(stats.initialLeaves+removed,leaves+stats.processed);
  assert.equal(stats.initialFood+stats.processed,food+stats.meals);
  assert.equal(stats.initialWaste+stats.processed,waste+stats.composted);
  assert.equal(ants.length,1200+stats.born);
}

// A controlled delay isolates the first branch past an exhausted plant.
const manual=deepWorld(2027,{range:true});
for(let t=1;t<=9800;t++){
  world.tick();
  audit(t);
  if(t<=2100){
    if(t===1274)manual.grove.auto=false;
    manual.tick();
    if(t===1273){
      assert.deepEqual(manual.stats,stats);
      assert.deepEqual(manual.grove.reports,grove.reports);
    }
    if(t===1600){
      assert.equal(manual.stats.harvested,280);
      assert.equal(manual.grove.reports.length,2);
      assert(!manual.rooms[100].known&&rooms[100].known);
      assert(manual.grove.send()&&!manual.grove.send());
    }
    if(t===2100){
      assert.equal(manual.grove.reports.length,3);
      assert(manual.rooms[100].reportedAt>1600&&manual.rooms[100].gateAt>1600);
      assert(!manual.rooms[101].known);
    }
  }
  if(t===7200){
    assert.deepEqual([stats.harvested,stats.delivered,stats.meals,stats.born],[6122,5872,5634,698]);
    assert.equal(ants.filter(a=>a.moving).length,1837);
    assert.equal(rooms[107].stock,774);
  }
}
assert.equal(grove.reports.length,10);
for(const r of stands.slice(1)){
  assert(r.departedAt>=rooms[r.id-1].exhaustedAt);
  assert(r.reportedAt<=r.bookedAt&&r.bookedAt<r.cutAt&&r.cutAt<r.gateAt&&r.strippedAt<r.exhaustedAt);
  assert.equal(r.crossed,r.capacity);
}
assert(!grove.send()&&!grove.scout);
assert.equal(stats.delivered,6896);
assert.equal(stats.processed,stats.delivered+stats.initialLeaves);
assert.equal(stats.meals,stats.processed+stats.initialFood);
assert.equal(stats.born,768);
for(const patch of rooms.slice(97)){
  assert(patch.gateAt<patch.storedAt);
  assert.equal(rooms[patch.firstStore].type,'store');
}
assert.equal(rooms[100].storedAt,1708);
assert.equal(rooms[100].firstStore,14);
assert.equal(trace.id,rooms[100].firstLeaf);
assert.deepEqual(trace.events.map(e=>[e.kind,e.t,e.ant,e.room]),[
  ['harvest',1501,594,100],['store',1708,594,14],['collect',1778,600,14],
  ['process',1809,600,15],['nurse',1945,699,15],['cleaner',1972,383,15],
  ['feed',2006,699,11],['meal',2009,0,11],['dump',2037,383,12],['compost',2040,0,12],
]);
console.log('Range · 11 finite stands, 10 scout reports, 6,896 gate crossings, 768 emergences and manual delay verified.');
