import assert from 'node:assert/strict';
import { OUTER_RETURN, HEADER, PORT, TRANSIT, outdoor, workerTone, outside, gardenWork } from './check-bundle.mjs';

// Predict traffic in quarter-second buckets from departure times alone.
// A worker keeps the same reservation as other trips expire or swap rows.
export function trackGrooves(trips,enabled,sites,routes){
  assert(trips.every(row=>row.length===(enabled?7:6)));
  assert(sites.every(row=>row.length===(enabled?7:6)));
  const expected=new Uint32Array(HEADER-OUTER_RETURN);
  const reserved=[new Set(),new Set()];
  if(enabled){
    const times=[new Map(),new Map()];
    const lengths={Guava:3080,Cecropia:4000,Vine:5200,Heliconia:6800};
    for(const [name,,,,,,distance] of sites)lengths[name]=Number(distance);
    const events=trips.map(([side,id,plant,role,start,end,outer])=>({
      side:Number(side==='East'),id:+id,plant,scout:+role,start:+start,end:+end,outer,
    })).sort((a,b)=>a.start-b.start||b.scout-a.scout||routes.indexOf(a.plant)-routes.indexOf(b.plant));
    let expired=0;
    for(const {side,id,plant,scout,start,end,outer} of events){
      while(expired<4*start){
        for(const table of times)table.delete(expired);
        expired++;
      }
      const duration=end-start,table=times[side];
      const length=plant==='Heliconia' && duration===(scout?56:112)?7200:lengths[plant];
      assert(length>2140,'Missing route length for '+plant);
      const crossing=[],cost=[0,0];
      // From the nest the region spans 9.4 to 21.4 body lengths.
      // A scout without a leaf needs 0.2 less clearance than a carrier.
      for(let q=4*end-1;q>=2*(start+end);q--){
        const position=Math.floor(length*(4*end-q)/(2*duration));
        if(position>2140)break;
        if(position<940)continue;
        if(!table.has(q))table.set(q,[]);
        const traffic=table.get(q);
        for(const [z,role,lane] of traffic)
          cost[lane]+=Math.max(0,145-20*(scout+role)-Math.abs(z-position));
        crossing.push([traffic,position]);
      }
      const chosen=Number(cost[0]>cost[1]);
      assert.equal(outer,String(chosen),'Native return choice at '+start+' for #'+id);
      for(const [traffic,z] of crossing)traffic.push([z,scout,chosen]);
      if(chosen)reserved[side].add(start+','+id);
    }
    for(const choices of reserved)assert(choices.size,'No outer returns');
  }
  return frame=>{
    expected.fill(0);
    if(enabled)for(let i=HEADER,k=0;i<frame.length;i+=6,k++){
      if(reserved[frame[i]].has(frame[i+4]+','+frame[i+1]))expected[k>>>5]|=1<<(k%32);
    }
    assert.deepEqual(frame.subarray(OUTER_RETURN,HEADER),expected,'Shifted return reservations at '+frame[1]);
  };
}

// Count each unordered pair once within the split or the merging ends.
// This measures body spacing, not intersection of articulated mesh triangles.
function traffic(scene,begin,advance,probe){
  const sections=[0,1].map(()=>({samples:0,close:0,laden:0}));
  for(const side of [0,1]){
    begin(2027,0);
    scene.control(14,0,0);
    scene.control(7,side,0);
    scene.control(8,0,0);
    scene.control(2,3,0);
    for(let t=1;t<=3600;t++){
      advance(1,scene);
      for(const f of [0,.25,.5,.75]){
        const line=outdoor(scene,f).workers.filter(m=>Math.abs(m[14])<=10.5);
        for(const [i,a] of line.entries()){
          const merge=Math.abs(a[14])>6,part=sections[Number(merge)];
          part.samples++;
          for(let j=0;j<i;j++){
            const b=line[j];
            if(Math.abs(a[14]-b[14])>=.86 || (Math.abs(b[14])>6)!==merge)continue;
            const gap=Math.abs(a[12]-b[12]);
            if(gap<.26)part.close++;
            if(gap<.79 && a[15]>=24 && b[15]>=24)part.laden++;
          }
        }
        // Check one additional frame per second at the same phase as
        // check-footing, without changing the four crowding samples.
        if(probe && f===0)probe(outdoor(scene,.018).workers,side,t);
      }
    }
  }
  return sections;
}

export function checkPassing(load,loadRig,sim,advance,surface,stance){
  const scene=load('client');
  loadRig(scene);
  // One packet reserves at most one bit per trip. Reject stray bits
  // from a longer packet, and all reservations in the original scenario.
  for(const legacy of [true,false]){
    (legacy?sim.begin_canopy:sim.begin_waste_bay)(2027,1162);
    const n=advance(0,scene).length;
    const input=new Uint32Array(scene.memory.buffer,scene.input(),n);
    const invalid=legacy?0:(n-HEADER)/6;
    input[OUTER_RETURN+(invalid>>>5)]|=1<<(invalid%32);
    assert(!scene.accept(n),'Accepted a reservation outside the active trip table');
  }
  // Cast against both original meshes. The continuous bank starts at
  // |z|=5 and rises through the bark near the torn ends. A rear claw can
  // already stand on earth while its worker is still over the twig.
  const bark=surface('twig',tag=>tag===-5);
  const bank=surface('banks',(tag,v,x,z)=>tag===-2 && v===4 && Math.abs(x)<5 && Math.abs(z)<14);
  function support({x,z}){
    const wood=bark(x,z);
    return Math.abs(z)<5?wood:Math.max(wood,bank(x,z));
  }
  let contacts=0,peak=0,location;
  function probe(workers,side,t){
    for(const m of workers){
      if(Math.abs(m[14])>10.5)continue;
      const feet=stance(m);
      assert.equal(feet.length,3,'Missing planted tripod on the crossing');
      for(const foot of feet){
        const d=foot.y-support(foot);
        assert(Number.isFinite(d),'Missing claw or ground on the crossing');
        contacts++;
        if(Math.abs(d)>peak){
          peak=Math.abs(d);
          location={side,t,x:foot.x,z:foot.z,error:d};
        }
      }
    }
  }
  const [old,ends]=traffic(scene,sim.begin_canopy,advance);
  const [split,merge]=traffic(scene,sim.begin_waste_bay,advance,probe);
  console.log('Twig at 4 Hz, original',old,'and two return grooves',split);
  console.log('Twig ends at 4 Hz, original',ends,'and merging returns',merge);
  console.log('Twig at 1 Hz, planted claws',contacts,'peak vertical error',peak);
  assert(contacts>250000 && peak<.10,'Incorrect support on the crossing '+JSON.stringify(location));
  assert.equal(old.samples,split.samples);
  assert.equal(ends.samples,merge.samples);
  assert(split.samples>200000 && split.close<old.close/2 && split.laden<old.laden/6);
  assert(merge.samples>150000 && merge.close<ends.close && merge.laden<ends.laden);

  const gap=[],slip=[];
  let step=0,turn=0;
  function measure(m,prior){
    if(!prior)return;
    const delta=k=>Math.hypot(...[0,1,2].map(i=>m[k+i]-prior[k+i]));
    step=Math.max(step,delta(12));
    turn=Math.max(turn,delta(8));
    if(Math.abs(m[14])>10.5)return;
    const feet=stance(m);
    for(const p of feet)gap.push(Math.abs(p.y-support(p)));
    if(m[15]<prior[15] || Math.floor(m[15]/12)!==Math.floor(prior[15]/12))return;
    const before=stance(prior);
    for(const [i,p] of feet.entries())slip.push(Math.hypot(p.x-before[i].x,p.z-before[i].z));
  }
  function start(time){
    sim.begin_waste_bay(2027,time);
    scene.control(14,0,0);
    scene.control(7,0,0);
    const frame=advance(0,scene);
    scene.control(11,11,0);
    return frame;
  }
  // On the second crossing scout 100 overtakes the pair at the same
  // instant worker 70 passes head-on. The last carrier later has to wait
  // for a store berth. Her load must stay on her until the actual deposit.
  for(const [time,inner,outer,minimum] of [[1162,16,37,.8],[2945,55,77,.45]]){
    for(const aspect of [1.6,384/832]){
      start(time);
      const {status,workers}=outdoor(scene,0,aspect,0);
      assert.deepEqual([...status.slice(0,3)],[0,inner,outer]);
      const [a,b]=[inner,outer].map(id=>workers.find(m=>m[3]===workerTone(id)));
      assert(a && b && a[12]-b[12]>minimum,'The two carriers took the same groove');
    }
  }
  for(const [id,route,depart,arrive,deposit,slot,isOuter] of [
    [16,6,1033,1173,1178,21,false],[37,2,1112,1174,1179,1,true],
    [55,4,2853,2957,2962,21,false],[77,2,2895,2957,2963,0,true],
  ]){
    const startAt=arrive-22,tint=workerTone(id),section=5+Math.floor(depart*42/60)%4;
    for(const aspect of [1.6,384/832]){
      const slow=[];
      for(const speed of [1,8]){
        let frame=start(startAt),prior;
        outdoor(scene,0,aspect,0);
        scene.control(9,id,0);
        outdoor(scene,0,aspect,0);
        for(let j=0;j<60*(deposit+1-startAt);j+=speed){
          if(j && j%60<speed)frame=advance(1,scene);
          const t=frame[1],inside=t>=arrive,loaded=t<deposit;
          const {workers,batch,status,camera}=outdoor(scene,(j%60)/60,aspect);
          const selected=workers.filter(m=>m[3]===tint),leaves=batch(section).filter(m=>m[3]===tint);
          assert.equal(selected.length,1,'Lost or duplicated worker '+id+' at '+t);
          assert.equal(leaves.length,Number(loaded),'Lost or duplicated cutting at '+t);
          assert.deepEqual([...status.slice(0,4)],[id,route,Number(loaded),0]);
          assert.equal(camera[7]<0,inside);
          const [m]=selected,[leaf]=leaves;
          if(!inside){
            const center=Math.abs(m[14])<=6;
            assert.equal(status[6]&48,center?(isOuter?32:16):0);
            assert.deepEqual(m.subarray(12),leaf.subarray(12));
            if(speed===1)measure(m,prior);
            if(!j || j%60<speed){
              let k=HEADER;
              while(k<frame.length && (frame[k] || frame[k+1]!==id))k+=6;
              assert(k<frame.length && frame[k+4]===depart && frame[k+5]===arrive);
              assert.equal(outside(frame,(k-HEADER)/6),isOuter);
            }
          }else if(j%60<speed){
            const row=Array.from({length:frame[PORT]},(_,i)=>frame.subarray(PORT+4+i*TRANSIT,PORT+4+(i+1)*TRANSIT))
              .find(tr=>tr[0]===id);
            assert(row && row[1]===route && row[2]===depart && row[3]===arrive);
            assert.equal(row[4]===3,!loaded);
            if(!loaded)assert(row[6]===slot && gardenWork(frame,0)[slot]);
          }
          if(j%8===0){
            if(speed===1)slow.push([m.slice(),leaf?.slice()]);
            else assert.deepEqual([m,leaf],slow[j/8],'Speed changed crossing pose at '+t);
          }
          prior=m.slice();
        }
      }
    }
  }
  const p95=a=>a.sort((a,b)=>a-b)[Math.floor(a.length*.95)];
  const height=p95(gap),slide=p95(slip);
  console.log('Return contacts',gap.length,'p95 gap',height,'p95 slip',slide,'step',step,'turn',turn);
  assert(gap.length>15000 && slip.length>12000 && height<.013 && slide<.006);
  assert(step<.05 && turn<.055,'Carrier teleported or spun across the merge');
}
