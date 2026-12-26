import assert from 'node:assert/strict';
import { PROCESSED, SANITATION, SANITATION_STRIDE, sanitation, wasteScene, HEADER, REPORTS, REPORT,
  DIG, DIG_STRIDE, STORE, STORE_STRIDE, GARDEN, GARDEN_STRIDE, WING, WING_STRIDE, WASTE_BAY, bay,
  matchesNurse, meshCount, hollow, midden, husk, recess } from './check-bundle.mjs';
import { jawPosition } from './check-cultivation.mjs';

export function checkSanitation(frame,row,side){
  const record=sanitation(frame,side);
  const [work,crew,capacity,pressure]=bay(frame,side);
  if(frame[WASTE_BAY]){
    assert.deepEqual(row.slice(68,72).map(Number),[pressure,work,capacity,crew]);
    assert.equal(capacity,work===240?12:8);
  }else{
    assert(!bay(frame,side).some(Boolean),'Waste bay in a legacy game');
    assert(!record.subarray(19).some(Boolean),'Overfilled the original pile');
  }
  if(!frame[SANITATION]){
    assert(!record.some(Boolean),'Sanitation records in a legacy game');
    return 0;
  }
  const [generated,delivered,composted,crumbled,next,,,,id,,since]=record;
  const waiting=record.subarray(5,8).filter(Boolean).length;
  const pile=record.subarray(11).filter(Boolean).length;
  const carried=Number(id && frame[1]>since && frame[1]<since+8);
  assert.equal(generated,Math.floor(frame[PROCESSED+side]/24));
  assert.equal(generated,waiting+delivered+crumbled+carried);
  assert.equal(delivered,composted+pile);
  assert(pile<=(capacity||8));
  assert.equal(next>frame[1],pile>0);
  assert.deepEqual(row.slice(60,67).map(Number),[Number(!!id),generated,waiting,delivered,composted,crumbled,next]);
  return Number(!!id);
}

// Diggers are chosen last, after the new nurses and outbound trips.
// Select the last project's crew from the reconstructed dense worker list.
export function checkBayCrew(frame,side,workers,busy){
  if(!frame[WASTE_BAY])return;
  const [work,crew,,pressure,a,b]=bay(frame,side);
  if(!crew && (pressure<2 || work===240))return;
  const n=3+10*side,dig=DIG+DIG_STRIDE*side;
  const margin=frame[n+4]-60*(frame[n]+frame[REPORTS+side*REPORT+1]);
  const labor=Math.min(2,Math.max(0,Math.ceil(margin/300)));
  const earlier=frame[dig+1]+frame[STORE+STORE_STRIDE*side+1]+frame[GARDEN+GARDEN_STRIDE*side+1]+
    frame[WING+WING_STRIDE*side+1];
  for(let i=HEADER;i<frame.length;i+=6)if(frame[i]===side)busy.add(frame[i+1]);
  const helpers=frame[dig+3] && pressure===2?
    workers.filter(w=>!busy.has(w.id)).slice(earlier,Math.min(labor,earlier+240-work+crew)):[];
  const ids=helpers.map(w=>w.id).sort((a,b)=>a-b);
  assert.deepEqual([crew,a,b],[ids.length,ids[0]??0,ids[1]??0],
    'Wrong diggers or double assignment in the waste bay at '+frame[1]);
}

// Derive the two FIFO lists from actual garden completions. The old
// carrier keeps her place in the workforce through the empty return.
export function trackSanitation(log){
  let cursor=0;
  const nests=['West','East'].map(name=>({
    name,pending:[],pile:[],generated:0,delivered:0,composted:0,crumbled:0,next:0,
    id:0,scrap:0,since:0,peak:0,reopened:false,slots:[],reserved:0,pressure:0,work:0,
  }));
  function retain(side,t,busy){
    const n=nests[side];
    if(!n.id)return;
    if(t===n.since+16){
      n.id=n.scrap=n.since=n.reserved=0;
      return;
    }
    assert(!busy.has(n.id),'Assigned a refuse carrier before her return');
    busy.add(n.id);
  }
  function assign(frame,side,workers,busy,processed){
    const n=nests[side],t=frame[1];
    const enabled=!!frame[WASTE_BAY],capacity=n.work===240?12:8;
    if(n.next && t===n.next){
      assert(n.pile.shift());
      if(enabled)assert(n.slots.shift());
      n.composted++;
      n.next=n.pile.length?t+43:0;
    }
    if(n.id && t===n.since+1)assert.equal(n.pending.shift(),n.scrap);
    if(n.id && t===n.since+8){
      assert(n.pile.length<capacity);
      n.pile.push(n.scrap);
      if(enabled)n.slots.push(n.reserved);
      n.peak=Math.max(n.peak,n.pile.length);
      n.delivered++;
      n.next||=t+43;
    }
    if(!n.id && n.pending.length && n.pile.length<capacity){
      const carrier=workers.find(w=>!busy.has(w.id));
      if(carrier){
        n.id=carrier.id;
        n.scrap=n.pending[0];
        n.since=t;
        if(enabled){
          n.reserved=1;
          while(n.slots.includes(n.reserved))n.reserved++;
          assert(n.reserved<=capacity,'Reserved space before the room opened');
        }
        n.reopened||=n.crumbled>0;
        busy.add(n.id);
      }
    }
    if(n.pressure<2 && n.pile.length<7)n.pressure=0;
    while(n.generated<Math.floor(processed/24)){
      n.generated++;
      if(enabled && n.pile.length===8 && n.pressure<2)n.pressure++;
      if(n.pending.length<3)n.pending.push(n.generated);
      else n.crumbled++;
    }
    const expected=new Uint32Array(SANITATION_STRIDE);
    expected.set([n.generated,n.delivered,n.composted,n.crumbled,n.next,...n.pending]);
    expected.set([n.id,n.scrap,n.since,...n.pile],8);
    assert.deepEqual(sanitation(frame,side),expected,n.name+' refuse at '+t);
    const native=[t,n.name,n.generated,n.pending.length,...expected.subarray(1,5),
      n.id,n.scrap,n.since,...expected.subarray(5,8),...expected.subarray(11,enabled?23:19)];
    if(enabled){
      const [,crew,,,a,b]=bay(frame,side);
      assert(crew<=2 && (!crew || n.pressure===2));
      n.work+=crew;
      assert(n.work<=240);
      const slots=[...n.slots,...Array(12-n.slots.length).fill(0)];
      const limit=n.work===240?12:8;
      assert.deepEqual([...bay(frame,side)],[n.work,crew,limit,n.pressure,a,b,n.reserved,...slots],
        n.name+' waste bay at '+t);
      native.push(...slots,n.reserved,n.pressure,n.work,limit,crew,a,b);
    }
    assert.deepEqual(log[cursor++],native.map(String),'Native sanitation at '+t);
  }
  function finish(mode){
    assert.equal(cursor,log.length);
    if(mode==='lush_sanitation'||mode==='lush_canopy')
      assert(nests.some(n=>n.peak===8 && n.reopened),'Expected crumbling and resumed pickups');
    if(mode==='lush_waste_bay')
      assert(nests.some(n=>n.work===240 && n.peak===12 && n.reopened),'Expected full bay and resumed pickups');
    if(mode.endsWith('no-dig'))assert(nests.every(n=>!n.work && !n.pressure && n.peak===1));
    for(const n of nests){
      assert(n.composted && (n.peak>1 || mode.endsWith('no-dig')),'No changes in the refuse pile');
      console.log(n.name,n.generated,'scraps generated,',n.delivered,'delivered,',n.composted,'composted,',n.crumbled,'crumbled');
    }
  }
  return {retain,assign,finish};
}

const pos=m=>m.subarray(12,15);
const gap=(a,b)=>Math.hypot(...[0,1,2].map(i=>a[i]-b[i]));

function inspect(scene,frame,side,aspect,fraction){
  const ptr=scene.render(fraction,1/60,aspect),mem=scene.memory.buffer;
  const camera=new Float32Array(mem,scene.camera(),16).slice();
  const status=new Uint32Array(mem,scene.status(),8).slice();
  const counts=new Uint32Array(mem,scene.counts(),meshCount);
  assert(camera.every(Number.isFinite) && camera[7]<0 && status[6]===2 && !status[0]);
  const room=!!counts[hollow],state=sanitation(frame,side);
  const {id,index,scraps}=wasteScene(frame,side,room);
  function matrix(mesh,i){
    assert(i<counts[mesh]);
    const offset=counts.subarray(0,mesh).reduce((a,b)=>a+b,i);
    const m=new Float32Array(mem,ptr+64*offset,16).slice();
    assert(m.every(Number.isFinite));
    return m;
  }
  const [work,crew,capacity]=bay(frame,side);
  const slots=bay(frame,side).subarray(7).filter(Boolean);
  const piles=capacity?Number(slots.some(i=>i<=8))+Number(slots.some(i=>i>8)):Number(state[1]>state[2]);
  const diggers=[];
  assert.equal(counts[midden],room?piles:0);
  assert.equal(counts[husk],scraps.length,'Missing or duplicated refuse');
  assert.equal(counts[recess],Number(room && work>0));
  if(room){
    assert.equal(counts[3]+counts[4],Number(index>=0)+crew,'Extra worker in the refuse room');
    if(work){
      const wall=matrix(hollow,0),tunnel=matrix(recess,0);
      const progress=(work-crew*(1-fraction))/240;
      assert.equal(wall[15],recess);
      assert(Math.abs(wall[7]-progress)<2e-6);
      assert(Math.abs(tunnel[10]-(.17+1.01*progress))<2e-6,'Chamber depth diverged from digging');
    }
    for(let i=0;i<crew;i++){
      const digger=matrix(3,Number(index>=0)+i);
      assert(matchesNurse(digger,bay(frame,side)[4+i],side),'Wrong worker digging');
      diggers.push(digger);
    }
  }
  const carrier=index<0?null:matrix(3,index);
  if(carrier)assert(matchesNurse(carrier,id,side),'Wrong worker transporting refuse');
  const pieces=scraps.map((_,i)=>matrix(husk,i));
  if(room)for(const [i,slot] of slots.entries()){
    const [x,,z]=pos(pieces[i]);
    if(slot>8)assert(x<0 && x>-2 && z<-1.45 && z>-2.95,'Scrap missed the new bay');
  }
  return {room,camera,status,carrier,diggers,scraps,pieces};
}

// Start identical West colonies one second before pressure latches.
// Suspending the crew here leaves their garden and nursery intact.
function checkPaused(sim,advance){
  for(const pause of [false,true]){
    sim.begin_lush_waste_bay(2027,2217);
    if(pause)sim.dig(0,0);
    for(let t=2218;t<=2698;t++){
      const frame=advance(1),[work,crew,capacity,pressure]=bay(frame,0);
      assert.equal(pressure,2);
      if(pause)assert.deepEqual([work,crew,capacity],[0,0,8]);
      if(t===2698){
        assert.equal(frame[PROCESSED],1537,'Unequal production in matched colonies');
        assert.deepEqual([...sanitation(frame,0).slice(0,4)],pause?[64,60,52,1]:[64,63,52,0]);
      }
    }
  }
  sim.begin_lush_waste_bay(2027,2279);
  sim.dig(0,0);
  assert.deepEqual([...bay(advance(60),0).slice(0,4)],[121,0,8,2]);
  sim.dig(0,1);
  assert.deepEqual([...bay(advance(1),0).slice(0,4)],[123,2,8,2]);
  advance(60);
  assert.equal(bay(advance(10),0)[2],12);
}

export function checkSanitationViews(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  checkPaused(sim,advance);
  for(const aspect of [1.6,384/832]){
    sim.begin_lush_waste_bay(2027,2217);
    scene.control(7,0,0);
    scene.control(13,5,0);
    for(let t=2217;t<=2345;t++){
      const frame=advance(Number(t>2217),scene);
      for(const f of [0,.5])inspect(scene,frame,0,aspect,f);
    }
    for(const [side,start,id,scrap,slot=0] of [[0,154,25,1],[1,159,12,1],[0,2198,17,29],
      [0,2273,29,51,5],[0,2345,16,53,9],[0,2389,7,55,10],[0,2526,7,59,11],[0,2699,92,64,12]]){
      const slow=[];
      for(const rate of [1,8]){
        (slot?sim.begin_lush_waste_bay:sim.begin_sanitation)(2027,start-1);
        let frame=advance(0,scene),previous;
        scene.control(14,0,0);
        scene.control(7,side,0);
        scene.control(18,scrap,0);
        const pending=inspect(scene,frame,side,aspect,0);
        assert.equal(pending.status[3],scrap);
        assert(!pending.room && !pending.carrier);
        frame=advance(1,scene);
        for(let j=0;j<=16*60;j+=rate){
          if(j && j%60<rate)frame=advance(1,scene);
          const age=j/60;
          const view=inspect(scene,frame,side,aspect,(j%60)/60);
          const {room,status,carrier,scraps,pieces}=view;
          if(!j)assert.deepEqual(pieces,pending.pieces,'Scrap moved on reservation');
          if(j%8===0){
            if(rate===1)slow.push(view);
            else assert.deepEqual(view,slow[j/8],'Refuse pose or lens changed with playback speed');
          }
          if(age===16){
            assert.equal(status[3],0,'Still following a worker who returned home');
            break;
          }
          assert.equal(status[3],scrap);
          assert.deepEqual([...sanitation(frame,side).subarray(8,11)],[id,scrap,start]);
          assert.equal(bay(frame,side)[6],slot);
          const stored=sanitation(frame,side).subarray(11).indexOf(scrap);
          assert.equal(stored>=0,age>=8,'Incorrect scrap delivery time');
          if(stored>=0)assert.equal(bay(frame,side)[7+stored],slot);
          assert.equal(room,age>=3 && age<13);
          if(age===3 || age===13)assert(status[7]>900,'Tunnel transition was visible');
          assert(carrier);
          if(previous && previous.room===room)
            assert(gap(pos(carrier),pos(previous.carrier))<.1*rate,'Refuse carrier jumped');
          if(age>=.25 && age<=8){
            const piece=pieces[scraps.indexOf(scrap)];
            assert(piece && gap(jawPosition(carrier),pos(piece))<.01,'Refuse left the jaws before delivery');
          }
          if(age>=8 && room)assert(scraps.includes(scrap),'Missing deposited scrap');
          previous=view;
        }
      }
    }
    // Compost empties one place at a time. In the full chamber the
    // oldest scrap occupies slot 10, inside the extension.
    for(const [before,ids,busy] of [[204,[1]],[2285,[29,30,31]],
      [2788,Array.from({length:12},(_,i)=>55+i),true]]){
      const begin=busy?sim.begin_lush_waste_bay:sim.begin_sanitation;
      begin(2027,before);
      const frame=advance(0,scene);
      scene.control(7,0,0);
      scene.control(13,5,0);
      const pile=inspect(scene,frame,0,aspect,0);
      assert.deepEqual(pile.scraps,ids);
      assert.deepEqual(inspect(scene,frame,0,aspect,0),pile,'Pile changed while paused');
      const next=advance(1,scene).slice();
      const after=inspect(scene,next,0,aspect,0);
      assert.deepEqual(after.scraps,ids.slice(1));
      assert.deepEqual(after.pieces.map(pos),pile.pieces.slice(1).map(pos),'Composting displaced younger scraps');
      begin(2027,before+1);
      assert.deepEqual(advance(0,scene),next);
    }
  }
}
