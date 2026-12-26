import { sprites, vault, mycelium } from './check-bundle.mjs';
import assert from 'node:assert/strict';

// Exercise the packed client, including its two real LeafGrip poses.
export function checkFeeding(load, loadRig, sim, advance) {
  const scene=load('client'), poses=loadRig(scene);
  const ration=21, flake=22, tip=23;
  let annex=false;
  function render(aspect,fraction=0,dt=0){
    const ptr=scene.render(fraction,dt,aspect), mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),sprites+1).slice();
    const camera=new Float32Array(mem,scene.camera(),16).slice();
    const models=new Float32Array(mem,ptr,16*counts.reduce((n,c)=>n+c,0)).slice();
    assert(camera.every(Number.isFinite) && models.every(Number.isFinite));
    assert(counts[annex?vault:11]===1 && counts[annex?mycelium:12]===1 && camera[7]<0);
    assert.equal(counts[3]+counts[4],counts[sprites]);
    assert.equal(counts[24],0);
    assert(counts[3]<=8 && counts[sprites]<=12);
    return {counts,camera,models};
  }
  const pieces=frame=>[...frame.counts.slice(ration,tip+1)];
  function matrix({counts,models},mesh,index=0){
    assert(counts[mesh]>index);
    const offset=16*counts.slice(0,mesh).reduce((n,c)=>n+c,index);
    return models.subarray(offset,offset+16);
  }

  // Before the first delivery no fragment should be made from stored food.
  sim.begin(2027,29);
  const early=advance(0,scene);
  assert.equal(early[8],0);
  scene.control(13,2,0);
  assert.deepEqual(pieces(render(1.6)),[0,0,0]);
  sim.begin(2027,1100);
  const original=advance(0,scene).slice();
  for(const aspect of [393/852,1.6]){
    for(const side of [1,0]){
      const n=3+10*side;
      scene.control(7,side,0);
      scene.control(13,2,0);
      const garden=render(aspect);
      assert.deepEqual(pieces(garden),side?[1,1,0]:[1,1,1]);
      assert(garden.counts[sprites]<=original[n+1]-original[n+2]-original[n+3]);
      assert.deepEqual(render(aspect,0,.25),garden,'Gardening moved during pause');
      scene.control(13,0,0);
      assert.deepEqual(pieces(render(aspect)),pieces(garden));
      scene.control(13,2,0);
      assert.deepEqual(render(aspect),garden,'Camera visit changed the feeding cycle');
      assert.deepEqual(advance(0,scene),original);
    }
  }
  // Isolate the staffing threshold at the same instant. Only the client's
  // copy changes. The simulation and all workers out on trips stay intact.
  for(const available of [0,1,2]){
    const copy=original.slice();
    const removed=copy[4]-copy[5]-copy[6]-available;
    copy[3]-=removed;
    copy[4]-=removed;
    new Uint32Array(scene.memory.buffer,scene.input(),copy.length).set(copy);
    assert(scene.accept(copy.length));
    const frame=render(1.6);
    assert(frame.counts[sprites]<=available);
    assert.deepEqual(pieces(frame),available<2?[0,0,0]:[1,1,1]);
  }
  assert.deepEqual(advance(0,scene),original);

  // Reconstruct the braced gardener's bite independently from the baked
  // grip sockets and the neck rotation in the vertex shaders.
  const point=(m,x,y,z)=>[0,1,2].map(j=>m[j+12]+x*m[j]+y*m[j+4]+z*m[j+8]);
  function jaw(m){
    assert(m[15]>=64);
    const w=Math.min(m[15]-64,1), a=m[11], c=Math.cos(a), s=Math.sin(a);
    const [x,y,z]=[0,1,2].map(j=>{
      const i=16*27+12+j;
      return poses[i]*(1-w)+poses[i+16*28*24]*w;
    });
    return point(m,x,.202+c*(y-.202)-s*(z-.149),.149+s*(y-.202)+c*(z-.149));
  }
  const distance=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
  // The same handoff runs at two stations, with different gallery lengths,
  // approach distances and camera positions. Both starts align to a new leaf.
  checkHandoff();
  annex=true;
  sim.begin_frontier(2027,3905);
  advance(0,scene);
  scene.control(13,6,0);
  checkHandoff();

  function checkHandoff(){
    let second=0;
    function sample(t){
      const next=Math.floor(t);
      advance(next-second,scene);
      second=next;
      return render(1.6,t-next);
    }
    const intact=sample(0);
    assert.deepEqual(pieces(intact),[1,1,1]);
    const stem=point(matrix(intact,ration),0,0,0);
    assert(distance(stem,jaw(matrix(intact,3)))<.035,'Carrier missed the stem');
    for(const part of [tip,flake])assert.deepEqual(matrix(intact,part),matrix(intact,ration));
    for(const [part,t,z] of [[tip,0,.62],[flake,2.8,.45],[ration,5.6,.27]]){
      const start=point(matrix(sample(t),part),0,0,z);
      const opening=matrix(sample(t+.16),3,1)[7];
      const lift=sample(t+.52);
      assert(opening<-.1 && Math.abs(matrix(lift,3,1)[7])<.01,'Mandibles did not open and close');
      const bite=point(matrix(lift,part),0,0,z);
      assert(distance(bite,jaw(matrix(lift,3,1)))<.035,'Detached piece missed the mandibles');
      assert(bite[1]>start[1]+.05,'Gardener never lifted the piece');
      const press=sample(t+1.46);
      const edge=point(matrix(press,part),0,0,z);
      assert(distance(edge,jaw(matrix(press,3,1)))<.035,'Lost piece on the way to the comb');
      assert(edge[2]<bite[2]-.5 && edge[1]<bite[1],'Gardener never pressed the piece into the comb');
      assert.equal(sample(t+1.95).counts[part],0,'Piece left behind after pressing');
    }
    const next=sample(15);
    for(const part of [tip,flake])assert.deepEqual(matrix(next,part),matrix(next,ration));
  }
}
