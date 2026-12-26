import assert from 'node:assert/strict';
import { ROOT, ROOT_STRIDE, HEADER, REPORTS, REPORT, HELICONIA, CANOPY, glade, meshCount } from './check-bundle.mjs';

const branch=(frame,side)=>frame.subarray(ROOT+ROOT_STRIDE*side,ROOT+ROOT_STRIDE*(side+1));
const deliveries=(frame,side)=>frame[REPORTS+side*REPORT+HELICONIA+3];

// Native trips identify the path by duration. The two routes still share
// a single plant and a single cumulative delivery counter per colony.
export function trackRoot(trips,closed,deposits){
  const history=['West','East'].map(name=>{
    const records=[0,0,0,0],arrivals=[];
    for(const [colony,id,plant,role,start,end] of trips){
      if(name!==colony || plant!=='Heliconia')continue;
      const scout=role==='1',duration=end-start;
      if(duration===(scout?52:104)){
        assert(!closed,'A trip departed on closed soil');
        continue;
      }
      assert.equal(duration,scout?56:112);
      if(scout && !records[0]){
        records[0]=+start;
        records[1]=+start+28;
        records[2]=+end;
      }
      if(!scout){
        assert(records[2]>0 && records[2]<=start,'Root hauler recruited before a scout returned');
        records[3]||=+start;
        const when=deposits?deposits.get([colony,id,start].join(',')):+end;
        if(when)arrivals.push(when);
      }
    }
    if(closed)assert(arrivals.length>0,'No root trips after closing the soil');
    return {records,arrivals,count:0};
  });
  return frame=>{
    for(const [side,h] of history.entries()){
      while(h.arrivals[h.count]===frame[1])h.count++;
      const seen=h.records.map(t=>t<=frame[1]?t:0);
      assert.deepEqual([...branch(frame,side)],[...seen,h.count,Number(closed)]);
      if(closed){
        assert.equal(deliveries(frame,side),h.count);
        assert.equal(frame[REPORTS+side*REPORT+HELICONIA+4],seen[2]?112:104);
      }
    }
  };
}

// After the crossing is established the colonies find the detour on their
// own. A later soil departure can reach the same blade before a root trip.
function checkMixedRoutes(scene,sim,advance){
  sim.begin_frontier(2027,3000);
  const cuts=new Map(),last=Array.from({length:2},()=>Array(4).fill(-Infinity));
  for(let t=3000;t<=4650;t++){
    const frame=advance(t===3000?0:1,scene);
    const active=[0,0];
    for(let i=HEADER;i<frame.length;i+=6){
      if(frame[i+2]!==4 || frame[i+3])continue;
      const side=frame[i],start=frame[i+4],end=frame[i+5],over=end-start===112;
      if(side)active[Number(over)]++;
      if(start!==t)continue;
      if(over)assert(branch(frame,side)[2] && branch(frame,side)[2]<=t);
      const at=(start+end)/2;
      assert(!cuts.has(at),'Two pickups reserved at one Heliconia margin');
      cuts.set(at,[side,Math.floor(start*42/60)%4]);
    }
    if(t===3242)assert.deepEqual(active,[18,18]);
    if(cuts.has(t)){
      const [side,section]=cuts.get(t);
      assert(last.every(row=>t-row[section]>=5),'Reused an insert before recovery');
      last[side][section]=t;
    }
    for(const side of [0,1]){
      const [depart,sight,report,recruit,count,closed]=branch(frame,side);
      assert.equal(closed,0);
      // East discovers the alternate path after 700 deliveries. West's
      // blocked pickup slots trigger a search before reaching that total.
      if(t===depart && depart){
        if(side)assert(t===3135 && deliveries(frame,side)>=700);
        else assert(t===3277 && deliveries(frame,side)<700 && branch(frame,1)[2]>0);
      }
      assert.equal(sight,depart && t>=depart+28?depart+28:0);
      assert.equal(report,depart && t>=depart+56?depart+56:0);
      if(recruit)assert(report && recruit>=report);
      if(count)assert(recruit && t>=recruit+112);
      if(t>=3311)for(let i=0;i<4;i++){
        const ages=frame[CANOPY+10+side];
        assert.equal((ages>>>(8*i))&255,Math.min(255,t-last[side][i]));
      }
    }
  }
  const snapshot=advance(0,scene).slice();
  for(const side of [0,1]){
    const route=branch(snapshot,side);
    assert(route[4]>0 && route[4]<deliveries(snapshot,side));
    scene.control(7,side,0);
    scene.control(11,7,0);
    const ptr=scene.render(0,.016,side?393/852:1.6),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    assert.equal(counts[glade],1);
    const first=counts.subarray(0,glade).reduce((a,b)=>a+b,0);
    assert.equal(new Float32Array(mem,ptr+64*first,16)[15],Math.fround(Math.min(route[4],50)/50));
  }
  // Enter from the root camera's actual start, then replay in large steps.
  sim.begin_frontier(2027,3385);
  for(let left=4650-3385;left>0;left-=60)advance(Math.min(left,60),scene);
  assert.deepEqual(advance(0,scene),snapshot,'Late join changed the fork history');
}

// Start on the original route while a real Heliconia load is in flight.
// Closing the soil must not change its path, reserved cut or return time.
function checkClosure(scene,sim,advance){
  sim.begin_frontier(2027,160);
  const before=advance(0,scene).slice();
  const issued=Array.from({length:(before.length-HEADER)/6},(_,i)=>before.slice(HEADER+6*i,HEADER+6*i+6))
    .filter(([side,,patch])=>side===1 && patch===4);
  assert(issued.some(([,id,,,start,end])=>id===14 && start===132 && end===236));
  const last=Math.max(...issued.map(row=>row[5]));
  sim.close_soil(1,1);
  branch(before,1)[5]=1;
  assert.deepEqual(advance(0,scene),before);
  for(let t=161;t<=last;t++){
    const frame=advance(1,scene);
    const live=[];
    for(let i=HEADER;i<frame.length;i+=6){
      const row=frame.subarray(i,i+6);
      if(row[0]!==1 || row[2]!==4)continue;
      if(row[4]<=160)live.push(row);
      else assert.equal(row[5]-row[4],row[3]?56:112);
    }
    assert.deepEqual(live,issued.filter(row=>t<row[5]));
    assert.equal(branch(frame,0)[5],0);
    assert.equal(branch(frame,1)[4],0);
    assert.equal(deliveries(frame,1),issued.filter(row=>!row[3] && t>=row[5]).length);
  }
  sim.close_soil(1,0);
  assert.equal(branch(advance(0,scene),1)[5],0);
}

// Reopen while the first explorer is returning over the root. Her report
// permits a Heliconia order, but a soil scout still has to walk that route.
function checkReopening(scene,sim,advance){
  sim.begin_frontier(2027,77);
  sim.close_soil(0,1);
  assert.deepEqual([...branch(advance(29,scene),0)],[78,106,0,0,0,1]);
  sim.close_soil(0,0);
  sim.prefer(0,4,60);
  assert.equal(advance(0,scene)[11],0);
  assert.deepEqual([...branch(advance(28,scene),0)],[78,106,134,0,0,0]);
  sim.prefer(0,4,60);
  const arrivals=[[],[]];
  let soilReport=0;
  for(let t=134;t<=300;t++){
    const frame=advance(t===134?0:1,scene);
    for(let i=HEADER;i<frame.length;i+=6){
      const [side,,patch,scout,start,end]=frame.subarray(i,i+6);
      if(side || patch!==4 || start!==t)continue;
      if(scout){
        if(end-start===52)soilReport||=end;
        continue;
      }
      const over=end-start===112;
      if(!over)assert(soilReport && soilReport<=t,'Hauling on uncharted soil');
      arrivals[Number(over)].push(end);
    }
    const [soil,root]=arrivals.map(times=>times.filter(end=>end<=t).length);
    assert.equal(frame[REPORTS+HELICONIA+4],soilReport && t>=soilReport ? 104 : 112);
    assert.equal(branch(frame,0)[4],root);
    assert.equal(deliveries(frame,0),root+soil);
  }
  assert(arrivals[1][0]-112<soilReport && arrivals[0][0]<=300);
  sim.close_soil(0,1);
  assert.equal(advance(0,scene)[REPORTS+HELICONIA+4],112);
  sim.close_soil(0,0);
  assert.equal(advance(0,scene)[REPORTS+HELICONIA+4],104);
}

export function checkRoot(load,loadRig,sim,advance,harvests,checkPickup){
  const scene=load('client');
  loadRig(scene);
  checkClosure(scene,sim,advance);
  checkReopening(scene,sim,advance);
  checkMixedRoutes(scene,sim,advance);
  for(const side of [0,1]){
    const first=harvests.find(h=>h.patch===3 && h.side===side);
    assert(first && first.cut-first.start===56);
    // Use the worker's actual packed tone from the jaw and leaf-grip test.
    const tone=checkPickup(2027,first,'close-soil');
    const {id,cut,section}=first;
    const normal=[];
    for(const speed of [1,8]){
      sim.begin_frontier(2027,0);
      for(const colony of [0,1])sim.close_soil(colony,1);
      let t=cut-16;
      for(let left=t;left>0;left-=60)advance(Math.min(left,60),scene);
      scene.control(7,side,0);
      scene.control(11,7,0);
      scene.control(9,id,0);
      const aspect=side?393/852:1.6;
      let previous=null;
      const peak=[0,0];
      // Sample both approaches to the crest and the joins to the cutting
      // animation. Compare the same simulation instants across frame rates.
      for(let tick=0;tick<=32*60;tick+=speed){
        const second=cut-16+Math.floor(tick/60);
        if(second>t)advance(second-t,scene);
        t=second;
        const ptr=scene.render((tick%60)/60,tick?1/60:.75,aspect),mem=scene.memory.buffer;
        const counts=new Uint32Array(mem,scene.counts(),meshCount);
        const status=new Uint32Array(mem,scene.status(),8);
        const loaded=Number(t>=cut);
        assert.deepEqual([...status.slice(0,4)],[id,4,loaded,0]);
        assert.equal(counts[glade],1);
        function subject(slot){
          const offset=counts.subarray(0,slot).reduce((sum,v)=>sum+v,0);
          for(let i=0;i<counts[slot];i++){
            const m=new Float32Array(mem,ptr+64*(offset+i),16);
            if(m[3]===tone)return m;
          }
          assert.fail('Lost worker '+id+' or its load at frame '+tick);
        }
        const m=subject(3),pos=m.subarray(12,15),forward=m.subarray(8,11);
        if(t>cut)assert.deepEqual(subject(5+section).subarray(12,15),pos);
        if(previous){
          const step=Math.hypot(...pos.map((v,i)=>v-previous[12+i]));
          const from=previous.subarray(8,11);
          const dot=forward.reduce((sum,v,i)=>sum+v*from[i],0)/(Math.hypot(...forward)*Math.hypot(...from));
          // The join to the cutting path is just over four seconds from the
          // bite. Only the turn off the plant needs a larger stride.
          const join=Math.abs(Math.abs(tick/60-16)-4)<.25;
          assert(step<(join ? .035 : .055)*speed,'Worker jumped '+step+' body lengths at frame '+tick);
          assert(dot>Math.cos(speed*8*Math.PI/180),'Worker snapped around at frame '+tick);
        }
        if(pos[2]>=42 && pos[2]<=45)peak[loaded]=Math.max(peak[loaded],pos[1]);
        if(pos[2]>=43.4 && pos[2]<=43.6)assert(pos[0]>13 && pos[0]<15);
        previous=m.slice();
        if(speed===1)normal.push(previous);
        else assert.deepEqual(previous,normal[tick]);
      }
      assert(peak.every(y=>y>.95 && y<1.18),'Worker missed the raised root on one leg');
      // Follow the same leaf until the real return, including the handoff
      // to the underground camera. Only this route can deliver in this run.
      for(const dt of [39,1]){
        const frame=advance(dt,scene);
        scene.render(0,.75,aspect);
        const state=new Uint32Array(scene.memory.buffer,scene.status(),8);
        assert.equal(state[0],id);
        assert.equal(state[6]&2,dt===1?2:0);
        assert.equal(branch(frame,side)[4],Number(dt===1));
        assert.equal(deliveries(frame,side),Number(dt===1));
      }
      scene.control(14,0,0);
    }
  }
}
