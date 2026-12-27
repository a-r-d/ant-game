// One worker per live assignment. The snapshot must never change a trip,
// re-open a closed route or expose an unreported patch.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','labor'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepLabor}=new Function(src+';return {deepWorld,deepLabor}')();
const row=(x,id)=>x.groups.find(g=>g.id===id);
const fixture=[
  ['forager','harvest'],['forager','transport','leaf'],['gardener','garden','leaf'],
  ['tender','garden'],['planter','garden','water'],['nurse','nurse','food'],
  ['courier','brood','egg'],['returning','brood'],['collector','water','water'],
  ['cleaner','clean','waste'],['digger','build','soil'],['carver','build','soil'],
  ['builder','build','twig'],['clearer','build','waste'],['backtrack','build'],
  ['scout','scout'],['diner','dine'],['returning','standby'],['nurse','rest']
];
const empty={time:40,rooms:[],ants:[]};
for(const [job,id,cargo] of fixture){
  const ant={id:1,job,cargo,moving:true,tired:true};
  if(id!=='rest')ant.src={id:1};
  if(id==='standby')ant.shuttle={returnedAt:4};
  const c=deepLabor({...empty,ants:[ant]});
  assert.equal(row(c,id).ant,1);
  assert.equal(c.groups.filter(r=>r.count).length,1);
  assert.equal(c.loaded,Number(!!cargo));
}
const pressure={...empty,rooms:[
  {id:0,open:true,type:'garden',stock:20,reserved:12,waste:31,incoming:1,growing:5},
  {id:1,open:true,type:'nursery',stock:0,brood:2,incoming:16,hungrySince:27},
  {id:2,open:true,type:'store',stock:21,reserved:2},
  {id:3,open:false,type:'nursery',stock:32,brood:99},
  {id:4,open:true,type:'patch',stock:500,known:false}],
  ants:[{id:1,job:'retired',retiredAt:7},{id:2,job:'nurse',src:{},cargo:'food',minim:true}],
  narrows:{inbound:[2],outbound:[]},crossing:{inbound:[],outbound:[2]},
  catchment:{basins:[{queue:[2]},{queue:[]}]}
};
const before=JSON.stringify(pressure),c=deepLabor(pressure);
assert.equal(JSON.stringify(pressure),before);
assert.equal(c.retired,1);assert.equal(c.active,1);assert.equal(c.minims,1);
assert.deepEqual(c.traffic,{ford:1,narrows:1,water:1});
assert.equal(c.garden.growing,5);assert.equal(c.garden.blocked,1);
assert.equal(c.garden.free,8);assert.equal(c.nursery.wait,13);assert.equal(c.nursery.capacity,16);
assert.deepEqual(c.signals.map(s=>s.id),['shelves','narrows','ford','garden','water']);
pressure.rooms[4].stock=1;assert.deepEqual(deepLabor(pressure),c);
pressure.rooms[1].pantry={openedAt:40};pressure.rooms[0].reserved=20;
const paid=deepLabor(pressure);
assert.equal(paid.nursery.capacity,32);assert.equal(paid.signals[0].id,'shortage');
function check(w){
  const v=deepLabor(w),alive=w.ants.filter(a=>!a.retiredAt);
  assert.equal(alive.length,v.active);
  assert.equal(v.active+v.retired,w.ants.length);
  for(const [key,test] of [['count',()=>true],['loaded',a=>a.cargo],['moving',a=>a.moving],['tired',a=>a.tired]]){
    const expected=alive.filter(test).length;
    assert.equal(v.groups.reduce((sum,g)=>sum+g[key],0),expected);
    assert.equal(key==='count'?v.active:v[key],expected);
  }
  for(const g of v.groups){
    if(!g.count){assert.equal(g.ant,0);continue}
    const ant=w.ants[g.ant-1];
    assert(ant&&!ant.retiredAt);
    const only=deepLabor({...empty,ants:[{...ant,id:1}]});
    assert.equal(row(only,g.id).count,1);
  }
  assert.equal(v.nursery.incoming,row(v,'nurse').count);
  return v;
}
for(const options of [{},{grove:true},{wild:true},{pantry:true}]){
  const w=deepWorld(2027,options);
  if(w.pantry){
    w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);w.setCistern(3000);
    w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
    w.setMinims(true);w.setPantry(true);
  }
  check(w);
  const end=w.pantry?300:20;
  for(let t=1;t<=end;t++){
    w.tick();
    if(t%10===0)check(w);
  }
  const state=JSON.stringify(w),v=check(w);
  assert.deepEqual(deepLabor(w),v);
  assert.equal(JSON.stringify(w)===state,true);
  if(w.pantry){
    assert.equal(v.active,6051);assert.equal(v.nursery.incoming,109);
    assert.equal(v.nursery.capacity,432);
    assert.equal(v.signals[0].room,11);assert.equal(v.signals[0].id,'shelves');
  }
}
console.log('Labor totals, live examples, pipeline and independence passed');
