// Run with node web/check-grade.mjs. The lens keeps local heights for the
// cutaway and shaders, but projects the world on the same descending floor.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','lens'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepCamera,deepGrade}=new Function(source+
  '\nreturn {deepWorld,deepCamera,deepGrade}')();
const world=deepWorld(2027,{grove:true});
const {rooms}=world;
const aspects=[390/844,1152/768];
const views=aspects.map(aspect=>({aspect,camera:deepCamera(rooms)}));

for(let z=-900;z<=0;z++)assert(deepGrade(z)===0);
for(let z=1;z<=2600;z++){
  const drop=deepGrade(z-1)-deepGrade(z);
  assert(drop>=-1e-8&&drop<=.301,'Broken grade at '+z);
}
for(let level=1;level<=8;level++){
  const floor=deepGrade(300*level);
  assert(Math.abs(floor+45*level)<1);
  assert(Math.abs(floor-deepGrade(300*level-1))<.02,'Steep landing at '+level);
}

// Conservative clearances from the chamber ellipses and gallery samples.
// The mesh uses the full segments and adds a few units of soil relief.
function vault(x,z){
  if(z< -24)return Infinity;
  if(z<0&&Math.abs(x)<92)return 30;
  for(const r of rooms){
    if(r.type==='patch')continue;
    if(r.open&&((x-r.x)/r.rx)**2+((z-r.y)/r.ry)**2<.75)return 24;
    if(Math.abs(x-r.x)>r.length+24||Math.abs(z-r.y)>r.length+24)continue;
    for(const p of r.points){
      if(p.d>r.length*r.progress)break;
      if((x-p.x)**2+(z-p.y)**2<19**2)return 18;
    }
  }
  return 0;
}

let frames=0;
function check({camera,aspect},target){
  const {eye,focus,vp}=camera.frame(target,aspect,.125);
  assert(eye[1]>=5&&eye[1]<=17);
  assert(vp.every(Number.isFinite));
  const cameraY=eye[1]+deepGrade(eye[2]),aimY=focus[1]+deepGrade(focus[2]);
  const project=(y,k)=>vp[k]*target.x+vp[4+k]*y+vp[8+k]*target.y+vp[12+k];
  for(const y of target.type?[aimY]:[aimY,deepGrade(target.y)+2.1]){
    const depth=project(y,3);
    assert(depth>0&&Math.abs(project(y,2))<depth);
    const bound=y===aimY ? .001 : .55;
    for(const k of [0,1])assert(Math.abs(project(y,k))<depth*bound,'Off center at '+[world.time,target.id,y]);
    // Check the real straight sightline over the curved ramp, including
    // the longest chamber orbits. A local-space interpolation misses crests.
    for(let i=0;i<=16;i++){
      const t=i/16,x=eye[0]+(focus[0]-eye[0])*t,z=eye[2]+(focus[2]-eye[2])*t;
      const above=cameraY+(y-cameraY)*t-deepGrade(z);
      assert(above>1&&above<vault(x,z),'Occluded at '+[world.time,target.id,x,z,above]);
    }
  }
  frames++;
}

// #1210 travels up from nursery 84, leaves the nest and brings #1727 down.
while(world.time<1254){
  world.tick();
  if(world.time>=911)for(const view of views)check(view,world.ants[1209]);
}
assert.equal(world.ants[1209].lastCargo,1727);
assert.equal(world.ants[1209].lastRoom,75);
const levels=new Set();
for(const room of rooms){
  if(!room.open||room.type==='patch')continue;
  levels.add(room.level);
  for(const aspect of aspects){
    const camera=deepCamera(rooms);
    check({camera,aspect},room);
    camera.zoom(.6);
    for(let i=0;i<8;i++){
      camera.orbit(Math.PI/4,i%2===0?-6:6);
      check({camera,aspect},room);
    }
  }
}
assert.equal(levels.size,9);
console.log('Checked graded worker and chamber sightlines across all eight levels in',frames,'frames');
