import { sprites } from './check-bundle.mjs';
import assert from 'node:assert/strict';

// Exercise the public link's startup order. The first control arrives before
// the client learns the viewport aspect from its first rendered frame.
export function checkQueen(load, loadRig, sim, advance) {
  const queen=15, alcove=16, egg=17;
  const scene=load('client');
  loadRig(scene);
  function render(aspect,fraction=0,dt=0){
    const ptr=scene.render(fraction,dt,aspect), memory=scene.memory.buffer;
    const counts=new Uint32Array(memory,scene.counts(),sprites+1).slice();
    const camera=new Float32Array(memory,scene.camera(),16).slice();
    const status=new Uint32Array(memory,scene.status(),8).slice();
    const models=new Float32Array(memory,ptr,16*counts.reduce((a,b)=>a+b,0)).slice();
    assert(camera.every(Number.isFinite) && models.every(Number.isFinite));
    return {counts,camera,status,models};
  }
  function checkRoom({counts,camera,status},aspect,packet,side){
    const n=3+10*side, staff=counts[3]+counts[4];
    const indoors=packet[n+1]-packet[n+2]-packet[n+3];
    assert(Math.abs(camera[7]+aspect)<.0001);
    assert.equal(status[0],0);
    assert.equal(status[6],2);
    assert.equal(counts[queen],1);
    assert(counts.slice(egg+1,sprites).every(x=>x===0),'Queen room retained scraps');
    assert.equal(counts[alcove],1);
    assert(counts.slice(0,3).every(x=>x===0),'Queen room retained the forest');
    assert(counts.slice(5,queen).every(x=>x===0),'Queen room retained another bed or load');
    assert(staff<=indoors && (staff>0)===(indoors>0));
    const brood=packet[n+9]>0;
    assert.equal(counts[egg]>0,brood);
    // One contact for each ant plus a pair under the two clutches.
    assert.equal(counts[sprites],staff+1+(brood?2:0));
  }
  for(const aspect of [393/852,1.6]){
    sim.begin(2027,1100);
    const initial=advance(0,scene).slice();
    scene.control(13,4,0);
    for(const side of [0,1]){
      if(side)scene.control(7,side,0);
      const room=render(aspect);
      checkRoom(room,aspect,initial,side);
      assert.deepEqual(render(aspect,0,.25),room,'Paused attendants drifted');
      scene.control(13,3,0);
      const nursery=render(aspect);
      assert.equal(nursery.counts[11],1);
      assert.equal(nursery.counts[14],1);
      assert(nursery.counts.slice(queen,21).every(x=>x===0));
      scene.control(13,4,0);
      assert.deepEqual(render(aspect),room);
      assert.deepEqual(advance(0,scene),initial);
    }
    scene.control(14,0,0);
    const surface=render(aspect);
    assert(surface.camera[7]>0 && surface.counts[0]===1);
    assert(surface.counts.slice(queen,24).every(x=>x===0));
    scene.control(7,0,0);
  }

  // At 15:42 West has no brood and East does. Switching colonies must
  // change the clutches without changing the clock or leaving the room.
  sim.begin(2027,942);
  const split=advance(0,scene);
  assert(split[12]===0 && split[22]>0);
  scene.control(13,4,0);
  for(const side of [0,1,0]){
    scene.control(7,side,0);
    checkRoom(render(1.6),1.6,split,side);
  }

  // West's first attendant carries the first egg away from the queen,
  // rounds the corner and takes it to the nursery arch.
  sim.begin(2027,1100);
  let pickup;
  for(let i=0;i<=3;i++){
    const packet=advance(i?1:0,scene);
    const frame=render(1.6);
    checkRoom(frame,1.6,packet,0);
    const start=16*frame.counts.slice(0,egg).reduce((a,b)=>a+b,0);
    const bite=frame.models.slice(start+12,start+15), ant=frame.models;
    // The worker's jaw socket is 0.47 body units forward and
    // 0.14 up. Allow a little movement as the gait cycles.
    const error=bite.map((v,j)=>v-ant[12+j]-.47*ant[8+j]-.14*ant[4+j]);
    assert(Math.hypot(...error)<.04,'Carried egg detached from the attendant');
    if(!i)pickup=bite;
    if(i===3)assert(pickup[0]-bite[0]>.75 && pickup[2]-bite[2]>1,'Missing transfer toward the nursery');
  }
}
