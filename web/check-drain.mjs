import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','trace','walk','memory'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepMemory,deepResume,deepEnvelope,deepCheck,deepWalk,deepPoint}=new Function(src+';return {deepMemory,deepResume,deepEnvelope,deepCheck,deepWalk,deepPoint}')();
const mode='rainDrain',view={branch:'drain',ant:99,inside:true,following:true};
function create(enabled=true,variant=mode){
  const s=deepMemory({mode:variant}),w=s.world;
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);w.setCistern(3000);
  w.setCatchment(50);w.setHighway(true);if(enabled)assert(w.setLink(true));
  w.setTimber(true);w.setMinims(true);w.setPantry(true);
  return s;
}

// The alternate use of #228 must never shift the eastern entrance or
// change a pre-existing crossing, walk or save.
const near=(x,y)=>assert(Math.abs(x-y)<1e-6);
const old='{"version":1,"mode":"rainPantry","seed":2027,"manual":false,"time":38,"orders":[[0,"crew:96"],[0,"relief:4"],[0,"district:2"],[0,"tend:2"],[0,"water:3000"],[0,"split:50"],[0,"clear"],[0,"east"],[0,"build"],[0,"minims"],[0,"pantry"]],"view":{"ant":899,"room":-1,"inside":true,"branch":"pantry","following":true,"wide":false},"state":155719505,"check":3199133492}';
const restored=deepResume(old);
assert.equal(restored.save(restored.view),old);
assert.deepEqual([restored.world.rooms[228].parent,restored.world.rooms[228].join],[84,122]);
assert(!restored.world.drain);
assert.throws(()=>restored.save(view));
assert.throws(()=>deepMemory({mode,seed:7}));
const session=create(),w=session.world,{drain:d,link:p,rooms:r,ants}=w;
const cut=r[228],garden=r[d.from],vault=r[d.to],v=deepWalk(r,w.grove);
assert.deepEqual([d.room,cut.parent,cut.join,cut.need,w.east.room,w.east.spur],[228,159,162,33,229,230]);
assert(!w.setEast(true)&&!w.setProject(true)&&!w.prioritize(228));
assert(!v.start(cut.id)&&v.start(garden.id)&&v.go(vault.id));
const oldLength=garden.length+r[160].length+vault.length;
near(v.route().remaining,oldLength);
assert.deepEqual(v.route().nodes.map(n=>n.id),[157,160,162]);
assert.equal(Math.round(oldLength),1015);assert.equal(Math.round(cut.length),294);
const legacy=v.capture();
for(const [a,b] of [[cut.points[0],garden],[cut.points.at(-1),vault]]){
  near(a.x,b.x);near(a.y,b.y);
}
for(let i=1;i<cut.points.length;i++){
  const a=cut.points[i-1],b=cut.points[i];
  assert(b.y>a.y&&b.d>a.d&&b.d-a.d<5.1);
  near(b.d-a.d,Math.hypot(b.x-a.x,b.y-a.y));
  for(const q of r){
    if(q===garden||q===vault||q===cut||q.type==='patch')continue;
    assert(Math.hypot((b.x-q.x)/(q.rx+40),(b.y-q.y)/(q.ry+40))>=1);
    for(const k of q.points)assert((k.x-b.x)**2+(k.y-b.y)**2>=73**2);
  }
}
// Suspension stops new assignments, not already booked loads.
const paused=create(),hold=paused.world;
for(let i=0;i<6;i++)hold.tick();
assert(hold.setLink(false));assert(hold.setEast(true));assert(!hold.setLink(true));
const paid=hold.rooms[228].crew;assert(paid>0);
while(hold.time<150)hold.tick();
assert.equal(hold.rooms[228].work+hold.rooms[228].crew,paid);
assert(!hold.rooms[228].open&&hold.link.crossings===0);
const walk={point:legacy,active:true,held:true,sky:'night'};
const checkpoint=paused.save({...view,walk});
const back=deepResume(checkpoint);
assert.equal(back.save({...back.view,walk:back.walk}),checkpoint);
assert(!back.world.link.enabled&&back.world.east.enabled);
assert(back.world.setEast(false)&&back.world.setLink(true));
function trip(a){
  const z=a.linkTrip;
  assert.equal(a.cargoId,z.cargoId);assert.equal(a.id,z.ant);
  assert(z.pickupAt>=p.excavated&&z.length<z.oldLength);
  let room=z.from,distance=0,cross=0;
  for(const edge of a.route){
    const child=r[Math.abs(edge)],end=child.join??child.id;
    assert(child.open);assert.equal(room,edge>0?child.parent:end);
    room=edge>0?end:child.parent;
    distance+=child.length;
    if(child===cut){cross++;assert.equal(Math.sign(edge),z.dir)}
  }
  assert.equal(cross,1);assert.equal(room,z.to);assert.equal(Math.round(distance),z.length);
}
function audit(){
  let crew=0,stock=24-w.highway.picked,spoil=0;
  for(const a of ants){
    if(a.src===cut){
      assert(a.job==='digger'&&!cut.open);
      crew++;
      if(a.cargo)assert.equal(a.cargo,'soil');
    }
    if(a.cargo==='waste')stock++;
    if(a.linkTrip)trip(a);
    if(!cut.open&&a.route?.some(edge=>Math.abs(edge)===cut.id))assert(a.src===cut);
  }
  for(const x of r){
    if(x.type==='waste')stock+=x.stock;
    if(x.type==='garden')stock+=x.waste;
    spoil+=x.spoil;
  }
  assert.equal(crew,cut.crew);
  assert.equal(spoil,w.stats.dug);
  assert.equal(stock+w.stats.composted,w.stats.initialWaste+w.stats.processed);
  assert.equal(cut.traffic,p.crossings);
  assert(p.loaded<=p.crossings&&p.loaded<=p.planned);
  assert(d.delivered<=d.crossed&&d.crossed<=d.planned);
  assert.equal(d.saved,721*d.delivered);
}
let before,prior,earlier,ahead,mealAt,egg;
const nursery=r[161];
const end=process.argv.includes('--long')?1335:850;
for(let t=1;t<=end;t++){
  if(t===494)before=ants.filter(a=>a.route&&a.cargo).map(a=>[a,a.route,a.cargoId]);
  if(t===774){
    prior=nursery.stock;
    earlier=ants.filter(a=>a.id<6024&&a.job==='nurse'&&a.dst===nursery&&a.cargo==='food');
  }
  const meals=nursery.meals,head=nursery.eggs[0];
  w.tick();
  // Meals precede deliveries each tick. Earlier arrivals in this same
  // second are processed by worker ID, including deliveries to full shelves.
  if(t===774){
    ahead=prior-(nursery.meals-meals)+earlier.filter(a=>a.lastDrop===t).length;
    assert.equal(ants[6023].lastCargo,2371);
    assert.equal(ants[6023].lastRoom,161);
  }else if(t>774&&!mealAt&&nursery.meals>meals){
    if(ahead)ahead--;
    else{mealAt=t;egg=head.id}
  }
  assert(cut.crew<=12&&cut.work+cut.crew<=33);
  if(t%25===0||t===494)audit();
  if(t<494){
    assert(!cut.open&&cut.work<cut.need&&!p.crossings&&!d.planned);
    assert(cut.progress*cut.length<cut.length-vault.ry-36);
  }else if(t===494){
    assert(cut.open&&cut.progress===1&&!cut.crew&&!p.enabled);
    assert.equal(cut.work,33);assert.equal(p.excavated,t);
    assert.equal(d.crewSeconds,5014);
    assert(!w.setLink(true));
    assert.deepEqual(v.capture(),legacy);
    near(v.route().remaining,oldLength);
    assert(v.go(vault.id));
    near(v.route().remaining,cut.length);
    const mid=v.update(.5,cut.length),q=deepPoint(cut,cut.length/2);
    near(mid.x,q.x);near(mid.y,q.y);assert.equal(mid.edge,228);
    let kept=0;
    for(const [a,path,id] of before)if(a.route&&a.cargoId===id){assert.equal(a.route,path);kept++}
    assert(kept>10);
  }
}
assert.deepEqual([p.site.first.bookedAt,p.site.arrival.t,p.site.pickup.pickupAt,
  p.site.soil.deliveredAt,p.site.seam.t,p.site.final.deliveredAt],[2,71,75,125,330,494]);
const f=p.departure;
assert.deepEqual([f.ant,f.cargoId,f.from,f.to,f.pickupAt,f.enteredAt,f.exitedAt,f.deliveredAt,f.oldLength,f.length],
  [6024,2371,159,161,724,725,740,774,1171,962]);
if(end>=1334){
  const g=d.first;
  assert.deepEqual([g.ant,g.cargoId,g.pickupAt,g.enteredAt,g.exitedAt,g.deliveredAt,g.compostedAt],
    [4427,5820,1308,1309,1331,1331,1334]);
}
console.log('Paid service gallery at',end,'seconds',p.crossings,p.loaded,{mealAt,egg},d);
