import assert from 'node:assert/strict';
import { REPORTS, REPORT, PROCESSED, STORE, STORE_STRIDE, INTERIOR, PORT, PORT_STRIDE,
  TRANSIT, CULTIVATION, gardeners, HEADER, meshCount, storeLeaf, sprites } from './check-bundle.mjs';

const port=side=>PORT+PORT_STRIDE*side;
const queue=(frame,side)=>frame[REPORTS+side*REPORT+2];
const capacity=(frame,side)=>frame[STORE+side*STORE_STRIDE];
const mask=(frame,side)=>BigInt(frame[port(side)+1])+(BigInt(frame[port(side)+2])<<32n);
const DESCEND=0,WAIT=1,STORE_LOAD=2,RETURN=3,EMPTY=0xffffffff;
const key=(id,depart)=>id+':'+depart;
function carriers(frame,side){
  const start=port(side);
  assert(frame[start]<=128);
  return Array.from({length:frame[start]},(_,i)=>{
    const at=start+4+TRANSIT*i;
    return [...frame.subarray(at,at+TRANSIT)];
  });
}

export function checkPort(frame,row,side){
  const i=port(side),count=frame[i],stored=mask(frame,side),active=carriers(frame,side);
  if(!frame[INTERIOR]){
    assert.equal(count,0);
    return 0;
  }
  assert.equal(count,+row[52]);
  assert.equal(frame[i+3],+row[53]);
  assert.equal(stored,BigInt(row[54]));
  assert(stored<(1n<<BigInt(capacity(frame,side))));
  assert.equal(stored.toString(2).replaceAll('0','').length,queue(frame,side));
  assert.equal(active.filter(a=>a[4]!==RETURN).length,frame[i+3]);
  return count;
}

// Reconstruct the indoor roster from surface trips. Match every phase
// transition to the native event log and every stored piece to a real
// deposit. Eating a leaf must free its own slot before reusing it.
export function trackInterior(trips,log,routes){
  const deposits=new Map();
  const nests=['West','East'].map(name=>{
    const entries=new Map(),events=new Map();
    for(const [side,id,route,scout,start,end] of trips){
      if(side!==name || +scout)continue;
      if(!entries.has(+end))entries.set(+end,[]);
      entries.get(+end).push([+id,routes.indexOf(route),+start,+end]);
    }
    for(const [second,side,id,route,start,end,phase,slot] of log){
      if(side!==name)continue;
      if(+phase===RETURN)deposits.set([side,id,start].join(','),+second);
      if(!events.has(+second))events.set(+second,[]);
      events.get(+second).push([+id,routes.indexOf(route),+start,+end,+phase,+second,+slot>>>0]);
    }
    return {entries,events,limit:20,active:new Map(),pending:[],stored:[],processed:0,delivered:0,waits:0};
  });
  function step(frame){
    const t=frame[1];
    for(const [side,n] of nests.entries()){
      const rows=carriers(frame,side),limit=n.limit;
      n.limit=capacity(frame,side);
      // A physical gardener frees her slot at lift, before food credit.
      const used=frame[CULTIVATION]?gardeners(frame,side).filter(job=>job[4]===t-1).length:
        frame[PROCESSED+side]-n.processed;
      assert(used>=0 && used<=Math.min(n.stored.length,2));
      n.stored.splice(0,used);
      n.processed+=used;
      const current=new Map(),phases=[],arrivals=[],onDuty=new Set();
      for(let i=HEADER;i<frame.length;i+=6)if(frame[i]===side)onDuty.add(frame[i+1]);
      let busy=0,waiting=false,carried=0;
      for(const row of rows){
        const [id,patch,start,arrival,phase,since,slot]=row;
        const k=key(id,start),prev=n.active.get(k);
        assert(!onDuty.has(id),'An indoor worker took another trip');
        onDuty.add(id);
        current.set(k,row);
        if(phase!==RETURN)carried++;
        if(phase===WAIT){waiting=true;n.waits++}
        if(phase===STORE_LOAD){
          const berth=slot<20?1:2;
          assert(!(busy&berth) && slot<limit && !n.stored.includes(slot));
          busy|=berth;
        }
        if(phase<STORE_LOAD)assert.equal(slot,EMPTY);
        if(!prev){
          assert.deepEqual([phase,since,arrival],[DESCEND,t,t]);
          arrivals.push([id,patch,start,arrival]);
          n.pending.push(k);
        }else{
          assert.deepEqual(prev.slice(0,4),row.slice(0,4));
          const age=t-prev[5];
          if(prev[4]===phase){
            assert.deepEqual(row,prev);
            assert(phase===WAIT || age<[3,0,2,5][phase],'Indoor carrier stalled');
            continue;
          }
          if(prev[4]===DESCEND)assert.equal(age,3);
          if(phase===STORE_LOAD){
            assert(prev[4]===DESCEND||prev[4]===WAIT);
            assert.equal(n.pending.shift(),k,'A later arrival jumped the queue');
          }else if(phase===RETURN){
            assert.deepEqual([prev[4],age,slot],[STORE_LOAD,2,prev[6]]);
            assert(!n.stored.includes(slot));
            n.stored.push(slot);
            n.delivered++;
          }else assert(phase===WAIT&&prev[4]===DESCEND);
        }
        assert.equal(since,t);
        phases.push(row);
      }
      for(const [k,row] of n.active)if(!current.has(k)){
        assert.deepEqual([row[4],t-row[5]],[RETURN,5],'Worker released before returning to the tunnel');
      }
      assert.deepEqual(rows,[...rows].sort((a,b)=>a[3]-b[3]||a[0]-b[0]));
      const byId=(a,b)=>a[0]-b[0];
      assert.deepEqual(arrivals.sort(byId),(n.entries.get(t)??[]).sort(byId));
      assert.deepEqual(phases.sort(byId),(n.events.get(t)??[]).sort(byId));
      assert.equal(frame[port(side)+3],carried);
      assert.equal(frame[8+10*side],n.delivered);
      if(waiting){
        for(let slot=0;slot<limit;slot++){
          if(!n.stored.includes(slot))assert(busy&(slot<20?1:2),'Idle berth with a waiting carrier');
        }
      }
      assert.equal(queue(frame,side),n.stored.length);
      const stored=n.stored.reduce((bits,slot)=>bits|(1n<<BigInt(slot)),0n);
      assert.equal(mask(frame,side),stored);
      n.active=current;
    }
  }
  function finish(){
    for(const n of nests)assert(n.delivered>0 && n.waits>0);
  }
  return {step,finish,deposits};
}

// Match the worker's outdoor pigmentation. Labeling each ant and each
// positive-tone cargo catches a duplicate stand-in even when counts match.
function tone(id){
  let n=Math.imul(id+137,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  const value=(n^(n>>>13))>>>0;
  return .83+.34*value/4294967296;
}

export function checkInterior(load,loadRig,sim,advance,seed,cuts){
  const scene=load('client');
  loadRig(scene);
  const go=dt=>advance(dt,scene);
  const expected=new Map(cuts.map(c=>[[c.side,c.start,c.patch+1].join(','),c.section]));
  function inspect(frame,side,fraction){
    const ptr=scene.render(fraction,0,side?393/852:1.6),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    const status=new Uint32Array(mem,scene.status(),8).slice();
    assert.equal(status[6],2);
    assert.equal(counts[13],0);
    assert.equal(counts[storeLeaf],queue(frame,side));
    assert.equal(counts[sprites],counts[3]+counts[4]);
    assert(counts[sprites]<=frame[4+10*side]-frame[5+10*side]-frame[6+10*side]);
    const batch=slot=>{
      const first=counts.slice(0,slot).reduce((sum,n)=>sum+n,0);
      return Array.from({length:counts[slot]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
    };
    const workers=[...batch(3),...batch(4)];
    const pieces=[5,6,7,8].map(slot=>batch(slot).filter(m=>m[3]>0));
    assert.equal(pieces.flat().length,frame[port(side)+3]);
    for(const [id,plant,depart,,phase] of carriers(frame,side)){
      const matches=m=>Math.abs(m[3]-tone(id))<1e-6;
      assert(workers.some(matches),'Missing transit worker '+id);
      if(phase!==RETURN){
        const section=expected.get([side,depart,plant].join(','));
        assert(pieces[section].some(matches),'Missing carried leaf for worker '+id);
      }
    }
    assert(new Float32Array(mem,ptr,16*counts.reduce((sum,n)=>sum+n,0)).every(Number.isFinite));
    return status;
  }

  if(seed===2027)for(const aspect of [1.6,390/844]){
    // Follow real carrier 2 into the tunnel, skip over the drop in an
    // eight-second jump, and release her once she returns to work.
    for(const steps of [[1,1,1,1,1,1,1,1,1,1,1,1,1,1],[4,8,2]]){
      sim.begin_interior(seed,67);
      go(0);
      scene.control(14,0,0);
      scene.control(7,0,0);
      scene.control(9,2,0);
      scene.render(0,0,aspect);
      for(const dt of steps){
        const now=go(dt)[1];
        scene.render(.1,.1,aspect);
        const status=new Uint32Array(scene.memory.buffer,scene.status(),8);
        assert.equal(status[0],now<81?2:0);
        assert.equal(status[6],now>=71?2:0);
        if(now<81)assert.equal(status[2],Number(now<76));
      }
    }
  }

  // Sweep through real deposits and bursts, alternating rooms and sides
  // while paused. Entering the chamber late must show all active carriers.
  sim.begin_interior(seed,0);
  const before=new Map(),surge=[0,0],wait=[0,0];
  const end=45*60,paired=[0,0];
  for(let t=0;t<=end;t++){
    const frame=go(t?1:0);
    for(const side of [0,1]){
      const crew=carriers(frame,side);
      if(crew.filter(r=>r[3]===t).length>1)surge[side]||=t;
      if(crew.some(r=>r[4]===WAIT))wait[side]||=t;
      if(crew.filter(r=>r[4]===RETURN&&r[5]===t).length===2)paired[side]||=t;
      if(t>190 && t%29 && t!==surge[side] && t!==wait[side] && t!==paired[side])continue;
      scene.control(7,side,0);
      scene.control(13,1,0);
      inspect(frame,side,0);
      inspect(frame,side,.999);
      scene.control(13,2,0);
      inspect(frame,side,.5);
    }
    if(t===end||surge.includes(t)||wait.includes(t)||paired.includes(t)){
      before.set(t,frame.slice());
      assert.deepEqual(go(0),before.get(t));
    }
  }
  assert(surge.every(Boolean) && wait.every(Boolean) && paired.some(Boolean));
  sim.begin_interior(seed,0);
  let now=0;
  for(const [time,snapshot] of before){
    while(now<time){
      const dt=Math.min(time-now,8);
      go(dt);
      now+=dt;
    }
    assert.deepEqual(go(0),snapshot);
  }
  sim.begin_interior(seed,end);
  assert.deepEqual(go(0),before.get(end));
}
