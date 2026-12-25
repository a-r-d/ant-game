import assert from 'node:assert/strict';

// Recover each route's history from the trips themselves. An approaching
// scout can see a tree before either the nest or the player gets a report.
export function checkFrontier(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  const HEADER=113,EXPLORATION=77,PROCESSED=75,UNKNOWN=0xffffffff;
  const history=Array.from({length:6},()=>[0,0,0,0,0]);
  const visits=[0,2,13,14,24,25,31,32,55,77,78,120,240,480,900,1066,1300];
  const snapshots=new Map();
  const wear=new Array(6).fill(0);
  const use=Array.from({length:6},()=>new Uint8Array(1400));
  const route=(frame,i)=>frame.subarray(EXPLORATION+6*i,EXPLORATION+6*i+6);
  function render(aspect){
    const ptr=scene.render(0,0,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),26);
    return slot=>{
      assert.equal(counts[slot],1);
      const offset=counts.subarray(0,slot).reduce((n,c)=>n+c,0);
      return new Float32Array(mem,ptr+64*offset,16);
    };
  }
  function inspect(frame){
    for(const side of [0,1]){
      const aspect=side?393/852:1.6;
      scene.control(7,side,0);
      const [g,c,v]=[0,1,2].map(p=>route(frame,3*side+p)[5]);
      const outside=render(aspect);
      assert.equal(outside(1)[3],-(1+g+256*c+65536*v));
      assert.equal(outside(0)[7],Math.fround(Math.max(g,c,v)/255));
      scene.control(13,0,0);
      const nest=render(aspect);
      const growth=Math.min(frame[PROCESSED+side]/200,1);
      for(const slot of [11,12])assert(Math.abs(nest(slot)[7]-(1-growth))<1e-6);
      scene.control(14,0,0);
    }
    assert.deepEqual(advance(0,scene),frame,'Watching the colony changed the simulation');
  }

  assert.equal(sim.begin(2027,0),4);
  for(let t=0;t<=1300;t++){
    const frame=advance(t?1:0,scene);
    for(let i=HEADER;i<frame.length;i+=6){
      const [side,id,patch,scout,depart,arrive]=frame.subarray(i,i+6);
      if(t!==depart)continue;
      const index=3*side+patch-1,h=history[index];
      const midpoint=Math.ceil((t+arrive)/2);
      if(scout && !h[0]){
        h[0]=t;
        h[1]=midpoint;
        h[2]=arrive;
      }else if(!scout && !h[3]){
        assert(h[2] && h[2]<=t,'Hauler left before the scout reported');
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
      const row=route(frame,i),side=Math.floor(i/3);
      const report=29+21*side+5*(i%3);
      assert.deepEqual([...row.subarray(0,5)],h.map(v=>v<=t?v:0));
      assert.equal(frame[report]===UNKNOWN,!row[2]);
      assert.equal(frame[report+3]>0,!!row[4]);
      wear[i]=Math.min(255,Math.max(0,wear[i]-1)+use[i][t]);
      assert.equal(row[5],wear[i]);
    }
    for(const side of [0,1]){
      const processed=frame[PROCESSED+side],queue=frame[25+21*side];
      assert(processed+queue<=frame[8+10*side]);
      // The first returns come from the private shrub. No queue overflow
      // occurs in this opening, so even the pending leaf is accounted for.
      if(t<=120)assert.equal(processed+queue,frame[8+10*side]);
    }
    if(visits.includes(t)){
      const saved=frame.slice();
      snapshots.set(t,saved);
      inspect(saved);
    }
  }
  assert.deepEqual(history[0],[2,14,25,32,78]);
  assert(history.every(h=>h.every(Boolean)));
  assert.equal(snapshots.get(31)[PROCESSED],0);
  assert.equal(snapshots.get(32)[PROCESSED],1);
  assert.equal(snapshots.get(32)[31],1);
  assert.equal(snapshots.get(78)[32],1);
  assert(route(snapshots.get(480),0)[5]>0);

  // Snapshot jumps and fast-forward must preserve visits between frames.
  sim.begin(2027,0);
  let now=0;
  for(const [t,expected] of snapshots){
    while(t-now>60){advance(60,scene);now+=60}
    assert.deepEqual(advance(t-now,scene),expected);
    now=t;
  }
  for(const t of [25,78,1066]){
    sim.begin(2027,t);
    assert.deepEqual(advance(0,scene),snapshots.get(t));
  }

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
    assert(frame[75]>200 && frame[76]>200);
    for(let i=0;i<6;i++)assert(route(frame,i)[2]>0);
    inspect(frame);
  }
}
