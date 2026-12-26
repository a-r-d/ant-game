import assert from 'node:assert/strict';
import { REPORTS, REPORT, PATCHES, PATCH_REPORT, HELICONIA, CANOPY, PROCESSED, EXPLORATION, NURSERY_WORK,
  DIG, DIG_STRIDE, STORE, STORE_STRIDE, GARDEN, GARDEN_STRIDE, PORT, PORT_STRIDE, WILDS, WING, WING_STRIDE, HEADER,
  glade, clod, annex, storeLeaf, sprites, meshCount } from './check-bundle.mjs';

const dig=(frame,side)=>frame.subarray(DIG+DIG_STRIDE*side,DIG+DIG_STRIDE*(side+1));
const store=(frame,side)=>frame.subarray(STORE+STORE_STRIDE*side,STORE+STORE_STRIDE*(side+1));

// Count labor independently from whole-second snapshots, including ticks
// when a second worker can switch projects after the first finishes a bed.
export function trackExpansion(mode){
  const work=[0,0],storage=[0,0],crowded=[0,0],demand=[0,0];
  const wings=[0,1].map(()=>({full:0,work:0,adults:0,brood:[]}));
  return frame=>{
    for(const side of [0,1]){
      const [beds,bedCrew,excavated,allowed]=dig(frame,side);
      const [capacity,storeCrew,done,first]=store(frame,side);
      const [built,gardenCrew,gardenFirst,needed]=frame.subarray(GARDEN+side*GARDEN_STRIDE);
      const n=3+side*10,report=REPORTS+REPORT*side,queue=frame[report+2];
      const [wingWork,extra,mask]=frame.subarray(WING+WING_STRIDE*side);
      const wing=wings[side],oldBeds=6+Math.floor(work[side]/90)+(wing.work===270?3:0);
      if(frame[WILDS]){
        const t=frame[1],brood=frame[n+9],adults=frame[NURSERY_WORK+side];
        // Follow individual eggs from laying through emergence. New eggs
        // take the first empty bed in the less crowded room.
        assert(adults>=wing.adults);
        for(const egg of wing.brood.splice(0,adults-wing.adults))assert(t-egg.laid>=78);
        wing.adults=adults;
        if(brood>wing.brood.length){
          assert.equal(t%6,0);
          const used=wing.brood.filter(egg=>egg.slot>=10).length;
          let slot=oldBeds===13 && used/3<(wing.brood.length-used)/10?10:0;
          while(wing.brood.some(egg=>egg.slot===slot))slot++;
          assert(slot<oldBeds);
          wing.brood.push({slot,laid:t});
        }
        assert.equal(wing.brood.length,brood);
        assert.equal(mask,wing.brood.reduce((bits,e)=>bits|(1<<e.slot),0)>>>10);
        if(wing.full<6)wing.full=oldBeds===10 && brood===10?wing.full+1:0;
        if(extra)assert.equal(wing.full,6,'New nursery started without six full seconds');
        wing.work+=extra;
        assert.equal(wingWork,wing.work);
        assert(wingWork<=270);
      }else assert.deepEqual([wingWork,extra,mask],[0,0,0]);
      assert.equal(allowed,Number(mode!=='no-dig'));
      assert.equal(first,Number(mode==='store-first'));
      assert(frame[n+9]<=oldBeds,'A bed was used before it was ready');
      assert(queue<=(storage[side]===180?36:20),'The annex opened before the wall was cleared');
      crowded[side]=frame[n+9]+1>=oldBeds?crowded[side]+1:0;
      // All haulers, including the ones at home, have committed a leaf.
      if(demand[side]<6)demand[side]=queue+frame[n+2]+frame[PORT+side*PORT_STRIDE+3]>=20?demand[side]+1:0;
      const crew=bedCrew+storeCrew+gardenCrew+extra;
      if(crew){
        const reserve=60*(frame[n]+frame[report+1]);
        assert(allowed && crew<=2 && crew<=Math.ceil((frame[n+4]-reserve)/300));
        assert(crew<=frame[n+1]-frame[n+2]-frame[n+3]-frame[PORT+side*PORT_STRIDE],'Diggers were double booked');
        if(bedCrew)assert(crowded[side]>=6,'Nursery started without sustained demand');
        if(storeCrew)assert.equal(demand[side],6,'Storage started without sustained demand');
        // Favoring the garden does not reorder the other two projects.
        if(gardenFirst && needed)assert.equal(gardenCrew,Math.min(crew,240-built+gardenCrew));
        const available=crew-(gardenFirst?gardenCrew:0);
        if(first && demand[side]===6)assert.equal(storeCrew,Math.min(available,180-storage[side]));
        if(!first && crowded[side]>=6 && oldBeds<10)assert.equal(bedCrew,Math.min(available,90-work[side]%90));
      }
      work[side]+=bedCrew;
      storage[side]+=storeCrew;
      assert.equal(excavated,work[side]);
      assert.equal(done,storage[side]);
      assert(excavated<=360 && done<=180);
      assert.equal(beds,6+Math.floor(excavated/90)+(wingWork===270?3:0));
      assert.equal(capacity,done===180?36:20);
      if(beds!==oldBeds)assert.equal(excavated%90,0);
    }
  };
}

// Recover each route's history from the trips themselves. An approaching
// scout can see a tree before either the nest or the player gets a report.
export function checkFrontier(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  const UNKNOWN=0xffffffff,seconds=1800;
  const route=(frame,i)=>{
    const at=EXPLORATION+6*(PATCHES*Math.floor(i/4)+i%4);
    return frame.subarray(at,at+6);
  };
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
      const soil=frontier?1-dig(frame,side)[2]/360:0;
      assert(Math.abs(nest(11)[11]-soil)<1e-6);
      assert(Math.abs(nest(11)[15]-store(frame,side)[2]/180)<1e-6);
      scene.control(14,0,0);
    }
    assert.deepEqual(advance(0,scene),frame,'Watching the colony changed the simulation');
  }

  function opening(frontier,seed=2027){
    const begin=frontier?sim.begin_frontier:sim.begin;
    const history=Array.from({length:8},()=>[0,0,0,0,0]);
    const visits=new Set([0,2,13,14,24,25,31,32,55,77,78,120,240,480,900,1066,1300,seconds]);
    const snapshots=new Map();
    const emergences=[0,0];
    const wear=new Array(8).fill(0);
    const use=Array.from({length:8},()=>new Uint8Array(seconds+105));
    assert.equal(begin(seed,0),12);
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
        if(seed===2027 && !side && patch===1 && (t===2||t===32))assert.equal(id,t===2?2:21);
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
        if(frontier){
          const [,crew,excavated]=dig(frame,side),[,storage,done]=store(frame,side);
          if((crew && excavated%90===0) || (storage && done===180)){
            visits.add(t);
            visits.add(t+1);
          }
        }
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
    if(seed===2027)assert.deepEqual(history[0],[2,14,25,32,78]);
    if(frontier){
      assert(history.every(h=>h[2]>0));
      for(const side of [0,1]){
        assert.deepEqual([...dig(snapshots.get(seconds),side)],[10,0,360,1]);
        assert.deepEqual([...store(snapshots.get(seconds),side)],[36,0,180,0]);
      }
      assert.deepEqual(history[3].slice(0,3),seed===2027?[78,104,130]:[96,122,148]);
      assert.deepEqual(history[7].slice(0,3),seed===2027?[80,106,132]:[82,108,134]);
      for(const i of [3,7])assert(history[i][4] && history[i][4]<=seconds);
    }else{
      assert(history.every((h,i)=>i%4===3?h.every(v=>!v):h.every(Boolean)));
    }
    assert.equal(snapshots.get(31)[PROCESSED],0);
    assert.equal(snapshots.get(32)[PROCESSED],1);
    if(seed===2027){
      assert.equal(snapshots.get(32)[31],1);
      assert.equal(snapshots.get(78)[32],1);
      assert(route(snapshots.get(480),0)[5]>0);
    }

    // Snapshot jumps and fast-forward must preserve visits between frames.
    begin(seed,0);
    let now=0;
    for(const [t,expected] of snapshots){
      while(t-now>60){advance(60,scene);now+=60}
      assert.deepEqual(advance(t-now,scene),expected);
      now=t;
    }
    for(const t of new Set([25,78,1066,...history[3],...history[7]])){
      begin(seed,t);
      assert.deepEqual(advance(0,scene),snapshots.get(t));
    }

    if(!frontier)return;
    // Heliconia requires a report from this nest. A premature order must
    // neither replace an existing timed preference nor leak the stock.
    for(const side of [0,1]){
      const report=history[4*side+3][2],n=REPORTS+REPORT*side;
      begin(seed,report-1);
      sim.prefer(side,1,60);
      sim.prefer(side,4,1);
      const waiting=advance(0,scene);
      assert.equal(waiting[n],60);
      assert.equal(waiting[11+10*side],1);
      assert.equal(waiting[n+HELICONIA],UNKNOWN);
      assert.notEqual(advance(1,scene)[n+HELICONIA],UNKNOWN);
      sim.prefer(side,4,60);
      assert.equal(advance(0,scene)[11+10*side],4);
      assert.equal(advance(60,scene)[11+10*side],0);
    }
  }
  opening(false);
  opening(true);
  opening(true,2);

  // The vertical stations hold their poses between shifts. A worker may
  // still have a clod in her jaws even with no active excavation order.
  function cutaway(frame,side,fraction=.5,room=3){
    const [,crew,done]=dig(frame,side);
    const [,storeCrew,built]=store(frame,side);
    const n=3+side*10;
    scene.control(7,side,0);
    scene.control(13,room,0);
    const ptr=scene.render(fraction,0,side?393/852:1.6),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    assert.equal(counts[11],1);
    const first=counts.subarray(0,11).reduce((a,b)=>a+b,0);
    const chamber=new Float32Array(mem,ptr+64*first,16);
    assert(Math.abs(chamber[11]-(1-done/360))<1e-6);
    assert(Math.abs(chamber[15]-built/180)<1e-6);
    const queue=frame[REPORTS+side*REPORT+2];
    assert.equal(counts[annex],Number(built>0));
    assert.equal(counts[storeLeaf],Math.max(0,queue-20));
    assert.equal(counts[sprites],counts[3]+counts[4]);
    assert(counts[sprites]<=frame[n+1]-frame[n+2]-frame[n+3]);
    const batch=i=>{
      const first=counts.subarray(0,i).reduce((a,b)=>a+b,0);
      return Array.from({length:counts[i]},(_,k)=>new Float32Array(mem,ptr+64*(first+k),16).slice());
    };
    // A wall worker's local up points into the room. Exclude the small
    // grains and the pile on the floor from the count of carried clods.
    const stations=[...batch(3),...batch(4)].filter(m=>Math.abs(m[5])<.01 && m[6]>.5);
    assert(stations.length<=2);
    const atWall=m=>room===1?m[12]<-2.5:m[12]>2.5;
    const wallAnts=stations.filter(atWall);
    const floor=room===1 ? .4 : .15;
    const clay=batch(clod).filter(m=>atWall(m) && m[13]>floor && m[5]>.05);
    assert(wallAnts.length>=(room===1?storeCrew:crew));
    assert(clay.length<=wallAnts.length);
    const finished=room===1 ? built===180 && !storeCrew : done===360 && !crew;
    if(finished)assert.equal(wallAnts.length,0);
    const leaves=batch(storeLeaf);
    assert(leaves.every(m=>m.every(Number.isFinite)));
    assert.equal(new Set(leaves.map(m=>m.slice(12,15).join(','))).size,leaves.length);
    return {wallAnts,clay};
  }
  const nursery=(frame,side,fraction)=>cutaway(frame,side,fraction,3);
  const storage=(frame,side,fraction)=>cutaway(frame,side,fraction,1);
  for(const side of [0,1]){
    sim.begin_frontier(2027,60);
    const active=advance(0,scene).slice();
    const [beds,crew,done]=dig(active,side);
    assert(crew>0 && done>0 && beds===6);
    assert.notDeepEqual(nursery(active,side,.1).wallAnts,nursery(active,side,.9).wallAnts);
    sim.dig(side,0);
    const paused=advance(0,scene);
    const expected=active.slice();
    expected.set([beds,0,done,0],DIG+DIG_STRIDE*side);
    assert.deepEqual(paused,expected,'Pause affected the clock or another task');
    const frozen=nursery(paused,side,.1);
    assert.equal(frozen.wallAnts.length,2);
    assert.deepEqual(nursery(paused,side,.9),frozen);
    const later=advance(60,scene);
    assert.deepEqual([...dig(later,side)],[beds,0,done,0]);
    assert(dig(later,1-side)[0]>beds,'Paused both nurseries');
    assert.deepEqual(nursery(later,side),frozen);
    sim.dig(side,1);
    assert.deepEqual([...dig(advance(0,scene),side)],[beds,0,done,1]);
    let carried=0;
    for(let t=0;t<120;t++)carried+=nursery(advance(1,scene),side).clay.length;
    assert(carried>0,'No soil carried after resuming excavation');
    assert(dig(advance(0,scene),side)[0]>beds);
    for(let i=0;i<26;i++)advance(60,scene);
    const complete=advance(0,scene);
    assert.deepEqual([...dig(complete,side)],[10,0,360,1]);
    nursery(complete,side);
    scene.control(14,0,0);
  }

  // These real shifts use the last worker-second of a nursery bed and
  // assign the remaining digger to the annex. Pause must release both.
  for(const [side,t] of [[0,316],[1,198]]){
    sim.begin_frontier(2027,t);
    const split=advance(0,scene).slice();
    assert.equal(dig(split,side)[1],1);
    assert.equal(store(split,side)[1],1);
    assert.equal(nursery(split,side).wallAnts.length,1);
    assert.equal(storage(split,side).wallAnts.length,1);
    sim.dig(side,0);
    const paused=advance(0,scene).slice();
    const expected=split.slice();
    dig(expected,side)[1]=0;
    dig(expected,side)[3]=0;
    store(expected,side)[1]=0;
    assert.deepEqual(paused,expected);
    sim.favor_store(side,1);
    const held=advance(0,scene);
    store(expected,side)[3]=1;
    assert.deepEqual(held,expected,'Switching priority spent labor or unpaused excavation');
    const still=storage(held,side);
    const later=advance(60,scene);
    assert.deepEqual(store(later,side),store(expected,side));
    assert.deepEqual(dig(later,side),dig(expected,side));
    assert.deepEqual(storage(later,side),still);
    sim.dig(side,1);
    assert(store(advance(60,scene),side)[2]>store(expected,side)[2]);
  }

  // A different priority changes which room is usable sooner.
  for(const first of [0,1]){
    sim.begin_frontier(2027,0);
    sim.favor_store(0,first);
    for(let t=0;t<5;t++)advance(60,scene);
    const frame=advance(0,scene);
    assert.equal(dig(frame,0)[0],first?7:8);
    assert.equal(store(frame,0)[2],first?158:12);
  }
  sim.begin_frontier(2027,440);
  const active=advance(0,scene);
  assert.deepEqual([...store(active,0)],[20,2,115,0]);
  assert.notDeepEqual(storage(active,0,.1).wallAnts,storage(active,0,.9).wallAnts);
  const finalCut=advance(32,scene);
  assert.deepEqual([...store(finalCut,0)],[20,2,179,0]);
  storage(finalCut,0);
  const ready=advance(1,scene);
  assert.equal(store(ready,0)[0],36);
  storage(ready,0);

  // Real, late-game deliveries occupy surplus slots. The two sides use
  // their own queues, and the cache empties again as the garden catches up.
  sim.begin_frontier(2027,2860);
  const filled=[false,false],cleared=[false,false];
  for(let t=2860;t<=3060;t++){
    const frame=advance(t===2860?0:1,scene);
    if(t===2869)assert.equal(frame[REPORTS+2],23);
    for(const side of [0,1]){
      const queue=frame[REPORTS+REPORT*side+2];
      if(queue>20)filled[side]=true;
      else if(filled[side])cleared[side]=true;
      if(filled[side])storage(frame,side);
    }
  }
  assert(cleared.every(Boolean),'The annex never filled and emptied');
  // Fill all sixteen slots on a client copy. An actual three-leaf surplus
  // cannot expose aliasing between the upper and lower layers of the stack.
  const saved=advance(0,scene).slice();
  for(const side of [0,1]){
    const copy=saved.slice();
    copy[REPORTS+REPORT*side+2]=36;
    new Uint32Array(scene.memory.buffer,scene.input(),copy.length).set(copy);
    assert(scene.accept(copy.length));
    storage(copy,side);
  }
  assert.deepEqual(advance(0,scene),saved);
  scene.control(14,0,0);

  // Worker 26 delivers while two diggers are in the store. Both jobs
  // replace the left shuttle, so the replay also needs an attendant slot.
  sim.begin_frontier(2027,436);
  advance(0,scene);
  scene.control(7,0,0);
  scene.control(9,26,0);
  scene.render(.9,.5,1.6);
  for(let t=437;t<=449;t++){
    const frame=advance(1,scene);
    assert.equal(store(frame,0)[1],2);
    for(let i=0;i<4;i++)scene.render(i/4,.25,1.6);
    const status=new Uint32Array(scene.memory.buffer,scene.status(),8);
    if(t===438 || t===445){
      assert.equal(status[6],2);
      assert.deepEqual([...status.slice(0,3)],[26,1,Number(t===438)]);
    }
  }
  scene.control(13,0,0);
  scene.render(.75,0,1.6);
  const wide=new Uint32Array(scene.memory.buffer,scene.counts(),meshCount);
  assert.equal(wide[7],1,'Lost the delivered leaf');
  assert.equal(wide[3]+wide[4],12,'Store crew and delivery reused the same station');
  assert.equal(wide[sprites],12);
  scene.control(14,0,0);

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
      assert.equal(frame[REPORTS+REPORT*side+HELICONIA+4],0);
      assert(route(frame,4*side+3).every(word=>!word));
    }
    inspect(frame,false);
  }
}
