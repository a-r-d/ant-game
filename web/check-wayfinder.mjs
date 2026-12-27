// Wayfinding observes an existing walk. Exercise topological changes
// directly so the suite needn't replay the entire construction campaign.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','link','world','walk'].map(n=>readFileSync(new URL(
  './src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepWalk}=new Function(source+'\nreturn {deepWorld,deepWalk}')();
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const w=deepWorld(2027,{city:true}),{rooms,grove}=w;
const f=grove.ford,piper=217,guava=220,avocado=225,inga=218,cassia=221;
const link=rooms[w.link.room],spur=rooms[w.east.spur];
const walk=deepWalk(rooms,grove);
assert.equal(walk.route().progress,1);
assert.equal(walk.route().bearing,null);
for(const id of [undefined,null,-1,999,inga,guava,spur.id,link.id]){
  assert.equal(walk.distanceTo(id),null);assert(!walk.go(id));
}
assert.equal(deepWalk(rooms).distanceTo(piper),null);
rooms[avocado].known=true;
assert.equal(walk.distanceTo(avocado),null);
assert(walk.go(piper));
const snapshot=walk.route();
assert(Object.isFrozen(snapshot)&&Object.isFrozen(snapshot.nodes)&&Object.isFrozen(snapshot.nodes[0]));
assert.deepEqual(Object.keys(snapshot.nodes[0]).sort(),['distance','edge','id','via']);
assert.throws(()=>snapshot.nodes[0].id=inga,TypeError);
assert.equal(snapshot.nodes[0].via,'trail');
assert.equal(snapshot.turn,null);near(snapshot.bearing,0);
for(const r of rooms)if(r.join==null){r.open=true;if(r.type==='patch')r.known=true}
const {parent:a,join:b}=link;
assert(walk.start(a)&&walk.go(b));
const before=walk.route();assert(before.remaining>link.length);
link.open=true;
assert.deepEqual(walk.route(),before);
near(walk.distanceTo(b),link.length);
spur.open=true;
const saved=JSON.stringify(rooms);
for(const [from,to,arc,via] of [[a,b,link,'crosscut'],[b,a,link,'crosscut'],
  [spur.parent,cassia,spur,'spur'],[cassia,spur.parent,spur,'spur']]){
  assert(walk.start(from)&&walk.go(to));
  const p=walk.update(arc.length/80,20),s=walk.route();
  assert.equal(s.nodes.length,1);assert.equal(s.nodes[0].via,via);
  near(s.progress,.25);near(s.remaining,.75*arc.length);
  near(walk.distanceTo(from),.25*arc.length);
  near(walk.distanceTo(to),.75*arc.length);
  assert.deepEqual(walk.pose(),p);
  assert(walk.reverse());near(walk.route().progress,.75);
  assert(Math.abs(walk.route().bearing)>2.5);
  assert.equal(walk.update(1,arc.length).room,from);
}
// Compare to an independently moving visitor with no route reads.
for(const [from,to] of [[84,154],[23,avocado],[cassia,95]]){
  const other=deepWalk(rooms,grove);
  for(const eye of [other,walk])assert(eye.start(from)&&eye.go(to));
  while(walk.pose().moving){
    const r=walk.route();
    assert(!r.blocked);
    near(r.remaining,walk.pose().remaining);
    near(r.nodes.at(-1).distance,r.remaining);
    assert.equal(r.nodes.at(-1).id,to);
    assert.equal(r.turn===null,r.nodes.length<2);
    if(r.turn!==null)assert(Math.abs(r.turn)<=Math.PI);
    for(let i=1;i<r.nodes.length;i++){
      const n=r.nodes[i];near(n.distance-r.nodes[i-1].distance,rooms[n.edge].length);
    }
    assert.deepEqual(walk.update(.5,60),other.update(.5,60));
  }
  assert.equal(walk.route().remaining,0);near(walk.distanceTo(to),0);
}
assert.equal(JSON.stringify(rooms)===saved,true);
assert.deepEqual(snapshot.nodes.map(n=>n.id),[piper]);
for(const [from,to,stop] of [[0,avocado,f.stop],[avocado,0,rooms[guava].length-(2*f.d-f.stop)]]){
  f.closed=false;
  assert(walk.start(from)&&walk.go(to));
  const r=walk.route();
  assert.equal(r.nodes[1].via,'ford');
  f.closed=true;
  const interrupted=walk.route();
  assert(interrupted.blocked);assert.equal(interrupted.nodes.length,1);
  near(interrupted.remaining,r.nodes[0].distance+stop);
  assert.equal(walk.distanceTo(to),null);
  assert(walk.update(1000).flooded);
  near(walk.route().remaining,0);assert.deepEqual(walk.route().nodes,[]);
  f.timber.openedAt=100;
  assert.equal(walk.route().nodes[0].via,'bridge');
  assert(!walk.route().blocked);near(walk.distanceTo(to),walk.route().remaining);
  assert.equal(walk.update(1000).room,to);
  f.timber.openedAt=null;
}
f.closed=false;assert(walk.start(piper)&&walk.go(guava));
walk.update(1,f.stop+8);f.closed=true;
near(walk.route().remaining,8);
assert(walk.update(1,20).flooded);
assert(walk.reverse());assert(!walk.route().blocked);
near(walk.route().remaining,f.stop);
console.log('Route snapshots, distances, shortcuts, reversals and two-bank flood checks passed');
