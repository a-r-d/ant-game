import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const build=new Function(src+'\nreturn deepWorld')();
function create(link=true){
  const w=build(2027,link?{link:true}:{mature:true});
  w.setShuttle(96);w.setDistrict(2);w.setBalance(4);w.setTending(2);
  return w;
}
const w=create(),p=w.link,r=w.rooms[p.room],{site}=p;
assert.deepEqual([r.parent,r.join,r.need],[84,122,49]);
assert(!r.open&&!p.enabled&&!w.prioritize(r.id));
assert(w.setProject(true));assert(!w.setLink(true));assert(w.setProject(false));
assert(!w.setLink('yes'));assert(w.setLink(true));assert(!w.setProject(true));
assert(!w.setLink(true)&&!w.prioritize(100)&&!w.prioritize(r.id));
// Trace actual booked routes in both directions. A link edge joins two
// real rooms. It does not create a second copy of the east chamber.
function checkLoad(a){
  const trip=a.linkTrip;
  assert.equal(trip.ant,a.id);assert.equal(trip.cargoId,a.cargoId);
  assert.equal(a.cargo,trip.cargo);assert.notEqual(a.cargo,'soil');
  assert.equal(a.src.id,trip.from);assert.equal(a.dst.id,trip.to);
  assert(trip.pickupAt>=p.excavated&&trip.length<trip.oldLength);
  if(!a.route)return;
  let room=trip.from,length=0,crossings=0;
  for(const edge of a.route){
    const q=w.rooms[Math.abs(edge)],to=q.join??q.id;
    assert(q.open);
    assert.equal(room,edge>0?q.parent:to);
    room=edge>0?to:q.parent;
    length+=q.length;
    if(q===r){crossings++;assert.equal(Math.sign(edge),trip.dir)}
  }
  assert.equal(crossings,1);assert.equal(room,trip.to);
  assert.equal(Math.round(length),trip.length);
}
let previous,entered=false;
for(let t=1;t<=1211;t++){
  if(t===954)previous=w.ants.filter(a=>a.route&&a.cargo).map(a=>[a,a.route,a.cargoId]);
  w.tick();
  assert(r.work+r.crew<=r.need);
  if(t<954){
    assert(!r.open&&p.excavated===null&&p.crossings===0&&!p.departure);
    if(r.work)assert(r.progress*r.length<r.length-w.rooms[r.join].rx-36);
    if(t%50===0)for(const a of w.ants)if(a.route?.some(e=>Math.abs(e)===r.id)){
      assert.equal(a.job,'digger');assert.equal(a.src,r);
    }
  }else{
    assert(r.open&&!p.enabled&&p.excavated===954&&r.progress===1);
    assert.equal(r.crew,0);assert.equal(r.work,r.need);
    assert.equal(r.traffic,p.crossings);
    assert(p.loaded<=p.planned&&p.loaded<=p.crossings);
    if(t===954){
      let retained=0;
      for(const [a,path,id] of previous)if(a.cargoId===id&&a.route){
        assert.equal(a.route,path);retained++;
      }
      assert(retained>50);assert(!w.setLink(true));
    }
    if(t%20===0)for(const a of w.ants)if(a.linkTrip)checkLoad(a);
  }
  if(t>=994&&t<1211){
    const a=w.ants[2817];assert.equal(a.linkTrip,p.departure);
    assert.equal(a.cargoId,2431);
    if(t>=1083&&t<1115){assert.equal(a.edge,r.id);entered=true}
  }
}
assert(entered);
assert.deepEqual(site.seam,{ant:1297,t:431});
assert.deepEqual([site.first.bookedAt,site.arrival.t,site.pickup.pickupAt,site.soil.deliveredAt,site.final.deliveredAt],
  [1,94,98,147,954]);
assert.deepEqual(p.departure,{ant:2818,from:129,to:78,cargo:'leaf',cargoId:2431,pickupAt:994,
  oldLength:4087,length:3064,dir:-1,enteredAt:1083,exitedAt:1115,deliveredAt:1211});
assert.deepEqual(p.first,{ant:2171,from:84,to:122,cargo:'waste',cargoId:4561,pickupAt:1028,
  oldLength:4496,length:445,dir:1,enteredAt:1029,exitedAt:1051,deliveredAt:1051});
assert.deepEqual([p.crossings,p.loaded,p.planned],[101,12,22]);
// Off preserves the mature simulation. Releasing a crew after one tick
// permits only outstanding reservations to reach the face and vault.
const v=create(),base=create(false),cut=v.rooms[v.link.room];
for(let i=0;i<50;i++){v.tick();base.tick()}
assert.deepEqual(v.stats,base.stats);assert.equal(cut.crew,0);assert.equal(cut.work,0);
assert(v.setLink(true));v.tick();assert(v.setLink(false));
const booked=cut.work+cut.crew;
assert(booked>0&&booked<cut.need);
for(let i=0;i<300;i++){
  v.tick();assert.equal(cut.work+cut.crew,booked);assert(!cut.open);
}
assert(cut.work>0);assert(v.setLink(true));
console.log('Crosscut opened after',r.need,'loads. Both directions and',p.crossings,'completed crossings verified.');
