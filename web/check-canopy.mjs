import assert from 'node:assert/strict';
import { SITES, SITE_STRIDE, STOCK, STOCK_STRIDE, REPORTS, REPORT, PATCH_REPORT, PORT, PORT_STRIDE,
  TRANSIT, meshCount, workerTone, cacao, reach, tuft, duff, understory, gardenWork } from './check-bundle.mjs';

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
    assert(!before.counts[cacao] && !before.counts[understory] && !before.counts[duff] && before.counts[9]===6);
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
          assert(counts[cacao]===1 && counts[9]===7 && counts[tuft]);
          assert(counts[understory]===1 && counts[duff]>0);
          assert(counts.reduce((a,b)=>a+b,0)<=3584 && Math.max(...counts)<=1152);
          const [crown]=batch(cacao),blade=batch(9)[6];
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
        }
      }
    }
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
