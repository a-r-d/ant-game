import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','director'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepDirector}=new Function(src+'\nreturn {deepWorld,deepDirector}')();
function until(w,t){while(w.time<t)w.tick()}
function sweep(w,n=20){
  const d=deepDirector(w),shots=[];
  let last=-5;
  for(let i=0;i<n;i++){
    const s=d.next();
    assert(d.stillValid(s));
    assert(s.title&&s.detail&&s.seconds>=9&&s.seconds<=20);
    if(s.kind){
      assert(i-last>=5);last=i;
      assert.equal(s.room,s.kind==='bridge'?220:0);
      assert(!s.ant);
      if(s.kind==='bridge')assert(w.rooms[s.room].known);
      if(s.kind==='overlook'||s.kind==='aerial')
        assert(w.rooms[s.trail].known&&w.rooms[s.trail].parent===0);
    }else if(s.ant)assert(!w.ants[s.ant-1].retiredAt);
    else assert(w.rooms[s.room].open);
    shots.push(s);
  }
  return shots;
}
// Reproduce a full live opening from the gallery link. No tick or order
// belongs to the camera, even when Next is pressed repeatedly on pause.
const w=deepWorld(2027,{cistern:true});
w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);w.setCistern(3000);
until(w,310);
const snapshot=()=>JSON.stringify([w.time,w.stats,w.cistern,w.ants.map(a=>
  [a.room,a.edge,a.distance,a.x,a.y,a.job,a.cargo,a.cargoId,a.wait,a.target,a.route])]);
const before=snapshot(),shots=sweep(w);
assert.equal(snapshot(),before);
assert.deepEqual(shots,sweep(w));
assert(shots.some(s=>s.kind==='strata'));
assert(shots.some(s=>s.kind==='overlook'));
assert.equal(shots[0].kind,'aerial');assert.equal(shots[0].trail,218);
const live=deepDirector(w),open=live.next();
until(w,310+open.seconds);
const young=live.next();
assert.equal(young.ant,6013);
assert.equal(w.ants[6012].firstCargoId,1202);
assert(live.stillValid(young));
until(w,w.time+young.seconds);
const bed=live.next();
assert.equal(bed.ant,72);
assert.equal(w.ants[71].job,'tender');
until(w,350);
assert(!live.stillValid(bed));

// Isolate brief events without replaying several hours of unrelated
// jobs. The selector has to survive a new cargo type without a caption.
const f=deepWorld(2027,{east:true}),garden=f.rooms.find(r=>r.type==='garden'&&r.open);
const piper=f.rooms[217],cassia=f.rooms[221],gate=f.rooms[229],spur=f.rooms[230];
f.time=1400;
function fixture(a){
  f.ants.splice(0,f.ants.length,{id:1,room:0,speed:20,edge:217,dir:-1,
    distance:200,route:[-217,1],step:0,cargoId:900,moving:true,src:piper,dst:garden,...a});
  return deepDirector(f);
}
function find(d,title){
  for(let i=0;i<10;i++){
    const s=d.next();
    if(s.title===title){assert(d.stillValid(s));return s}
  }
  assert.fail('Missing '+title);
}
let d=fixture({job:'collector',cargo:'water',drop:{}});
const water=find(d,'Rain for the gardens');
f.ants[0].drop=null;
assert(!d.stillValid(water));
find(fixture({job:'collector',cargo:'water',edge:garden.id,dir:1,distance:0,drop:{}}),'Rain for the comb');
find(fixture({job:'clearer',cargo:'waste',piece:{id:6}}),'Clearing the Piper trail');
f.highway.opened=1;
find(fixture({job:'forager',cargo:'leaf'}),'On the cleared lane');
fixture({job:'unlisted',cargo:'unknown',edge:garden.id,dir:1,distance:0});
sweep(f);
const hidden=fixture({job:'scout',edge:221,dir:1,src:cassia,route:[221],distance:0});
for(let i=0;i<12;i++){
  const s=hidden.next();
  assert(!s.ant&&s.trail!==221&&!s.detail.includes('Cassia'));
}
cassia.known=spur.open=gate.open=true;
d=fixture({job:'forager',src:cassia,cargo:'leaf',edge:230,route:[-230,-229],eastTrip:{length:3297,oldLength:5380}});
const east=d.next();
assert.equal(east.title,'The east entrance');
f.ants[0].eastTrip.enteredAt=1401;
assert(!d.stillValid(east));
console.log('Live aerial, first load, tending, collectors, highway, east gate and private scout checks passed.');
if(process.argv.includes('--long')){
  const b=deepWorld(1,{timber:true});
  b.setTimber(true);
  until(b,1358);
  const crew=deepDirector(b),work=crew.next();
  assert.equal(work.title,'Building across the flood');
  assert.equal(b.ants[work.ant-1].cargo,'twig');
  until(b,1500);
  assert(!crew.stillValid(work));
  const quiet=deepDirector(b),bank=find(quiet,'The Guava ford');
  assert.equal(bank.kind,'bridge');
  const held=find(quiet,'Holding the cutting');
  assert(b.ants[held.ant-1].bankAt);
  until(b,1552);
  assert(!quiet.stillValid(bank));
  const deck=deepDirector(b).next();
  assert.equal(deck.title,'Over the new bridge');
  assert.equal(deck.ant,685);
  console.log('Timber crew, banks and first paid crossing passed.');
}
