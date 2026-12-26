import assert from 'node:assert/strict';
import { REPORTS, REPORT, INTERIOR, PROCESSED, DIG, DIG_STRIDE, STORE, STORE_STRIDE, GARDEN, GARDEN_STRIDE,
  PORT, PORT_STRIDE, TRANSIT, WING, WING_STRIDE, vault, mycelium, clod, sprites, meshCount } from './check-bundle.mjs';

const garden=(frame,side)=>frame.subarray(GARDEN+GARDEN_STRIDE*side,GARDEN+GARDEN_STRIDE*(side+1));

// Reconstruct each queue and partial leaf from labor rather than trusting
// either the total processed count or the annex's second-leaf counter.
export function trackGarden(mode){
  const allowed=mode!=='classic' && mode!=='no-annex';
  const live=mode==='cultivation' || mode==='sanitation' || mode==='lush_sanitation';
  const nests=Array.from({length:2},()=>({
    built:0,demand:0,arrived:0,served:0,extra:0,queue:0,capacity:20,food:24*300,
  }));
  const partial=[0,0];
  return frame=>{
    for(const [side,nest] of nests.entries()){
      const [work,crew,first,needed,extra,tending]=garden(frame,side);
      const n=3+10*side,dig=DIG+side*DIG_STRIDE,store=STORE+side*STORE_STRIDE;
      const arrived=frame[n+5],queue=frame[REPORTS+REPORT*side+2];
      if(live){
        // check-cultivation predicts each asynchronous completion.
        nest.served=frame[PROCESSED+side];
      }else{
        // Physical deposits enter the queue after the gardeners finish.
        // Reference scenarios still credit the load at the entrance.
        const loaded=arrived-nest.arrived;
        const after=frame[INTERIOR]?loaded:0;
        const waiting=Math.min(nest.capacity,nest.queue+loaded-after);
        const stations=nest.built===240?2:1;
        const limit=Math.min(waiting,stations,Math.floor((18000-nest.food)/300));
        const labor=partial[side]+tending;
        assert(tending<=Math.max(0,8*limit-partial[side]),'Tended more leaves than available');
        const leaves=Math.floor(labor/8);
        partial[side]=labor%8;
        assert(!partial[side] || queue,'Partial work on a missing leaf');
        assert.equal(queue,waiting-leaves+after);
        nest.served+=leaves;
        nest.extra+=Number(leaves===2);
        assert.equal(frame[PROCESSED+side],nest.served);
        assert.equal(extra,nest.extra);
      }

      const diggers=crew+frame[dig+1]+frame[store+1]+frame[WING+WING_STRIDE*side+1];
      assert(diggers<=2 && diggers+tending<=frame[n+1]-frame[n+2]-frame[n+3]-frame[PORT+side*PORT_STRIDE]);
      assert.equal(first,Number(mode==='garden-first'));
      if(nest.demand<6){
        const port=PORT+side*PORT_STRIDE;
        let pressure=queue;
        for(let i=0;i<frame[port];i++){
          const phase=frame[port+4+i*TRANSIT+4];
          if(phase===1 || phase===2)pressure++;
        }
        const ready=allowed && pressure>=2 && (live || first || nest.served>=2500);
        nest.demand=ready?nest.demand+1:0;
      }
      assert.equal(needed,Number(nest.demand===6));
      if(crew)assert(needed && frame[dig+3],'Unrequested or paused garden excavation');
      nest.built+=crew;
      assert(nest.built<=240);
      assert.equal(work,nest.built);
      nest.arrived=arrived;
      nest.queue=queue;
      nest.capacity=frame[store];
      nest.food=frame[n+4];
    }
    return partial;
  };
}

export function checkAnnex(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  const go=seconds=>advance(seconds,scene);
  function visit(frame,side,fraction=0,aspect=side?393/852:1.6){
    scene.control(7,side,0);
    scene.control(13,6,0);
    const ptr=scene.render(fraction,0,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    const camera=new Float32Array(mem,scene.camera(),16);
    const models=new Float32Array(mem,ptr,16*counts.reduce((a,b)=>a+b,0)).slice();
    const slot=(i,k=0)=>{
      assert(k<counts[i]);
      const start=16*counts.subarray(0,i).reduce((a,b)=>a+b,k);
      return models.subarray(start,start+16);
    };
    const [work,crew,,,extra]=garden(frame,side);
    assert.equal(new Uint32Array(mem,scene.status(),8)[6],2);
    assert(camera.every(Number.isFinite) && camera[7]<0 && models.every(Number.isFinite));
    assert(!counts[0] && !counts[11] && !counts[12]);
    assert.equal(counts[vault],1);
    assert.equal(counts[mycelium],Number(work===240));
    assert(Math.abs(slot(vault)[15]-(1-work/240))<1e-6,'Excavation face slipped');
    assert.equal(counts[sprites],counts[3]+counts[4]);
    const n=3+10*side;
    assert(counts[sprites]<=frame[n+1]-frame[n+2]-frame[n+3]);
    if(work<240){
      assert.equal(counts[3],crew);
      assert.equal(counts[sprites],crew);
      if(!crew)assert.equal(counts[clod],0);
      for(let k=0;k<crew;k++){
        const ant=slot(3,k);
        assert(ant[6]>.5 && Math.abs(ant[5])<.01,'Digger is not standing on the vertical face');
        assert(Math.abs(Math.abs(ant[12]-.55)-.4)<1e-5);
        assert(Math.abs(ant[14]+.08+1.98*work/240)<1e-5,'Digger left the wall');
      }
      if(crew===2)assert(Math.abs(slot(3,0)[12]-slot(3,1)[12])>.7);
    }else{
      const comb=slot(mycelium);
      assert.equal(counts[clod],0);
      assert(counts[3]>0);
      // Volume grows with actual second cuts. The lip stays aligned
      // with the gardener even as the center moves back into the vault.
      const volume=.093+.907*Math.min(extra,48)/48;
      assert(Math.abs(comb[0]*comb[5]*comb[10]-volume)<1e-5);
      assert(Math.abs(comb[14]+.94*comb[10]-.18)<1e-5);
      if(!extra)assert(!counts[21] && !counts[22] && !counts[23]);
    }
    return models;
  }

  // Ordinary play. Commissioning requires both an established fungus
  // garden and real cuttings in the queue, even when storage filled early.
  for(const seed of [2027,2]){
    sim.begin_frontier(seed,0);
    const step=trackGarden('frontier'),started=[0,0],opened=[0,0],first=[0,0];
    for(let t=0;t<=4300;t++){
      const frame=go(t?1:0);
      step(frame);
      for(const side of [0,1]){
        const [work,crew,,,served,tending]=garden(frame,side);
        if(crew && !started[side])started[side]=t;
        if(work===240 && !opened[side])opened[side]=t;
        if(served && !first[side]){
          first[side]=t;
          assert(t>opened[side] && tending===16);
        }
        if(crew || (served && served<=48) || t===3478 || t===4300)visit(frame,side);
      }
    }
    assert.deepEqual(started,seed===2027?[3479,3659]:[3542,3740]);
    assert.deepEqual(opened,seed===2027?[3599,3780]:[3662,3951]);
    assert.deepEqual(first,seed===2027?[3600,3781]:[3685,3957]);
    const expected=go(0).slice();
    sim.begin_frontier(seed,4300);
    assert.deepEqual(go(0),expected,'Late visit lost the second garden');
  }

  for(const [side,t] of [[0,3554],[1,3733]]){
    sim.begin_frontier(2027,t);
    const active=go(0).slice();
    const work=garden(active,side)[0];
    assert.equal(garden(active,side)[1],2);
    assert.notDeepEqual(visit(active,side,.1),visit(active,side,.9));
    sim.dig(side,0);
    const paused=go(0).slice();
    active[DIG+side*DIG_STRIDE+3]=0;
    garden(active,side)[1]=0;
    assert.deepEqual(paused,active,'Pausing changed other jobs or spent labor');
    const still=visit(paused,side);
    sim.favor_garden(side,1);
    const later=go(60);
    assert.deepEqual([...garden(later,side).slice(0,5)],[work,0,1,1,0]);
    assert.deepEqual(visit(later,side,.9),still);
    sim.dig(side,1);
    sim.favor_garden(side,0);
    assert(garden(go(60),side)[0]>work);
  }

  // Favor construction from the start. Two early jobs share the final
  // shift, then a short crew carries partial work into the next tick.
  sim.begin_frontier(2027,0);
  for(const side of [0,1])sim.favor_garden(side,1);
  const step=trackGarden('garden-first');
  for(let t=0;t<=266;t++){
    const frame=go(t?1:0),partial=step(frame);
    if(t===255){
      assert.equal(garden(frame,0)[1],1);
      assert.equal(frame[DIG+1],1);
    }
    if(t>=261){
      const [team,remainder,processed,extra]=[
        [10,2,107,0],[11,5,108,0],[3,0,109,0],[11,3,110,0],[12,7,111,0],[9,0,113,1],
      ][t-261];
      const g=garden(frame,0);
      assert.deepEqual([g[5],partial[0],frame[PROCESSED],g[4]],[team,remainder,processed,extra]);
      visit(frame,0);
    }
  }
}
