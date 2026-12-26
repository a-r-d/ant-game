import assert from 'node:assert/strict';
import { GARDEN, GARDEN_STRIDE, PORT, PORT_STRIDE, TRANSIT, PROCESSED,
  CULTIVATION, CULTIVATE_STRIDE, HEADER, gardenWork, gardeners, visits, credit, home, gardenScene,
  matchesNurse, meshCount, storeLeaf, vault, sanitation } from './check-bundle.mjs';

// Deposits that are no longer in storage but have not yet become food.
export function checkCuttings(frame,side){
  const record=gardenWork(frame,side);
  if(!frame[CULTIVATION]){
    assert(!record.some(Boolean),'Cutting records in a legacy mode');
    return 0;
  }
  const t=frame[1],port=PORT+side*PORT_STRIDE;
  const busy=new Set(visits(frame,side).filter((id,i)=>i%3===1 && id));
  for(let i=0;i<frame[port];i++)busy.add(frame[port+4+i*TRANSIT]);
  for(let i=HEADER;i<frame.length;i+=6)if(frame[i]===side)busy.add(frame[i+1]);
  const cleaner=sanitation(frame,side)[8];
  if(cleaner){
    assert(!busy.has(cleaner),'Refuse carrier still assigned elsewhere');
    busy.add(cleaner);
  }
  assert.equal(record[36],frame[GARDEN+side*GARDEN_STRIDE+5]);
  let committed=0;
  for(const [id,cutting,slot,bed,since] of gardeners(frame,side)){
    assert(!busy.has(id),'Double booked gardener #'+id+' at '+t);
    busy.add(id);
    assert.equal(record[slot]===cutting,t===since);
    if(t>since && t<since+credit(bed))committed++;
  }
  return committed;
}

// Share the worker census reconstructed for the nursery. Returning
// gardeners keep their job until the same worker arrives home. New
// dispatches precede this tick's nursing requests and new departures.
export function trackCultivation(log,waste){
  let cursor=0;
  const nests=['West','East'].map(name=>({
    name,active:new Map(),queue:[],next:1,served:[0,0],starts:[-2,-2],food:7200,
    open:false,reused:0,peak:0,
  }));
  function retain(side,t,busy){
    waste?.retain(side,t,busy);
    const {active}=nests[side];
    for(const [id,[,,,bed,since]] of active){
      if(t===since+home(bed))active.delete(id);
      else {
        assert(!busy.has(id),'Gardener left her cutting early');
        busy.add(id);
      }
    }
  }
  function assign(frame,side,workers,busy){
    const n=nests[side],t=frame[1],at=GARDEN+side*GARDEN_STRIDE;
    const expected=new Uint32Array(CULTIVATE_STRIDE);
    let reserved=0;
    for(const [,cutting,slot,bed,since] of n.active.values()){
      if(t===since+1)assert.deepEqual(n.queue.shift(),[cutting,slot],'Lifted out of FIFO order');
      if(t===since+credit(bed)){
        n.food+=300;
        n.served[bed]++;
      }
      if(t<since+credit(bed))reserved++;
    }
    // Only previously deposited leaves are eligible. Capacity includes
    // every outstanding credit, even if the colony is about to spend food.
    const bed=[0,1].find(i=>(!i || n.open) && t>=n.starts[i]+2);
    const picker=workers.find(w=>!busy.has(w.id));
    if(picker && bed!==undefined && n.queue.length && n.food+300*(reserved+1)<=18000){
      const [cutting,slot]=n.queue[0];
      n.active.set(picker.id,[picker.id,cutting,slot,bed,t]);
      n.starts[bed]=t;
      busy.add(picker.id);
    }
    assert(n.food+300*reserved<=18000);
    assert.equal(frame[PROCESSED+side],n.served[0]+n.served[1]);
    waste?.assign(frame,side,workers,busy,n.served[0]+n.served[1]);
    assert.equal(frame[at+4],n.served[1]);
    assert.equal(checkCuttings(frame,side),reserved);
    n.food=frame[7+10*side];
    n.open=frame[at]===240;
    n.peak=Math.max(n.peak,n.active.size);

    // The transit roster is ordered by entrance time and hauler ID.
    // Its first empty return frame marks a physical deposit.
    const port=PORT+side*PORT_STRIDE;
    for(let i=0;i<frame[port];i++){
      const [,,,,phase,since,slot]=frame.subarray(port+4+i*TRANSIT,port+4+(i+1)*TRANSIT);
      if(phase!==3 || since!==t)continue;
      if([...n.active.values()].some(job=>job[2]===slot))n.reused++;
      n.queue.push([n.next++,slot]);
    }
    assert.equal(n.next-1,frame[8+10*side]);
    for(const [cutting,slot] of n.queue){
      assert(!expected[slot]);
      expected[slot]=cutting;
    }
    // CSV and Wasm must each match the predicted roster in dense worker
    // order, including jobs that survived a retirement and moved rows.
    for(const {id} of workers){
      const job=n.active.get(id);
      if(!job)continue;
      assert.deepEqual(log[cursor++],[String(t),n.name,...job.map(String)]);
      expected.set(job,37+5*expected[36]++);
    }
    assert.deepEqual(gardenWork(frame,side),expected,n.name+' cultivation schedule at '+t);
  }
  function finish(requireCoverage){
    assert.equal(log.length,cursor,'Unverified cultivation rows');
    for(const {name,served,peak,reused} of nests){
      assert(served[0]>0 && reused>0);
      if(requireCoverage)assert(peak===10 && served[1]>0,'Never filled both garden routes');
      console.log(name,served[0],'garden credits,',served[1],'annex credits,',peak,'concurrent gardeners,',reused,'reused slots');
    }
  }
  return {retain,assign,finish};
}

const point=(m,[x,y,z])=>[0,1,2].map(i=>m[12+i]+x*m[i]+y*m[4+i]+z*m[8+i]);
const distance=(a,b)=>Math.hypot(...[0,1,2].map(i=>a[i]-b[i]));
const position=m=>m.subarray(12,15);

// Reconstruct the mouth from the articulation channels.
export function jawPosition(m){
  if(m[15]>=64){
    const hold=m[15]-64,s=Math.sin(m[11]),c=Math.cos(m[11]);
    const y=.158-.021*hold-.202,z=.473-.002*hold-.149;
    return point(m,[0,.202+y*c-z*s,.149+z*c+y*s]);
  }
  const rock=Math.sin(2*Math.PI*m[15]/24);
  return point(m,[.013*rock,.137+.01*rock*rock,.471]);
}

// Either edge of the stored blade may be closer at the shelf.
function checkGrip(m,leaf){
  const jaw=jawPosition(m);
  const rims=[[-.01092548,.0391097,.1881927],[.07863596,.0588257,-.18698285]];
  const gap=Math.min(...rims.map(v=>distance(point(leaf,v),jaw)));
  assert(gap<.01,'Cutting escaped the jaws by '+gap);
}

function inspect(scene,frame,side,cutting,aspect,fraction){
  const ptr=scene.render(fraction,1/60,aspect),mem=scene.memory.buffer;
  const camera=new Float32Array(mem,scene.camera(),16).slice();
  const status=new Uint32Array(mem,scene.status(),8).slice();
  const counts=new Uint32Array(mem,scene.counts(),meshCount);
  assert(camera.every(Number.isFinite) && camera[7]<0 && status[6]===2 && !status[0]);
  const annex=!!counts[vault];
  const {workers,leaves}=gardenScene(frame,side,annex);
  assert.equal(counts[storeLeaf],leaves.length,'Missing or duplicate cutting');
  function matrix(mesh,i){
    assert(i<counts[mesh]);
    const offset=counts.subarray(0,mesh).reduce((a,b)=>a+b,i);
    return new Float32Array(mem,ptr+64*offset,16).slice();
  }
  const leaf=leaves.includes(cutting)?matrix(storeLeaf,leaves.indexOf(cutting)):null;
  const index=workers.findIndex(job=>job[1]===cutting);
  const worker=index<0?null:matrix(3,index);
  if(worker)assert(matchesNurse(worker,workers[index][0],side),'Lost the selected gardener');
  return {camera,status,worker,leaf,annex};
}

export function checkCultivationViews(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  for(const aspect of [1.6,384/832]){
    // First floor pickup, first upper shelf transfer and East's annex.
    for(const [side,cutting,start,id,bed] of [[0,1,77,19,0],[0,104,476,6,1],[1,105,427,10,1]]){
      const slow=[];
      for(const rate of [1,8]){
        sim.begin_cultivation(2027,start-2);
        let frame=advance(0,scene),last,stored;
        scene.control(14,0,0);
        scene.control(7,side,0);
        scene.control(17,cutting,0);
        const duration=2+home(bed);
        for(let j=0;j<=60*duration;j+=rate){
          if(j && j%60<rate)frame=advance(1,scene);
          const age=j/60-2;
          const view=inspect(scene,frame,side,cutting,aspect,(j%60)/60);
          const {status,worker,leaf,annex}=view;
          assert.equal(status[3],age<home(bed)?cutting:0,'Selection migrated to a reused slot');
          if(j%8===0){
            if(rate===1)slow.push(view);
            else assert.deepEqual(view,slow[j/8],'Gardening pose or lens changed with playback speed');
          }
          if(age<0){
            if(leaf)stored=leaf;
            continue;
          }
          if(age===home(bed)){
            assert(!worker && !leaf);
            break;
          }
          const job=gardeners(frame,side).find(row=>row[1]===cutting);
          assert(job && job[0]===id && job[3]===bed && job[4]===start);
          assert.equal(annex,bed===1 && age>=3 && age<10);
          assert(worker && worker.every(Number.isFinite));
          assert.equal(!!leaf,age<credit(bed),'Cutting disappeared before pressing or lingered after credit');
          if(age===0)assert.deepEqual(leaf,stored,'Cutting jumped on assignment');
          if(age>=.25 && leaf)checkGrip(worker,leaf);
          if(last && annex===last.annex)
            assert(distance(position(worker),position(last.worker))<.1*rate,'Gardener jumped between poses');
          if(bed && (age===3 || age===10))assert(status[7]>900,'Missing fade between garden rooms');
          last=view;
        }
      }
    }
  }
}
