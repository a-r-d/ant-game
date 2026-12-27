import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','world'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+'\nreturn deepWorld')();
const long=process.argv.includes('--long');
const only=process.argv.find(a=>a.startsWith('--mode='))?.slice(7);
function create(mode){
  const w=deepWorld(2027,mode===undefined?{shuttle:true}:{district:true});
  w.setBalance(4);w.setShuttle(96);
  if(mode)assert(w.setDistrict(mode));
  return w;
}
function audit(w){
  const s=w.stats,n=w.rooms.length,claims=new Int32Array(n),incoming=new Int32Array(n),removal=new Int32Array(n);
  let food=0,leaf=0,waste=0;
  for(const a of w.ants){
    if(a.cargo==='leaf')leaf++;
    if(a.cargo==='food')food++;
    if(a.cargo==='waste')waste++;
    if(!a.src)continue;
    assert(!a.retiredAt);
    if(a.job==='diner'){claims[a.src.id]++;continue}
    if(!['forager','gardener','nurse','cleaner'].includes(a.job))continue;
    assert(a.src.open&&a.dst.open);
    if(a.job==='forager')assert(a.src.known);
    incoming[a.dst.id]++;
    if(!a.cargo)(a.job==='cleaner'?removal:claims)[a.src.id]++;
  }
  for(const r of w.rooms){
    assert.equal(r.reserved,claims[r.id]);assert(r.reserved<=r.stock);
    assert.equal(r.incoming,incoming[r.id]);assert.equal(r.removal,removal[r.id]);
    if(r.type==='store'){leaf+=r.stock;assert.equal(r.stock,r.leaves.length)}
    if(r.type==='nursery'||r.type==='garden')food+=r.stock;
    if(r.type==='garden'){
      assert(r.waste>=r.removal&&r.waste+r.incoming<=32);
      waste+=r.waste;
    }
    if(r.type==='waste')waste+=r.stock;
    const cap={store:72,garden:48,nursery:16,waste:48}[r.type];
    if(cap)assert(r.stock+r.incoming<=cap);
  }
  assert.equal(s.initialFood+s.processed,food+s.meals+s.adultMeals);
  assert.equal(s.initialLeaves+s.harvested,leaf+s.processed);
  assert.equal(s.initialWaste+s.processed,waste+s.composted);
}
function metrics(w){
  const s=w.stats;
  const missed=w.rooms.reduce((n,r)=>n+(r.missedMeals||0),0);
  return [w.renewal.active,s.born,s.harvested,s.delivered,s.processed,s.meals,s.adultMeals,s.tired,missed];
}
const dawn=[
  [2453,133,2156,1914,1094,1158,247,1154,3710],
  [2454,135,2202,1977,1026,1162,248,1163,3701],
  [2503,184,2160,1874,1522,1535,487,756,3206]
];
const late=[
  [2628,1108,18849,18252,17801,9003,9094,960,77242],
  [2768,1248,20504,19784,19333,10087,9666,950,76145],
  [3000,1481,20913,20237,19669,11985,8133,1259,73332]
];
const journeys=[null,[1873,181,188,195,1930,182,195,2256,45,695,99,597],
  [211,204,200,195,2048,194,195,2414,51,819,108,617]];
for(const mode of only==null?[0,1,2]:[Number(only)]){
  const w=create(mode),control=!mode&&create();
  for(const invalid of [mode,'1',false,-1,3,1.5])assert.equal(w.setDistrict(invalid),false);
  for(let t=1;t<=(long?10800:1200);t++){
    w.tick();
    if(control&&t<=120){
      control.tick();assert.deepEqual(control.stats,w.stats);
      assert.deepEqual(control.shuttle,w.shuttle);
      assert.equal(w.district.first,null);
    }
    if(t%60===0)audit(w);
    if(mode&&t===7){
      const trip=w.district.first;
      assert.equal(trip.bookedAt,t);assert.equal(trip.mode,mode);
      assert(trip.distance+300<=trip.ordinaryDistance);
      assert.equal(w.ants[trip.ant-1].src.id,trip.source);
      assert.equal(w.ants[trip.ant-1].dst.id,trip.room);
    }
    if(t===1200){
      assert.deepEqual(metrics(w),dawn[mode]);
      if(mode){
        const f=w.district.first;
        assert.deepEqual([f.ant,f.from,f.source,f.room,f.distance,f.ordinarySource,f.ordinaryRoom,
          f.ordinaryDistance,f.pickupAt,f.cargoId,f.deliveredAt,f.mealAt],journeys[mode]);
      }
    }
  }
  if(long)assert.deepEqual(metrics(w),late[mode]);
  console.log('District dispatch',mode,w.time,metrics(w));
}
// Changing policy never redirects a worker already booked or loaded.
const v=create(2);
for(let t=1;t<=108;t++){
  v.tick();
  if(t===20)assert(v.setDistrict(1));
  if(t===52)assert(v.setDistrict(0));
  if(t>=7&&t<108){
    const a=v.ants[210];
    assert.equal(a.src.id,200);assert.equal(a.dst.id,195);
    if(t>=51)assert.equal(a.cargoId,v.district.first.cargoId);
  }
}
assert.equal(v.district.first.deliveredAt,108);
audit(v);
