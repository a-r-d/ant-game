import assert from 'node:assert/strict';
import { GARDEN, GARDEN_STRIDE, PORT, PORT_STRIDE, TRANSIT, HEADER,
  VISIT_STRIDE, beds, visits, nurse, matchesNurse, bedInstance, meshCount } from './check-bundle.mjs';

const WALK=1,TEND=2,RETURN=3,WAIT=4;
const travel=slot=>slot<10?2:5;

// Workers retire in a deterministic order. Keep a separate dense list
// so a wrong choice of worker is still detectable after the first deaths.
function lifespan(seed,side,id){
  const u64=x=>BigInt.asUintN(64,x);
  let x=u64((BigInt(seed)^[0xf11n,0x514n][side])+BigInt(id+200)*0x9e3779b97f4a7c15n);
  x=u64((x^(x>>30n))*0xbf58476d1ce4e5b9n);
  x=u64((x^(x>>27n))*0x94d049bb133111ebn);
  return 2100+Number((x^(x>>31n))%1801n);
}

// Replay nurse journeys and their work from the laying queue.
// Neither the native log nor the browser roster drives the assignments.
export function trackVisits(log,events,seed,cultivation){
  let cursor=0,credits=0,deep=0,reuse=0;
  const nests=['West','East'].map((name,side)=>({
    name,roster:new Map(),hungry:false,
    next:25,workers:Array.from({length:24},(_,i)=>({id:i+1,retire:lifespan(seed,side,i+1)})),
    food:new Map(events.filter(e=>e[1]===name && e[2]==='hungry').map(e=>[+e[0],e[4]==='true'])),
  }));
  function step(frame,side,young){
    const t=frame[1],port=PORT+side*PORT_STRIDE;
    const nest=nests[side],roster=nest.roster;
    if(nest.food.has(t))nest.hungry=nest.food.get(t);
    const native=new Uint32Array(VISIT_STRIDE),occupants=new Uint32Array(13);
    let last=-1;
    while(cursor<log.length && +log[cursor][0]===t && log[cursor][1]===nest.name){
      const [slot,kind,care,id,phase,since,credited]=log[cursor++].slice(2).map(Number);
      assert(slot>last && slot<13 && credited<=1);
      last=slot;
      occupants[slot]=kind<<8|care;
      native[0]|=credited<<slot;
      native.set([id,phase,since],1+slot*3);
      if(kind && phase===RETURN)reuse++;
    }
    assert.deepEqual(beds(frame,side),occupants,'Native brood mismatch at '+t);
    assert.deepEqual(visits(frame,side),native,'Native visits mismatch at '+t);

    const expected=new Uint32Array(VISIT_STRIDE);
    let newWorkers=0;
    for(const [slot,visit] of roster){
      const {phase,since,egg}=visit;
      if(phase===RETURN){
        if(t===since+travel(slot))roster.delete(slot);
        continue;
      }
      if(phase===WALK && t<since+travel(slot))continue;
      assert(young.includes(egg),'A replacement inherited an earlier visit');
      let next=WAIT;
      if(!nest.hungry){
        expected[0]|=1<<slot;
        credits++;
        if(slot>=10)deep++;
        next=++egg.care===78?RETURN:TEND;
        if(next===RETURN && egg.kind===1)newWorkers++;
      }
      if(phase!==next)Object.assign(visit,{phase:next,since:t});
    }

    // Reconstruct staffing immediately after gardening, before emergence
    // and before any new departures, leaving one worker free.
    const busy=new Set([...roster.values()].map(v=>v.id));
    for(let i=0;i<frame[port];i++)busy.add(frame[port+4+i*TRANSIT]);
    for(let i=HEADER;i<frame.length;i+=6)
      if(frame[i]===side && frame[i+4]<t)busy.add(frame[i+1]);
    cultivation?.retain(side,t,busy);
    const workers=nest.workers;
    for(let i=workers.length-1;i>=0;i--){
      if(workers[i].retire>t || busy.has(workers[i].id))continue;
      workers[i]=workers.at(-1);
      workers.pop();
    }
    assert.equal(workers.length+newWorkers,frame[4+side*10],'Worker list diverged at '+t);
    cultivation?.assign(frame,side,workers,busy);
    const gardeners=cultivation?0:frame[GARDEN+side*GARDEN_STRIDE+5];
    const free=workers.filter(w=>!busy.has(w.id)).slice(gardeners);
    const available=nest.hungry?0:Math.max(0,free.length-1);
    const waiting=young.filter(egg=>!roster.has(egg.slot));
    for(const [i,egg] of waiting.slice(0,available).entries()){
      roster.set(egg.slot,{id:free[i].id,phase:WALK,since:t,egg});
    }
    for(let i=0;i<newWorkers;i++){
      const id=nest.next++;
      workers.push({id,retire:t+lifespan(seed,side,id)});
    }
    for(const [slot,v] of roster)expected.set([v.id,v.phase,v.since],1+slot*3);
    assert.deepEqual(native,expected,nest.name+' visit schedule at '+t);
    return [...roster.values()].map(v=>v.id);
  }
  function finish(requireCoverage){
    assert.equal(cursor,log.length,'Unverified rows in visits.csv');
    assert(credits>0);
    if(requireCoverage)assert(deep && reuse,'Expected visits in both rooms and a reused bed during return');
    console.log(credits,'nursing credits including',deep,'in the wing,',reuse,'replacement bed-seconds during return');
  }
  return {step,finish};
}

function inspect(scene,frame,side,slot,aspect,fraction){
  const [id,phase]=nurse(frame,side,slot);
  const ptr=scene.render(fraction,1/60,aspect),mem=scene.memory.buffer;
  const camera=new Float32Array(mem,scene.camera(),16).slice();
  const status=new Uint32Array(mem,scene.status(),7);
  assert(camera.every(Number.isFinite) && camera[7]<0 && status[6]===2 && !status[0]);
  const counts=new Uint32Array(mem,scene.counts(),meshCount);
  function model(mesh,i){
    assert(i<counts[mesh]);
    const offset=counts.subarray(0,mesh).reduce((a,b)=>a+b,i);
    return new Float32Array(mem,ptr+64*offset,16).slice();
  }
  const records=beds(frame,side);
  const child=records[slot]?model(...bedInstance(records,slot)):null;
  if(!id)return {camera,child};
  const m=Array.from({length:counts[3]},(_,i)=>model(3,i)).find(m=>matchesNurse(m,id,side));
  assert(m?.every(Number.isFinite),'Missing detailed nurse #'+id+' at '+frame[1]);
  const dot=i=>[0,1,2].reduce((n,k)=>n+(m[k+12]-camera[k])*camera[k+i],0);
  assert(dot(12)>0 && Math.abs(2.65*dot(4)/dot(12)/aspect)<.9 && Math.abs(2.65*dot(8)/dot(12))<.9,
    'Nurse moved out of frame at '+frame[1]);
  if(phase===TEND){
    assert(child && m[15]>=64 && m[15]<65);
    // Probe in front of the mouth, not the center of the ant. The bed
    // edge should be within reach in both rooms, including the raised sill.
    assert(Math.hypot(m[12]+.47*m[8]-child[12],m[14]+.47*m[10]-child[14])<.14);
    assert(Math.abs(m[13]-(slot<10?0:.14))<1e-5);
  }else assert((phase===WALK || phase===RETURN) && m[15]>=0 && m[15]<24);
  return {camera,child,m,id,phase};
}

// Use a 60 Hz display at both playback speeds. Compare camera, occupant
// and worker poses at identical simulation times.
export function checkVisitViews(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  for(const aspect of [1.6,384/832]){
    // All thirteen East nurses have arrived. Check every slot from the
    // follow lens, then make sure the bed lens still picks the same child.
    sim.begin_visits(2027,6015);
    const full=advance(0,scene);
    scene.control(7,1,0);
    const crew=new Set();
    for(let slot=0;slot<13;slot++){
      scene.control(16,slot,0);
      const {id,phase}=inspect(scene,full,1,slot,aspect,.4);
      assert.equal(phase,TEND);
      crew.add(id);
      scene.control(13,7+slot,0);
      scene.render(.4,0,aspect);
      assert.equal(scene.stock_at(0,0),9+slot);
    }
    assert.equal(crew.size,13);
    for(const [start,duration,side,slot] of [
      [6,4,0,0],        // wait on a newly laid egg, dispatch, arrival
      [85,4,0,0],       // emergence, return, unassigned
      [2155,6,0,10],    // first wing approach
      [2854,12,0,10],   // old worker walks out, replacement gets her own nurse
      [6012,4,1,9],     // last main bed in a full thirteen-nurse colony
    ]){
      const slow=[];
      for(const rate of [1,8]){
        sim.begin_visits(2027,start);
        let frame=advance(0,scene),last,walk=0,care=0;
        scene.control(14,0,0);
        scene.control(7,side,0);
        scene.control(16,slot,0);
        for(let j=0;j<=60*duration;j+=rate){
          if(j && j%60<rate)frame=advance(1,scene);
          const view=inspect(scene,frame,side,slot,aspect,(j%60)/60);
          if(j%8===0){
            if(rate===1)slow.push(view);
            else assert.deepEqual(view,slow[j/8],'Nurse or camera changed with playback speed');
          }
          const {m,id,phase}=view;
          if(m && last?.id===id){
            const distance=Math.hypot(...[12,13,14].map(i=>m[i]-last.m[i]));
            assert(distance<.04*rate,'Jump during visit at '+frame[1]);
            if(phase===TEND && last.phase===TEND){
              assert(distance<1e-5,'Sliding while tending');
              care+=Math.abs(m[15]-last.m[15]);
            }else walk+=distance;
          }
          last=view;
        }
        assert(walk>1 && care>.1,'Expected both a walk and animated contact');
      }
    }
  }
}
