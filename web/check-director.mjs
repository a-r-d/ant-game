import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=['layout','world','director'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepDirector}=new Function(src+'\nreturn {deepWorld,deepDirector}')();
function until(w,t){while(w.time<t)w.tick()}
function sequence(w){
  const d=deepDirector(w),titles=new Set(),shots=[];
  assert.equal(d.stillValid(null),false);
  for(let i=0;i<12;i++){
    const s=d.next();
    shots.push(s);titles.add(s.title);
    assert(s.title&&s.detail&&s.seconds>=9&&s.seconds<=20);
    assert(d.stillValid(s));
    if(s.ant){
      const a=w.ants[s.ant-1];
      assert.equal(s.room,-1);
      assert(a.route&&(a.cargo||a.job==='scout'));
    }else{
      const r=w.rooms[s.room];
      assert(r.open&&r.type!=='patch');
    }
  }
  assert(titles.size>=6);
  for(const title of ['Among the brood','Deep galleries','The leaf shelves'])assert(titles.has(title));
  return shots;
}
for(const options of [{},{fork:true},{giant:true},{season:true}]){
  const w=deepWorld(2027,options);
  until(w,55);
  assert.deepEqual(sequence(w),sequence(w));
}

// In the ordinary grove the next scout sets out before her stand is known.
const grove=deepWorld(2027,{grove:true});
until(grove,326);
const flight=deepDirector(grove),out=flight.next(),scout=grove.grove.scout;
assert.equal(out.ant,scout.id);
assert.equal(out.room,-1);
assert(!scout.src.known);
assert(flight.stillValid(out));
for(let t=0;t<120&&flight.stillValid(out);t++)grove.tick();
assert(!flight.stillValid(out));
assert(!scout.src.known);

const w=deepWorld(2027,{queen:true});
const d=deepDirector(w);
assert.equal(d.next().room,w.queen.room);
until(w,600);
// Snapshot the entire serializable state including routes and cargo, then
// continue ticking with the original handles to catch stale camera locks.
const before=JSON.stringify(w);
sequence(w);
const live=deepDirector(w),cross=live.next(),egg=live.next();
assert.equal(before,JSON.stringify(w));
assert.equal(cross.ant,1028);
const carrier=w.ants[cross.ant-1],courier=w.ants[egg.ant-1];
assert.equal(carrier.cargoId,2149);
assert.equal(courier.cargo,'egg');
until(w,613);
assert(live.stillValid(cross));
until(w,614);
assert.equal(carrier.gateCargo,2149);
assert(!live.stillValid(cross));
until(w,620);
assert(!live.stillValid(egg));
assert.equal(courier.lastCargo,1244);

const dining=deepWorld(2027,{sustain:true});
until(dining,43);
const dinner=deepDirector(dining);
const visit=Array.from({length:12},()=>dinner.next()).find(s=>s.title==='A worker’s meal');
assert(visit&&dinner.stillValid(visit));
assert.equal(dining.ants[visit.ant-1].job,'diner');
until(dining,107);
assert(!dinner.stillValid(visit));

const quiet=deepDirector({ants:[],rooms:[w.rooms[0],scout.src],time:0});
assert.equal(quiet.next().room,0);
console.log('Live director passed across legacy, grove, fork, giant, season and queen expeditions.');
