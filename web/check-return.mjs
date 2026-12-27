// A visitor snapshot carries itinerary and heading only. The live map
// remains authoritative for geometry, openings, reports and water.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','link','world','walk'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepLayout,deepLink,deepWalk,deepWalkShape,deepWorld}=new Function(source+
  '\nreturn {deepLayout,deepLink,deepWalk,deepWalkShape,deepWorld}')();
const json=x=>JSON.parse(JSON.stringify(x));
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' differs from '+y);
function same(a,b){
  const p=a.pose(),q=b.pose();
  for(const k of ['x','y','angle','distance','remaining','speed'])near(p[k],q[k]);
  assert.deepEqual(a.capture(),b.capture());
  assert.deepEqual(a.route(),b.route());
}
function clone(a,make){
  const s=json(a.capture()),b=make();
  assert(deepWalkShape(s)&&b.restore(s));
  same(a,b);
  s.path.splice(0);s.room=999;
  same(a,b);
  return b;
}
function reject(a,s){
  const before=a.capture(),pose=a.pose();
  assert.equal(a.restore(s),false,JSON.stringify(s));
  assert.deepEqual(a.capture(),before);
  assert.deepEqual(a.pose(),pose);
}
for(const seed of [2027,33,91]){
  const rooms=deepLayout(seed,true,false,true,true,true);
  const make=()=>deepWalk(rooms,{}),v=make(),link=deepLink(rooms);
  rooms.push(link);
  const {id,parent,join}=link;
  const idle=clone(v,make);
  assert(idle.go(23)&&v.go(23));same(idle,v);
  v.update(5.75,20);
  const exposed=v.capture();exposed.path.length=0;
  assert(v.pose().moving&&v.capture().path.length);
  const before=clone(v,make);
  assert(v.reverse()&&before.reverse());
  assert(v.room===0&&v.pose().next===0);
  const back=clone(v,make);
  for(let i=0;i<28;i++){back.update(.2);v.update(.2);same(back,v)}
  assert(v.update(.15).room===0&&!v.pose().moving);
  const atGate=clone(v,make);
  assert(atGate.reverse()&&v.reverse());same(atGate,v);
  assert(v.start(23)&&v.go(217));
  const untilGate=v.pose().remaining-rooms[217].length;
  v.update(1,untilGate-10);
  const cross=clone(v,make);
  v.update(1);cross.update(1);same(v,cross);
  assert(cross.pose().surface&&cross.room===0);
  assert(cross.go(23));cross.update(.5);
  assert(!cross.pose().surface&&cross.room===0);
  clone(cross,make);
  // A shorter route opened during observation. The old walk stays intact.
  const t=make();assert(t.start(parent)&&t.go(join));t.update(.6);
  const original=t.capture();
  link.open=true;link.progress=1;
  const b=make();assert(b.restore(original));same(t,b);
  assert(b.pose().edge!==id&&b.go(join));b.update(1);
  assert.equal(b.pose().edge,id);
  for(const [a,c] of [[parent,join],[join,parent]]){
    assert(b.start(a)&&b.go(c));
    clone(b,make);
    b.update(.75);b.update(1,0);
    const mid=clone(b,make);
    assert(mid.pose().edge===id&&mid.reverse()&&b.reverse());same(mid,b);
    const again=clone(mid,make);again.update(60);
    assert.equal(again.room,a);clone(again,make);
    const through=mid.capture();link.open=false;
    reject(make(),through);link.open=true;
    link.blocked=true;reject(make(),through);link.blocked=false;
  }
}
{
  const rooms=deepLayout(2027,true,false,true,true,true);
  const visitor=deepWalk(rooms,{});visitor.go(23);visitor.update(2);
  const s=visitor.capture(),bad={...s};
  delete bad.speed;
  for(const x of [null,[],false,{},bad,{...s,x:0},{...s,path:null},{...s,path:[...s.path,s.path[0]]},
      {...s,path:[]},{...s,path:['1']},{...s,path:new Array(3)}, {...s,path:Array.from({length:231},(_,i)=>i)},
      {...s,edge:-1},{...s,room:1.1},{...s,room:'1'},{...s,angle:Infinity},{...s,speed:-.01},
      {...s,angle:1e30},{...s,speed:1e24},{...s,distance:NaN},{...s,distance:-1},
      {...s,previous:231},{...s,fresh:1},{...s,dir:0},{...s,dir:2}]){
    assert(!deepWalkShape(x));reject(visitor,x);
  }
  for(const change of [{edge:2},{room:23},{previous:23},{path:[1,23]},{path:[0]},{dir:-1},
      {distance:rooms[s.edge].length+1},{fresh:true,speed:0},{path:[1,0]},
      {path:[1,4,7,10,13,16,19,22,25,28]}])reject(visitor,{...s,...change});
  const closed=rooms.find(r=>!r.open&&rooms[r.parent].open);
  const other=deepWalk(rooms);assert(other.start(closed.parent));
  closed.open=true;assert(other.go(closed.id));other.update(1);
  closed.open=false;reject(visitor,other.capture());
}
// Open only the east-gate fixture geometry. This tests both optional
// arcs without requiring the entire paid construction timeline.
{
  const east=deepWorld(2027,{city:true}),r=east.rooms;
  const gate=r[east.east.room],spur=r[east.east.spur],link=r[east.link.room];
  for(const arc of [gate,spur,link]){arc.open=true;arc.blocked=false;arc.progress=1}
  r[218].known=r[spur.join].known=true;
  const make=()=>deepWalk(r,east.grove),a=make();
  for(const [from,to] of [[gate.id,spur.join],[spur.join,gate.id],[gate.parent,spur.join],[spur.join,gate.parent]]){
    assert(a.start(from)&&a.go(to));
    a.update(1,90);const next=clone(a,make);
    assert(next.reverse());next.update(.25);clone(next,make);
    assert.equal(a.update(600).room,to);clone(a,make);
  }
  assert(a.start(gate.id)&&a.go(spur.join));
  const s=a.capture();
  r[218].known=false;reject(make(),s);r[218].known=true;
  spur.open=false;reject(make(),s);spur.open=true;
  gate.blocked=true;reject(make(),s);gate.blocked=false;
  // Deterministic changes of course, holding and reversal across real geometry.
  let seed=417;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const destinations=r.filter(x=>a.canGo(x.id));
  for(let i=0;i<600;i++){
    if(i%4===0)a.go(destinations[Math.floor(rand()*destinations.length)].id);
    if(i%7===0)a.reverse();
    a.update(rand()*17,i%11===0?0:20);
    const b=clone(a,make),dt=rand()*8;
    a.update(dt);b.update(dt);same(a,b);
  }
}
// Real scout and real rising water. Bring forward the existing weather
// schedule after the Guava report for a short deterministic fixture.
const w=deepWorld(2027,{wild:true,rain:true}),{rooms,grove}=w;
const make=()=>deepWalk(rooms,grove),ford=grove.ford;
const snap=()=>JSON.stringify(w);
const v=make();assert(v.go(217));v.update(.5);
const secret=deepWalk(rooms,grove);
rooms[218].known=true;assert(secret.go(218));secret.update(1);rooms[218].known=false;
reject(v,secret.capture());
while(w.time<145)w.tick();
assert(!rooms[218].known);reject(v,secret.capture());
w.tick();assert(rooms[218].known);clone(secret,make);
while(w.time<600)w.tick();
assert(rooms[220].known);
const trips=[];
for(const [from,to,d] of [[217,220,90],[220,217,90],[0,220,20],
    [217,220,ford.d-8],[220,217,rooms[220].length-ford.d-8]]){
  const a=make();assert(a.start(from)&&a.go(to));a.update(1,d);
  trips.push([a,json(a.capture()),to]);
}
const far=make();assert(far.start(220));
Object.assign(ford,{start:551,crest:651,drain:700,end:800});
w.tick();assert(ford.closed);
const before=snap();
const west=clone(far,make);assert(!west.go(217)&&!west.go(0));
for(const [a,s,to] of trips){
  const b=make();assert(b.restore(s));same(a,b);
  assert(b.route().blocked&&!b.route().nodes.some(n=>n.id===to));
  assert(!b.go(to));
  a.update(.125);b.update(.125);same(a,b);
  a.update(150);b.update(150);same(a,b);
  const bank=clone(b,make);
  assert(bank.pose().flooded&&bank.pose().speed===0);
  near(bank.pose().distance,to===220?ford.stop:2*ford.d-ford.stop);
  bank.update(200);same(bank,b);
  assert(bank.reverse());assert.equal(bank.update(100).room,to===220?217:220);
}
assert.equal(before===snap(),true);
while(w.time<751)w.tick();
assert(!ford.closed);
for(const [a,,to] of trips){
  const b=clone(a,make);
  assert.equal(b.update(200).room,to);
}
console.log('Return checkpoints passed on reversal, entrance, both shortcuts, reports, both flooded banks and drainage.');
