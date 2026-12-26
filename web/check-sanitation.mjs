import assert from 'node:assert/strict';
import { PROCESSED, SANITATION, SANITATION_STRIDE, sanitation, wasteScene,
  matchesNurse, meshCount, hollow, midden, husk } from './check-bundle.mjs';
import { jawPosition } from './check-cultivation.mjs';

export function checkSanitation(frame,row,side){
  const record=sanitation(frame,side);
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
  assert.equal(next>frame[1],pile>0);
  assert.deepEqual(row.slice(60,67).map(Number),[Number(!!id),generated,waiting,delivered,composted,crumbled,next]);
  return Number(!!id);
}

// Derive the two FIFO lists from actual garden completions. The old
// carrier keeps her place in the workforce through the empty return.
export function trackSanitation(log){
  let cursor=0;
  const nests=['West','East'].map(name=>({
    name,pending:[],pile:[],generated:0,delivered:0,composted:0,crumbled:0,next:0,
    id:0,scrap:0,since:0,peak:0,reopened:false,
  }));
  function retain(side,t,busy){
    const n=nests[side];
    if(!n.id)return;
    if(t===n.since+16){
      n.id=n.scrap=n.since=0;
      return;
    }
    assert(!busy.has(n.id),'Assigned a refuse carrier before her return');
    busy.add(n.id);
  }
  function assign(frame,side,workers,busy,processed){
    const n=nests[side],t=frame[1];
    if(n.next && t===n.next){
      assert(n.pile.shift());
      n.composted++;
      n.next=n.pile.length?t+43:0;
    }
    if(n.id && t===n.since+1)assert.equal(n.pending.shift(),n.scrap);
    if(n.id && t===n.since+8){
      assert(n.pile.length<8);
      n.pile.push(n.scrap);
      n.peak=Math.max(n.peak,n.pile.length);
      n.delivered++;
      n.next||=t+43;
    }
    if(!n.id && n.pending.length && n.pile.length<8){
      const carrier=workers.find(w=>!busy.has(w.id));
      if(carrier){
        n.id=carrier.id;
        n.scrap=n.pending[0];
        n.since=t;
        n.reopened||=n.crumbled>0;
        busy.add(n.id);
      }
    }
    while(n.generated<Math.floor(processed/24)){
      n.generated++;
      if(n.pending.length<3)n.pending.push(n.generated);
      else n.crumbled++;
    }
    const expected=new Uint32Array(SANITATION_STRIDE);
    expected.set([n.generated,n.delivered,n.composted,n.crumbled,n.next,...n.pending]);
    expected.set([n.id,n.scrap,n.since,...n.pile],8);
    assert.deepEqual(sanitation(frame,side),expected,n.name+' refuse at '+t);
    const native=[t,n.name,n.generated,n.pending.length,...expected.subarray(1,5),
      n.id,n.scrap,n.since,...expected.subarray(5,8),...expected.subarray(11)];
    assert.deepEqual(log[cursor++],native.map(String),'Native sanitation at '+t);
  }
  function finish(stress){
    assert.equal(cursor,log.length);
    if(stress)assert(nests.some(n=>n.peak===8 && n.reopened),'Expected crumbling and resumed pickups');
    for(const n of nests){
      assert(n.composted && n.peak>1,'No changes in the refuse pile');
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
  assert.equal(counts[midden],Number(room && state[1]>state[2]));
  assert.equal(counts[husk],scraps.length,'Missing or duplicated refuse');
  if(room)assert.equal(counts[3]+counts[4],Number(index>=0),'Extra worker in the refuse room');
  const carrier=index<0?null:matrix(3,index);
  if(carrier)assert(matchesNurse(carrier,id,side),'Wrong worker transporting refuse');
  const pieces=scraps.map((_,i)=>matrix(husk,i));
  return {room,camera,status,carrier,scraps,pieces};
}

export function checkSanitationViews(load,loadRig,sim,advance){
  const scene=load('client');
  loadRig(scene);
  for(const aspect of [1.6,384/832]){
    for(const [side,start,id,scrap] of [[0,154,25,1],[1,159,12,1],[0,2198,17,29]]){
      const slow=[];
      for(const rate of [1,8]){
        sim.begin_sanitation(2027,start-1);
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
    // The first compost empties the room. With several scraps, only
    // the oldest disappears and two younger ones remain visible.
    for(const [before,ids] of [[204,[1]],[2285,[29,30,31]]]){
      sim.begin_sanitation(2027,before);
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
      sim.begin_sanitation(2027,before+1);
      assert.deepEqual(advance(0,scene),next);
    }
  }
}
