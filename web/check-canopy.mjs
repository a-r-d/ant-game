import assert from 'node:assert/strict';
import { HEADER, outdoor, SITES, SITE_STRIDE, STOCK, STOCK_STRIDE, REPORTS, REPORT, PATCH_REPORT, PORT, PORT_STRIDE,
  TRANSIT, meshCount, workerTone, cacao, reach, tuft, duff, understory, buttress, rainforest, groundcover, butterfly, perch, beetle, blossom, midge, gardenWork } from './check-bundle.mjs';

const site=SITES+2*SITE_STRIDE,stock=STOCK+6*STOCK_STRIDE;

// Run the shipped map against snapshots without requiring a browser in CI.
// Capture the resulting labels and hit targets, leaving layout to the DOM.
export function chartSurface(){
  const nodes=new Map();
  function node(){
    return {style:{},append(){},classList:{toggle(){},contains:()=>false},
      setAttribute(key,value){
        assert(!/NaN|Infinity/.test(value),'Invalid trail map '+key+'='+value);
      }};
  }
  return {body:node(),createElementNS:node,getElementById(id){
    if(!nodes.has(id))nodes.set(id,node());
    return nodes.get(id);
  }};
}

// These approaches pass opposite sides of Inga. Each nest can see the
// tree when a scout sets out, but must wait for its own report to send an order.
export function checkCanopyViews(load,loadRig,sim,advance,chart,territory){
  const scene=load('client');
  let destination,tracked;
  const map=territory({visit:id=>{destination=id},track:id=>{tracked=id},enabled:true});
  const button=chart.getElementById('branch6'),inga=chart.getElementById('branch5');
  loadRig(scene);
  function start(seed,side,t){
    sim.begin_canopy(seed,t);
    scene.control(14,0,0);
    scene.control(7,side,0);
    return advance(0,scene);
  }
  function draw(aspect,f=0,dt=0){
    const ptr=scene.render(f,dt,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    const camera=new Float32Array(mem,scene.camera(),16);
    const status=new Uint32Array(mem,scene.status(),8);
    assert(camera.every(Number.isFinite));
    function batch(mesh){
      const first=counts.subarray(0,mesh).reduce((a,b)=>a+b,0);
      return Array.from({length:counts[mesh]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
    }
    return {counts,camera,status,batch};
  }

  for(const [seed,first,reports,last] of [[2027,1471,[1557,1567],1891],[2,1389,[1500,1477],2006]]){
    start(seed,0,first-1);
    scene.control(11,9,0);
    const before=draw(1.6);
    assert(!before.counts[butterfly] && !before.counts[perch] && !before.counts[cacao] && !before.counts[understory] && !before.counts[buttress] && !before.counts[duff] && !before.counts[groundcover] && before.counts[9]===6);
    // Inga already has a distant forest behind its last tile. Cacao
    // brings the walkable clearing, buttress and foreground plants.
    assert.equal(before.counts[rainforest],1);
    assert.equal(before.batch(rainforest)[0][14],99);
    const ground=before.batch(reach).map(m=>m.slice());
    // Hold the camera fixed over Inga so distance culling is unchanged.
    advance(1,scene);
    const revealed=draw(1.6).batch(reach);
    for(const tile of ground)
      assert.deepEqual(revealed.find(m=>m[12]===tile[12] && m[14]===tile[14]),tile,
        'Cacao moved existing terrain');
    for(const [side,report] of reports.entries()){
      for(const aspect of [1.6,384/832]){
        const sight=report-(seed===2027?43:44);
        const scout=(seed===2027?[51,46]:[43,17])[side];
        map.update(start(seed,side,sight),side,false,sight,0);
        assert(button.hidden);
        tracked=undefined;
        chart.getElementById('watchTrail').onclick();
        assert.equal(tracked,scout);
        scene.control(9,tracked,0);
        const scouting=draw(aspect,0,.75);
        assert.deepEqual([...scouting.status.slice(0,4)],[scout,7,0,1]);
        assert(scouting.camera[2]+scouting.camera[14]*scouting.camera[15]>90);
        for(const t of [first,report-1,report,last-80,last+3]){
          const frame=start(seed,side,t);
          map.update(frame,side,false,t,0);
          assert.equal(button.hidden,t<report);
          if(t>=report){
            assert.equal(parseFloat(button.style.left)<parseFloat(inga.style.left),seed===2027);
            assert.equal(button.title,'Cacao · '+(t>last?'Stripped':frame[stock]+' available'));
            destination=undefined;
            button.onclick();
            assert.equal(destination,10);
          }
          scene.control(11,10,0);
          const {counts,camera,batch}=draw(aspect);
          assert(counts[cacao]===1 && counts[9]===3 && !counts[blossom] && !counts[midge] && counts[tuft]);
          assert(counts[understory]===1 && counts[duff]>0 && counts[groundcover]>0);
          assert(counts.reduce((a,b)=>a+b,0)<=3584 && Math.max(...counts)<=1152);
          const crown=batch(cacao)[0].slice(),blade=batch(9)[2].slice();
          assert.deepEqual(batch(understory)[0].slice(12,15),crown.slice(12,15));
          assert.deepEqual([crown[12],crown[14]],[frame[site+1],frame[site+2]]);
          const held=frame[stock+1],capacity=frame[stock+2];
          assert(Math.abs(crown[7]-.8*Math.max(0,held-40)/(capacity-40))<1e-6);
          if(t===first)assert.equal(held,capacity);
          if(t>last){
            assert.equal(held,0);
            for(const i of [3,7,11,15])assert.equal(blade[i],-1);
          }
          // Tap the real projected low blade even from a portrait screen.
          const delta=[0,1,2].map(i=>blade[12+i]+4.2*blade[8+i]-camera[i]);
          const dot=i=>delta.reduce((n,v,k)=>n+v*camera[k+i],0);
          const u=2.65*dot(4)/aspect/dot(12),v=2.65*dot(8)/dot(12);
          assert(dot(12)>0 && Math.abs(u)<1 && Math.abs(v)<1);
          assert.equal(scene.stock_at(u,v),t<report?0:22);
          if(t!==report)continue;
          // Both angles share the live plant. Keep the blade pickable
          // from the clearing, even after a resize or a bank switch.
          for(const id of [12,13]){
            scene.control(11,id,0);
            const shot=draw(aspect);
            for(const layer of [understory,buttress,rainforest]){
              assert.equal(shot.counts[layer],1);
              assert.deepEqual(shot.batch(layer)[0].slice(12,15),crown.slice(12,15));
            }
            assert(shot.counts.reduce((a,b)=>a+b,0)<=3584 && Math.max(...shot.counts)<=1152);
            if(id===12){
              const c=shot.camera;
              const at=i=>[0,1,2].reduce((sum,k)=>sum+(blade[12+k]+4.2*blade[8+k]-c[k])*c[i+k],0);
              const x=2.65*at(4)/aspect/at(12),y=2.65*at(8)/at(12);
              assert(at(12)>0 && Math.abs(x)<1 && Math.abs(y)<1);
              assert.equal(scene.stock_at(x,y),22);
            }
          }
        }
      }
    }
  }

  // A visitor is a pure function of colony time. This catches using the
  // real-time delta for flapping and stale transforms after a lens switch.
  for(const [lens,mesh,time] of [[15,butterfly,1666],[16,beetle,2946],[17,midge,1659]]){
    sim.begin_waste_bay(2027,time);
    advance(0,scene);
    scene.control(11,lens,0);
    const pose=(f,dt)=>{
      const shot=draw(1.6,f,dt);
      assert.equal(shot.counts[mesh],1);
      return shot.batch(mesh)[0].slice();
    };
    const a=pose(.44,0);
    assert.deepEqual(pose(.44,.62),a);
    assert.notDeepEqual(pose(.54,.10),a);
    scene.control(11,0,0);
    draw(1.6);
    scene.control(11,lens,0);
    assert.deepEqual(pose(.44,0),a);
  }

  // A paused flower opens before any of the new loads reach the creek.
  // Follow must find a carrier on the approach and leave the macro lens.
  sim.begin_waste_bay(2027,1659);
  scene.control(7,0,0);
  advance(0,scene);
  for(const aspect of [1.6,390/844]){
    scene.control(11,17,0);
    assert.equal(draw(aspect).counts[blossom],1);
    scene.control(6,0,0);
    const {counts,camera,status}=draw(aspect);
    assert(status[0] && status[2] && counts[3] && !counts[blossom] && !counts[midge]);
    assert(camera[15]>=4.9);
  }

  // Replay first recruits at identical simulation times. Check their
  // original worker and mesh section through the whole bend, entrance,
  // and empty return, including use of the elevated shelf on seed 2.
  for(const [seed,side,id,depart,arrival,slot] of [[2027,0,51,1558,1730,0],[2,1,49,1478,1654,20]]){
    const cut=(depart+arrival)/2,deposit=arrival+5,section=Math.floor(depart*42/60)%4;
    const report=REPORTS+side*REPORT+6+6*PATCH_REPORT;
    const tone=workerTone(id),aspect=side?384/832:1.6;
    const begin=cut-2,slow=[];
    for(const rate of [1,8]){
      let frame=start(seed,side,begin);
      scene.control(11,10,0);
      scene.control(9,id,0);
      draw(aspect,0,.75);
      let previous,bent=false;
      for(let j=0;j<=60*(deposit+1-begin);j+=rate){
        if(j && j%60<rate)frame=advance(1,scene);
        const t=frame[1],loaded=t>=cut && t<deposit;
        const {status,camera,batch}=draw(aspect,(j%60)/60,1/60);
        assert.deepEqual([...status.slice(0,4)],[id,7,Number(loaded),0]);
        assert.equal(camera[7]<0,t>=arrival);
        const worker=batch(3).find(m=>m[3]===tone);
        assert(worker,'Missing selected cacao worker at '+t);
        // The load inherits the blade's tint during its first 430 ms.
        const loads=batch(5+section).filter(m=>m[3]===tone || (t===cut && m[15]<0));
        assert.equal(loads.length,Number(loaded),'Cacao fragment lost or duplicated at '+t);
        const [load]=loads;
        if(j%8===0){
          if(rate===1)slow.push([worker.slice(),load?.slice()]);
          else assert.deepEqual([worker,load],slow[j/8],'Different cacao pass at 8x');
        }
        const x=worker[12],z=worker[14];
        if(t<arrival && previous){
          if(z>78 && z<86)bent||=side?x>29:x<19;
          assert(Math.hypot(x-previous[0],z-previous[1])<.13*rate,'Jump along cacao trail at '+t);
        }
        previous=[x,z];
        if(t<arrival)continue;
        const port=PORT+side*PORT_STRIDE;
        const transit=Array.from({length:frame[port]},(_,i)=>frame.subarray(port+4+i*TRANSIT,port+4+(i+1)*TRANSIT))
          .find(row=>row[0]===id);
        assert(transit && transit[1]===7 && transit[2]===depart);
        if(t<=deposit)
          assert.equal(frame[report+3],Number(t===deposit),'Cacao credited outside its physical deposit');
        if(t===deposit){
          assert.equal(transit[6],slot);
          assert(gardenWork(frame,side)[slot]>0);
        }
      }
      assert(bent,'Carrier missed the selected side of Inga');
    }
  }
}

// Reconstruct the full run from active trips. Count close pairs once per
// pair of departures, even if they stay close across many samples. Include
// both LODs and check visibility so hiding an ant cannot improve the score.
export function checkCacaoTraffic(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  for(const side of [0,1]){
    sim.begin_waste_bay(2027,1500);
    scene.control(14,0,0);
    scene.control(7,side,0);
    const seen=new Set(),deposits=new Set(),close=new Set();
    let peak=0,minimum=Infinity;
    for(let t=1501;t<=1990;t++){
      const frame=advance(1,scene);
      const port=PORT+side*PORT_STRIDE;
      for(let i=0;i<frame[port];i++){
        const p=port+4+i*TRANSIT;
        const [id,patch,depart,,phase,since,slot]=frame.subarray(p,p+TRANSIT);
        if(patch!==7 || phase!==3 || since!==t)continue;
        const key=id+'@'+depart;
        assert(!deposits.has(key) && gardenWork(frame,side)[slot]);
        deposits.add(key);
      }
      const trips=[];
      for(let i=HEADER;i<frame.length;i+=6){
        if(frame[i]!==side || frame[i+2]!==7)continue;
        const [,id,,scout,depart,arrive]=frame.subarray(i,i+6),cut=(depart+arrive)/2;
        if(Math.abs(t-cut)<=13)trips.push({tone:workerTone(id),scout,depart,cut,key:id+'@'+depart});
      }
      if(!trips.length)continue;
      scene.control(11,10,0);
      scene.control(2,3,0);
      scene.control(1,0,1.3);
      for(let j=0;j<10;j++){
        const now=t+j/10,near=trips.filter(w=>Math.abs(w.cut-now)<=12);
        peak=Math.max(peak,near.filter(w=>Math.abs(w.cut-now)<=5).length);
        const {workers,batch}=outdoor(scene,j/10,3.25,0);
        const poses=near.map(({tone,scout,depart,cut,key})=>{
          const m=workers.find(m=>m[3]===tone);
          assert(m,'Missing Cacao worker '+key+' at '+now);
          if(!scout && now>=cut){
            const section=Math.floor(depart*42/60)%4;
            const loads=batch(5+section).filter(b=>b[15]<0?now-cut<.43:b[3]===tone);
            assert.equal(loads.length,1,'Lost Cacao section for '+key+' at '+now);
            seen.add(key);
          }
          return m;
        });
        for(let a=0;a<poses.length;a++)for(let b=0;b<a;b++){
          const p=poses[a],q=poses[b];
          const d=Math.hypot(p[12]-q[12],p[14]-q[14]);
          if(d<.35)close.add([near[a].key,near[b].key].sort().join(','));
          minimum=Math.min(minimum,d);
        }
      }
    }
    console.log('Cacao',side?'East':'West','peak',peak,'min gap',minimum.toFixed(4),'close pairs',close.size,'deposits',deposits.size);
    assert.deepEqual([peak,close.size,deposits.size],side?[8,0,84]:[5,0,68]);
    assert.deepEqual(deposits,seen);
    assert(minimum>.85,'Crowded Cacao approach');
  }

  // Short contacts can fall between 10 Hz samples. Revisit the crossing,
  // adjacent bites and the scout turn at 60 Hz, including the opposite bend.
  for(const [seed,side,time,a,b,gap] of [
    [2027,1,1676,53,59,1.00], [2027,0,1684,48,53,1.10],
    [9,0,2288,74,76,1.10], [17,1,1655,14,69,.80], [2,1,1818,54,65,.85],
  ]){
    sim.begin_waste_bay(seed,time-1);
    scene.control(14,0,0);
    scene.control(7,side,0);
    let prev;
    for(let tick=0;tick<180;tick++){
      if(tick%60===0)advance(Number(tick>0),scene);
      if(!tick)scene.control(11,10,0);
      const {workers}=outdoor(scene,tick%60/60);
      const pair=[a,b].map(id=>workers.find(m=>m[3]===workerTone(id))?.slice());
      assert(pair.every(Boolean),'Hidden Cacao pair '+a+', '+b);
      const [p,q]=pair;
      assert(Math.hypot(p[12]-q[12],p[14]-q[14])>gap,'Cacao contact on seed '+seed+' at '+(time-1+tick/60));
      if(prev)pair.forEach((m,i)=>{
        const n=prev[i];
        assert(Math.hypot(m[12]-n[12],m[14]-n[14])<.1,'Cacao path jumped');
        assert(m[8]*n[8]+m[10]*n[10]>.97*Math.hypot(m[8],m[10])*Math.hypot(n[8],n[10]),'Cacao heading snapped');
      });
      prev=pair;
    }
  }
}
