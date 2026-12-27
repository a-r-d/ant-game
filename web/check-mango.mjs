// Sample the complete approach, both lane edges and the landing.
// --long follows a real scout report and a delivery on this seed.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','link','world','grove','walk','bridge','root','lens','walk-eye'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepPoint,deepWalk,deepCamera,deepWalkEye,deepButtress:h,deepButtressSlope:g}=new Function(src+
  ';return {deepWorld,deepPoint,deepWalk,deepCamera,deepWalkEye,deepButtress,deepButtressSlope}')();
const w=deepWorld(2027,{city:true}),r=w.rooms[223];
assert.equal(r.name,'Mango');
assert.equal(r.parent,218);
assert.equal(h(r.x,r.y),68);
assert.equal(h(0,0),0);
const rig=deepCamera(w.rooms,true),walker=deepWalkEye(w.rooms,true);
for(const sign of [1,-1]){
  let last=sign===1?0:68;
  for(let i=0;i<=800;i++){
    const t=sign===1?i/800:1-i/800;
    const p=deepPoint(r,t*r.length),height=h(p.x,p.y);
    assert(sign*(height-last)>=-1e-7);
    assert(Math.abs(height-last)<.5);
    last=height;
    for(const offset of [-15,0,15]){
      const x=p.x-offset*Math.sin(p.angle),y=p.y+offset*Math.cos(p.angle);
      if(y< -1010)assert(h(x,y)>0);
      assert(Math.abs((h(x,y+.001)-h(x,y-.001))/.002-g(x,y))<.0001);
      assert(Math.abs(g(x,y))<=.49);
    }
    const pose={id:500,x:p.x,y:p.y,angle:p.angle+(sign<0?Math.PI:0),cargo:sign<0?'leaf':null};
    const view=rig.frame(pose,.52,.1);
    assert(view.eye[1]>h(view.eye[0],view.eye[2]));
    assert(view.focus[1]>height);
    const guest=walker.frame({...pose,room:218,next:223,destination:223,remaining:r.length*(1-t)},1.5,.1);
    assert(guest.eye[1]>height);
    assert([...guest.vp,...view.vp].every(Number.isFinite));
  }
}
for(let i=-1;i<=1;i+=.125)for(let j=-1;j<=1;j+=.125){
  assert.equal(h(r.x+i*r.rx*.72,r.y+j*r.ry*.72),68);
}
console.log('Mango approach, walk, both lanes and landing passed');
if(process.argv.includes('--long')){
  w.setShuttle(96);w.setBalance(4);w.setDistrict(2);w.setTending(2);
  w.setCistern(3000);w.setCatchment(50);w.setHighway(true);w.setEast(true);w.setTimber(true);
  const visitor=deepWalk(w.rooms,w.grove),scout=w.ants[2207],carrier=w.ants[499];
  function until(t){while(w.time<t)w.tick()}
  until(2975);
  assert.equal(scout.job,'scout');assert(h(scout.x,scout.y)>25);
  until(3080);visitor.start(218);
  assert(!visitor.canGo(223)&&!r.known&&r.reserved===0);
  until(3081);assert(visitor.canGo(223)&&r.known&&r.reserved>0);
  until(3194);assert.equal(carrier.cargoId,23949);assert.equal(h(carrier.x,carrier.y),68);
  until(3202);assert(h(carrier.x,carrier.y)>25);assert.equal(carrier.cargoId,23949);
  until(3279);assert.equal(carrier.gateCargo,23949);
  until(3385);assert.equal(carrier.lastCargo,23949);assert.equal(carrier.lastRoom,117);
  console.log('Scout #2208 and Mango cutting #23949 reached the gate and store');
}
