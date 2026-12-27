import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
function create(bypass=false){
  const w=deepWorld(2027,{narrows:true});
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  if(bypass)w.setBypass(true);
  return w;
}

assert.throws(()=>deepWorld(11,{narrows:true}),RangeError);
assert.equal(deepWorld(2027,{shoots:true}).narrows,undefined);
function trial(enabled){
  const w=create(enabled),p=w.rooms[217],n=w.narrows;
  assert(!w.setBypass(enabled)&&!w.setBypass(1));
  const timings=[],queued=new Map(),arrivals=new Set();
  let both=0,occupied=0;
  for(let i=1;i<=370;i++){
    const active=n.active;
    const choice=!active&&n.inbound.length&&n.outbound.length?
      (n.last===-1?n.outbound:n.inbound)[0]:null;
    w.tick();
    if(choice){assert.equal(n.active,choice);both++}
    const ids=new Set([...n.inbound,...n.outbound]);
    assert.equal(ids.size,n.inbound.length+n.outbound.length);
    assert(!ids.has(n.active));
    let uncut=0,carried=0,owner=0;
    for(const a of w.ants){
      if(a.job!=='forager'||!a.src)continue;
      if(a.cargo){
        assert.equal(a.cargo,'leaf');carried++;
      }else if(a.src===p)uncut++;
      if(a.squeeze===2){owner++;assert.equal(n.active,a.id)}
      if(a.squeeze===3){
        assert(enabled&&a.distance>=108&&a.distance<212&&a.dir===1&&!a.cargo);
        if(a.distance>=144&&a.distance<=176)occupied++;
      }
      if(a.edge===217&&a.distance>144&&a.distance<176)assert(a.squeeze===2||a.squeeze===3);
      assert.equal(ids.has(a.id),a.squeeze===1);
      if(a.squeeze===1){
        assert.equal(a.edge,217);
        assert(a.route&&a.dst.incoming>0);
        if(n.inbound.includes(a.id)){
          assert(a.dir===-1&&a.cargoId&&a.distance>=176);
          const key=[a.id,a.src.id,a.dst.id];
          if(!queued.has(a.cargoId))queued.set(a.cargoId,key);
          assert.deepEqual(queued.get(a.cargoId),key);
        }else assert(a.dir===1&&!a.cargo&&a.distance<=144);
      }
    }
    assert.equal(owner,Number(!!n.active));
    assert.equal(p.reserved,uncut);
    assert(p.stock>=p.reserved);
    assert.equal(w.stats.harvested,w.stats.delivered+carried);
    assert.equal(w.stats.harvested,w.rooms.reduce((n,r)=>n+(r.type==='patch'?r.capacity-r.stock:0),0));
    for(const a of w.ants)if(a.lastDrop===i&&queued.has(a.lastCargo)){
      const [id,,to]=queued.get(a.lastCargo);
      if(a.id===id&&a.lastRoom===to)arrivals.add(a.lastCargo);
    }
    if(i===200||i===300)timings.push([w.grove.crossed,w.stats.delivered]);
  }
  assert.equal(n.passedIn,48);
  assert.equal(arrivals.size,w.stats.delivered);
  assert.equal(n.passedOut+n.diverted,48);
  assert.equal(queued.size,48);
  assert.equal(occupied>0,enabled);
  assert.equal(both>0,!enabled);
  const t=n.first;
  assert.equal(t.ant,5102);
  assert.equal(t.from,217);assert.equal(t.to,77);
  assert.deepEqual([t.cargoId,t.pickupAt,t.queuedAt,t.enteredAt,t.exitedAt,t.gateAt,t.deliveredAt],
    enabled?[533,27,43,44,45,52,118]:[530,26,42,43,44,51,117]);
  if(enabled){
    const b=n.bypass;
    assert.equal(b.ant,t.ant);assert.equal(b.cargoId,t.cargoId);
    assert.deepEqual([b.enteredAt,b.exitedAt,b.pickupAt,b.gateAt,b.deliveredAt],[8,13,27,52,118]);
  }else assert.equal(n.bypass,null);
  console.log({enabled,timings,wait:n.wait,peak:n.peak,exhausted:p.exhaustedAt,arrived:arrivals.size});
  return [timings,n.wait,n.peak,p.exhaustedAt];
}
assert.deepEqual(trial(false),[[[25,9],[48,32]],1806,21,290]);
assert.deepEqual(trial(true),[[[40,9],[48,43]],245,10,257]);
