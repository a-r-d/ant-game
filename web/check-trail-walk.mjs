import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','walk'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepWalk,deepPoint}=new Function(source+'\nreturn {deepWorld,deepWalk,deepPoint}')();
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' differs from '+y);
function until(w,t){while(w.time<t)w.tick()}
const w=deepWorld(2027,{wild:true,rain:true}),{rooms,grove}=w;
const gate=0,piper=217,inga=218,guava=220,avocado=225,ford=grove.ford;
const observer=()=>deepWalk(rooms,grove),visitor=observer();
const exits=v=>v.neighbors().filter(r=>r.type==='patch').map(r=>r.id);
assert(!deepWalk(rooms).go(piper));
assert.deepEqual(exits(visitor),[piper]);
assert(visitor.canGo(piper)&&!visitor.canGo(inga));
assert(!visitor.start(inga)&&!visitor.go(inga));
const before=JSON.stringify(w);
assert(visitor.start(23)&&visitor.go(piper));
let p=visitor.pose(),passedGate=false;
while(p.moving){
  p=visitor.update(.125,20);
  if(p.room===gate&&p.surface)passedGate=true;
}
assert(passedGate&&p.surface&&visitor.room===piper);
assert(visitor.reverse()&&visitor.update(99).room===0);
assert.equal(JSON.stringify(w)===before,true);

// A real survey is private on the return leg, then the already-running
// observer gains a new exit on the exact tick of the report.
until(w,145);
assert(rooms[inga].surveyedAt&&!rooms[inga].known);
assert(!visitor.go(inga));assert.deepEqual(exits(visitor),[piper]);
w.tick();assert.equal(rooms[inga].reportedAt,146);
assert(visitor.canGo(inga));assert.deepEqual(exits(visitor),[piper,inga]);
assert.deepEqual(Object.keys(visitor.neighbors().find(r=>r.id===inga)).sort(),
  ['id','known','level','name','parent','type']);
assert(!visitor.canGo(avocado));

// An exhausted route stays public, but information about a new crop
// remains private. A descendant can never bypass its unknown parent.
{
  const trial=deepWorld(77,{season:true,rain:true}),r=trial.rooms;
  const a=deepWalk(r,trial.grove),water=trial.grove.ford;
  r[piper].flush={number:2,grewAt:4};
  r[avocado].known=true;
  assert(!trial.grove.verified(r[piper])&&a.canGo(piper));
  assert(!a.go(avocado)&&!a.start(avocado));
  water.closed=true;
  assert(a.start(piper)&&!a.pose().fordClosed);
  water.closed=false;
  r[guava].known=true;
  assert(a.start(guava)&&a.canGo(avocado));
  water.closed=true;
  assert(!a.go(gate)&&a.go(avocado));
  assert.equal(a.update(99).room,avocado);
  assert(a.canGo(guava)&&!a.canGo(piper)&&!a.canGo(23));
  assert(!a.pose().fordClosed);
}

function cross(from,to,d){
  const walk=observer();
  assert(walk.start(from)&&walk.go(to));
  const p=walk.update(1,d);
  assert(p.moving&&p.surface);
  return walk;
}
function banks(){
  const far=2*ford.d-ford.stop;
  const out=cross(piper,guava,100),back=cross(guava,piper,100);
  const reverse=cross(piper,guava,100),beyond=cross(piper,guava,ford.d+15);
  const wet=cross(piper,guava,ford.d-8),wetReturn=cross(guava,piper,rooms[guava].length-ford.d-8);
  const via=cross(gate,guava,10);
  const east=observer(),west=observer();
  assert(east.start(piper)&&west.start(guava));
  return ()=>{
    assert(ford.closed);
    const snapshot=JSON.stringify(w);
    assert(!observer().start(guava)&&!observer().go(guava));
    assert(!observer().pose().fordClosed);
    assert(east.pose().fordClosed&&west.pose().fordClosed);
    assert(!east.canGo(guava)&&!west.canGo(piper));
    assert(!east.neighbors().some(r=>r.id===guava));
    assert(!west.neighbors().some(r=>r.id===piper));
    assert(via.pose().fordClosed);
    assert.equal(beyond.update(99).room,guava);
    for(const [walk,bank] of [[out,ford.stop],[back,far],[reverse,ford.stop],
      [via,ford.stop],[wet,ford.stop],[wetReturn,far]]){
      const a=walk.pose(),b=walk.update(.1);
      assert(Math.hypot(a.x-b.x,a.y-b.y)<=2.00001);
      const held=walk.update(99),q=deepPoint(rooms[guava],bank);
      assert(held.moving&&held.flooded&&held.fordClosed&&held.speed===0);
      near(held.distance,bank);near(held.x,q.x);near(held.y,q.y);
      assert.deepEqual(walk.update(50),held);
      assert(!walk.go(held.destination));
    }
    assert(reverse.reverse());
    assert.equal(reverse.update(99).room,piper);
    assert.equal(snapshot===JSON.stringify(w),true);
    return [out,back];
  };
}
if(process.argv.includes('--long')){
  until(w,1269);
  const test=banks();
  w.tick();
  const [out,back]=test();
  until(w,1900);
  assert(out.pose().flooded&&back.pose().flooded);
  w.tick();
  assert.equal(out.update(99).room,guava);
  assert.equal(back.update(99).room,piper);
}else{
  // Short check with the normal forecast brought forward; all closures
  // and reopenings are still driven by the simulation's water calculation.
  until(w,600);
  Object.assign(ford,{start:551,crest:651,drain:700,end:800});
  const test=banks();
  w.tick();
  const [out,back]=test();
  until(w,751);
  assert.equal(out.update(99).room,guava);
  assert.equal(back.update(99).room,piper);
}
console.log('Surface walk, public reports, legacy routes, both banks, reversal and drainage passed.');
