import assert from 'node:assert/strict';
import { REPORTS, REPORT, PROCESSED, NURSERY_WORK, DIG, DIG_STRIDE, PORT, PORT_STRIDE, TRANSIT,
  WILDS, WING, WING_STRIDE, BROOD_AT, BROOD_STRIDE, HEADER, beds, stage, egg, larva, pupa, lining } from './check-bundle.mjs';

const crew=(frame,side)=>frame.subarray(BROOD_AT+side*BROOD_STRIDE+13,BROOD_AT+(side+1)*BROOD_STRIDE);

export function checkNurses(frame,row,side){
  if(!frame[WILDS]){
    assert(!frame.subarray(BROOD_AT,HEADER).some(Boolean),'Brood records leaked into a legacy game');
    return;
  }
  assert.equal(crew(frame,side).filter(Boolean).length,+row[7],'Native and browser nurse counts differ');
}

// Keep an independent queue in laying order. A worker can care for at
// most three occupants per second, starting with the oldest. New eggs
// may reuse the very same bed on a tick when an adult emerges.
export function trackBrood(colonies){
  const nests=[0,1].map(()=>({young:[],births:[0,0,0],delayed:false,replaced:false}));
  function step(frame){
    const t=frame[1];
    for(const [side,nest] of nests.entries()){
      const n=3+side*10,port=PORT+PORT_STRIDE*side;
      const {young,births}=nest;
      const nurses=crew(frame,side),active=nurses.filter(Boolean);
      assert(active.length<=Math.ceil(young.length/3));
      for(const [i,id] of active.entries()){
        assert.equal(nurses[i],id,'Gap in the nurse roster');
        assert(id>(nurses[i-1]??0) && id<=24+births[0]);
      }
      for(let i=HEADER;i<frame.length;i+=6)
        if(frame[i]===side)assert(!active.includes(frame[i+1]),'Nurse still on the trail');
      for(let i=0;i<frame[port];i++)
        assert(!active.includes(frame[port+4+i*TRANSIT]),'Nurse still carrying a leaf indoors');

      for(const occupant of young.slice(0,active.length*3))occupant.care++;
      let emerged=0;
      while(young[0]?.care===78){
        const occupant=young.shift();
        births[occupant.kind-1]++;
        nest.delayed||=t-occupant.laid>78;
        emerged++;
      }
      assert.equal(frame[NURSERY_WORK+side],births[0]+births[1]+births[2]);
      if(t%60===0)assert.deepEqual(births,colonies[2*t/60+side].slice(23,26).map(Number));

      const processed=frame[PROCESSED+side],flights=frame[n+6],food=frame[n+4];
      if(t){
        // Recover caste from the cost of laying, before reading any bed.
        // Adults eat before emergence and the departure of 16 alates.
        const mouths=frame[n]+frame[REPORTS+side*REPORT+1]+16*(flights-nest.flights)-emerged;
        const spent=nest.food+300*(processed-nest.processed)-mouths-food;
        const kind=[0,900,1500,2400].indexOf(spent);
        assert(kind>=0,'Unexpected cost of laying at '+t);
        if(kind){
          assert.equal(t%6,0);
          const used=young.filter(e=>e.slot>=10).length;
          let slot=nest.capacity===13 && used/3<(young.length-used)/10?10:0;
          while(young.some(e=>e.slot===slot))slot++;
          assert(slot<nest.capacity,'An egg entered an unfinished room');
          young.push({slot,kind,care:0,laid:t});
          nest.replaced||=emerged>0;
        }
      }
      Object.assign(nest,{processed,flights,food,capacity:frame[DIG+DIG_STRIDE*side]});
      const expected=new Uint32Array(13);
      for(const {slot,kind,care} of young)expected[slot]=kind<<8|care;
      assert.deepEqual(beds(frame,side),expected,'Wrong occupants on bank '+side+' at '+t);
      assert.equal(young.length,frame[n+9]);
      assert.equal(frame[WING+WING_STRIDE*side+2],young.reduce((bits,e)=>bits|1<<e.slot,0)>>>10);
    }
  }
  function finish(){
    for(const nest of nests){
      assert(nest.delayed,'No brood waited for nursing');
      assert(nest.replaced,'No simultaneous emergence and laying');
    }
  }
  return {step,finish};
}

// These rooms use the same physical layout on both banks. Remember the
// center of each bed across changes of stage, tenant, camera and colony.
export function checkBroodViews(scene,start,advance,draw){
  const centers=new Map();
  function inspect(frame,side,aspect,dt=0){
    const {counts,batch}=draw(aspect,dt);
    const records=beds(frame,side);
    assert.equal(counts[14],0,'Composite brood pile in a live nursery');
    const soil=batch(lining);
    assert.equal(counts[lining],Math.min(10,frame[DIG+DIG_STRIDE*side]));
    const models=[egg,larva,pupa].map(mesh=>{
      const slots=[...records.keys()].filter(i=>records[i] && stage(records[i])===mesh);
      assert.equal(counts[mesh],slots.length,'Wrong brood mesh count at '+frame[1]);
      const group=batch(mesh);
      for(const [i,slot] of slots.entries()){
        const [x,y,z]=group.subarray(16*i+12,16*i+15);
        const floor=slot<10?0:.14;
        assert(slot<10?x>2.6 && x<4.3 && z>-.9 && z<.45:x>2.9 && x<4.2 && z<-2 && z>-2.65);
        assert(mesh===egg?y>floor && y<floor+.12:Math.abs(y-floor)<1e-5);
        if(slot<10)assert.deepEqual([x,z],[soil[16*slot+12],soil[16*slot+14]],'Brood detached from bed');
        if(centers.has(slot))assert.deepEqual([x,z],centers.get(slot),'A bed moved');
        else {
          for(const [u,v] of centers.values())assert(Math.hypot(x-u,z-v)>.25,'Overlapping beds');
          centers.set(slot,[x,z]);
        }
      }
      return group;
    });
    // A nurse's tint comes from her worker ID and depth in the chamber.
    // Check both levels of detail, since deep workers can be much farther.
    if(aspect>1){
      const workers=[...batch(3),...batch(4)];
      for(const id of crew(frame,side).filter(Boolean)){
        let n=Math.imul(id+37*side,0x9e3779b9);
        n=Math.imul(n^(n>>>16),0x85ebca6b);
        const tone=.86+.28*((n^(n>>>13))>>>0)/4294967296;
        assert(workers.some((value,i)=>{
          if(i%16!==3)return false;
          const light=Math.min(1,Math.max(0,workers[i+11]+3.42));
          return Math.abs(value-tone*(.24+.76*light*light*(3-2*light)))<1e-5;
        }),'Missing nurse '+id+' at '+frame[1]);
      }
    }
    return models;
  }
  for(const aspect of [390/844,1.6]){
    // Include empty rooms, simultaneous laying and emergence, and a
    // full primary nursery on each bank before the branch receives brood.
    for(const t of [0,90,767,1265,1818,1850,1931,2040,2100,3540,3966,4596]){
      const frame=start(t).slice();
      scene.control(13,3,0);
      for(const side of [0,1]){
        scene.control(7,side,0);
        const atRest=inspect(frame,side,aspect);
        assert.deepEqual(inspect(frame,side,aspect,.75),atRest,'Brood aged on the camera clock');
      }
      const next=advance(1,scene);
      for(const side of [1,0]){
        scene.control(7,side,0);
        inspect(next,side,aspect);
      }
    }
  }
  assert.equal(centers.size,13);
}
