import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','walk','lens','walk-eye'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWalk,deepLayout,deepPoint,deepWorld,deepWalkEye}=new Function(source+'\nreturn {deepWalk,deepLayout,deepPoint,deepWorld,deepWalkEye}')();
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);

// Independent breadth-first distances. Only actual open doors count,
// including where the surface patches share the same parent as the shafts.
function lengths(rooms,start){
  const result=new Map([[start,0]]);
  for(const [id,length] of result){
    for(const r of rooms){
      if(!r.open||r.type==='patch'||result.has(r.id))continue;
      if(r.parent===id)result.set(r.id,length+r.length);
      if(rooms[id].parent===r.id)result.set(r.id,length+rooms[id].length);
    }
  }
  return result;
}
for(const args of [[2027],[15,true],[42,true,false,true,true],[2027,true,false,true,true,true]]){
  const rooms=deepLayout(...args),before=JSON.stringify(rooms);
  const walk=deepWalk(rooms),open=[...lengths(rooms,0).keys()];
  const sealed=rooms.find(r=>!r.open&&rooms[r.parent].open);
  assert(!walk.reverse());
  for(const r of rooms)if(!open.includes(r.id)){
    assert(!walk.start(r.id)&&!walk.go(r.id));
    assert.deepEqual(walk.neighbors(r.id),[]);
  }
  for(const start of [0,open[1],open.at(-1)]){
    const expected=lengths(rooms,start);
    for(const [dest,total] of expected){
      if(dest===start)continue;
      assert(walk.start(start));assert(walk.go(dest));
      const p=walk.pose();
      near(p.remaining,total);
      assert.equal(p.destination,dest);
      const end=walk.update(total/35,35);
      assert.equal(end.room,dest);
      assert(!end.moving&&!end.remaining);
      near(end.x,rooms[dest].x);near(end.y,rooms[dest].y);
      assert(walk.neighbors().some(r=>r.id===end.previous));
      assert(walk.reverse());assert.equal(walk.pose().destination,end.previous);
    }
  }
  // Walk from one bank through the gate to another, at ordinary frame
  // cadence. An idle, rejected or redirected command never moves the eye.
  const first=rooms[0].id;
  const exits=walk.neighbors(first);
  assert.equal(exits.length,args[4]?6:4);
  const tip=branch=>{
    let id=branch.id;
    for(;;){
      const child=walk.neighbors(id).find(r=>r.parent===id&&r.type==='junction');
      if(!child)return id;
      id=child.id;
    }
  };
  const from=tip(exits[0]),to=tip(exits.at(-1));
  walk.start(from);walk.go(to);
  let p=walk.pose(),gate=false;
  const speed=31,dt=1/24;
  for(let i=0;p.moving;i++){
    assert(i<15000);
    const next=walk.update(dt,speed);
    near(p.remaining-next.remaining,Math.min(p.remaining,dt*speed));
    assert(Math.hypot(next.x-p.x,next.y-p.y)<=speed*dt+1e-6);
    assert(Math.abs(next.angle-p.angle)<=2.65*dt+1e-6);
    if(next.edge){
      const edge=rooms[next.edge],q=deepPoint(edge,next.distance);
      assert(edge.open&&edge.type!=='patch'&&next.distance>=0&&next.distance<=edge.length);
      assert.equal(next.next,next.dir>0?edge.id:edge.parent);
      near(q.x,next.x);near(q.y,next.y);
    }
    if(next.room===0)gate=true;
    p=next;
  }
  assert(gate&&p.room===to);
  walk.start();walk.go(from);
  const travel=walk.update(3,20);
  const held=walk.update(4,0);
  assert.deepEqual(held,{...travel,speed:0});
  assert(held.moving);
  for(const id of [sealed.id,-1,1.5,rooms.length,'2',NaN]){
    assert(!walk.go(id)&&!walk.start(id));assert.deepEqual(walk.pose(),held);
  }
  assert(walk.reverse());
  const back=walk.pose();
  assert.equal(back.room,0);assert.equal(back.next,0);
  near(back.remaining,60);near(back.x,held.x);near(back.y,held.y);
  assert(walk.reverse());assert.equal(walk.pose().next,held.next);
  assert(walk.go(to));
  near(walk.pose().remaining,60+lengths(rooms,0).get(to));
  assert.equal(walk.update(3,20).room,0);
  assert.equal(walk.pose().next,exits.at(-1).id);
  assert.equal(JSON.stringify(rooms),before);

  // The simulation may expose a new room while the visitor is inside.
  // Model that change on a separate layout without constructing a world.
  const changed=deepLayout(...args),visitor=deepWalk(changed);
  visitor.start(sealed.parent);
  assert(!visitor.go(sealed.id));
  changed[sealed.id].open=true;changed[sealed.id].progress=1;
  assert(visitor.neighbors().some(r=>r.id===sealed.id));
  assert(visitor.go(sealed.id));
  assert.equal(visitor.update(1,changed[sealed.id].length).room,sealed.id);
}
console.log('Gallery routes, curvature, pauses, turns, openings and immutability passed.');

// Arrive through a gallery excavated during this visit. The observer
// follows the same turns with the game clock running or frozen.
const w=deepWorld(),r=w.rooms[18],walk=deepWalk(w.rooms);
assert(walk.start(r.parent)&&!walk.go(r.id));
while(!r.open&&w.time<2000)w.tick();
assert(r.open&&r.work>=r.need&&walk.go(r.id));
const snapshot=JSON.stringify(w),lens=deepWalkEye(w.rooms);
while(walk.pose().moving){
  const p=walk.update(1/30);
  for(const ratio of [390/844,1152/768]){
    const f=lens.frame(p,ratio,1/30);
    assert(f.vp.every(Number.isFinite));
    near(f.eye[0],p.x);near(f.eye[2],p.y);
    assert(f.eye[1]>=4.65&&f.eye[1]<=6.14);
    assert.equal(f.tracked,0);
  }
}
assert.equal(walk.room,18);
const arrival=lens.frame(walk.pose(),1,1);
lens.orbit(1,-2);lens.zoom(1.5);
assert.notDeepEqual(lens.frame(walk.pose(),1,1).vp,arrival.vp);
lens.reset();
assert.deepEqual(lens.frame(walk.pose(),1,1),arrival);
assert.equal(snapshot,JSON.stringify(w));
console.log('Arrival through a newly dug gallery preserves all worker and cargo records.');
