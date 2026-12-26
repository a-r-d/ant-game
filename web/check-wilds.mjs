import assert from 'node:assert/strict';
import { checkBroodViews } from './check-brood.mjs';
import { PATCHES, REPORTS, REPORT, PATCH_REPORT, EXPLORATION, STOCK, STOCK_STRIDE,
  SITES, SITE_STRIDE, CANOPY, WING, DIG, wing, piper, inga, reach, tuft, backdrop, meshCount, draw as roll } from './check-bundle.mjs';

const banks=['West','East'];
const history=(side,p)=>EXPLORATION+6*(PATCHES*side+p);
const report=(side,p)=>REPORTS+REPORT*side+6+PATCH_REPORT*p;

// Compare both approaches to the cacao tree. The shortest branch can
// lose when its changes of grade and obstacles make travel more costly.
function checkBranch(seed,inga,cacao){
  const [west,east]=[-1,1].map((sign,j)=>{
    const a=14+roll(seed,2064+2*j,7),b=14+roll(seed,2065+2*j,9);
    let cost=Math.max(a,b)+Math.ceil(3*Math.min(a,b)/8),prior;
    for(let i=0;i<=5;i++){
      const x=inga.x+sign*Math.floor(i*a/5),z=inga.z+Math.floor(i*b/5);
      const k=4096+2*(x*256+z),height=roll(seed,k,4);
      if(i)cost+=Math.abs(height-prior)+(roll(seed,k+1,5)===0?2:0);
      prior=height;
    }
    return {x:inga.x+sign*a,z:inga.z+b,cost};
  });
  const {x,z,cost}=west.cost<=east.cost?west:east;
  const key=2+2*roll(seed,2073,2147483646);
  assert.deepEqual([cacao.x,cacao.z,cacao.key,cacao.capacity,cacao.travel],
    [x,z,key===inga.key?key+2:key,144+roll(seed,2072,25),inga.travel+4*Math.min(10,Math.ceil(cost/4))]);
}

// Build expedition histories entirely from native departures,
// scout returns and actual underground handoffs. A discovery by one
// colony must never let the other assign a worker to an unknown plant.
export function trackWilds(sites,trips,events,deposits){
  const visits=new Set(),snapshots=new Map();
  const stands=['Piper','Inga','Cacao'].map((name,index)=>{
    const p=4+index;
    const row=sites.find(r=>r[0]===name);
    const [,key,x,z,capacity,travel]=row?.map(Number)??[];
    const searches=trips.filter(r=>r[2]===name);
    const first=Number(searches[0]?.[4]??0);
    assert.equal(Boolean(row),Boolean(first));
    if(first){
      assert.equal(searches[0][3],'1','A worker went to an unexplored plant');
      assert(capacity>0 && key>0 && z>55 && travel>112);
      visits.add(first-1);
    }
    const byTime=new Map();
    function at(t,f){
      if(!byTime.has(t))byTime.set(t,[]);
      byTime.get(t).push(f);
    }
    const stand={left:capacity,attached:capacity};
    const colonies=banks.map((bank,side)=>{
      const records=searches.filter(r=>r[0]===bank);
      const found=events.find(r=>r[1]===bank && r[2]==='discovered' && r[4]===name);
      const depart=Number(records[0]?.[4]??0),home=Number(found?.[0]??0);
      if(home){
        assert.equal(records[0][3],'1');
        assert.equal(home,depart+travel/2);
      }
      const route={count:0,depart,home,side,recruit:0,delivered:0};
      for(const [,id,,scout,start,end] of records){
        assert.equal(end-start,+scout?travel/2:travel);
        if(+scout)continue;
        assert(home && +start>=home,'A recruit overtook the scout report');
        route.recruit||=+start;
        at(+start,()=>stand.left--);
        at((+start+Number(end))/2,()=>stand.attached--);
        const deposit=deposits.get([bank,id,start].join(','));
        if(!deposit)continue;
        assert(deposit>=+end+5,'A leaf was counted before unloading');
        route.delivered||=deposit;
        at(deposit,()=>route.count++);
      }
      route.times=[depart,home?depart+travel/4:0,home,route.recruit,route.delivered];
      for(const t of route.times)if(t)visits.add(t);
      if(route.delivered)visits.add(route.delivered-1);
      return route;
    });
    function step(frame){
      const t=frame[1],at=SITES+SITE_STRIDE*index,stock=STOCK+STOCK_STRIDE*p;
      const revealed=first && t>=first;
      assert.deepEqual([...frame.subarray(at,at+SITE_STRIDE)],
        revealed?[1,x>>>0,z>>>0,key]:[0,0,0,0],name+' geography at '+t);
      for(const event of byTime.get(t)??[])event();
      assert.deepEqual([...frame.subarray(stock,stock+STOCK_STRIDE)],
        revealed?[stand.left,stand.attached,capacity]:[0,0,0],name+' stock at '+t);
      assert.equal(frame[CANOPY+3*p],revealed?Math.floor(1000*stand.attached/capacity):0);
      for(const {side,times,home,count,depart} of colonies){
        if(t && t===depart){
          // Use only the reports known to this side, before any scout can
          // see the new stand. A rival's chart never counts as a report.
          const c=report(side,1),h=report(side,3);
          assert(frame[history(side,3)+2]);
          assert((frame[c]+frame[h])*60<=42*(frame[c+4]+frame[h+4]),
            'Searched beyond ample known supplies');
          for(let previous=4;previous<p;previous++){
            assert(frame[history(side,previous)+4],'Farther scout left before an earlier stand supplied the nest');
            assert.equal(frame[STOCK+previous*STOCK_STRIDE],0);
          }
        }
        const h=history(side,p),r=report(side,p);
        assert.deepEqual([...frame.subarray(h,h+5)],times.map(when=>when<=t?when:0));
        assert.equal(frame[r]===0xffffffff,!home || t<home);
        assert.equal(frame[r+3],count);
        assert.equal(frame[r+4],revealed?travel:0);
      }
    }
    return {step,colonies,first,x,z,key,capacity,travel};
  });
  function step(frame){
    for(const stand of stands)stand.step(frame);
    if(visits.has(frame[1]))snapshots.set(frame[1],frame.slice());
  }
  function replay(sim,advance,seed,mode){
    const [piper,inga,cacao]=stands;
    if(mode.startsWith('lush')){
      assert(!sites.length && !snapshots.size,'Ample food still triggered the expeditions');
      return;
    }
    const extended=mode==='canopy'||mode==='waste_bay';
    assert.equal(sites.length,extended?3:2);
    assert(piper.z<inga.z && piper.key!==inga.key && piper.travel<inga.travel);
    assert(piper.colonies.some(c=>c.delivered && c.delivered<inga.first));
    assert(inga.colonies.some(c=>c.delivered),'No Inga leaf reached the store');
    if(extended){
      checkBranch(seed,inga,cacao);
      assert(cacao.colonies.every(c=>c.home),'Missing cacao report');
      if(seed===2027)assert(cacao.colonies.every(c=>c.delivered),'Missing cacao deposit');
      assert.equal(cacao.colonies[0].count+cacao.colonies[1].count,cacao.capacity);
    }
    // Joining during a scout trip or straddling a deposit with a large
    // frame must produce the same geography, stock, worker IDs and slots.
    const begin=sim['begin_'+mode];
    begin(seed,0);
    let now=0;
    for(const [time,frame] of snapshots){
      while(time-now>60){advance(60);now+=60}
      assert.deepEqual(advance(time-now),frame);
      now=time;
    }
    for(const [time,frame] of snapshots){
      begin(seed,time);
      assert.deepEqual(advance(0),frame,'Reload lost an expedition at '+time);
    }
    for(const [i,stand] of stands.entries())for(const {side,home} of stand.colonies){
      if(!home)continue;
      begin(seed,home-1);
      const waiting=advance(0).slice();
      sim.prefer(side,5+i,60);
      assert.deepEqual(advance(0),waiting,'Accepted an order before the report');
      advance(1);
      sim.prefer(side,5+i,60);
      assert.equal(advance(0)[11+side*10],5+i);
    }
  }
  return {step,replay};
}

// Exercise the actual client on both the compact and wide lenses. A new
// scout may see a clearing before her nest can inspect the plant.
export function checkWildViews(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  const start=t=>{
    sim.begin_wilds(2027,t);
    scene.control(14,0,0);
    scene.control(5,0,0);
    return advance(0,scene);
  };
  function draw(aspect,dt=0){
    const ptr=scene.render(0,dt,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount).slice();
    const camera=new Float32Array(mem,scene.camera(),16).slice();
    const status=new Uint32Array(mem,scene.status(),8).slice();
    const models=new Float32Array(mem,ptr,16*counts.reduce((a,b)=>a+b,0));
    assert(camera.every(Number.isFinite) && models.every(Number.isFinite));
    assert(models.length<=3584*16 && Math.max(...counts)<=1152);
    function batch(id){
      const offset=16*counts.subarray(0,id).reduce((a,b)=>a+b,0);
      return models.slice(offset,offset+16*counts[id]);
    }
    return {camera,status,counts,batch};
  }
  for(const aspect of [390/844,1.6]){
    start(295);
    scene.control(11,6,0);
    const before=draw(aspect);
    assert.equal(before.counts[backdrop],1);
    assert(!before.counts[reach] && !before.counts[piper] && !before.counts[inga]);
    for(const [site,depart,report,scout,carrier] of [[0,319,379,17,28],[1,759,829,28,24]]){
      const index=4+site,patch=index+1,at=SITES+site*SITE_STRIDE;
      const visit=time=>{
        const frame=start(time);
        scene.control(11,8+site,0);
        const {batch,counts,camera}=draw(aspect);
        const x=frame[at+1],z=frame[at+2],stock=STOCK+index*STOCK_STRIDE;
        assert(counts[reach] && counts[tuft] && !counts[backdrop] && counts[piper+site]===1);
        assert.equal(counts[9],frame[SITES+SITE_STRIDE]?6:5);
        assert(Math.abs(camera[2]+camera[14]*camera[15]-z)<6);
        const crown=batch(piper+site),held=frame[stock+1],cap=frame[stock+2];
        assert.deepEqual([crown[12],crown[14]],[x,z]);
        assert(Math.abs(crown[7]-.4*Math.max(0,held-40)/(cap-40))<1e-6);
        // Project the blade center through the real camera and issue a tap.
        const leaf=batch(9).subarray(16*index,16*(index+1));
        const delta=[0,1,2].map(i=>leaf[i+12]+4.2*leaf[i+8]-camera[i]);
        const dot=i=>delta.reduce((n,d,k)=>n+d*camera[k+i],0);
        const u=2.65*dot(4)/dot(12)/aspect,v=2.65*dot(8)/dot(12);
        assert(Math.abs(u)<1 && Math.abs(v)<1 && dot(12)>0);
        assert.equal(scene.stock_at(u,v),time<report?0:7+site);
        if(!held)for(const i of [3,7,11,15])assert.equal(leaf[i],-1);
        return batch(reach);
      };
      const terrain=visit(report-1);
      assert.deepEqual(visit(report),terrain,'The report moved the forest');
      assert.deepEqual(visit(report),terrain,'A reload moved the forest');
      assert.deepEqual(visit(1190).slice(0,terrain.length),terrain,
        'Adding a stand changed the ground at an existing trail');
      const turn=(depart+report)/2;
      start(turn);
      scene.control(9,scout,0);
      const scouting=draw(aspect,.75);
      assert.deepEqual([...scouting.status.slice(0,4)],[scout,patch,0,1]);
      assert(scouting.camera[2]+scouting.camera[14]*scouting.camera[15]>60);
      // The West recruit walks all the way home with the same worker ID.
      const cut=report+(report-depart),arrival=report+2*(report-depart);
      start(cut-1);
      scene.control(9,carrier,0);
      for(let t=cut-1;t<=arrival+5;t++){
        if(t>cut-1)advance(1,scene);
        const {status,camera}=draw(aspect,.75);
        assert.deepEqual([...status.slice(0,4)],[carrier,patch,Number(t>=cut && t<arrival+5),0]);
        assert.equal(camera[7]<0,t>=arrival,'Changed scene before reaching the entrance');
      }
    }

    // Excavation changes both the opening in the main vault and the depth
    // of the connecting passage.
    for(const t of [1792,1850,1931,2040,2100]){
      const frame=start(t);
      scene.control(13,3,0);
      const {counts,batch}=draw(aspect);
      const [work,crew,mask]=frame.subarray(WING,WING+3);
      assert.equal(counts[wing],Number(work>0));
      assert(Math.abs(batch(11)[11]+work/270)<1e-6);
      if(work)assert(Math.abs(batch(wing)[10]-(.19+1.38*work/270))<1e-6);
      if(t>=2040)assert(mask,'A completed room never received brood');
      if(t===1850){
        assert(crew && work>0 && work<270);
        sim.dig(0,0);
        for(let i=0;i<5;i++){
          const paused=advance(60,scene);
          assert.deepEqual([...paused.slice(WING,WING+3)],[work,0,0]);
          assert.equal(paused[DIG],10);
        }
        sim.dig(0,1);
        for(let i=0;i<12;i++)advance(60,scene);
        assert.equal(advance(0,scene)[WING],270,'Excavation did not resume');
      }
    }
  }
  checkBroodViews(scene,start,advance,draw);
}
