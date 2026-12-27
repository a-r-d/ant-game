// A walk observes a replayed colony. It must be optional for the older
// modules, preserve both active and parked visitors and fit a local archive.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8');
const base=['layout','link','world','trace','memory','archive'].map(source).join('\n');
const oldAPI=new Function(base+';return {deepResume,deepEnvelope}')();
const {deepMemory,deepResume,deepResumeAsync,deepWalk,deepEnvelope,deepCheck,deepArchive}=
  new Function(base+'\n'+source('walk')+';return {deepMemory,deepResume,deepResumeAsync,deepWalk,deepEnvelope,deepCheck,deepArchive}')();
const old='{"version":1,"mode":"rainPantry","seed":2027,"manual":false,"time":38,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"],[0,"minims"],[0,"pantry"]],"view":{"ant":899,"room":-1,"inside":true,"branch":"pantry","following":true,"wide":false},"state":155719505,"check":3199133492}';
for(const reader of [deepResume,oldAPI.deepResume]){
  const s=reader(old);
  assert.equal(s.walk,null);assert.equal(s.save(s.view),old);
}
const view={ant:0,room:0,inside:true,following:false,branch:'food',wide:false};
const s=deepMemory({mode:'rainPantry'}),w=s.world,walk=deepWalk(w.rooms,w.grove);
assert.equal(s.walk,null);
assert(walk.go(217));
walk.update(3,20);
const active={point:walk.capture(),held:true,active:true,sky:'night'};
const untouched=s.save(view),raw=s.save({...view,walk:active});
assert.equal(s.save(view),untouched);
assert.equal(JSON.parse(raw).state,JSON.parse(untouched).state);
assert.throws(()=>oldAPI.deepEnvelope(raw));
const restored=await deepResumeAsync(raw,async()=>{});
assert.deepEqual(restored.walk,active);assert.deepEqual(restored.view,view);
assert.equal(restored.save({...restored.view,walk:restored.walk}),raw);
const other=deepWalk(restored.world.rooms,restored.world.grove);
assert(other.restore(restored.walk.point));
assert.deepEqual(walk.update(.25,20),other.update(.25,20));
assert(walk.reverse());walk.update(.5,20);
for(const sky of [undefined,'day','dusk','cycle','night']){
  const paused={point:walk.capture(),held:false,active:false,...(sky?{sky}:{})};
  const saved=s.save({...view,walk:paused});
  const copy=deepResume(saved);
  assert.deepEqual(copy.walk,paused);
  assert.equal(copy.save({...view,walk:copy.walk}),saved);
}
function edited(edit){
  const {check,...data}=JSON.parse(raw);
  edit(data);
  return JSON.stringify({...data,check:deepCheck(data)});
}
for(const change of [
  d=>d.walk=null,d=>d.walk=[],d=>d.walk.held=1,d=>d.walk.active='false',d=>delete d.walk.held,
  d=>d.walk.sky='midnight',d=>d.walk.sky=null,d=>d.walk.unexpected=1,d=>d.unexpected=true,
  d=>d.walk.point.speed=-1,d=>d.walk.point.path=[217,217],d=>d.walk.point.extra=true,
  d=>d.walk.point.path=Array(231).fill(1),d=>d.walk.point.distance=null,
  d=>d.walk.point=deepWalk(w.rooms,w.grove).capture()
])assert.throws(()=>deepEnvelope(edited(change)));
assert.throws(()=>deepEnvelope(raw.replace('"night"','"day"')));
assert.throws(()=>deepEnvelope(raw.replace('"held":true','"held":false')));
// Shape-valid data still needs the actual survey and correct arc length.
for(const change of [
  p=>{p.edge=218;p.path=[218]},p=>p.distance=9999,p=>p.path=[217,1],
  p=>p.path=[217,220],p=>p.dir=-1,p=>p.room=11
]){
  const invalid=edited(d=>change(d.walk.point)),payload=deepEnvelope(invalid).walk;
  assert.throws(()=>s.save({...view,walk:payload}));
  assert.throws(()=>deepResume(invalid));
}
const gallery=deepMemory(),halls=deepWalk(gallery.world.rooms);
assert(halls.go(1));halls.update(1);
const walkOnly={active:true,held:false,point:halls.capture()};
const saved=gallery.save({...view,walk:walkOnly});
assert.deepEqual(deepResume(saved).walk,walkOnly);
// Full order log, eight pins and the longest available route at dawn.
const visitor=deepWalk(w.rooms,w.grove);
let longest=0,dest=0;
for(const r of w.rooms){
  const d=visitor.distanceTo(r.id);
  if(d>longest){longest=d;dest=r.id}
}
assert(visitor.go(dest));visitor.update(.371,20);
for(let i=1;i<=8;i++)assert(s.togglePin(i));
for(let i=0;i<512;i++)assert(w.setDistrict(i%2+1));
const record={point:visitor.capture(),active:false,held:true,sky:'night'};
const full=s.save({...view,walk:record});
const data=new Map(),a=deepArchive({getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)});
const row=a.save(6,'A'.repeat(32),full);
assert.equal(a.list()[5].status,'valid');
assert.equal(row.pins,8);assert.deepEqual(row.record.walk,record);
assert(full.length<=16384&&[...data.values()][0].length<=36000);
const back=deepResume(a.read(6));
assert.equal(back.save({...back.view,walk:back.walk}),full);
console.log('Visitor save and archive replay passed',full.length,[...data.values()][0].length);
