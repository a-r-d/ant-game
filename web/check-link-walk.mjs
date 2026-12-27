// Independent gallery navigation checks. Add --long for a real excavation.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','link','world','walk'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepLayout,deepLink,deepWalk,deepWorld,deepPoint}=new Function(source+
  '\nreturn {deepLayout,deepLink,deepWalk,deepWorld,deepPoint}')();
const near=(a,b)=>assert(Math.abs(a-b)<1e-6,a+' differs from '+b);
const samePoint=(a,b)=>{near(a.x,b.x);near(a.y,b.y)};

// Relax real arcs both ways. No shared ancestry or special-case shortcut
// calculation, so this checks the route planner independently.
function distances(rooms,from){
  const d=rooms.map(()=>Infinity);d[from]=0;
  let changed=true;
  while(changed){
    changed=false;
    for(const r of rooms){
      if(!r.id||!r.open||r.blocked||r.type==='patch'&&!r.known)continue;
      const a=r.parent,b=r.join??r.id;
      if(d[b]>d[a]+r.length){d[b]=d[a]+r.length;changed=true}
      if(d[a]>d[b]+r.length){d[a]=d[b]+r.length;changed=true}
    }
  }
  return d;
}

for(const seed of [2027,1,53]){
  const rooms=deepLayout(seed,true,false,true,true,true),link=deepLink(rooms);
  assert(link&&!link.open);
  rooms.push(link);
  const {id,parent:a,join:b,length}=link;
  if(seed===2027)assert.deepEqual([a,b,id],[84,122,228]);
  const ford=rooms[220],piper=rooms[217];
  ford.known=true;
  ford.ford={closed:false,d:ford.length/2,stop:ford.length/2-42};
  const walk=deepWalk(rooms,{ford:ford.ford});
  const exits=from=>walk.neighbors(from).map(r=>r.id);
  assert(!exits(a).includes(b)&&!exits(b).includes(a));
  assert(!walk.canGo(id)&&!walk.start(id)&&!walk.go(id));
  const old=distances(rooms,a)[b];
  assert(old>length&&walk.start(a)&&walk.go(b));
  const before=walk.update(1,15);
  near(before.remaining,old-15);
  link.progress=.99;
  assert(!exits(a).includes(b));
  link.progress=1;link.open=true;
  // The visitor keeps an existing itinerary until a new request.
  assert.deepEqual(walk.pose(),before);
  assert(walk.update(1,old-15).room===b);
  assert(exits(a).includes(b)&&exits(b).includes(a));
  assert(!walk.canGo(id)&&!walk.start(id)&&!walk.go(id));
  assert.deepEqual(walk.neighbors(id),[]);
  const snapshot=JSON.stringify(rooms);
  for(const start of [a,b,rooms[a].parent,rooms[b].parent,0,ford.id]){
    const expected=distances(rooms,start);
    for(const [to,total] of expected.entries()){
      if(!Number.isFinite(total)||to===start)continue;
      assert(walk.start(start)&&walk.go(to));
      near(walk.pose().remaining,total);
    }
  }
  for(const [start,to] of [[a,b],[b,a]]){
    assert(walk.start(start)&&walk.go(to));
    assert.equal(walk.pose().edge,id);near(walk.pose().remaining,length);
    const p=walk.update(.5,length);
    assert(p.edge===id&&p.room===start&&p.next===to&&p.destination===to&&!p.surface);
    samePoint(p,deepPoint(link,length/2));
    const held=walk.update(4,0);
    assert(!walk.go(id)&&!walk.start(id));assert.deepEqual(walk.pose(),held);
    assert(walk.reverse());samePoint(p,walk.pose());assert.equal(walk.pose().next,start);
    assert(walk.reverse());samePoint(p,walk.pose());assert.equal(walk.pose().next,to);
    const end=walk.update(.5,length);
    assert(!end.moving&&end.room===to&&end.previous===start);
    samePoint(end,rooms[to]);assert(walk.reverse());assert.equal(walk.pose().destination,start);
    assert.equal(walk.update(1,length).room,start);
    // Change target on the link, first continuing, then turning back.
    assert(walk.go(to));const on=walk.update(.25,length);
    for(const dest of [rooms[to].parent,0,rooms[start].parent,to]){
      const d=distances(rooms,dest);
      assert(walk.go(dest));samePoint(on,walk.pose());
      near(walk.pose().remaining,Math.min(on.distance+d[a],length-on.distance+d[b]));
    }
    // A mixed route enters through one bend and leaves through another.
    assert(walk.start(rooms[start].parent)&&walk.go(rooms[to].parent));
    let seen=false,past=walk.pose();
    for(let i=0;past.moving;i++){
      assert(i<4000);
      const next=walk.update(.1,30);
      seen||=next.edge===id;
      assert(![next.room,next.next,next.destination,next.previous].includes(id));
      assert(Math.hypot(next.x-past.x,next.y-past.y)<=3.000001);
      assert(Math.abs(next.angle-past.angle)<=.265001);
      near(past.remaining-next.remaining,Math.min(3,past.remaining));
      past=next;
    }
    assert(seen&&past.room===rooms[to].parent);
  }
  // No route to an unknown plant. Closing the ford still stops the
  // observer at this bank. Turning back can reach an underground room.
  assert(walk.start(a)&&!walk.go(218)&&walk.go(ford.id));
  const away=walk.pose().remaining;
  walk.update(1,away-ford.length+20);
  ford.ford.closed=true;
  const bank=walk.update(100,30);
  assert(bank.flooded&&bank.fordClosed&&!walk.canGo(ford.id));
  assert(walk.reverse()&&walk.update(100,30).room===piper.id);
  assert(walk.go(b)&&walk.update(1000,30).room===b);
  ford.ford.closed=false;assert(walk.canGo(ford.id));
  assert.equal(JSON.stringify(rooms),snapshot);
}

if(process.argv.includes('--long')){
  const w=deepWorld(2027,{link:true}),{rooms}=w,link=rooms[w.link.room];
  const v=deepWalk(rooms,w.grove);
  assert(v.start(link.parent)&&v.go(link.join));
  const on=v.update(1,20);
  assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2)&&w.setLink(true));
  while(!link.open&&w.time<2500){
    assert(!v.neighbors(link.parent).some(r=>r.id===link.join));
    w.tick();
  }
  assert(link.open&&link.work===link.need&&link.openedAt===w.time);
  assert.deepEqual(v.pose(),on);
  assert(v.neighbors(link.parent).some(r=>r.id===link.join));
  assert(v.go(link.join));samePoint(v.pose(),on);
  near(v.pose().remaining,20+link.length);
  const p=v.update(1,21);
  assert.equal(p.edge,link.id);near(p.distance,1);
  assert.equal(v.update(1,link.length).room,link.join);
  console.log('Walkable at breakthrough',w.time,'after',link.work,'soil deliveries');
}
console.log('Crosscut opening, shortest routes, redirection, mixed walks and ford passed.');

// A second entrance adds a second non-tree arc. Walkers may use the
// new trail in either direction after discovery and excavation.
{
  const w=deepWorld(2027,{east:true}),rooms=w.rooms;
  const {room,spur}=w.east,walk=deepWalk(rooms,w.grove);
  assert(!walk.canGo(room)&&!walk.canGo(spur));
  const gate=rooms[room],road=rooms[spur];
  gate.open=true;
  assert(walk.canGo(room)&&!walk.neighbors(room).some(r=>r.id===road.join));
  for(const r of rooms){r.open=true;if(r.type==='patch')r.known=true}
  assert(walk.neighbors(room).some(r=>r.id===road.join));
  assert(!walk.canGo(spur)&&!walk.canGo(228));
  const stops=[0,84,122,181,192,217,218,221,room];
  for(const from of stops){
    const reference=distances(rooms,from);
    for(const to of stops){
      if(from===to)continue;
      assert(walk.start(from)&&walk.go(to));
      near(walk.pose().remaining,reference[to]);
      walk.update(reference[to]/20+.1);
      assert.equal(walk.room,to);
    }
  }
  assert(walk.start(221)&&walk.go(room));
  const trip=walk.update(3);
  assert(trip.surface&&trip.edge===spur&&trip.dir===-1);
  assert(walk.reverse());walk.update(4);assert.equal(walk.room,221);
}
