// Keep the camera-to-worker line open without changing room inventory or poses.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('./src/deep-furnish.js',import.meta.url),'utf8');
const clearance=new Function(src+'\nreturn deepClearance')();
const eye=[0,9,-28],focus=[0,6,0];
const ant=Object.freeze({id:2,cargo:'leaf',angle:0});
assert.equal(clearance(eye,focus,null,[ant]),null);
const clear=clearance(eye,focus,2,[ant]);
assert.equal(clear(0,-15,1),0);
assert.equal(clear(0,0,2),0);
assert.equal(clear(13,0,2),0);
assert.equal(clear(0,40,3),1);
assert.equal(clear(-13,0,2),1);
const other=clearance(eye,focus,2,[{...ant,angle:Math.PI}]);
assert.equal(other(-13,0,2),0);
assert.equal(other(13,0,2),1);
let prev=0,partial=0;
for(let i=0;i<=100;i++){
  const v=clear(-i/4,-12,2);
  assert(v>=prev&&v<=1);
  if(v>0&&v<1)partial++;
  prev=v;
}
assert(partial>8);
console.log('Worker and cutting sightlines verified');
