import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('./src/deep-night.js',import.meta.url),'utf8');
const light=Function(source+'; return deepTwilight')();
assert.deepEqual(light('day',600),[0,0,0,0]);
assert.deepEqual(light('night',0),[1,0,0,0]);
assert.deepEqual(light('cycle',600),light('night',0));
assert.deepEqual(light('cycle',0),light('day',0));
assert.ok(light('cycle',285)[1]>.95);
assert.ok(light('cycle',925)[1]>.7);
for(let i=0;i<1200;i++){
  const t=light('cycle',i),next=light('cycle',i+1);
  assert.deepEqual(t,light('cycle',i+1200));
  assert(t.every((n,j)=>n>=0&&n<=1&&Math.abs(n-next[j])<.012));
}
console.log('Forest light · bounded, continuous transitions and repeatable phase');
