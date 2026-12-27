import assert from 'node:assert/strict';
import { HEADER, PORT, PORT_STRIDE, TRANSIT, GARDEN, GARDEN_STRIDE, DIG, DIG_STRIDE,
  STORE, STORE_STRIDE, WING, WING_STRIDE, bay, SITES, SITE_STRIDE, cacao, meshCount,
  REPORTS, REPORT, STOCK, STOCK_STRIDE, credit, gardeners, gardenWork } from './check-bundle.mjs';

function frame(sim,seconds){
  const n=sim.advance(seconds);
  return new Uint32Array(sim.memory.buffer,sim.buffer(),n);
}
const clock=t=>new Date(t*1000).toISOString().slice(t<3600?14:11,19);

// Recover events from the actual journeys and jobs. Crossing the entrance
// is earlier than a deposit, and picking up a cutting is earlier than food.
function observe(f,side,h){
  const t=f[1],port=PORT+side*PORT_STRIDE,g=GARDEN+side*GARDEN_STRIDE;
  const outside=[],inside=[],jobs=gardeners(f,side);
  for(let k=HEADER;k<f.length;k+=6)if(f[k]===side){
    const [,id,plant,scout,depart,arrive]=f.subarray(k,k+6);
    outside.push({id,plant,scout,depart,arrive});
    if(scout)h.first[plant]=Math.min(h.first[plant]??Infinity,arrive);
  }
  for(let i=0;i<f[port];i++){
    const k=port+4+i*TRANSIT;
    const [id,plant,,,phase,since]=f.subarray(k,k+TRANSIT);
    inside.push({id,plant,phase});
    h.arrived??=t;
    if(phase===3 && since===t)h.deposit??={id,plant,t};
  }
  for(const [,,,bed,since] of jobs){
    if(t===since+credit(bed)){
      h.food??=t;
      if(bed)h.annex??=t;
    }
  }
  h.work+=f[g+1];
  if(h.work===240)h.open??=t;
  assert.equal(h.work,f[g]);
  return {outside,inside,jobs};
}

// Use a separate worker instance for each side of a JSON save/load boundary.
async function checkpoint(source,wasm,journalData,version){
  function worker(){
    let reply;
    const handle=new Function('postMessage','let onmessage;\n'+source+'\nreturn onmessage;')(value=>{reply=value});
    return async data=>{
      reply=null;
      await handle({data});
      assert(reply && !reply.error,reply?.error);
      return reply;
    };
  }
  const live=worker(),loaded=worker();
  const init={wasm,seed:2027,start:300,version,freePlay:true,wasteBay:true};
  assert(journalData(await live(init),0).rows[3].active);
  await loaded({...init,start:0,seed:2});
  const paused=await live({dig:[0,0],seconds:8});
  const held=journalData(paused,0).rows[3];
  assert(!held.active && !held.done);
  assert.match(held.detail,/hold|paused/i);
  assert.equal(paused[DIG+3],0);
  const digging=journalData(paused,0).digging;
  assert(!digging.allowed && !digging.crew);
  assert.equal(digging.sites[2].status,'Paused');
  assert(paused[GARDEN]>0 && paused[GARDEN]<240);
  const {saved}=await live({save:true});
  assert(saved);
  const reply=await loaded({resume:JSON.parse(JSON.stringify(saved))});
  assert(reply.resumed,reply.resumeError);
  assert.deepEqual(reply.words,paused);
  for(const side of [0,1])assert.deepEqual(journalData(reply.words,side),journalData(paused,side));
  for(let step=0;step<64;step++){
    const message=step===1?{dig:[0,1],garden:[0,1],seconds:8}:{seconds:8};
    const [a,b]=await Promise.all([live(message),loaded(message)]);
    for(const side of [0,1])assert.deepEqual(journalData(b,side),journalData(a,side));
  }
}

// A plausible label is insufficient if the scene cannot follow its ID.
function jump(scene,plantCamera,f,side,{kind,id}){
  const slot=scene.input();
  new Uint32Array(scene.memory.buffer,slot,f.length).set(f);
  assert(scene.accept(f.length));
  scene.control(14,0,0);
  scene.control(7,side,0);
  const destination=kind==='plant'?plantCamera(id):id;
  if(kind==='plant')assert.equal(destination,[0,1,2,3,6,8,9,10][id]);
  scene.control({worker:9,plant:11,room:13,cutting:17}[kind],destination,0);
  scene.render(0,0,side?390/844:1.6);
  const memory=scene.memory.buffer;
  const status=new Uint32Array(memory,scene.status(),8);
  const lens=new Float32Array(memory,scene.camera(),16);
  assert(lens.every(Number.isFinite));
  assert.equal(!!(status[6]&2),kind==='room' || kind==='cutting');
  if(kind==='worker')assert.equal(status[0],id);
  if(kind==='cutting')assert.equal(status[3],id);
  if(kind==='plant' && id===7){
    const site=SITES+2*SITE_STRIDE;
    const x=lens[0]+lens[12]*lens[15],z=lens[2]+lens[14]*lens[15];
    assert.equal(new Uint32Array(memory,scene.counts(),meshCount)[cacao],1);
    assert(Math.hypot(x-f[site+1],z-f[site+2])<3,'Journal camera missed Cacao');
  }
}

function verifyDiggers(f,side,{sites,shelf,crew,first,allowed}){
  const beds=DIG+DIG_STRIDE*side,wing=WING+WING_STRIDE*side;
  const store=STORE+STORE_STRIDE*side,annex=GARDEN+GARDEN_STRIDE*side;
  const [work,spare,capacity]=bay(f,side);
  const labor=[f[beds+1]+f[wing+1],f[store+1],f[annex+1],spare];
  assert.deepEqual(sites.map(site=>site.crew),labor);
  assert.equal(crew,labor.reduce((sum,n)=>sum+n,0));
  assert(crew<=2 && (allowed || !crew));
  assert.equal(allowed,!!f[beds+3]);
  assert.deepEqual(sites.map(site=>site.open),[f[beds]===13,f[store]===36,f[annex]===240,capacity===12]);
  assert.deepEqual(sites.slice(1).map(site=>site.work),[f[store+2],f[annex],work]);
  if(sites[0].cost===270)assert.equal(sites[0].work,f[wing]);
  else{
    assert.equal(sites[0].cost,90);
    assert.equal(sites[0].work%90,f[beds+2]%90);
    if(f[beds+1])assert(sites[0].work>0,'Last stroke lost when a bed opened');
  }
  if(first)assert(sites.slice(0,3).some(site=>site.key===first && !site.open));
  const id=gardenWork(f,side).subarray(20,36).find(Boolean);
  assert.deepEqual(shelf,id?{kind:'cutting',id}:null);
}

function chooseStore(sim,scene,journalData,plantCamera){
  sim.begin_waste_bay(2027,174);
  const read=seconds=>journalData(frame(sim,seconds),0).digging;
  const start=read(0);
  assert.deepEqual(start.order,['Nursery','Store','Garden']);
  for(const [i,site] of start.sites.entries()){
    assert.deepEqual(site.target,{kind:'room',id:[3,1,6,5][i]});
    jump(scene,plantCamera,frame(sim,0),0,site.target);
  }
  sim.favor_store(0,1);
  sim.favor_garden(0,0);
  const selection=read(0);
  assert.equal(selection.first,'store');
  assert.deepEqual(selection.sites,start.sites,'A priority spent labor before the tick');
  const next=read(1);
  assert.deepEqual(next.sites.map(site=>site.crew),[0,2,0,0]);
  assert.deepEqual(next.sites.map(site=>site.work),[6,20,5,0]);
  assert.equal(next.sites[2].status,'Waiting');
  // The worker caps a single advance at sixty seconds.
  frame(sim,60);
  const opened=read(30);
  assert(opened.sites[1].open && !opened.shelf);
  assert.equal(opened.first,'nursery');
  const reserved=read(2);
  assert.equal(reserved.shelf,null);
  assert.match(reserved.sites[1].detail,/Worker #22 unloading/);
  const deposited=read(2);
  assert.deepEqual(deposited.shelf,{kind:'cutting',id:58});
  jump(scene,plantCamera,frame(sim,0),0,deposited.shelf);
  assert.equal(read(2).shelf,null);
  sim.begin_waste_bay(2027,174);
  sim.favor_store(0,1);
  sim.favor_garden(0,1);
  assert.deepEqual(read(1).order,['Garden','Store','Nursery']);
  assert.equal(read(0).sites[2].crew,2);
}

// A trip, the map and the field notes must all refer to the same worker.
// Compare direct seeks with a continuous run on either side of each report.
export function checkSearch(load,journalData,chart,territory){
  const sim=load('worker'),seek=load('worker');
  let followed;
  const map=territory({track:id=>{followed=id},enabled:true});
  for(const last of [0,1]){
    sim.begin_rival(50,925,last);
    let prev=925;
    for(const t of [926,956,957,987,988,1024,1059,1060,1110,1160,1209]){
      const f=frame(sim,t-prev);
      prev=t;
      seek.begin_rival(50,t,last);
      assert.deepEqual(f,frame(seek,0));
      f.bare=[sim.bare_piper(0),sim.bare_piper(1)];
      assert.deepEqual(f.bare,[seek.bare_piper(0),seek.bare_piper(1)]);
      assert.deepEqual(f.bare,[!last&&t>=988?988:0,0]);
      const row=journalData(f,0).rows[0];
      map.update(f,0,false,t,0);
      assert.equal(chart.getElementById('branch4').hidden,!last||t<988);
      assert.equal(chart.getElementById('branch5').hidden,!!last||t<1060);
      if(t<988){
        assert.equal(row.title,'Piper scout');
        assert.deepEqual(row.target,{kind:'worker',id:29});
      }else if(last){
        assert.match(row.detail,/One piece/);
        assert.deepEqual(row.target,{kind:'plant',id:5});
      }else if(t<1209){
        assert.match(row.title+row.detail,/Piper stripped/);
        assert.deepEqual(row.target,{kind:'worker',id:t<1060?52:43});
      }else{
        assert.match(row.title,/Inga delivered/);
        assert.deepEqual(row.target,{kind:'plant',id:6});
      }
    }
  }
  sim.begin_search(2027,288);
  let previous=288;
  for(const [t,id] of [[289,24],[316,24],[342,24],[343,0],[363,22],[371,22],[393,22],[422,22],[423,0]]){
    const f=frame(sim,t-previous);
    previous=t;
    seek.begin_search(2027,t);
    assert.deepEqual(f,frame(seek,0));
    f.search=[sim.missed(0),sim.missed(1)];
    assert.deepEqual(f.search,[seek.missed(0),seek.missed(1)]);
    assert.deepEqual(f.search,[t>=343?343:0,0]);
    const row=journalData(f,0).rows[0];
    assert.equal(row.id,'search');
    assert.equal(row.detail.includes('No food'),t>=343);
    map.update(f,0,false,t,0);
    assert.equal(chart.getElementById('branch4').hidden,t<423);
    if(id){
      assert.deepEqual(row.target,{kind:'worker',id});
      chart.getElementById('watchTrail').onclick();
      assert.equal(followed,id);
      assert.equal(row.title.includes('Returning'),t>=316&&t<=342||t>=393);
    }else if(t===343){
      assert(!row.target&&!row.done);
    }else{
      assert(row.done);
      assert.deepEqual(row.target,{kind:'plant',id:5});
    }
    if(t>=371)assert.equal(journalData(f,1).rows[0].link,'Visit Piper');
  }
}

export async function checkJournal(journalData,plantCamera,load,loadRig,source,wasm){
  const live=load('worker'),fast=load('worker'),scene=load('client');
  loadRig(scene);
  chooseStore(live,scene,journalData,plantCamera);
  const jumped=new Set();
  for(const begin of [live.begin,live.begin_frontier,live.begin_wilds,live.begin_canopy,live.begin_fork]){
    begin(2027,120);
    const f=frame(live,0);
    for(const side of [0,1])assert.equal(journalData(f,side),null);
  }
  for(const seed of [2027,2,42]){
    live.begin_waste_bay(seed,0);
    fast.begin_waste_bay(seed,0);
    const history=[0,1].map(()=>({work:0,first:[]}));
    const until=seed===2027?1800:640;
    for(let t=0;t<=until;t++){
      const f=frame(live,t?1:0);
      const quick=t%8===0 && frame(fast,t?8:0);
      for(const side of [0,1]){
        const h=history[side],trips=observe(f,side,h);
        const model=journalData(f,side);
        assert.equal(model.side,side);
        verify(f,side,model,h,trips);
        verifyDiggers(f,side,model.digging);
        if(seed===2027 && t===(side?1567:1557)){
          assert.deepEqual(model.rows[0].target,{kind:'plant',id:7});
        }
        if(quick)assert.deepEqual(journalData(quick,side),model);
        for(const {id,target} of model.rows)if(target){
          const key=[side,id,target.kind,target.kind==='plant'?target.id:0].join('/');
          if(jumped.has(key))continue;
          jump(scene,plantCamera,f,side,target);
          jumped.add(key);
        }
      }
    }
    for(const h of history){
      assert(Math.min(...h.first.filter(Boolean))<h.arrived && h.arrived<h.deposit.t && h.deposit.t<h.food);
      assert(h.food<h.open && h.open<h.annex);
    }
  }
  await checkpoint(source,wasm,journalData,scene.version());
  console.log('Journal matched reports, deposits, food, diggers and priority changes on both banks.');
}

function verify(f,side,{rows,food},h,{outside,inside,jobs}){
  const t=f[1],g=GARDEN+side*GARDEN_STRIDE;
  let latest=0;
  h.first.forEach(at=>{if(at<=t)latest=Math.max(latest,at)});
  const scouts=outside.filter(w=>w.scout),haulers=outside.filter(w=>!w.scout);
  const carrying=haulers.filter(w=>2*t>=w.depart+w.arrive);
  const hauling=inside.some(w=>w.phase<3);
  const digging=!!(f[DIG+side*DIG_STRIDE+3] && f[g+1]);
  const secondBed=h.open ? jobs.some(job=>job[3]) : digging;
  // Count the actual slots and lifted cuttings independently. At pickup
  // the cutting still occupies its slot, and at credit it becomes food.
  assert.equal(food.outbound+food.loaded,haulers.length);
  assert.equal(food.loaded,carrying.length);
  assert.equal(food.tunnel,inside.filter(w=>w.phase<3).length);
  assert.equal(food.stored,gardenWork(f,side).subarray(0,36).filter(Boolean).length);
  assert.equal(food.lifted,jobs.filter(([,,,bed,start])=>start<t && t<start+credit(bed)).length);
  assert.equal(food.delivered,food.processed+food.stored+food.lifted);
  assert.equal(food.mouths,f[3+10*side]+f[REPORTS+REPORT*side+1]);
  for(const route of food.routes){
    assert(h.first[route.id]<=t);
    assert.equal(route.available,f[STOCK+(route.id-1)*STOCK_STRIDE]);
    if(route.id===food.option){
      assert(!route.closed && route.available>0 && route.reported>=30);
      assert(route.duration<food.routes.find(r=>r.id===food.target).duration);
    }
  }
  assert.deepEqual(rows.map(row=>row.id),['report','delivery','processed','annex']);
  const [report,delivery,processed,annex]=rows;
  assert.doesNotMatch(processed.detail+' '+annex.detail,/\d+:\d+/,'Invented time for an undated event');
  assert.deepEqual(rows.map(row=>row.done),[!!latest,!!h.deposit,!!h.food,!!h.annex]);
  assert.deepEqual(rows.map(row=>row.active),[
    !latest && !!scouts.length,
    !h.deposit && (hauling || !!haulers.length),
    !h.food && !!h.deposit,
    !h.annex && secondBed,
  ]);
  for(const row of rows){
    assert(row.title && row.detail);
    assert.equal(!!row.target,!!row.link);
  }
  function worker(row,workers){
    if(!workers.length)return assert.equal(row.target,null);
    assert.equal(row.target.kind,'worker');
    assert(workers.some(w=>w.id===row.target.id));
  }
  if(latest){
    assert(report.detail.includes(clock(latest)),report.detail);
    assert.deepEqual(report.target,{kind:'plant',id:h.first.indexOf(latest)});
  }else worker(report,scouts);
  if(h.deposit)assert(delivery.detail.includes(clock(h.deposit.t)),delivery.detail);
  if(h.deposit || hauling)assert.deepEqual(delivery.target,{kind:'room',id:1});
  else worker(delivery,carrying.length?carrying:haulers);
  if(h.deposit && !h.food){
    const gardener=jobs.find(job=>job[1]===1);
    assert(gardener || gardenWork(f,side).subarray(0,36).includes(1));
    if(gardener)assert(processed.link.includes('#'+gardener[0]));
    assert.deepEqual(processed.target,{kind:'cutting',id:1});
  }else assert.deepEqual(processed.target,{kind:'room',id:2});
  if(h.open)assert.match(annex.detail,/open/i);
  else assert(annex.detail.includes(h.work+' / 240'));
  assert.deepEqual(annex.target,{kind:'room',id:6});
}
