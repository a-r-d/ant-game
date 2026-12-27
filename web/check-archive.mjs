// Local storage failures, slot isolation and deterministic replay. No browser writes.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','trace','memory','archive'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepArchive,deepCheck}=new Function(src+';return {deepMemory,deepResume,deepArchive,deepCheck}')();
const manual='leafcutters.expedition.v1',key=id=>'leafcutters.archive.v1.'+id;
const old='{"version":1,"mode":"rainMonsoon","seed":2027,"manual":false,"time":8,"orders":[],"view":{"ant":661,"room":-1,"inside":true,"branch":"monsoon","following":true,"wide":false},"state":1801341315,"pins":[661],"check":1508123368}';
const map=new Map([[manual,old],['unrelated','keep']]),writes=[];
let blocked=null,full=false;
const storage={
  getItem(k){if(blocked===k)throw Error();return map.get(k)??null},
  setItem(k,v){if(full)throw Error();writes.push(k);map.set(k,v)},
  removeItem(k){if(full)throw Error();writes.push(k);map.delete(k)}
};
const a=deepArchive(storage),rows=a.list();
assert.equal(rows.length,6);
assert(rows.every((r,i)=>r.slot===i+1&&r.status==='empty'));
const resume=query=>{
  const params=new URLSearchParams(query);
  return params.has('slot')?a.read(a.slot(params)):storage.getItem(manual);
};
assert.equal(resume('?deep=resume'),old);
for(const tail of ['','-1','0','7','1.0','01','1e0','+1','1%0a','1&slot=2','6&slot=6'])
  assert.throws(()=>resume('?deep=resume&slot='+tail));
for(const id of [1,6,0,7,1.1,null,'1',true,undefined]){
  assert.throws(()=>a.read(id));
  if(id!==1&&id!==6)assert.throws(()=>a.save(id,'Still here',old));
}
for(const name of ['','  ','x'.repeat(33),'x\n','a\u202eb',{},null])assert.throws(()=>a.save(1,name,old));
for(const raw of ['{',null,'x'.repeat(16385),old.replace('661','662')])assert.throws(()=>a.save(1,'Bad',raw));
const {check,...invalid}=JSON.parse(old);
invalid.orders.push([0,'shoots:2']);
assert.throws(()=>a.save(1,'Bad order',JSON.stringify({...invalid,check:deepCheck(invalid)})));
assert.deepEqual(writes,[]);
const live=deepMemory({mode:'rainShoots'});
assert(live.world.setShoots(4)&&live.togglePin(121));
live.world.tick();
const view={ant:121,branch:'shoots',following:true,inside:true},raw=live.save(view);
for(let id=1;id<=6;id++){
  const name='Nest '+id;
  const row=a.save(id,' '+name+' ',id===1?raw:old);
  assert.equal(row.name,name);
  assert.equal(row.status,'valid');
  assert.equal(row.pins,1);
  assert.deepEqual(row.record,JSON.parse(id===1?raw:old));
  assert.equal(resume('?deep=resume&slot='+id),id===1?raw:old);
}
assert.deepEqual(writes,rows.map(r=>key(r.slot)));
assert(live.world.setShoots(2));
live.world.tick();
const fork=deepResume(a.read(1)),legacy=deepResume(a.read(6));
assert.equal(fork.save(fork.view),raw);
assert.equal(legacy.save(legacy.view),old);
assert.equal(fork.world.shoots.target,4);
assert.equal(fork.world.time,1);
assert.deepEqual(fork.pins,[121]);
assert.equal(live.world.time,2);
assert.equal(live.world.shoots.target,2);
const before=new Map(map),first=a.list()[0];
assert.throws(()=>a.save(1,'Replace',old));
assert.throws(()=>a.save(1,'Stale',old,rows[0]));
assert.throws(()=>a.save(2,'Wrong',old,first));
assert.throws(()=>a.remove(1));
assert.throws(()=>a.remove(1,{...first}));
assert.throws(()=>a.remove(2,first));
assert.deepEqual(map,before);
full=true;
assert.throws(()=>a.save(1,'Full',old,first));
assert.throws(()=>a.remove(1,first));
assert.deepEqual(map,before);
full=false;
blocked=key(1);
assert.equal(a.list()[0].status,'unavailable');
assert.equal(a.list()[1].status,'valid');
assert.throws(()=>a.read(1));
assert.throws(()=>a.save(1,'Blocked',old,first));
assert.throws(()=>a.remove(1,first));
assert.deepEqual(map,before);
blocked=null;
const other=deepArchive(storage);
other.save(1,'Another tab',old,other.list()[0]);
assert.throws(()=>a.remove(1,first));
assert.throws(()=>a.save(1,'Changed',raw,first));
assert.equal(a.list()[0].name,'Another tab');
assert.equal(a.read(1),old);
for(const bad of ['',map.get(key(2)),map.get(key(1)).replace('Another tab','Damaged'),'x'.repeat(36001),'{']){
  map.set(key(1),bad);
  assert.deepEqual(a.list()[0],{slot:1,status:'broken'});
  assert.throws(()=>resume('?deep=resume&slot=1'));
  assert.throws(()=>a.save(1,'Unconfirmed',raw));
  assert.equal(map.get(key(1)),bad);
}
const repaired=a.save(1,'Repaired',raw,a.list()[0]);
assert.equal(a.read(1),raw);
assert(a.remove(1,repaired));
assert.equal(a.list()[0].status,'empty');
assert.throws(()=>resume('?deep=resume&slot=1'));
assert.throws(()=>a.remove(1,repaired));
map.set(key(1),'{');
assert(a.remove(1,a.list()[0]));
before.delete(key(1));
assert.deepEqual(map,before);
assert.deepEqual(writes.slice(6),Array(4).fill(key(1)));
assert.equal(resume('?deep=resume'),old);
assert(deepArchive(null).list().every(r=>r.status==='unavailable'));
console.log('Six independent slots, exact manual and pinned replay, malformed links, stale rows, corruption and storage failures passed');
