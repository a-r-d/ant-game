import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=['layout','world','geode'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepGeodeMesh}=new Function(src+'\nreturn {deepWorld,deepGeodeMesh}')();
for(const wild of [false,true])for(const seed of [2027,77,0]){
  const w=deepWorld(seed,{giant:true,wild}),r=w.rooms[23];
  assert(r.open&&r.level===8&&r.type==='nursery');
  const mesh=deepGeodeMesh(r),{data,base}=mesh;
  assert.deepEqual(mesh,deepGeodeMesh(r));
  assert(base>0&&base%3===0&&base*6<data.length&&data.length%18===0);
  assert(data.every(Number.isFinite));
  for(let i=0;i<data.length;i+=6){
    const x=data[i],z=data[i+2];
    if(data[i+1]<9)assert(Math.hypot((x-r.x)/r.rx,(z-r.y)/r.ry)>.78);
    if(x>r.x-30)for(const p of r.points)assert((p.x-x)**2+(p.y-z)**2>28.99**2);
  }
}
console.log('Level-eight landmark clears the nursery and the approach.');
