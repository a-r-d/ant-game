import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const src=['layout','world','deadwood'].map(name=>
  readFileSync(new URL('./src/deep-'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepDeadwood}=new Function(src+'\nreturn {deepWorld,deepDeadwood}')();
for(const wild of [false,true])for(const seed of [2027,11]){
  const {rooms}=deepWorld(seed,{grove:true,wild});
  const paths=rooms.filter(r=>r.type==='patch').flatMap(r=>r.points);
  const mesh=deepDeadwood(rooms);
  const {pieces,vertices,indices}=mesh;
  assert.deepEqual(mesh,deepDeadwood(rooms));
  assert(pieces.length&&vertices.every(Number.isFinite));
  assert(indices.length%3===0&&indices.every(i=>i<vertices.length/7));
  for(const {x,z,u,v,first,count} of pieces){
    assert(count>0&&first+count<=indices.length);
    for(const p of paths){
      const dx=p.x-x,dz=p.y-z;
      assert(Math.hypot(Math.max(0,Math.abs(dx*u+dz*v)-44),dz*u-dx*v)>=46);
    }
  }
}
console.log('Fallen branches clear the trails in the grove and wild layouts.');
