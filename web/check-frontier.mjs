import assert from 'node:assert/strict';
import { REPORTS, REPORT, PATCH_REPORT, CANOPY, PROCESSED, EXPLORATION, NURSERY_WORK, HEADER, glade, meshCount } from './check-bundle.mjs';

// Recover each route's history from the trips themselves. An approaching
// scout can see a tree before either the nest or the player gets a report.
export function checkFrontier(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  const UNKNOWN=0xffffffff,seconds=1800;
  const route=(frame,i)=>frame.subarray(EXPLORATION+6*i,EXPLORATION+6*i+6);
  function render(aspect){
    const ptr=scene.render(0,0,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    return slot=>{
      assert.equal(counts[slot],1);
      const offset=counts.subarray(0,slot).reduce((n,c)=>n+c,0);
      return new Float32Array(mem,ptr+64*offset,16);
    };
  }
  function inspect(frame,frontier){
    for(const side of [0,1]){
      const aspect=side?393/852:1.6;
      scene.control(7,side,0);
      const [g,c,v,h]=[0,1,2,3].map(p=>route(frame,4*side+p)[5]);
      const outside=render(aspect);
      assert.equal(outside(1)[3],-(1+g+256*c+65536*v));
      assert.equal(outside(0)[7],Math.fround(Math.max(g,c,v,h)/255));
      if(h)assert.equal(outside(1)[7],-(frame[CANOPY]*256+h));
      if(frontier){
        scene.control(11,6,0);
        const clearing=render(aspect)(glade);
        assert.equal(clearing[3],-2);
        assert(Math.abs(clearing[7]-frame[CANOPY+9]/1000)<1e-6);
        assert(Math.abs(clearing[11]-h/255)<1e-6);
      }
      scene.control(13,0,0);
      const nest=render(aspect);
      const growth=Math.min(frame[PROCESSED+side]/200,1);
      for(const slot of [11,12])assert(Math.abs(nest(slot)[7]-(1-growth))<1e-6);
      const soil=frontier?Math.max(0,1-frame[NURSERY_WORK+side]/50):0;
      assert(Math.abs(nest(11)[11]-soil)<1e-6);
      scene.control(14,0,0);
    }
    assert.deepEqual(advance(0,scene),frame,'Watching the colony changed the simulation');
  }

  function opening(frontier){
    const begin=frontier?sim.begin_frontier:sim.begin;
    const history=Array.from({length:8},()=>[0,0,0,0,0]);
    const visits=new Set([0,2,13,14,24,25,31,32,55,77,78,120,240,480,900,1066,1300,seconds]);
    const snapshots=new Map();
    const emergences=[0,0];
    const wear=new Array(8).fill(0);
    const use=Array.from({length:8},()=>new Uint8Array(seconds+105));
    assert.equal(begin(2027,0),5);
    for(let t=0;t<=seconds;t++){
      const frame=advance(t?1:0,scene);
      for(let i=HEADER;i<frame.length;i+=6){
        const [side,id,patch,scout,depart,arrive]=frame.subarray(i,i+6);
        if(t!==depart)continue;
        const index=4*side+patch-1,h=history[index];
        const midpoint=Math.ceil((t+arrive)/2);
        if(scout && !h[0]){
          if(patch===4){
            const near=history.slice(4*side,4*side+3);
            assert(near.every(r=>r[2] && r[2]<=t),'Fourth scout left before the nearby reports');
            assert(near.some(r=>r[4] && r[4]<=t),'Private shrub was counted as a crossing');
            assert.equal(arrive-t,52);
            for(const when of [t,midpoint,arrive-1,arrive])visits.add(when);
          }
          h[0]=t;
          h[1]=midpoint;
          h[2]=arrive;
        }else if(!scout && !h[3]){
          assert(h[2] && h[2]<=t,'Hauler left before the scout reported');
          if(patch===4){
            assert.equal(arrive-t,104);
            for(const when of [t,midpoint,arrive])visits.add(when);
          }
          h[3]=t;
          h[4]=arrive;
        }
        if(!scout){
          use[index][midpoint]+=8;
          use[index][arrive]+=10;
        }
        if(!side && patch===1 && (t===2||t===32))assert.equal(id,t===2?2:21);
      }
      for(const [i,h] of history.entries()){
        const row=route(frame,i),side=Math.floor(i/4);
        const report=REPORTS+REPORT*side+6+PATCH_REPORT*(i%4);
        assert.deepEqual([...row.subarray(0,5)],h.map(v=>v<=t?v:0));
        assert.equal(frame[report]===UNKNOWN,!row[2]);
        assert.equal(frame[report+3]>0,!!row[4]);
        wear[i]=Math.min(255,Math.max(0,wear[i]-1)+use[i][t]);
        assert.equal(row[5],wear[i]);
      }
      for(const side of [0,1]){
        const processed=frame[PROCESSED+side],queue=frame[REPORTS+REPORT*side+2];
        assert(processed+queue<=frame[8+10*side]);
        assert(frame[NURSERY_WORK+side]>=emergences[side]);
        emergences[side]=frame[NURSERY_WORK+side];
        // The first returns come from the private shrub. No queue overflow
        // occurs in this opening, so even the pending leaf is accounted for.
        if(t<=120)assert.equal(processed+queue,frame[8+10*side]);
      }
      if(visits.has(t)){
        const saved=frame.slice();
        snapshots.set(t,saved);
        inspect(saved,frontier);
      }
    }
    assert.deepEqual(history[0],[2,14,25,32,78]);
    if(frontier){
      assert(history.every(h=>h[2]>0));
      assert.deepEqual(history[3].slice(0,3),[78,104,130]);
      assert.deepEqual(history[7].slice(0,3),[80,106,132]);
      for(const i of [3,7])assert(history[i][4] && history[i][4]<=seconds);
    }else{
      assert(history.every((h,i)=>i%4===3?h.every(v=>!v):h.every(Boolean)));
    }
    assert.equal(snapshots.get(31)[PROCESSED],0);
    assert.equal(snapshots.get(32)[PROCESSED],1);
    assert.equal(snapshots.get(32)[31],1);
    assert.equal(snapshots.get(78)[32],1);
    assert(route(snapshots.get(480),0)[5]>0);

    // Snapshot jumps and fast-forward must preserve visits between frames.
    begin(2027,0);
    let now=0;
    for(const [t,expected] of snapshots){
      while(t-now>60){advance(60,scene);now+=60}
      assert.deepEqual(advance(t-now,scene),expected);
      now=t;
    }
    for(const t of new Set([25,78,1066,...history[3],...history[7]])){
      begin(2027,t);
      assert.deepEqual(advance(0,scene),snapshots.get(t));
    }

    if(!frontier)return;
    // Heliconia requires a report from this nest. A premature order must
    // neither replace an existing timed preference nor leak the stock.
    for(const side of [0,1]){
      const report=history[4*side+3][2],n=REPORTS+REPORT*side;
      begin(2027,report-1);
      sim.prefer(side,1,60);
      sim.prefer(side,4,1);
      const waiting=advance(0,scene);
      assert.equal(waiting[n],60);
      assert.equal(waiting[11+10*side],1);
      assert.equal(waiting[n+REPORT-PATCH_REPORT],UNKNOWN);
      assert.notEqual(advance(1,scene)[n+REPORT-PATCH_REPORT],UNKNOWN);
      sim.prefer(side,4,60);
      assert.equal(advance(0,scene)[11+10*side],4);
      assert.equal(advance(60,scene)[11+10*side],0);
    }
  }
  opening(false);
  opening(true);

  // An order cannot turn an unreported sighting into a usable route.
  // Once the first report arrives, the order can recruit on that tick.
  sim.begin(2027,0);
  sim.prefer(0,2,60);
  const pending=advance(55,scene);
  assert.deepEqual([...route(pending,1)],[25,41,0,0,0,0]);
  assert.equal(pending[34],UNKNOWN);
  const reported=advance(1,scene);
  assert.deepEqual([...route(reported,1)],[25,41,56,56,0,0]);
  assert.equal(reported[10],2);
  assert.equal(advance(4,scene)[11],0);
  assert.equal(route(advance(58,scene),1)[4],118);

  // Prewarmed races and the fork retain the work done before the page opened.
  for(const [seed,start] of [[29,1066],[24,540],[43,540],[15,1922]]){
    if(start===1922)sim.begin_fork();
    else {sim.begin(seed,start);sim.start_race()}
    const frame=advance(0,scene).slice();
    assert.equal(frame[1],start);
    assert(frame[PROCESSED]>200 && frame[PROCESSED+1]>200);
    for(const side of [0,1]){
      for(let p=0;p<3;p++)assert(route(frame,4*side+p)[2]>0);
      assert.equal(frame[REPORTS+REPORT*(side+1)-1],0);
      assert(route(frame,4*side+3).every(word=>!word));
    }
    inspect(frame,false);
  }
}
