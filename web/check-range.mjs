import assert from 'node:assert/strict';
import { REPORTS, REPORT, PATCHES, PATCH_REPORT, EXPLORATION, CANOPY, HEADER, STOCK, STOCK_STRIDE,
  CUTS, PORT, PORT_STRIDE, glade, storeLeaf, meshCount } from './check-bundle.mjs';

const site=(side,p)=>REPORTS+side*REPORT+6+p*PATCH_REPORT;
const history=(side,p)=>EXPLORATION+6*(PATCHES*side+p);
const available=(frame,p)=>frame[STOCK+p*STOCK_STRIDE];
const near=[0,2];

// These identities must still hold long after both nests move on.
export function checkRangeStock(rows,plants){
  for(const row of rows)assert.equal(+row[16],0,'Private shrub delivery in free play');
  for(const [,plant,stock,capacity,growth,,west,east] of plants){
    if(plant!=='Guava' && plant!=='Vine')continue;
    assert.equal(+capacity,40);
    assert.equal(+growth,0);
    assert.equal(+stock+Number(west)+Number(east),+capacity);
  }
}

// Reconstruct the original four stocks from native departures. A reservation
// comes off available stock at dispatch, off the actual blade at pickup,
// and reaches the fungus on return. Neither scouts nor Home add food.
export function trackRange(trips,plants,cuts){
  assert(!trips.some(row=>row[2]==='Home'));
  const patches=plants.slice(0,4).map(row=>({
    capacity:+row[3],growth:+row[4],stock:6000*row[3],outbound:0,
  }));
  const returns=[0,0],byTime=new Map();
  function at(time,event){
    if(!byTime.has(time))byTime.set(time,[]);
    byTime.get(time).push(event);
  }
  for(const {start,cut,side,patch:p} of cuts){
    at(2*cut-start,()=>returns[side]++);
    // The two generated stands are checked from their first scout onward.
    if(p>=4)continue;
    const plant=patches[p];
    at(start,frame=>{
      assert(frame[history(side,p)+2],'Recruited before the first scout report');
      plant.stock-=6000;
      assert(plant.stock>=0,'Claimed more than the plant had left');
      plant.outbound++;
    });
    at(cut,()=>plant.outbound--);
  }
  // The two short trails share a physical cutting order with the rival.
  // The next reservation may shorten the wait for a later, closer worker.
  const margins=near.map(p=>cuts.filter(c=>c.patch===p));
  for(const row of margins){
    assert.equal(row.length,40);
    row.forEach((c,rank)=>{c.section=rank%4});
  }
  return frame=>{
    const t=frame[1];
    for(const plant of patches)plant.stock=Math.min(plant.capacity*6000,plant.stock+plant.growth);
    // Search decisions precede this tick's claims. A nearby report
    // alone must never unlock the farther stands in the finite game.
    for(const side of [0,1]){
      const p=near[side],left=patches[p].stock/6000;
      for(const next of [1,near[1-side],3]){
        if(!t || frame[history(side,next)]!==t)continue;
        assert(frame[history(side,p)+4],'No nearby load had reached the nest');
        assert(left<=(next===3?4:20),'A distant scout left before the shortage');
        if(next===3)assert(frame[history(side,1)+2],'No Cecropia report');
      }
    }
    for(const event of byTime.get(t)??[])event(frame);
    for(const [p,{stock,outbound,capacity}] of patches.entries()){
      const left=Math.floor(stock/6000),attached=left+outbound;
      const i=STOCK+STOCK_STRIDE*p;
      assert.deepEqual([...frame.subarray(i,i+STOCK_STRIDE)],[left,attached,capacity],
        `Plant ${p} at ${t}s`);
      assert.equal(frame[CANOPY+3*p],Math.min(1000,Math.floor(1000*attached/capacity)));
    }
    assert(!frame.subarray(STOCK+PATCHES*STOCK_STRIDE,CUTS).some(Boolean));
    for(const [bank,row] of margins.entries()){
      const issued=row.filter(c=>c.start<=t).map(c=>c.start);
      const at=CUTS+40*bank;
      assert.deepEqual([...frame.subarray(at,at+40)],issued.concat(Array(40-issued.length).fill(0)));
    }
    const visible=[0,0];
    for(let i=HEADER;i<frame.length;i+=6)visible[frame[i]]++;
    for(const side of [0,1]){
      const n=3+10*side;
      assert.equal(frame[n+2]+frame[n+3],visible[side]);
      const carried=frame[PORT+side*PORT_STRIDE+3];
      assert.equal(frame[n+5]+carried,returns[side],'An unrecorded load arrived');
      let delivered=0;
      for(let p=0;p<PATCHES;p++)delivered+=frame[site(side,p)+3];
      assert.equal(delivered,frame[n+5]);
    }
  };
}

function support(age){
  const t=Math.min(1,Math.max(0,(age-.43)/2.5));
  return Math.round(255*(1-t*t*(3-2*t)));
}

// Check both camera sides during cuts and after a direct late join. A
// crown can be fully claimed while its last workers are still outbound.
export function checkRange(load,loadRig,sim,advance,seed,cuts,checkPickup){
  const scene=load('client');
  loadRig(scene);
  const go=seconds=>advance(seconds,scene);
  function render(side,patch,fraction){
    scene.control(7,side,0);
    scene.control(11,patch===3?6:patch+1,0);
    const ptr=scene.render(fraction,0,side?393/852:1.6),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    function batch(slot){
      const first=counts.slice(0,slot).reduce((a,b)=>a+b,0);
      return Array.from({length:counts[slot]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
    }
    return batch;
  }

  // Project real world points through the same camera used on the phone
  // and desktop. The inspector must not expose a plant before a report.
  function pick([x,y,z]){
    const v=new Float32Array(scene.memory.buffer,scene.camera(),16);
    const dot=i=>(x-v[0])*v[i]+(y-v[1])*v[i+1]+(z-v[2])*v[i+2];
    const scale=2.65/dot(12);
    return scene.stock_at(dot(4)*scale/Math.abs(v[7]),dot(8)*scale);
  }
  sim.begin_range(seed,0);
  const margins=near.map(p=>cuts.filter(c=>c.patch===p));
  const last=Math.max(...margins.map(row=>row.at(-1).cut));
  for(let t=0;t<=last+4;t++){
    const frame=go(t?1:0);
    for(const [bank,row] of margins.entries()){
      const p=near[bank],next=row.find(c=>c.cut===t);
      const taken=row.filter(c=>c.cut<=t).length;
      if(t && !next && taken<36 && t!==last+4)continue;
      for(const fraction of [0,.22,.9]){
        const batch=render(next?.side??bank,p,fraction);
        const blade=batch(9)[p];
        assert(Math.abs(batch(1)[0][11]-2-frame[CANOPY+3]/1000)<1e-6);
        if(!fraction){
          const center=[0,1,2].map(i=>blade[12+i]+4.2*blade[8+i]);
          assert.equal(pick(center),t?p+1:0);
        }
        for(let section=0;section<4;section++){
          const left=10-Math.ceil((taken-section)/4);
          const rest=left?255:support(t+fraction-row[36+section].cut);
          assert.equal(blade[4*section+3],-(1+256*left+rest),
            `Wrong margin size on plant ${p} section ${section} at ${t+fraction}`);
        }
        if(next && fraction<.43){
          const lifting=batch(5+next.section).find(m=>m[15]<0);
          assert(lifting,'Missing finite fragment');
          assert.equal(lifting[11],10-Math.floor((taken-1)/4));
        }
      }
      if(taken===40)assert.equal(available(frame,p),0);
    }
  }

  const saved=go(0).slice();
  const grove=render(0,3,0);
  assert(Math.abs(grove(glade)[0][7]-2-saved[CANOPY+9]/1000)<1e-6);
  for(const [room,pos,kind] of [[1,[-3.45,.21,-.24],5],[2,[0,.72,-.64],6]]){
    scene.control(13,room,0);
    scene.render(0,0,1.6);
    assert.equal(pick(pos),kind);
  }
  scene.control(14,0,0);
  sim.begin_range(seed,last+4);
  assert.deepEqual(go(0),saved,'Late join lost the bare stems');
  sim.begin_range(seed,0);
  for(let left=last+4;left>0;left-=8)go(Math.min(left,8));
  assert.deepEqual(go(0),saved,'Fast-forward changed the finite cut order');

  // A pile can appear for just a single tick. An empty store has no generic
  // cache in range mode, even after thousands of deliveries.
  sim.begin_range(seed,0);
  const seen=[new Set(),new Set()];
  for(let t=0;t<=420;t++){
    const frame=go(t?1:0);
    for(const side of [0,1]){
      const q=frame[REPORTS+side*REPORT+2];
      if(seen[side].has(q) && t!==420)continue;
      scene.control(7,side,0);
      scene.control(13,1,0);
      scene.render(0,0,side?393/852:1.6);
      const counts=new Uint32Array(scene.memory.buffer,scene.counts(),meshCount);
      assert.equal(counts[13],0);
      assert.equal(counts[storeLeaf],q);
      seen[side].add(q);
    }
  }
  for(const amounts of seen)assert(amounts.has(0) && amounts.has(1));
  for(const side of [0,1]){
    const first=cuts.find(c=>c.patch===3 && c.side===side);
    assert(first,'Colony never traveled as far as Heliconia');
    assert.equal(first.cut-first.start,52);
    checkPickup(seed,first,'range');
    // A speculative order cannot steal the rest of a valid minute.
    const plant=near[side]+1;
    sim.begin_range(seed,40);
    sim.prefer(side,plant,60);
    const order=go(0).slice();
    assert.equal(order[11+10*side],plant);
    assert.equal(order[REPORTS+side*REPORT],60);
    for(const unknown of [2,4]){
      sim.prefer(side,unknown,0);
      assert.deepEqual(go(0),order);
    }
    assert.equal(go(60)[11+10*side],0);
    sim.prefer(side,plant,0);
    for(let i=0;i<6;i++)go(60);
    const forced=go(0);
    assert.equal(available(forced,plant-1),0);
    assert.equal(forced[site(side,1)+4],62);
    assert(forced[site(side,1)+3]>0,'Held an exhausted trail instead of traveling farther');
  }
}
