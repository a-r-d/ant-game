// Walk a real dig from arrival to deposit in the opening colony.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','world','life','face'].map(name=>
  readFileSync(new URL('./src/deep-'+name+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepDigPhase,deepBite,deepClay}=new Function(src+
  '\nreturn {deepWorld,deepDigPhase,deepBite,deepClay}')();
const w=deepWorld(),a=w.ants[216],bank=w.rooms[18],vault=w.rooms[12];
assert.equal(a.src.id,18);
const clay=deepClay(w.rooms);
const chunks=(dig,cutaway)=>{
  const parts=[];
  clay([{...a,dig}],()=>true,(...args)=>parts.push(args),cutaway);
  return parts;
};
for(let t=0;t<83;t++){
  assert.equal(deepDigPhase(a,0),t>=1&&t<=3?(t-1)/3:-1);
  if(t===2){
    for(const view of [false,true]){
      const flight=chunks(.45,view);
      assert.ok(flight.length>chunks(-1,view).length+6);
      assert.deepEqual(flight,chunks(.45,view));
      assert.ok(flight.flat().every(Number.isFinite));
    }
    assert.ok(deepBite(.1)[1]>.18&&deepBite(.41)[1]>.14);
    assert.equal(deepBite(1)[3],1);
  }
  if(t>=4){
    assert.equal(a.cargoId,1531);
    assert.equal(a.cargo,'soil');
    assert.equal(a.dst.id,12);
    if(t===4)assert.deepEqual(chunks(.45,true),chunks(-1,true));
  }
  const work=bank.work,spoil=vault.spoil;
  w.tick();
  if(t===3)assert.equal(bank.work,work);
  if(t===82){
    assert.equal(bank.work,work+1);
    assert.equal(vault.spoil,spoil+w.ants.filter(b=>b.job==="digger"&&b.lastRoom===12&&b.lastDrop===83).length);
    assert.equal(a.lastCargo,1531);
    assert.equal(a.lastRoom,12);
    assert.equal(a.lastDrop,83);
  }
}
console.log('Digger 217 loosened soil 1531 at 18 and credited the dig on deposit at 12.');
