// Exercise a single session including both project and renewal actions.
// This script uses the same JS as the browser, without a live storage slot.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','trace','memory'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume}=new Function(source+'\nreturn {deepMemory,deepResume}')();

function audit(w){
  const {ants,rooms,renewal:r,works:p,stats:s}=w;
  const booked=rooms.map(()=>({crew:0,eggIncoming:0,reserved:0,removal:0,incoming:0}));
  let active=0,tired=0,diners=0,leaf=0,food=0,eggs=0,waste=0;
  for(const a of ants){
    if(a.retiredAt){
      assert(!a.src&&!a.dst&&!a.route&&!a.moving&&!a.cargo&&!a.tired&&!a.egg&&!a.local);
      assert.equal(a.job,'retired');
      continue;
    }
    active++;
    if(a.tired)tired++;
    if(a.cargo==='egg')eggs++;
    if(a.cargo==='leaf')leaf++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
    if(!a.src||a.job==='scout')continue;
    const from=booked[a.src.id],to=booked[a.dst.id];
    if(a.job==='courier'){to.eggIncoming++;continue}
    if(a.job==='digger'){from.crew++;continue}
    if(a.job==='diner')diners++;
    else to.incoming++;
    if(!a.cargo)from[a.job==='cleaner'?'removal':'reserved']++;
  }
  assert.equal(w.history.current().population,active);
  assert.equal(active,r.active);
  assert.equal(active+r.retired,ants.length);
  assert.equal(active+r.retired,2400+s.born);
  assert.equal(r.pending.length+r.assigned,r.retired);
  assert.equal(s.tired,tired);assert.equal(s.dining,diners);
  let cap=2400;
  for(const room of rooms){
    for(const [key,n] of Object.entries(booked[room.id]))assert.equal(room[key]??0,n,key+' at '+room.id);
    assert(room.stock>=room.reserved&&room.reserved>=0);
    assert(room.work+room.crew<=room.need);
    if(room.type==='patch'){
      if(room.reserved)assert(w.grove.verified(room));
    }else if(room.type==='nursery'){
      if(room.open)cap+=48;
      food+=room.stock;
      eggs+=room.brood+(room.clutch?.length||0);
      assert.equal(room.eggs.length,room.brood);
      assert(room.stock+room.incoming<=16&&room.brood+room.eggIncoming<=16);
    }else if(room.type==='garden'){
      food+=room.stock;waste+=room.waste;
      assert(room.stock+room.incoming<=48&&room.waste+room.incoming<=32);
      assert(room.removal<=room.waste);
    }else if(room.type==='store'){
      leaf+=room.stock;
      assert.equal(room.stock,room.leaves.length);
      assert(room.stock+room.incoming<=72);
    }else if(room.type==='waste'){
      waste+=room.stock;
      assert(room.stock+room.incoming<=48);
    }
  }
  assert.equal(eggs+s.born,w.queen.initial+w.queen.laid);
  assert(active+eggs<=cap);
  assert.equal(food+s.meals+s.adultMeals,s.initialFood+s.processed);
  assert.equal(waste+s.composted,s.initialWaste+s.processed);
  assert.equal(leaf+s.processed,s.initialLeaves+s.harvested);
  assert.equal(p.stage,p.sites.find(site=>!rooms[site.room].open)?.room??-1);
  if(p.enabled)assert.equal(w.priority,-1);
  if(!rooms[108].open)assert(!p.leaf&&!p.deposit&&!rooms[108].deliveries);
}
function until(w,end){
  while(w.time<end){
    w.tick();
    if(w.time%60===0)audit(w);
  }
  audit(w);
}

const combined=deepMemory({mode:'rainLiving',seed:2027}),w=combined.world;
assert(w.works&&w.renewal&&w.grove.ford);
assert(w.prioritize(26));assert(w.setProject(true));
assert.equal(w.priority,-1);assert(!w.prioritize(26));
assert(w.setReserveBrood(true));assert(w.care(true));assert(w.laying(false));assert(w.relay(false));
until(w,10);
const crew=w.ants.filter(a=>a.job==='digger'&&a.src?.id===100);
assert(crew.length);
const jobs=JSON.stringify(crew);
assert(w.setProject(false));assert(w.prioritize(26));
assert.equal(jobs,JSON.stringify(crew));
assert(w.setProject(true));assert.equal(w.priority,-1);
until(w,120);
assert(w.renewal.retired>0&&w.renewal.assigned===0&&!w.queen.laid);
assert(w.laying(true));assert(w.setReserveBrood(false));assert(w.care(false));assert(w.relay(true));
assert(combined.scout());assert(combined.scout());
until(w,180);
assert(w.renewal.first.egg);
function restore(session,branch){
  const raw=session.save({branch,room:5,inside:true});
  const clone=deepResume(raw);
  assert.equal(clone.save(clone.view),raw);
  assert.deepEqual(clone.world.renewal,session.world.renewal);
  assert.deepEqual(clone.world.works,session.world.works);
  assert.deepEqual(clone.world.history.samples,session.world.history.samples);
  assert.deepEqual(clone.world.history.orders,session.world.history.orders);
  audit(clone.world);
  return clone;
}
const again=restore(combined,'works');
until(again.world,240);until(w,240);
assert.equal(again.save(),combined.save());
restore(again,'renewal');
const dry=deepMemory({mode:'rangeLiving'}).world;
assert(dry.works&&dry.renewal&&!dry.grove.ford);
console.log('Combined orders, project continuity, active workers, ledgers, capacities and replay passed.');

if(process.argv.includes('--long')){
  // A fixed deadline distinguishes active staffing from lifetime births.
  // Use the same actual orders that the player can issue at dawn.
  for(const [project,reserve,opened,active,tired,passed] of [
    [false,false,undefined,2444,1024,false],
    [true,false,756,2442,1022,false],
    [true,true,756,2469,1208,true]
  ]){
    const m=deepMemory({mode:'rainLiving',seed:2027}),g=m.world;
    if(project)assert(g.setProject(true));
    if(reserve)assert(g.setReserveBrood(true));
    assert.deepEqual(g.preparation,{deadline:1200,result:null});
    until(g,1199);
    assert.equal(g.preparation.result,null);
    g.tick();audit(g);
    const snapshot={t:1200,open:opened!==undefined,active,guava:true,tired,passed};
    assert.deepEqual(g.preparation.result,snapshot);
    assert.equal(g.stats.tired,tired);
    assert.equal(g.rooms[103].openedAt,opened);
    assert.equal(g.renewal.active,active);
    assert.equal(g.rooms[220].reportedAt,483);
    assert.equal(g.history.samples.at(-1).population,active);
    until(g,1220);
    assert.deepEqual(g.preparation.result,snapshot);
    if(project&&reserve){
      until(g,1270);assert(g.grove.ford.closed);
      assert(g.laying(false));assert(g.care(true));assert(g.setProject(false));
      const paused=restore(m,'renewal');
      assert.deepEqual(paused.world.preparation.result,snapshot);
      const laid=g.queen.laid;
      for(const system of [g,paused.world]){
        until(system,1340);
        assert.equal(system.queen.laid,laid);
        assert(system.laying(true));assert(system.setProject(true));
        assert(system.setReserveBrood(false));
        until(system,1420);
        assert.notEqual(system.renewal.active,active);
        assert.deepEqual(system.preparation.result,snapshot);
      }
      assert.equal(m.save(),paused.save());
    }
  }
  // Two goals met exactly. Waiting for the final cutting delayed the
  // scout; a future report cannot retroactively pass this deadline.
  const late=deepMemory({mode:'rainLiving',seed:2027}),g=late.world;
  assert(g.setProject(true));assert(g.laying(false));assert(g.relay(false));
  until(g,600);assert(g.laying(true));until(g,1200);
  const miss={t:1200,open:true,active:2450,guava:false,tired:208,passed:false};
  assert.equal(g.rooms[103].openedAt,905);
  assert(!g.rooms[220].known);
  assert.deepEqual(g.preparation.result,miss);
  until(g,1270);
  assert.deepEqual(g.preparation.result,miss);
  console.log('Living colony deadline, flood orders and active population passed.');
}
