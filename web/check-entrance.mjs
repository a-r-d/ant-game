// Test the actual worker and cargo batches at the surface opening.
// A queue inside the gallery must not stack workers on the approach.
import assert from 'node:assert/strict';
import { HEADER, PORT, PORT_STRIDE, TRANSIT, meshCount } from './check-bundle.mjs';

// Outdoor workers and their cuttings share an ID-dependent pigment.
// Round like the Wasm f32 operations to distinguish near matches.
function tone(id){
  let n=Math.imul(id+137,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  const f=Math.fround;
  return f(f(.83)+f(f(.34)*f(((n^(n>>>13))>>>0)/4294967296)));
}

export function checkEntrance(load,loadRig,sim,advance,surface,stance){
  const scene=load('client');
  loadRig(scene);
  const go=dt=>advance(dt,scene);
  function start(side,t,seed=2027){
    sim.begin_wilds(seed,t);
    scene.control(14,0,0);
    scene.control(7,side,0);
    scene.control(11,0,0);
    return go(0);
  }
  function draw(fraction,aspect=1.6){
    const ptr=scene.render(fraction,1/60,aspect),mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshCount);
    const status=new Uint32Array(mem,scene.status(),8);
    const camera=new Float32Array(mem,scene.camera(),16);
    const batch=(i,n=counts[i])=>{
      const at=counts.subarray(0,i).reduce((a,b)=>a+b,0);
      return Array.from({length:n},(_,j)=>new Float32Array(mem,ptr+64*(at+j),16));
    };
    return {workers:batch(3,counts[3]+counts[4]),batch,status,camera};
  }

  // Use the twig test's close-pair thresholds on the entrance side of
  // the seam. Count each unordered pair once at 4 Hz.
  let samples=0,close=0,coincident=0;
  for(const side of [0,1]){
    start(side,0);
    for(let t=0;t<=3600;t++){
      if(t)go(1);
      for(const f of [0,.25,.5,.75]){
        const approach=draw(f).workers.filter(m=>m[14]<-11.5);
        samples+=approach.length;
        for(let i=1;i<approach.length;i++)for(let j=0;j<i;j++){
          const dx=approach[i][12]-approach[j][12],dz=approach[i][14]-approach[j][14];
          if(Math.abs(dx)<.26 && Math.abs(dz)<.86)close++;
          if(dx*dx+dz*dz<.12*.12)coincident++;
        }
      }
    }
  }
  console.log('Entrance at 4 Hz:',samples,'workers,',close,'close pairs,',coincident,'within .12');
  assert(samples>75000 && !close && !coincident,'Workers overlapped on the approach');

  // East scout 5 catches two laden workers arriving together. Check
  // the whole pass at 60 Hz, including the instant all three are abreast.
  start(1,1704,42);
  for(let j=30;j<=105;j++){
    if(j===60)go(1);
    const {workers}=draw((j%60)/60);
    const [outer,inner,scout]=[22,35,5].map(id=>workers.find(m=>m[3]===tone(id)));
    assert(outer && inner && scout && outer[15]>=24 && inner[15]>=24 && scout[15]<24);
    assert(inner[12]-outer[12]>=.26,'Scout squeezed carriers together');
    if(Math.abs(scout[14]-inner[14])<.86)assert(scout[12]-inner[12]>=.26,'Scout crossed a carrier');
    if(j===30)assert(scout[14]>Math.max(inner[14],outer[14]));
    if(j===105)assert(scout[14]<Math.min(inner[14],outer[14]));
  }

  // Cast against the actual soil triangles, excluding litter and clods.
  const floor=surface('banks',(tag,v,x,z)=>tag===-2 && v===4 && Math.abs(x)<4 && z<-10 && z>-20);
  const directions=['Outbound','Inbound'].map(name=>({name,gap:[],slip:[]}));
  let maxStep=0,maxTurn=0;
  function measure(m,prior){
    const {gap,slip}=directions[Number(m[10]<0)];
    const feet=stance(m);
    if(m[14]<-13.3)for(const foot of feet)if(foot.z<-13)
      gap.push(Math.abs(foot.y-floor(foot.x,foot.z)));
    if(!prior)return;
    const delta=k=>Math.hypot(m[k]-prior[k],m[k+1]-prior[k+1],m[k+2]-prior[k+2]);
    maxStep=Math.max(maxStep,delta(12));
    maxTurn=Math.max(maxTurn,delta(8));
    // Compare each claw to itself only during one continuous stance.
    if(m[15]<prior[15] || Math.floor(m[15]/12)!==Math.floor(prior[15]/12))return;
    const before=stance(prior);
    for(const [i,p] of feet.entries())slip.push(Math.hypot(p.x-before[i].x,p.z-before[i].z));
  }

  // Include simultaneous launches, scouts overtaking carriers and
  // repeated paired arrivals on two separate routes. Compare the same
  // simulation instants on the 1x and 8x timelines at 60 display Hz.
  for(const [side,begin,end] of [[0,1649,1671],[0,2391,2407],[1,3104,3117],[1,3435,3452],[1,3477,3491]]){
    const reference=[];
    for(const rate of [1,8]){
      let frame=start(side,begin),last=new Map();
      const trips=new Map();
      for(let j=0;j<(end-begin)*60;j+=rate){
        if(j%60<rate){
          if(j)frame=go(1);
          trips.clear();
          for(let k=HEADER;k<frame.length;k+=6)
            if(frame[k]===side)trips.set(tone(frame[k+1]),frame.subarray(k,k+6));
        }
        const {workers,batch}=draw((j%60)/60);
        const cargo=[5,6,7,8].map(slot=>batch(slot));
        const current=new Map();
        for(const m of workers){
          if(m[14]>=-12.25)continue;
          const trip=trips.get(m[3]);
          assert(trip && !current.has(m[3]),'Absent or duplicated surface worker');
          const [,id,,scout,depart,arrive]=trip;
          const incoming=begin+j/60>=(depart+arrive)/2;
          assert.equal(m[10]<0,incoming,'Worker facing the wrong direction');
          const loaded=incoming && !scout;
          assert.equal(m[15]>=24,loaded);
          const section=Math.floor(depart*42/60)%4;
          const leaf=cargo[section].find(p=>p[3]===m[3]);
          assert.equal(Boolean(leaf),loaded,'Wrong load on worker '+id);
          if(loaded)assert.deepEqual(leaf.subarray(12),m.subarray(12),'Detached fragment');
          if(rate===1)measure(m,last.get(m[3]));
          current.set(m[3],m.slice());
        }
        if(j%8===0){
          const sample=[...current.values(),...cargo.flat().map(m=>m.slice())];
          if(rate===1)reference.push(sample);
          else assert.deepEqual(sample,reference[j/8],'Traffic depends on speed at '+(begin+j/60));
        }
        last=current;
      }
    }
  }
  const p95=values=>values[Math.floor(values.length*.95)];
  for(const {name,gap,slip} of directions){
    assert(gap.length>10000 && slip.length>10000);
    gap.sort((a,b)=>a-b);
    slip.sort((a,b)=>a-b);
    console.log(name,'entrance contacts',gap.length,'p95 gap',p95(gap).toFixed(5),
      'max gap',gap.at(-1).toFixed(5),'p95 slip',p95(slip).toFixed(5));
    assert(p95(gap)<.01 && gap.at(-1)<.14 && p95(slip)<.01,'Poor footing on the mound');
  }
  console.log('Largest entrance step',maxStep.toFixed(5),'and change in forward vector',maxTurn.toFixed(5));
  assert(maxStep<.075 && maxTurn<.06,'Worker jumped or spun while passing');

  // Both return at 3440, wait for the same berth opening and deposit at
  // 3446, one upstairs and one below. Follow each through the handoff.
  for(const [id,route,depart,aspect] of [[90,4,3328,1.6],[47,2,3378,384/832]]){
    let frame=start(1,3436);
    scene.control(9,id,0);
    for(let j=0;j<=15*60;j++){
      if(j && j%60===0)frame=go(1);
      const {status,workers,batch,camera}=draw((j%60)/60,aspect);
      const t=frame[1],inside=t>=3440,loaded=t<3446;
      assert.equal(status[6],inside?2:0);
      assert.equal(camera[7]<0,inside);
      if(t===3451){
        assert.equal(status[0],0);
        break;
      }
      assert.deepEqual([...status.slice(0,4)],[id,route,Number(loaded),0]);
      assert.equal(workers.filter(m=>m[3]===tone(id)).length,1);
      const cargo=batch(5+Math.floor(depart*42/60)%4);
      assert.equal(cargo.filter(m=>m[3]===tone(id)).length,Number(loaded));
      if(inside && j%60===0){
        const port=PORT+PORT_STRIDE;
        const rows=Array.from({length:frame[port]},(_,i)=>frame.subarray(port+4+i*TRANSIT,port+4+(i+1)*TRANSIT));
        const transit=rows.find(row=>row[0]===id);
        assert.deepEqual([...transit.slice(0,5)],[id,route,depart,3440,t<3443?0:t<3444?1:t<3446?2:3]);
      }
    }
  }
}
