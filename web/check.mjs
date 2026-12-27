// End-to-end protocol test without a browser or npm dependencies.
// Uses a fresh native trace as the reference for the compiled Wasm worker.
import './check-deep.mjs';
import './check-lens.mjs';
import './check-night.mjs';
import './check-pantry.mjs';
import './check-labor.mjs';
import './check-dining.mjs';
import './check-clearance.mjs';
import './check-grade.mjs';
import './check-trace.mjs';
import './check-dig.mjs';
import './check-grove.mjs';
import './check-bridge.mjs';
import './check-deadwood.mjs';
import './check-memory.mjs';
import './check-sustain.mjs';
import './check-history.mjs';
import './check-geode.mjs';
import './check-walk.mjs';
import './check-return.mjs';
import './check-drain.mjs';
import './check-salt.mjs';
import './check-walk-save.mjs';
import './check-trail-walk.mjs';
import './check-works.mjs';
import './check-renewal.mjs';
import './check-living.mjs';
import './check-crossing.mjs';
import './check-paths.mjs';
import './check-balance.mjs';
import './check-shuttle.mjs';
import './check-district.mjs';
import './check-mature.mjs';
import './check-link.mjs';
import './check-cistern.mjs';
import './check-catchment.mjs';
import './check-strata-stats.mjs';
import './check-pulse.mjs';
import './check-second-storm.mjs';
import './check-second-rain-save.mjs';
import './check-pins.mjs';
import './check-mango.mjs';
import './check-shoot.mjs';
import './check-shoot-save.mjs';
import './check-archive.mjs';
import './check-wayfinder.mjs';
import './check-narrows.mjs';
import './check-narrows-save.mjs';
import './check-minim.mjs';
import './check-minim-save.mjs';
import './check-worker-record.mjs';
import './check-city.mjs';
import './check-city-save.mjs';
import './check-timber.mjs';
import './check-timber-save.mjs';
import './check-east.mjs';
import './check-east-save.mjs';
import './check-highway.mjs';
import './check-highway-save.mjs';
import './check-catchment-save.mjs';
import './check-cistern-save.mjs';
import './check-link-walk.mjs';
import './check-fork.mjs';
import './check-deep-range.mjs';
import './check-monsoon.mjs';
import './check-care.mjs';
import './check-giant.mjs';
import './check-wild-layout.mjs';
import './check-relay.mjs';
import './check-season.mjs';
import './check-deep-queen.mjs';
import './check-director.mjs';
import './check-cinema.mjs';
import './check-natal.mjs';
import { trackWilds, checkWildViews } from './check-wilds.mjs';
import { chartSurface, checkCanopyViews, checkCacaoTraffic } from './check-canopy.mjs';
import { trackBrood, checkNurses } from './check-brood.mjs';
import { checkVisitViews } from './check-visits.mjs';
import { checkCuttings, trackCultivation, checkCultivationViews } from './check-cultivation.mjs';
import { checkSanitation, trackSanitation, checkSanitationViews } from './check-sanitation.mjs';
import { checkInterior, trackInterior, checkPort } from './check-interior.mjs';
import { checkEntrance } from './check-entrance.mjs';
import { checkPassing, trackGrooves } from './check-passing.mjs';
import { checkSave } from './check-save.mjs';
import { checkJournal, checkSearch } from './check-journal.mjs';
import { checkProvisions } from './check-provisions.mjs';
import { checkRange, checkRangeStock, trackRange } from './check-range.mjs';
import { checkFrontier, trackExpansion } from './check-frontier.mjs';
import { checkAnnex, trackGarden } from './check-annex.mjs';
import { checkRoot, trackRoot } from './check-root.mjs';
import { checkRider } from './check-rider.mjs';
import { checkFeeding } from './check-feeding.mjs';
import { checkRefuse } from './check-refuse.mjs';
import { checkQueen } from './check-queen.mjs';
import { adapters, REPORTS, REPORT, PATCH_REPORT, HELICONIA, WINNER, CANOPY, PROCESSED, NURSERY_WORK,
  DIG, DIG_STRIDE, STORE, STORE_STRIDE, ROOT, ROOT_STRIDE, GARDEN, GARDEN_STRIDE, RANGE, STOCK, STOCK_STRIDE,
  INTERIOR, PORT, PORT_STRIDE, WILDS, WING, WING_STRIDE, VISITS, CULTIVATION, SANITATION,
  CANOPY_ROUTE, WASTE_BAY, bay, HEADER, meshCount, glade } from './check-bundle.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root,'web/dist');
const dir = mkdtempSync(join(tmpdir(),'leafcutter-parity-'));
const csv = (file,run='trace') => readFileSync(join(dir,run,file+'.csv'),'utf8').trim().split('\n').slice(1).map(line=>line.split(','));
const bundle=readFileSync(join(dist,'index.html'),'utf8');
const files=JSON.parse(bundle.match(/^const files=(.+);$/m)[1]);
const asset = name => Buffer.from(files[name],'base64');
function load(name) {
  return new WebAssembly.Instance(new WebAssembly.Module(asset('ant_'+name+'.wasm'))).exports;
}
try {
  const sim=load('worker'),client=load('client');
  assert.equal(client.version(),19);
  assert.equal(sim.begin(2027,0),client.version());
  const chart=chartSurface(),{loadRig,territory,localSlot,journalData,plantCamera}=adapters(bundle,undefined,chart);
  const poses=loadRig(client);
  const routes=['Home','Guava','Cecropia','Vine','Heliconia','Piper','Inga','Cacao'];
  const paused='lush_waste_bay-no-dig';
  const wasteBay=mode=>mode==='waste_bay'||mode==='lush_waste_bay'||mode===paused;
  const scenario=mode=>mode===paused?'lush_waste_bay':mode;
  const canopy=mode=>mode==='canopy'||mode==='lush_canopy'||wasteBay(mode);
  const cleans=mode=>mode==='sanitation'||mode==='lush_sanitation'||canopy(mode);
  const cultivates=mode=>mode==='cultivation'||cleans(mode);
  const visits=mode=>mode==='visits'||cultivates(mode);
  const wild=mode=>mode==='wilds'||mode==='lush'||visits(mode);
  const patchCount=mode=>canopy(mode)?7:wild(mode)?6:mode==='classic'?3:4;
  function advance(seconds,scene=client){
    const n=sim.advance(seconds);
    const frame=new Uint32Array(sim.memory.buffer,sim.buffer(),n);
    const input=scene.input();
    new Uint32Array(scene.memory.buffer,input,n).set(frame);
    assert(scene.accept(n));
    return frame;
  }
  const batches=()=>new Uint32Array(client.memory.buffer,client.counts(),meshCount);
  function firstFlightAfter(start) {
    const first=flights.find(row=>Number(row[0])>start);
    assert(first);
    const winners=flights.filter(row=>row[0]===first[0]);
    return [Number(first[0]),winners.reduce((mask,row)=>mask|(row[1]==='West'?1:2),0)];
  }
  // Scripted crowd uses the packed client and terrain without a simulation
  // snapshot. Check instance budgets against both graphics adapters.
  for(const time of [0,9,20,30,40,45,55,60]){
    const ptr=client.benchmark(time);
    const counts=batches(),drawn=counts[3]+counts[4],instances=counts.reduce((a,b)=>a+b,0);
    const status=new Uint32Array(client.memory.buffer,client.status(),7);
    assert.equal(status[0],1);
    assert.equal(status[4],1000);
    assert(drawn>0 && drawn<=1000);
    assert.equal(counts[24],0);
    if(time<10)assert.equal(drawn,1000);
    if(time>=20&&time<=40)assert.equal(status[2],1);
    if(time===60)assert.equal(status[2],0);
    assert(instances<=3584 && Math.max(...counts)<=1152);
    assert(new Float32Array(client.memory.buffer,ptr,instances*16).every(Number.isFinite));
  }
  client.control(0,0,0);
  function checkColony(frame,row,side,patches){
    const j=3+side*10, report=REPORTS+side*REPORT;
    const delivered=row.slice(16,20).map(Number);
    // Frontier traces append the new counter after all classic columns.
    if(patches>=4)delivered.push(+row[31]);
    if(patches>=6)delivered.push(+row[55],+row[56]);
    if(patches===7)delivered.push(+row[67]);
    assert.deepEqual([...frame.subarray(j,j+10)],[
      +row[2],+row[3],+row[9],+row[8],Math.round(+row[10]*300),delivered.reduce((a,b)=>a+b),
      +row[26],row[14]?routes.indexOf(row[14]):0,0,+row[12],
    ],'Colony snapshot at minute '+row[0]+' for '+row[1]);
    assert.equal(frame[PROCESSED+side],+row[20]);
    assert.equal(frame[NURSERY_WORK+side],Number(row[23])+Number(row[24])+Number(row[25]));
    const at=DIG+DIG_STRIDE*side;
    const dig=frame.subarray(at,at+DIG_STRIDE);
    assert.deepEqual([...dig],patches>=4?row.slice(32,36).map(Number):[10,0,0,0]);
    const store=frame.subarray(STORE+STORE_STRIDE*side,STORE+STORE_STRIDE*(side+1));
    assert.deepEqual([...store],patches>=4?row.slice(36,40).map(Number):[20,0,0,0]);
    const branch=frame.subarray(ROOT+ROOT_STRIDE*side,ROOT+ROOT_STRIDE*(side+1));
    assert.deepEqual([...branch],patches>=4?row.slice(40,46).map(Number):[0,0,0,0,0,0]);
    assert(branch[4]<=(delivered[4]??0),'A root load was not delivered to the nest');
    const garden=frame.subarray(GARDEN+side*GARDEN_STRIDE,GARDEN+(side+1)*GARDEN_STRIDE);
    const annex=patches>=4?row.slice(46,51).map(Number):[0,0,0,0,0];
    assert.deepEqual([...garden],[...annex,+row[6]]);
    assert(garden[4]<=frame[PROCESSED+side],'Second bed exceeded total leaf processing');
    const transiting=checkPort(frame,row,side);
    const atWing=WING+WING_STRIDE*side;
    const wing=[...frame.subarray(atWing,atWing+WING_STRIDE)];
    assert.deepEqual(wing,patches>=6?row.slice(57,60).map(Number):[0,0,0]);
    checkNurses(frame,row,side);
    const excavators=dig[1]+store[1]+garden[1]+wing[1]+bay(frame,side)[1];
    assert(excavators<=2);
    const cleaning=checkSanitation(frame,row,side);
    assert.equal(frame[j+1]-frame[j+2]-frame[j+3],Number(row[5])+Number(row[6])+Number(row[7])+excavators+transiting+cleaning);
    assert(frame[j+9]<=dig[0],'Brood exceeded the excavated space');
    assert(frame[report+2]<=store[0],'Leaf queue exceeded storage capacity');
    const committed=checkCuttings(frame,side);
    assert.equal(frame[j+5],frame[PROCESSED+side]+frame[report+2]+committed+Number(row[21]));
    assert.deepEqual([...frame.subarray(report,report+4)],[0,+row[13],+row[11],+row[30]]);
    for(let p=0;p<patches;p++)assert.equal(frame[report+6+p*PATCH_REPORT+3],delivered[p+1]);
  }

  function startRun(run,seed,mode,duration){
    const frontier=mode!=='classic';
    const options=wasteBay(mode)?['--waste-bay',...(mode.startsWith('lush')?['--growth','500']:[]),
      ...(mode===paused?['--no-dig']:[])]:mode==='classic'?[]:mode==='lush'?['--wilds','--growth','500']:
      mode==='lush_sanitation'?['--sanitation','--growth','500']:
      mode==='lush_canopy'?['--canopy','--growth','500']:
      ['range','interior','frontier'].includes(mode)||wild(mode)?['--'+mode]:['--frontier','--'+mode];
    execFileSync('cargo',['run','--locked','--release','-p','simulator','--',
      ...duration,'--seed',String(seed),'--scout-detours',
      ...options,'--out',join(dir,run)],{cwd:root,stdio:'inherit'});
    const begin=wild(mode)?sim['begin_'+scenario(mode)]:mode==='interior'?sim.begin_interior:
      mode==='range'?sim.begin_range:frontier?sim.begin_frontier:sim.begin;
    assert.equal(begin(seed,0),client.version());
    for(const side of [0,1]){
      if(mode==='no-dig'||mode===paused)sim.dig(side,0);
      if(mode==='store-first')sim.favor_store(side,1);
      if(mode==='garden-first')sim.favor_garden(side,1);
      if(mode==='no-annex')sim.allow_annex(side,0);
      if(mode==='close-soil')sim.close_soil(side,1);
    }
    return csv('colonies',run);
  }
  function checkTrace(seed,mode){
    const run=mode==='classic'?'trace':mode+'-'+seed,patches=patchCount(mode);
    // Include the first simultaneous entrance and both unloading routes.
    // Allow the new nursery to fill after a nurse walks back from a bed.
    const minutes=mode==='lush_waste_bay'?90:mode.startsWith('lush_')?46:cultivates(mode) && seed===2027?120:
      mode==='visits' && seed===2027?90:mode==='interior'||wild(mode)?45:30;
    const colonies=startRun(run,seed,mode,['--minutes',String(minutes),'--trips']);
    const raw=csv('trips',run);
    const trips=raw.filter(row=>row[2]!=='Home');
    const sites=wild(mode)?csv('sites',run):[];
    const checkGrooves=trackGrooves(trips,wasteBay(mode),sites,routes);
    if(mode==='waste_bay')assert.deepEqual(raw.map(r=>r.slice(0,6)),csv('trips','canopy-'+seed),
      'Groove choice changed trip identities or times');
    const plants=csv('plants',run);
    assert.equal(plants.length,(minutes+1)*patches);
    // Reconstruct each margin from native trip times, independent of Wasm's
    // active trips. A scout never cuts. Each 42/min slot advances the section.
    const harvests=trips.filter(row=>row[3]==='0').map(([side,id,route,,start,end])=>({
      id:+id, side:side==='West'?0:1, patch:routes.indexOf(route)-1, start:+start,
      cut:(Number(start)+Number(end))/2, section:Math.floor(start*42/60)%4,
    })).sort((a,b)=>a.cut-b.cut||a.start-b.start);
    const range=mode==='range'||mode==='interior'||wild(mode);
    const checkStock=range?trackRange(raw,plants,harvests):null;
    const indoor=mode==='interior'||wild(mode)?trackInterior(trips,csv('transit',run),routes):null;
    const events=wild(mode)?csv('events',run):null;
    const expedition=wild(mode)?trackWilds(sites,trips,events,indoor.deposits):null;
    const waste=cleans(mode)?trackSanitation(csv('sanitation',run)):null;
    const cultivation=cultivates(mode)?trackCultivation(csv('cultivation',run),waste):null;
    const brood=wild(mode)?trackBrood(colonies,visits(mode)?csv('visits',run):null,events,seed,cultivation):null;
    if(checkStock)checkRangeStock(colonies,plants);
    const lastCut=Array.from({length:2*patches},()=>Array(4).fill(-Infinity));
    let nextCut=0;
    function checkCanopy(frame,t){
      assert.equal(frame[RANGE],Number(range));
      assert.equal(frame[INTERIOR],Number(!!indoor));
      assert.equal(frame[WILDS],Number(wild(mode)));
      assert.equal(frame[VISITS],Number(visits(mode)));
      assert.equal(frame[CULTIVATION],Number(cultivates(mode)));
      assert.equal(frame[SANITATION],Number(cleans(mode)));
      assert.equal(frame[CANOPY_ROUTE],Number(canopy(mode)));
      assert.equal(frame[WASTE_BAY],Number(wasteBay(mode)));
      checkGrooves(frame);
      indoor?.step(frame);
      expedition?.step(frame);
      brood?.step(frame);
      checkStock?.(frame);
      while(nextCut<harvests.length && harvests[nextCut].cut<=t){
        const {patch,side,section,cut}=harvests[nextCut++];
        lastCut[2*patch+side][section]=cut;
        if(checkStock && (patch===0||patch===2))lastCut[2*patch+1-side][section]=cut;
      }
      for(let p=0;p<patches;p++){
        const offset=CANOPY+3*p, name=routes[p+1];
        for(const side of [0,1]){
          const packed=frame[offset+1+side];
          for(let section=0;section<4;section++){
            const elapsed=t-lastCut[2*p+side][section];
            const finite=checkStock && (p===0||p===2);
            const age=Number.isFinite(elapsed)?Math.min(finite?254:255,elapsed):255;
            assert.equal((packed>>>(8*section))&255,age,
              `${name} ${side?'East':'West'} section ${section} at ${t}s`);
          }
        }
        if(t%60===0){
          const [minute,plant,stock,capacity]=plants[patches*(t/60)+p];
          assert.equal(+minute*60,t);
          assert.equal(plant,name);
          // Stock excludes both nests' reservations while the pieces stay
          // attached to the plant until the workers reach them.
          const outbound=harvests.filter(h=>h.patch===p && h.start<=t && t<h.cut).length;
          const fullness=+capacity?Math.min(1000,Math.floor(1000*(+stock+outbound)/capacity)):0;
          const at=STOCK+p*STOCK_STRIDE;
          assert.deepEqual([...frame.subarray(at,at+STOCK_STRIDE)],[+stock,+stock+outbound,+capacity]);
          assert.equal(frame[offset],fullness,`${name} fullness at ${t}s`);
        }
      }
    }
    let cursor=0;
    const first=advance(0);
    const checkDigging=mode==='classic'?null:trackExpansion(mode);
    const checkGarden=trackGarden(mode);
    const checkBranch=trackRoot(trips,mode==='close-soil',indoor?.deposits);
    checkDigging?.(first);
    checkGarden(first);
    checkBranch(first);
    checkCanopy(first,0);
    for(const side of [0,1])checkColony(first,colonies[side],side,patches);
    for(let t=1;t<=60*minutes;t++){
      const frame=advance(1);
      assert.equal(frame[1],t);
      checkCanopy(frame,t);
      assert.equal(frame[WINNER],0);
      assert.equal(frame[2],frame.length);
      checkDigging?.(frame);
      const partial=checkGarden(frame);
      checkBranch(frame);
      for(let i=HEADER;i<frame.length;i+=6) {
        const [s,id,route,scout,start,end]=frame.subarray(i,i+6);
        if(start===t)assert.deepEqual([s?'East':'West',String(id),routes[route],String(scout),
          String(start),String(end)],trips[cursor++].slice(0,6));
      }
      if(t%60===0) for(let side=0;side<2;side++){
        const row=colonies[t/60*2+side];
        checkColony(frame,row,side,patches);
        if(patches>=4)assert.equal(partial[side],+row[51]);
        const heliconia=mode==='close-soil' && frame[ROOT+side*ROOT_STRIDE+2] ? 112 : 104;
        for(let p=1;p<=patches;p++){
          const i=REPORTS+side*REPORT+6+(p-1)*PATCH_REPORT;
          const hauling=trips.filter(([s,,route,scout,start,end])=>s===row[1]&&route===routes[p]&&
            scout==='0'&&start<=t&&end>t).length;
          assert.equal(frame[i+2],hauling);
          if(p<=4)assert.equal(frame[i+4],(side?[80,62,46,heliconia]:[46,62,80,heliconia])[p-1]);
        }
      }
      if(t%29===0 || t===1066) for(const side of [0,1]){
        client.control(7,side,0);
        for(const f of [0,.5]){
          const models=client.render(f,.016,1.6);
          const counts=batches();
          const values=new Float32Array(client.memory.buffer,models,counts.reduce((a,b)=>a+16*b,0));
          assert(values.every(Number.isFinite));
          assert.equal(counts[9],3);
          assert.equal(counts[glade],0);
          const status=new Uint32Array(client.memory.buffer,client.status(),6);
          const active=trips.filter(([s,,,,start,end])=>(s==='East'?1:0)===side && start<=t && end>t);
          assert.equal(status[4],active.length);
          assert.equal(status[5],active.filter(([,,,scout,start,end])=>scout==='0' && 2*(t+f)>=Number(start)+Number(end)).length);
          // One contact shadow per drawn worker, then up to 60 pollen sprites.
          const shadows=counts[3]+counts[4], sprites=counts[meshCount-1];
          assert(sprites>=shadows && sprites<=Math.min(256,shadows+60));
          const last=values.length-16*sprites;
          for(let i=0;i<sprites;i++)assert.equal(values[last+16*i+3]<0,i>=shadows);
        }
      }
    }
    assert.equal(cursor,trips.length);
    indoor?.finish();
    brood?.finish(!mode.startsWith('lush') && seed===2027);
    cultivation?.finish(!mode.startsWith('lush') && seed===2027);
    waste?.finish(mode);
    expedition?.replay(sim,advance,seed,mode);
    console.log('Native and Wasm match for '+run+' across '+(60*minutes)+' seconds and '+cursor+' shared trips.');
    return harvests;
  }
  const harvests=checkTrace(2027,'classic');
  const flights=csv('events').filter(row=>row[2]==='flight');
  sim.prefer(1,2);
  assert.equal(advance(0)[21],2);
  // At pickup the insert vanishes from the blade and reappears as a load
  // with exactly the same world transform. Check all four mesh origins
  // and bases, including the close-up link's worker at Vine.
  const anchors=new Float32Array(client.memory.buffer,client.cuts(),64).slice();
  function harvestFrame(fraction,patch,section){
    const models=client.render(fraction,.016,1.6);
    const counts=batches();
    assert.equal(counts[9],patch===3?4:3);
    assert.equal(counts[glade],Number(patch===3));
    const matrix=(batch,index)=>{
      const first=counts.subarray(0,batch).reduce((a,b)=>a+b,0);
      return new Float32Array(client.memory.buffer,models+64*(first+index),16);
    };
    const leaf=matrix(9,patch);
    const status=new Uint32Array(client.memory.buffer,client.status(),7);
    const loads=Array.from({length:counts[5+section]},(_,i)=>matrix(5+section,i));
    const workers=Array.from({length:counts[3]},(_,i)=>matrix(3,i));
    return {leaf,weight:leaf[section*4+3],status,lift:loads.find(m=>m[15]<0),loads,workers};
  }
  const xyz=[0,1,2];
  const point=(m,[x,y,z],w=1)=>xyz.map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12]*w);
  const error=(p,q)=>Math.hypot(...xyz.map(i=>p[i]-q[i]));
  const pose=(frame,joint)=>poses.subarray(16*(28*frame+joint),16*(28*frame+joint+1));
  function checkLift(patch,section){
    let end,tone,fold=0;
    for(const age of [0,.05,.12,.21,.3,.39,.4299]){
      const {workers,lift}=harvestFrame(age,patch,section);
      const worker=workers.find(m=>m[15]>=65);
      assert(worker && lift);
      assert(lift[7]>=fold && lift[7]<=1);
      fold=lift[7];
      // The flat blade starts behind both points. Its mesh curls into
      // that space as the hinge moves out to the carrying socket.
      const c=Math.cos(worker[11]),s=Math.sin(worker[11]);
      for(const joint of [3,6]){
        const [x,y,z]=point(pose(24,joint),[0,.166,.474-.022*(1-fold)]);
        const tip=point(worker,[x,.202+c*(y-.202)-s*(z-.149),.149+s*(y-.202)+c*(z-.149)]);
        assert(error(tip,lift.subarray(12))<1e-5,'Leaf left a tooth during pickup');
      }
      tone=worker[3];
      end=lift.slice();
    }
    // On the next frame the shader takes over. Compare all four columns
    // to catch a sudden roll or scale change even when the tip stays put.
    const {loads}=harvestFrame(.4301,patch,section);
    assert(fold>.999);
    const load=loads.find(m=>m[3]===tone);
    assert(load && load[15]>=24 && load[15]<25);
    const t=load[15]-24;
    const socket=pose(24,27).map((v,i)=>v*(1-t)+pose(25,27)[i]*t);
    const s=load[7],c=load[11];
    const basis=[[c,s,0],[-s,c,0],[0,0,1],[0,0,0]];
    for(const [col,v] of basis.entries()){
      const w=Number(col===3);
      const actual=point(load,point(socket,v,w),w);
      assert(error(actual,end.subarray(col*4))<.002,'Discontinuous lift to walk');
    }
    // Directions almost reverse at Guava. Catch a pivot compressed into
    // just a few frames even if the leaf itself never loses contact.
    const yaw=m=>Math.atan2(m[10],m[8]);
    let previous=yaw(load);
    for(let frame=27;frame<60;frame++){
      const {workers}=harvestFrame(frame/60,patch,section);
      const angle=yaw(workers.find(m=>m[3]===tone));
      assert(Math.cos(angle-previous)>Math.cos(Math.PI/16),'Abrupt turn after pickup');
      previous=angle;
    }
    return tone;
  }
  function checkPickup(seed,{id,side,patch,section,cut},mode){
    const closed=mode==='close-soil';
    client.control(7,side,0);
    if(closed){
      sim.begin_frontier(seed,0);
      for(const colony of [0,1])sim.close_soil(colony,1);
      for(let left=cut-1;left>0;left-=60)advance(Math.min(left,60));
    }else{
      (mode==='range'?sim.begin_range:patch===3?sim.begin_frontier:sim.begin)(seed,cut-1);
      advance(0);
    }
    if(patch===3){
      // Visit the far blade, then track the exact native worker. There
      // can be a nearer pickup on a different trail at the same second.
      client.control(11,6,0);
      client.control(9,id,0);
    }else client.control(12,0,0);
    const before=harvestFrame(0,patch,section);
    assert.deepEqual([...before.status.slice(0,4)],[id,patch+1,0,0]);
    assert.equal(before.weight,1);
    advance(1);
    const {leaf,weight,status,lift}=harvestFrame(0,patch,section);
    assert.deepEqual([...status.slice(0,4)],[id,patch+1,1,0]);
    assert.equal(weight,0);
    if(patch===3){
      assert(Math.abs(leaf[12]-9.6)<.001 && Math.abs(leaf[14]-55.28)<.001);
      assert(lift && lift[14]>48,'Heliconia came from the wrong bank');
    }
    assert(lift);
    for(let col=0;col<4;col++)for(let row=0;row<3;row++){
      let world=0;
      for(let i=0;i<4;i++)world+=leaf[4*i+row]*anchors[16*section+4*col+i];
      assert(Math.abs(lift[col*4+row]-world)<1e-5);
    }
    const tone=checkLift(patch,section);
    assert(!harvestFrame(.5,patch,section).lift);
    advance(1);
    assert.equal(harvestFrame(.9,patch,section).weight,0);
    if(closed){
      client.control(5,0,0);
      return tone;
    }
    advance(3);
    if(patch===0)assert.equal(harvestFrame(0,patch,section).weight,1);
    if(patch!==3)return;
    // Sample the long straight spur, then the creek, then the delivery.
    // Follow on a phone and ensure the loaded ant stays on camera.
    const delivered=REPORTS+REPORT*side+HELICONIA+3;
    for(const [dt,minZ,maxZ] of [[10,32,37],[26,-2,2],[11,-16,-9],[1,0,0]]){
      const frame=advance(dt);
      const models=client.render(0,.75,393/852);
      const view=new Float32Array(client.memory.buffer,client.camera(),16);
      const state=new Uint32Array(client.memory.buffer,client.status(),8);
      assert.deepEqual([...state.slice(0,4)],[id,4,1,0]);
      assert(batches()[5+section]>0);
      if(dt===1){
        assert.equal(frame[delivered],1);
        assert.equal(state[6],2);
        assert(view[7]<0 && !batches()[glade]);
      }else{
        assert.equal(frame[delivered],0);
        const slot=5+section;
        const first=batches().slice(0,slot).reduce((a,b)=>a+b,0);
        const loads=Array.from({length:batches()[slot]},(_,i)=>
          new Float32Array(client.memory.buffer,models+64*(first+i),16));
        const cargo=loads.find(m=>m[3]===tone);
        const z=view[2]+view[14]*view[15];
        assert(cargo && Math.abs(cargo[14]-z)<1,'Lost the Heliconia load');
        assert(z>minZ && z<maxZ,'Lost the Heliconia trail at Z='+z);
        if(minZ>0)assert(Math.abs(view[0]+view[12]*view[15]-9.6)<1.5);
      }
    }
    client.control(14,0,0);
  }
  for(const [second,id] of [[55,21],[59,24],[62,12],[63,13],[1068,54]]){
    const h=harvests.find(h=>!h.side && h.cut===second);
    assert.equal(h.id,id);
    checkPickup(2027,h);
  }
  client.control(5,0,0);
  // The cutaway reads the same packet, without drawing the forest or
  // mutating the simulation. Exercise both sides at landscape and phone sizes.
  sim.begin(2027,1100);
  const packet=advance(0).slice();
  const camera=()=>new Float32Array(client.memory.buffer,client.camera(),16).slice();
  client.control(0,0,0);
  client.render(.5,0,1.6);
  const outside=camera();
  client.control(11,5,0);
  client.render(.5,0,1.6);
  const fern=camera();
  assert(fern[0]<-7 && Math.abs(fern[15]-4.82)<.001);
  client.control(11,4,0);
  client.render(.5,0,1.6);
  assert.deepEqual(camera(),outside);
  for(const side of [0,1]){
    client.control(13,0,0);
    client.control(7,side,0);
    for(const bed of [0,1,2,3]){
      client.control(13,bed,0);
      for(const aspect of [1.6,.46]){
        const ptr=client.render(.5,.016,aspect);
        const counts=batches(),n=3+side*10;
        assert.deepEqual([...counts.slice(0,3)],[0,0,0]);
        assert.deepEqual([...counts.slice(9,15)],[0,0,1,1,1,1]);
        assert.equal(counts[meshCount-1],counts[3]+counts[4]);
        assert(counts[meshCount-1]>0 && counts[meshCount-1]<=packet[n+1]-packet[n+2]-packet[n+3]);
        assert(camera()[7]<0);
        const models=new Float32Array(client.memory.buffer,ptr,counts.reduce((a,b)=>a+16*b,0));
        assert(models.every(Number.isFinite));
      }
    }
  }
  client.control(14,0,0);
  client.render(.5,0,1.6);
  assert.deepEqual(camera(),outside);
  assert.equal(batches()[0],1);
  assert.equal(batches()[11],0);
  assert.deepEqual(advance(0),packet);
  client.control(7,0,0);
  // Start like ?tour. Detect the cuts from the actual view so this check
  // tolerates changes to shot length and the returning worker's arrival.
  function checkTour(stopInside){
    const scene=load('client');
    loadRig(scene);
    sim.begin(2027,1066);
    advance(0,scene);
    scene.control(10,1,0);
    const view=()=>new Float32Array(scene.memory.buffer,scene.camera(),16).slice();
    const state=()=>new Uint32Array(scene.memory.buffer,scene.status(),8).slice();
    let inside=false,visited=false,fading=false,returning=0,unloaded=false;
    for(let tick=0;tick<1200;tick++){
      if(tick && tick%10===0)advance(1,scene);
      const render=()=>scene.render(tick%10/10,.1,1.6);
      const ptr=render(),camera=view(),status=state();
      const counts=new Uint32Array(scene.memory.buffer,scene.counts(),meshCount);
      const models=new Float32Array(scene.memory.buffer,ptr,counts.reduce((n,c)=>n+16*c,0));
      assert(camera.every(Number.isFinite) && models.every(Number.isFinite));
      assert(Math.abs(camera[11]-(1066+tick/10))<.001,'Tour lost the simulation clock');
      if(inside!==(camera[7]<0)){
        inside=!inside;
        assert(fading,'Missing intermediate fade frames');
        assert.equal(status[7],1000,'Tour changed scenes before fading out');
      }
      assert.equal(status[6],inside?3:1);
      assert(status[7]<=1000);
      if(status[7]<1000)fading=status[7]>0;
      assert.deepEqual([...counts.slice(0,2)],inside?[0,0]:[1,1]);
      if(!inside){
        assert(counts.subarray(11,15).every(n=>n===0));
        if(visited && !status[7]){
          assert(unloaded,'Tour left before release at the cache');
          return;
        }
        if(status[2]) returning=status[0];
        continue;
      }
      assert(returning,'No carrier on approach');
      if(status[0]){
        assert.equal(status[0],returning,'Tour switched worker on entry');
        if(!status[2])unloaded=true;
      }else assert(unloaded,'Tour dropped the tracked worker before unloading');
      assert.equal(counts[2]+counts[9]+counts[10],0);
      assert.equal(counts[11],1);
      assert.equal(counts[12],1);
      if(visited || status[7])continue;
      visited=true;
      // A redraw with a frozen simulation clock must hold the shot.
      render();
      assert.deepEqual(view(),camera);
      assert.deepEqual(state(),status);
      if(stopInside){
        const snapshot=advance(0,scene).slice();
        scene.control(10,0,0);
        render();
        assert.deepEqual([...state().slice(6)],[2,0]);
        assert.deepEqual(view(),camera);
        scene.control(1,.1,0);
        render();
        assert(view()[7]<0);
        assert.notDeepEqual(view(),camera);
        scene.control(14,0,0);
        render();
        assert.deepEqual([...state().slice(6)],[0,0]);
        assert(view()[7]>0);
        assert.deepEqual(advance(0,scene),snapshot);
        return;
      }
    }
    assert.fail('Tour did not reveal the garden and return to the surface');
  }
  checkTour(false);
  checkTour(true);
  // Follow from the toolbar, a real pick on the model, or a tour. Replay
  // the returning worker only after the corresponding trail count advances.
  function checkDelivery(side,aspect,pick,exit){
    const scene=load('client');
    loadRig(scene);
    sim.begin(2027,1066);
    let frame=advance(0,scene);
    scene.control(7,side,0);
    scene.render(0,0,aspect);
    scene.control(6,0,0);
    const state=()=>new Uint32Array(scene.memory.buffer,scene.status(),8).slice();
    const lens=()=>new Float32Array(scene.memory.buffer,scene.camera(),16).slice();
    let worker,patch,arrival,section,delivered,entered=false,unloaded=false;
    for(let tick=0;tick<400;tick++){
      if(tick && tick%10===0)frame=advance(1,scene);
      const render=()=>scene.render(tick%10/10,.1,aspect);
      const ptr=render(),camera=lens(),status=state();
      const counts=new Uint32Array(scene.memory.buffer,scene.counts(),meshCount);
      const models=new Float32Array(scene.memory.buffer,ptr,counts.reduce((sum,c)=>sum+16*c,0));
      if(!tick){
        worker=status[0];
        patch=status[1];
        assert(worker && status[2]);
        for(let i=HEADER;i<frame.length;i+=6){
          if(frame[i]===side && frame[i+1]===worker){
            arrival=frame[i+5];
            section=Math.floor(frame[i+4]*42/60)%4;
          }
        }
        assert(arrival>1066);
        if(pick){
          // Pick the centered carrier after a brief move in, using the
          // rendered worker's thorax projected to the canvas.
          scene.control(9,worker,0);
          scene.render(0,.75,aspect);
          const lensNow=lens();
          const delta=[0,-.28,0];
          const dot=i=>delta.reduce((n,d,j)=>n+d*lensNow[i+j],0);
          const z=lensNow[15]+dot(12);
          scene.control(4,2.65*dot(4)/z/aspect,2.65*dot(8)/z);
          scene.render(0,0,aspect);
          assert.equal(state()[0],worker,'Pick missed the carrier');
        }
      }
      const count=frame[REPORTS+side*REPORT+6+(patch-1)*PATCH_REPORT+3];
      if(frame[1]<arrival){
        assert.equal(status[0],worker);
        assert.equal(status[6],0);
        delivered=count;
        continue;
      }
      assert.equal(status[6],2);
      assert(camera[7]<0 && counts[11]===1 && !counts[0]);
      if(!entered){
        assert.equal(status[7],1000);
        assert(count>delivered);
        entered=true;
      }
      if(!status[0]){
        assert(unloaded);
        scene.control(exit,0,0);
        render();
        assert(lens()[7]>0 && state()[0]===0 && state()[6]===0 && state()[7]===0);
        return;
      }
      assert.equal(status[0],worker);
      assert.equal(status[1],patch);
      const leaf=5+section;
      assert(counts[3] && counts[leaf]);
      const offset=16*counts.slice(0,leaf).reduce((sum,c)=>sum+c,0);
      assert(models[offset+3]>0,'Got a generic undersized scrap');
      if(!status[2]){
        assert(models[offset+15]<0,'The jaws still own the leaf');
        unloaded=true;
      }
      render();
      assert.deepEqual(lens(),camera);
      assert.deepEqual(state(),status);
    }
    assert.fail('Manual follow did not complete the delivery');
  }
  checkDelivery(0,390/844,false,14);
  checkDelivery(1,1.6,true,5);
  checkQueen(load,loadRig,sim,advance);
  checkRefuse(load,loadRig,sim,advance);
  checkFeeding(load,loadRig,sim,advance);
  checkFrontier(load,loadRig,sim,advance);
  checkRider(load,loadRig,sim,advance,asset,JSON.parse(bundle.match(/^const info=(.+);$/m)[1]));
  // Race scoring follows event order even when several seconds are batched.
  // The first launch is simultaneous, the next belongs to just one colony.
  for(const start of [840,1200]){
    const [second,winner]=firstFlightAfter(start);
    sim.begin(2027,start);
    sim.start_race();
    sim.prefer(1,1,60);
    const before=advance(second-start-1);
    assert.equal(before[21],0);
    assert.equal(before[WINNER],0);
    assert.equal(advance(1)[WINNER],winner);
    for(const side of [0,1]){
      client.control(7,side,0);
      client.render(0,.016,1.6);
      assert.equal(batches()[10],winner & (1<<side) ? 16 : 0);
    }
    assert.equal(advance(60)[WINNER],winner);
  }
  // Exercise the packaged worker adapter too. Send an order during asynchronous
  // startup, then try to control the opposing nest before the next tick.
  const source=JSON.parse(bundle.match(/^const workerSource=(.+);$/m)[1]);
  await checkSave(source,asset('ant_worker.wasm'),client.version(),localSlot);
  checkSearch(load,journalData,chart,territory);
  await checkJournal(journalData,plantCamera,load,loadRig,source,asset('ant_worker.wasm'));
  await checkProvisions(load,source,asset('ant_worker.wasm'),journalData);
  const frames=[];
  const receive=new Function('postMessage','let onmessage;\n'+source+'\nreturn onmessage;')(frame=>frames.push(frame));
  const send=data=>receive({data});
  await Promise.all([
    send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:29,start:1066,race:true}),
    send({order:[0,1,60]}),send({order:[1,1,60]}),send({seconds:59}),
    send({seconds:1}),send({seconds:60}),send({seconds:49}),send({seconds:1}),
  ]);
  assert.equal(frames.length,8);
  assert(frames.every(frame=>!frame.error && frame[21]===0));
  assert.equal(frames[3][REPORTS],1);
  assert.equal(frames[4][11],0);
  assert.equal(frames[6][WINNER],0);
  assert.equal(frames[7][WINNER],1);
  // The browser adapter must actually start the new simulation mode.
  // The first scout has seen the stand, but not yet reported home.
  await send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:2027,start:104,frontier:true});
  sim.begin_frontier(2027,104);
  assert.deepEqual(frames.at(-1),advance(0));
  await send({order:[0,4,60]});
  assert.equal(frames.at(-1)[11],0);
  await send({seconds:26});
  await send({order:[0,4,60]});
  assert.equal(frames.at(-1)[11],4);
  assert.equal(frames.at(-1)[REPORTS],60);
  // Pause during startup and resume without spending a simulated second.
  await Promise.all([
    send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:2027,start:0,frontier:true}),
    send({dig:[1,0]}),send({store:[0,1]}),send({seconds:60}),send({seconds:60}),
  ]);
  sim.begin_frontier(2027,0);
  sim.dig(1,0);
  sim.favor_store(0,1);
  advance(60);
  assert.deepEqual(frames.at(-1),advance(60));
  assert.equal(frames.at(-1)[DIG+DIG_STRIDE+3],0);
  assert.equal(frames.at(-1)[STORE+3],1);
  await send({store:[0,0]});
  sim.favor_store(0,0);
  assert.deepEqual(frames.at(-1),advance(0));
  assert.equal(frames.at(-1)[STORE+3],0);
  await send({garden:[1,1]});
  sim.favor_garden(1,1);
  assert.deepEqual(frames.at(-1),advance(0));
  assert.equal(frames.at(-1)[GARDEN+GARDEN_STRIDE+2],1);
  await send({garden:[1,0]});
  sim.favor_garden(1,0);
  assert.deepEqual(frames.at(-1),advance(0));
  assert.equal(frames.at(-1)[GARDEN+GARDEN_STRIDE+2],0);
  await send({dig:[1,1]});
  sim.dig(1,1);
  assert.deepEqual(frames.at(-1),advance(0));
  assert.equal(frames.at(-1)[DIG+DIG_STRIDE+3],1);
  await send({soil:[1,1]});
  sim.close_soil(1,1);
  assert.deepEqual(frames.at(-1),advance(0));
  assert.equal(frames.at(-1)[ROOT+ROOT_STRIDE+5],1);
  await send({soil:[1,0]});
  sim.close_soil(1,0);
  assert.deepEqual(frames.at(-1),advance(0));
  checkTrace(2027,'no-dig');
  checkTrace(2027,'store-first');
  checkTrace(2027,'garden-first');
  checkTrace(2027,'no-annex');
  for(const seed of [2027,2]){
    const cuts=checkTrace(seed,'frontier');
    for(const side of [0,1]){
      const first=cuts.find(c=>c.patch===3 && c.side===side);
      assert(first,'Heliconia was never harvested');
      checkPickup(seed,first);
    }
  }

  await send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:2027,start:0,frontier:true,range:true});
  sim.begin_range(2027,0);
  for(const seconds of [0,1,8,60,60,60]){
    await send({seconds});
    assert.deepEqual(frames.at(-1),advance(seconds));
    assert.equal(frames.at(-1)[RANGE],1);
  }
  for(const seed of [2027,2]){
    const cuts=checkTrace(seed,'range');
    checkRange(load,loadRig,sim,advance,seed,cuts,checkPickup);
  }
  await send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:2027,start:0,frontier:true,range:true,interior:true});
  sim.begin_interior(2027,0);
  for(const seconds of [60,8,8,0,60]){
    await send({seconds});
    assert.deepEqual(frames.at(-1),advance(seconds));
    assert.equal(frames.at(-1)[INTERIOR],1);
  }
  for(const seed of [2027,2]){
    const cuts=checkTrace(seed,'interior');
    checkInterior(load,loadRig,sim,advance,seed,cuts);
  }
  for(const mode of ['wilds','lush','visits','cultivation','sanitation','canopy','lush_canopy',
    'waste_bay','lush_waste_bay',paused]){
    checkTrace(2027,mode);
    const lush=mode.startsWith('lush');
    const start={wasm:asset('ant_worker.wasm'),version:client.version(),seed:2027,start:0,
      frontier:true,range:true,interior:true,wilds:true,lush,visits:visits(mode),cultivation:cultivates(mode),
      sanitation:cleans(mode),canopy:canopy(mode),wasteBay:wasteBay(mode),noDig:mode===paused};
    await send(start);
    sim['begin_'+scenario(mode)](2027,0);
    if(mode===paused)for(const side of [0,1])sim.dig(side,0);
    for(let i=0;i<(wasteBay(mode)?46:30);i++){
      await send({seconds:60});
      assert.deepEqual(frames.at(-1),advance(60));
    }
    if(wasteBay(mode)){
      await send({...start,start:46*60});
      assert.deepEqual(frames.at(-1),advance(0),'Waste bay replay changed after reload');
    }
  }
  checkTrace(2,'wilds');
  checkTrace(2,'visits');
  checkTrace(2,'cultivation');
  checkTrace(2,'sanitation');
  checkTrace(2,'canopy');
  checkTrace(2027,'lush_sanitation');
  checkWildViews(load,loadRig,sim,advance);
  checkCanopyViews(load,loadRig,sim,advance,chart,territory);
  checkCacaoTraffic(load,loadRig,sim,advance);
  checkVisitViews(load,loadRig,sim,advance);
  checkCultivationViews(load,loadRig,sim,advance);
  checkSanitationViews(load,loadRig,sim,advance);
  assert.notDeepEqual(csv('sites','wilds-2027'),csv('sites','wilds-2'));
  const detours=checkTrace(2027,'close-soil');
  checkRoot(load,loadRig,sim,advance,detours,checkPickup);
  checkAnnex(load,loadRig,sim,advance);

  // Keep the full day cheap by omitting the trip log and advancing by the
  // browser's maximum batch. Compare both colonies at every minute boundary.
  for(const mode of ['classic','frontier','no-dig','store-first','garden-first','no-annex','close-soil',
    'range','interior','wilds','visits','cultivation','sanitation','canopy','waste_bay','lush_waste_bay',paused]){
    const run=mode+'-day',frontier=mode!=='classic',noDig=mode==='no-dig';
    const day=startRun(run,2027,mode,['--hours','24']);
    assert.equal(day.length,2*(1440+1));
    if(mode==='range'||mode==='interior'||wild(mode))checkRangeStock(day,csv('plants',run));
    if(wild(mode)){
      const stands=csv('sites',run);
      if(wasteBay(mode))assert.deepEqual(stands,csv('sites',mode+'-2027'));
      assert.deepEqual(stands.map(row=>row.slice(0,6)),mode.startsWith('lush')?[]:
        csv('sites',canopy(mode)?'canopy-2027':'wilds-2027'));
    }
    for(let minute=0;minute<=1440;minute++){
      const frame=advance(minute?60:0);
      assert.equal(frame[1],minute*60);
      for(const side of [0,1])checkColony(frame,day[minute*2+side],side,patchCount(mode));
    }
    // Parity alone would also hold if both simulations stopped foraging.
    if(frontier)for(const side of [0,1]){
      const noon=day[720*2+side],end=day[1440*2+side];
      if(mode.startsWith('lush')){
        // Higher growth keeps the two sides on different plants. Only
        // the West colony fills both piles, if excavation is allowed.
        const expanded=mode!==paused && side===0;
        assert(+end[20]>+noon[20] && +end[64]>+noon[64]);
        assert.deepEqual(end.slice(68,72).map(Number),expanded?[2,240,12,0]:[0,0,8,0]);
        assert.equal(+end[65]>+noon[65],expanded);
        for(const index of [16,21,22,27,29])assert.equal(+end[index],0);
        continue;
      }
      assert(+end[31]>+noon[31],end[1]+' stopped delivering Heliconia in the second half of the day');
      if(wild(mode)){
        assert(+end[18]>+noon[18],'The colony stopped foraging at Cecropia');
        assert(+end[26]>+noon[26] && +end[50]>+noon[50]);
        assert.equal(+end[32],13);
        assert.equal(+end[57],270);
        for(const index of [16,21,22,27,29])assert.equal(+end[index],0);
        continue;
      }
      if(mode==='range'||mode==='interior'){
        // Long trips can ease pressure on the nursery before it fills.
        assert(+end[32]>=9 && +end[32]<=10);
        assert.equal(+end[32],6+Math.floor(+end[34]/90));
        assert(+end[34]>=+noon[34]);
        assert.equal(+end[35],1);
        assert.equal(+end[17]+Number(end[19]),40);
        assert(+end[18]>+noon[18] && +end[26]>+noon[26]);
        for(const index of [16,21,22,27,29])assert.equal(+end[index],0);
      }else assert.deepEqual(end.slice(32,36).map(Number),noDig?[6,0,0,0]:[10,0,360,1]);
      assert.deepEqual(end.slice(36,40).map(Number),noDig?[20,0,0,0]:[36,0,180,Number(mode==='store-first')]);
      const disabled=mode==='no-annex';
      assert.deepEqual(end.slice(46,50).map(Number),[
        noDig || disabled ? 0 : 240,0,Number(mode==='garden-first'),Number(!disabled),
      ]);
      if(noDig || disabled)assert.equal(+end[50],0);
      else assert(+end[50]>+noon[50],'The second garden stopped processing leaves');
      assert(+end[44]>+noon[44],'No root deliveries in the second half of the day');
      assert.equal(+end[45],Number(mode==='close-soil'));
      if(mode==='close-soil')assert.equal(+end[31],+end[44]);
      else assert(+end[31]-end[44]>+noon[31]-noon[44],'No deliveries on the soil path');
    }
    console.log('24 hours matched for '+run+' across '+day.length+' colony snapshots.');
  }
  const {surface,stance}=await import('./check-footing.mjs');
  checkEntrance(load,loadRig,sim,advance,surface,stance);
  checkPassing(load,loadRig,sim,advance,surface,stance);
} finally {
  rmSync(dir,{recursive:true,force:true});
}
