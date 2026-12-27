// Optional full-hour simulation regression for ?deep=city&pantry&dining.
// From web/, run node check-full-hour.mjs. No storage, network or browser.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world'].map(k=>
  readFileSync(new URL('./src/deep-'+k+'.js',import.meta.url),'utf8')).join('\n');
const deepWorld=new Function(src+';return deepWorld')();
const w=deepWorld(2027,{pantry:true});
assert(w.setShuttle(96)&&w.setBalance(4)&&w.setDistrict(2)&&w.setTending(2));
assert(w.setCistern(3000)&&w.setCatchment(50)&&w.setHighway(true)&&w.setEast(true)&&w.setTimber(true));
assert(w.setMinims(true)&&w.setPantry(true)&&w.setDispatch(true));
assert(!w.narrows.enabled&&w.shoots.target===0&&!w.reserveBrood&&w.dispatch.floor===2);

function stats(w){
  const s=w.stats,N=w.rooms.filter(r=>r.type==='nursery'&&r.open),G=w.rooms.filter(r=>r.type==='garden'&&r.open),S=w.rooms.filter(r=>r.type==='store'&&r.open);
  const sum=(A,k)=>A.reduce((v,r)=>v+(r[k]||0),0);
  return {t:w.time,live:w.renewal.active,born:s.born,small:w.minims.born,retired:w.renewal.retired,cut:s.harvested,stored:s.delivered,proc:s.processed,extra:w.mature.extra,nursed:s.fed,eaten:s.meals,adult:s.adultMeals,
    missed:sum(N,'missedMeals'),hungry:N.filter(r=>r.hungrySince!=null).length,longest:Math.max(...N.map(r=>r.longestWait||0)),nursery:sum(N,'stock'),garden:sum(G,'stock'),leaf:sum(S,'stock'),dug:s.dug,open:s.opened,tired:s.tired,tiredSec:s.tiredSeconds};
}

function audit(w){
  const {rooms,ants,stats:s,pantry:p}=w;
  const booked=new Int32Array(rooms.length),incoming=new Int32Array(rooms.length),reserved=new Int32Array(rooms.length),eggIncoming=new Int32Array(rooms.length);
  let meals=0,spoil=0,crew=0,work=0,cut=0,opened=0,held=0,brood=0,partial=0;
  const loads=new Set();
  for(const a of ants){
    if(a.cargo){
      assert(a.cargoId&&!loads.has(a.cargoId));loads.add(a.cargoId);
      if(a.cargo==='food')meals++;
    }
    if(a.carving){
      const t=a.carving;
      assert(!a.retiredAt&&!a.minim&&a.job==='carver'&&t.ant===a.id);
      assert.equal(a.src.id,t.room);
      assert.equal(a.dst.id,t.to);
      assert.equal(a.dst.type,'waste');
      assert(!t.deliveredAt);
      crew++;booked[t.room]++;
      if(t.pickupAt){
        assert(a.cargo==='soil'&&a.cargoId===t.cargoId);
        assert(t.pickupAt>=t.arrivedAt&&t.arrivedAt>=t.bookedAt);
        held++;
      }else assert(!a.cargo);
    }
    if(!a.src)continue;
    if(a.job==='nurse'){
      incoming[a.dst.id]++;
      if(!a.cargo)reserved[a.src.id]++;
    }
    if(a.job==='diner')reserved[a.src.id]++;
    if(a.job==='courier')eggIncoming[a.dst.id]++;
  }
  for(const r of rooms){
    spoil+=r.spoil;
    if(r.type==='garden'){
      assert.equal(r.reserved,reserved[r.id]);
      assert(r.stock>=r.reserved);
      meals+=r.stock;
    }
    if(r.type!=='nursery')continue;
    const b=r.pantry;
    if(b){
      assert.equal(b.room,r.id);assert.equal(b.need,8);
      assert.equal(b.crew,booked[r.id]);
      assert(b.work<=b.cut&&b.work+b.crew<=b.need);
      assert.equal(!!b.openedAt,b.work===b.need);
      if(b.openedAt){assert(!r.queen&&r.id!==23);opened++}
      work+=b.work;cut+=b.cut;
    }
    assert.equal(incoming[r.id],r.incoming);
    assert.equal(eggIncoming[r.id],r.eggIncoming);
    assert(r.brood+r.eggIncoming<=16);
    assert.equal(r.brood,r.eggs.length);
    assert(r.stock>=0&&r.stock+r.incoming<=(b?.openedAt?32:16));
    meals+=r.stock;brood+=r.brood;
    for(const egg of r.eggs)partial+=egg.meals;
  }
  assert.equal(w.queen.initial+w.queen.delivered,brood+s.born);
  assert.equal(s.meals,partial+8*s.born-2*w.minims.born);
  assert.equal(s.initialFood+s.processed+w.mature.extra,meals+s.meals+s.adultMeals);
  assert(p.crew<=48);
  assert.equal(p.work,work);assert.equal(p.cut,cut);assert.equal(p.crew,crew);
  assert.equal(p.opened,opened);assert.equal(held,cut-work);
  assert.equal(spoil,s.dug);
}


// Trial observations, using actual brood servings and cumulative worker-seconds.
// above counts nursery-seconds with more than 16 portions present or promised.
// used counts only physical servings over 16. dry requires live brood and no food.
// idle counts portion-seconds in nurseries with neither brood nor eggs en route.
const keys='t live born small retired cut stored proc extra nursed eaten adult missed hungry longest nursery garden leaf dug open tired tiredSec cost highCrew carved openP above used dry idle'.split(' ');
const expected=[
  [60,6047,48,48,1,2,0,9,0,19,288,0,3,1,9,19,486,13,248,0,44,1065,2859,48,0,0,0,0,14,74],
  [120,6047,49,49,2,19,2,41,1,223,295,3,11,0,28,216,404,4,398,0,67,4529,5115,48,32,0,0,0,54,347],
  [300,6051,58,57,7,48,32,48,60,339,357,60,53,2,36,270,350,30,429,0,84,17766,7320,48,49,3,52,0,234,347],
  [600,6081,99,95,18,212,106,81,113,442,637,99,305,7,104,93,226,58,621,1,220,62373,19807,48,65,4,428,0,1315,347],
  [900,6105,144,135,39,321,243,182,244,679,955,154,1081,16,201,12,125,79,834,13,499,177594,34206,48,117,11,1244,0,4627,347],
  [1200,6134,193,176,59,571,335,295,470,1003,1258,210,2308,19,228,33,101,71,1067,18,866,368824,44099,48,159,14,2531,235,9825,347],
  [1800,6078,312,255,234,1220,790,622,1278,1832,2065,432,4718,16,296,55,186,191,1444,26,1942,1285798,54184,48,192,23,5791,328,20084,347],
  [2700,6170,531,289,361,2244,1693,1333,3095,3519,3758,1100,8564,19,296,49,343,339,1894,36,2426,3275494,63846,48,211,25,10686,561,36960,347],
  [3600,6247,792,342,545,3547,2872,2404,6050,5642,5698,2817,10766,6,296,232,497,397,2257,51,1540,5189460,69042,48,226,28,21996,1888,46979,347]
];
// Nursery ID, above, used, dry, idle and total missed feeding opportunities.
// The trial recorded 31 supplied rooms. #69 and #213 opened but stayed empty.
const byRoom=[
  [5,0,0,3068,0,716],
  [11,748,0,2853,0,669],
  [17,1595,0,2583,0,589],
  [23,0,0,2636,0,610],
  [29,153,0,833,0,188],
  [39,542,0,2516,0,582],
  [45,384,137,2426,0,556],
  [51,130,0,1935,26,444],
  [57,500,189,1672,50,385],
  [63,55,0,1437,0,338],
  [69,0,0,0,0,0],
  [74,2036,0,1771,0,379],
  [80,1493,68,1468,0,319],
  [86,1122,2,1011,0,217],
  [92,1050,82,1536,12,346],
  [98,469,183,1645,0,383],
  [104,0,0,105,0,25],
  [114,1447,132,1046,0,223],
  [120,1610,23,644,0,137],
  [126,991,0,650,0,141],
  [132,1017,141,512,14,115],
  [138,216,0,485,0,110],
  [149,709,0,1172,0,256],
  [155,981,0,1182,0,268],
  [161,1395,332,1173,78,269],
  [167,1000,133,860,4,199],
  [173,133,0,695,0,160],
  [183,556,43,2060,0,489],
  [189,260,0,2044,0,477],
  [195,618,151,1937,38,460],
  [201,667,272,1593,125,372],
  [207,119,0,1431,0,344],
  [213,0,0,0,0,0]
];
const nursery=w.rooms.filter(r=>r.type==='nursery');
const counts=nursery.map(r=>({id:r.id,above:0,used:0,dry:0,idle:0}));
const p=w.pantry;
let firstStock=null,maxStock=0,cost=0,highCrew=0;
for(const row of expected){
  while(w.time<row[0]){
    w.tick();
    cost+=p.crew;highCrew=Math.max(highCrew,p.crew);
    for(const [i,r] of nursery.entries()){
      if(!r.open)continue;
      const c=counts[i],total=r.stock+r.incoming;
      assert(total<=(r.pantry?.openedAt?32:16));
      if(total>16)c.above++;
      if(r.stock>16){
        c.used++;
        if(!firstStock){
          const carriers=w.ants.filter(a=>a.lastRoom===r.id&&a.lastDrop===w.time&&a.job==='nurse');
          firstStock=[w.time,r.id,...carriers.map(a=>[a.id,a.lastCargo])];
        }
      }
      if(!r.stock&&r.brood)c.dry++;
      if(!r.brood&&!r.eggIncoming)c.idle+=r.stock;
      maxStock=Math.max(maxStock,r.stock);
    }
    if(w.time%30===0||w.time<20||p.opening?.deliveredAt===w.time)audit(w);
  }
  const sum=k=>counts.reduce((n,c)=>n+c[k],0);
  const actual={...stats(w),cost,highCrew,carved:p.work,openP:p.opened,
    above:sum('above'),used:sum('used'),dry:sum('dry'),idle:sum('idle')};
  assert.equal(keys.length,row.length);
  for(const [i,key] of keys.entries())assert.equal(actual[key],row[i],'t='+w.time+' '+key);
  console.log('Matched',w.time,'seconds',actual.adult,'adult meals',actual.eaten,'brood meals',actual.missed,'missed');
}
const observed=counts.filter(c=>w.rooms[c.id].open).map(c=>
  [c.id,c.above,c.used,c.dry,c.idle,w.rooms[c.id].missedMeals]);
assert.deepEqual(observed,byRoom);
assert.deepEqual(firstStock,[1002,114,[4308,2892]]);
assert.equal(maxStock,26);
const {first,arrival,opening,extra}=p;
assert.deepEqual({first,arrival,opening,extra},{
  "first": {
    "ant": 99,
    "room": 92,
    "to": 93,
    "bookedAt": 1,
    "arrivedAt": 64,
    "pickupAt": 68,
    "cargoId": 1005,
    "deliveredAt": 114
  },
  "arrival": {
    "ant": 899,
    "room": 167,
    "to": 168,
    "bookedAt": 2,
    "arrivedAt": 34,
    "pickupAt": 38,
    "cargoId": 649,
    "deliveredAt": 80
  },
  "opening": {
    "ant": 3939,
    "room": 92,
    "to": 93,
    "bookedAt": 1,
    "arrivedAt": 71,
    "pickupAt": 75,
    "cargoId": 1045,
    "deliveredAt": 126
  },
  "extra": {
    "ant": 5301,
    "from": 75,
    "source": 9,
    "room": 17,
    "bookedAt": 249,
    "slot": 17,
    "pickupAt": 540,
    "cargoId": 1948,
    "deliveredAt": 657,
    "ahead": 0,
    "mealAt": 659,
    "egg": 1348
  }
});
console.log('Full hour passed',observed.length,'nurseries, first 17th shelf portion',firstStock);
