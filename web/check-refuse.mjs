import { REPORTS, REPORT, sprites } from './check-bundle.mjs';
import assert from 'node:assert/strict';

export function checkRefuse(load, loadRig, sim, advance) {
  const scene=load('client');
  loadRig(scene);
  const hollow=18, midden=19, husk=20;
  function render(aspect,dt=0){
    const ptr=scene.render(0,dt,aspect), mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),sprites+1).slice();
    const camera=new Float32Array(mem,scene.camera(),16).slice();
    const status=new Uint32Array(mem,scene.status(),8).slice();
    const models=new Float32Array(mem,ptr,16*counts.reduce((n,c)=>n+c,0)).slice();
    assert(camera.every(Number.isFinite) && models.every(Number.isFinite));
    return {counts,camera,status,models};
  }
  function checkRoom({counts,camera,status},aspect,packet,side){
    const n=3+10*side, queue=packet[REPORTS+REPORT*side+2];
    const active=packet[n+5]>queue;
    const indoors=packet[n+1]-packet[n+2]-packet[n+3];
    const crew=counts[3]+counts[4];
    assert(Math.abs(camera[7]+aspect)<.0001);
    assert.equal(status[0],0);
    assert.deepEqual([...status.slice(6)],[2,0]);
    assert(counts.slice(0,3).every(n=>!n) && counts.slice(5,hollow).every(n=>!n),
      'Waste chamber retained another room or an outdoor load');
    assert.equal(counts[hollow],1);
    assert(counts.slice(husk+1,sprites).every(n=>!n));
    assert.equal(counts[midden],Number(active));
    assert(crew<=indoors);
    assert.equal(crew>0,active && indoors>0);
    if(!active)assert.equal(counts[husk],0);
  }

  // Both colonies have received a fragment at 00:31, but West's only
  // delivery is still in the queue. Switch in place on the same snapshot.
  sim.begin(2,31);
  const first=advance(0,scene).slice();
  assert.deepEqual([first[8],first[REPORTS+2],first[18],first[REPORTS+REPORT+2]],[1,1,1,0]);
  scene.control(13,5,0);
  for(const side of [0,1,0]){
    scene.control(7,side,0);
    checkRoom(render(1.6),1.6,first,side);
  }
  assert.deepEqual(advance(0,scene),first);
  scene.control(14,0,0);

  for(const aspect of [393/852,1.6]){
    sim.begin(2027,1100);
    const frame=advance(0,scene).slice();
    scene.control(13,5,0);
    const room=render(aspect);
    checkRoom(room,aspect,frame,0);
    assert.deepEqual(render(aspect,.25),room,'Waste workers moved while paused');
    for(const [bed,mesh] of [[4,15],[3,14],[0,11]]){
      scene.control(13,bed,0);
      const {counts}=render(aspect);
      assert.equal(counts[mesh],1);
      assert(counts.slice(hollow,husk+1).every(n=>!n));
      scene.control(13,5,0);
      assert.deepEqual(render(aspect),room);
    }
    scene.control(14,0,0);
    const outside=render(aspect);
    assert(outside.camera[7]>0 && outside.counts[0]===1);
    assert(outside.counts.slice(hollow,24).every(n=>!n));
    assert.deepEqual(advance(0,scene),frame);
  }

  // Follow one scrap from the tunnel through the handoff. The carrier
  // bites at the pivot and the sorter grips the opposite end.
  sim.begin(2027,1098);
  scene.control(13,5,0);
  const grips=[0,0];
  let left=Infinity,right=-Infinity;
  for(let i=0;i<=8;i++){
    const packet=advance(i?1:0,scene);
    const view=render(1.6);
    checkRoom(view,1.6,packet,0);
    const {counts,models}=view;
    if(i===8){
      assert.equal(counts[husk],0,'Spent scrap remained after disposal');
      break;
    }
    if(!counts[husk])continue;
    assert.equal(counts[husk],1);
    const offset=16*counts.slice(0,husk).reduce((n,c)=>n+c,0);
    const bite=models.slice(offset+12,offset+15);
    left=Math.min(left,bite[0]);
    right=Math.max(right,bite[0]);
    for(const worker of [0,1]){
      const ant=models.subarray(16*worker,16*(worker+1));
      if(ant[15]<24 || ant[15]>=48)continue; // Only the loaded walk.
      const error=bite.map((v,j)=>v+worker*.245*models[offset+8+j]
        -ant[12+j]-.471*ant[8+j]-.137*ant[4+j]);
      assert(Math.hypot(...error)<.04,'Scrap separated from a loaded worker');
      grips[worker]++;
    }
  }
  assert(grips.every(n=>n>=2) && right-left>2,'Missing transfer from carrier to sorter');
}
