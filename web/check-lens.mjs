// Exercise the orbit and the world transform without requiring a GPU in CI.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=['layout','world','lens'].map(name=>
  readFileSync(new URL('./src/deep-'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepCamera,deepGrade,deepLift,deepPoint}=new Function(source+
  '\nreturn {deepWorld,deepCamera,deepGrade,deepLift,deepPoint};')();
const w=deepWorld(),{ants,rooms}=w;

function navigable(x,y){
  return rooms.some(r=>{
    if(r.open&&((x-r.x)/r.rx)**2+((y-r.y)/r.ry)**2<.92)return true;
    const d=r.length*r.progress;
    return (r.open||d>0)&&(r.points.some(p=>
      p.d<=d&&(p.x-x)**2+(p.y-y)**2<21**2)||
      Math.hypot(deepPoint(r,d).x-x,deepPoint(r,d).y-y)<21);
  });
}
function check(camera,a,aspect){
  const {eye,focus,vp}=camera.frame(a,aspect,.1);
  assert.equal(focus[0],a.x);assert.equal(focus[2],a.y);
  assert(vp.every(Number.isFinite));
  for(const t of [0,.33,.66,1]){
    const x=eye[0]+t*(a.x-eye[0]),z=eye[2]+t*(a.y-eye[2]);
    assert(navigable(x,z),'Camera outside a passage at '+[w.time,a.id,x,z]);
  }
  const projected=[0,1,2,3].map(i=>vp[i+12]+deepLift(focus).reduce((s,v,j)=>s+v*vp[4*j+i],0));
  assert(projected[3]>0);
  for(const v of projected.slice(0,2))assert(Math.abs(v/projected[3])<.001);
}
const ride=deepCamera(rooms);
for(let i=0;i<=143;i++){
  if(i)w.tick();
  check(ride,ants[43],390/844);
  if(i<143)assert.equal(ants[43].cargoId,1233);
}
assert.equal(ants[43].lastRoom,14);
for(const r of rooms.filter(r=>r.open)){
  const camera=deepCamera(rooms);
  for(let angle=0;angle<6;angle++){
    camera.orbit(1,angle-3);camera.zoom(angle%2?1.5:.6);
    check(camera,r,1.6);
  }
}
for(let i=0;i<ants.length;i+=4)check(deepCamera(rooms),ants[i],1.6);
console.log('Tunnel camera · five levels with #44, chamber orbits and a crowded colony');
