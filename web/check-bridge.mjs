// Follow both directions across the entrance using the real paths and clock.
// This checks geometry and accounting without depending on a GPU in CI.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=['layout','world','trace','lens'].map(name=>
  readFileSync(new URL('./src/deep-'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepCamera,deepGrade,deepLift,deepTrace}=new Function(src+
  '\nreturn {deepWorld,deepCamera,deepGrade,deepLift,deepTrace}')();
const trace=deepTrace(0),world=deepWorld(2027,{grove:true,trace});
const control=deepWorld(2027,{grove:true});
const views=[390/844,1152/768].map(aspect=>({aspect,camera:deepCamera(world.rooms)}));

function frame(view,a){
  const {eye,focus,vp}=view.camera.frame(a,view.aspect,1/8);
  assert(vp.every(Number.isFinite));
  assert.equal(focus[0],a.x);
  assert.equal(focus[2],a.y);
  assert(eye[1]>0);
  // Project the thorax, not just the optical target above it.
  const axis=k=>vp[k]*a.x+vp[4+k]*(2.1+deepGrade(a.y))+vp[8+k]*a.y+vp[12+k];
  assert(axis(3)>0&&Math.abs(axis(2))<axis(3));
  for(const k of [0,1])assert(Math.abs(axis(k)/axis(3))<.4);
  // A sightline through the soil boundary must pass through the portal.
  if((a.y<-24)!==(eye[2]<-24)){
    const x=a.x+(eye[0]-a.x)*(-24-a.y)/(eye[2]-a.y);
    assert(Math.abs(x)<92);
  }
  if(Math.abs(a.x)<130&&a.y<50){
    assert(Math.hypot(eye[0]-a.x,eye[2]-a.y)>18);
    // Even when a worker doubles back, keep each 125 ms camera step
    // under one worker length. A hard angle reset would jump two to six.
    if(view.id===a.id)assert(Math.hypot(...eye.map((v,i)=>v-view.eye[i]))<12);
  }
  view.eye=eye;view.id=a.id;
}

const crossings=[];
let previous;
for(let t=1;t<=645;t++){
  world.tick();control.tick();
  if(t<252||t>411&&t<476)continue;
  const id=t<=411?616:1089;
  const a=world.ants[id-1],p=previous?.id===id?previous:a;
  if(id===616){
    if(t<411)assert.equal(world.grove.scout,a);
    assert.equal(a.cargo,null);
  }else if(t<645){
    assert.equal(a.cargo,'leaf');
    assert.equal(a.cargoId,981);
    if(t===519){
      assert.equal(a.lastGate,t);
      assert.equal(a.gateCargo,981);
    }
  }else{
    assert.equal(a.lastCargo,981);
    assert.equal(a.lastRoom,81);
    assert.equal(a.lastDrop,t);
    assert(world.rooms[81].leaves.includes(981));
  }
  if((p.y<-24)!==(a.y<-24))crossings.push([id,t]);
  // Match the cutaway's interpolation along the short arc, including
  // the turns just inside the gate where room offsets reverse heading.
  const delta=Math.atan2(Math.sin(a.angle-p.angle),Math.cos(a.angle-p.angle));
  for(let i=1;i<=8;i++){
    const k=i/8,pose={id,edge:a.edge,cargo:a.cargo,job:a.job,dig:-1,
      x:p.x+(a.x-p.x)*k,y:p.y+(a.y-p.y)*k,angle:p.angle+delta*k};
    for(const view of views)frame(view,pose);
  }
  previous={x:a.x,y:a.y,angle:a.angle,id};
}
assert.deepEqual(crossings,[[616,328],[616,409],[1089,516]]);
assert.equal(trace.id,981);
assert.deepEqual(world.stats,control.stats);
assert.deepEqual(world.grove.reports,control.grove.reports);
assert.deepEqual(world.rooms,control.rooms);
const workers=w=>w.ants.map(a=>[a.id,a.x,a.y,a.job,a.target,a.cargoId]);
assert.deepEqual(workers(world),workers(control));
console.log('Grove cameras · scout 616 out and back, leaf 981 through the gate to store 81, exact replay.');
