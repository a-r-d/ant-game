// node web/check-wild-layout.mjs [--long]
// Include the future excavations. Their shared routes must still fit once
// every branch has opened, even though the colony starts with eight levels.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const source=readFileSync(new URL('./src/deep-layout.js',import.meta.url),'utf8');
const {deepLayout,deepPoint}=new Function(source+'\nreturn {deepLayout,deepPoint}')();
const seeds=[2027,0,1,0xffffffff];
if(process.argv.includes('--long'))for(let i=1;i<=128;i++)seeds.push(i*310105);

function envelope(r){
  let l=r.x,h=r.x,t=r.y,b=r.y;
  for(const p of r.points){
    l=Math.min(l,p.x);h=Math.max(h,p.x);
    t=Math.min(t,p.y);b=Math.max(b,p.y);
  }
  return {l,h,t,b};
}
function check(seed){
  const original=deepLayout(seed,true,false,true,true);
  const wild=deepLayout(seed,true,false,true,true,true);
  const rooms=wild.filter(r=>r.type!=='patch');
  const tag='seed '+seed;
  assert.equal(rooms.length,217,tag);
  assert.deepEqual(wild.slice(217),original.slice(217),tag+' surface');
  assert.notDeepEqual(rooms[1].points,original[1].points,tag+' fan did not change');
  if(seed===2027)assert.deepEqual(wild,deepLayout(seed,true,false,true,true,true),tag+' replay');

  const boxes=rooms.map(envelope);
  for(const [id,r] of rooms.entries()){
    const msg=tag+' room '+id;
    assert.equal(r.id,id,msg);
    for(const k of ['parent','type','level','open'])assert.equal(r[k],original[id][k],msg+' '+k);
    assert(Math.abs(r.x)+1.16*r.rx<=3000&&r.y+1.16*r.ry<=3820,msg+' bounds');
    const from=rooms[r.parent]??r;
    assert.deepEqual(r.points[0],{x:from.x,y:from.y,d:0},msg+' origin');
    assert.deepEqual(r.points.at(-1),{x:r.x,y:r.y,d:r.length},msg+' destination');
    let length=0;
    for(let j=1;j<r.points.length;j++){
      const a=r.points[j-1],b=r.points[j],step=Math.hypot(b.x-a.x,b.y-a.y);
      length+=step;
      assert(step>0&&step<=8.001&&Math.abs(length-b.d)<1e-7,msg+' spacing '+j);
    }
    const mid=r.points[r.points.length>>1],p=deepPoint(r,mid.d);
    assert(Math.hypot(p.x-mid.x,p.y-mid.y)<1e-7&&Number.isFinite(p.angle),msg+' lookup');
    for(const q of rooms){
      if(q===r)continue;
      const box=boxes[q.id];
      // A route may enter its parent and its destination only. Include
      // scalloped chamber edges and the wall beyond the centerline.
      const w=r.rx*1.14+35,h=r.ry*1.14+35;
      if(q.parent!==id&&r.x+w>=box.l&&r.x-w<=box.h&&r.y+h>=box.t&&r.y-h<=box.b){
        assert(!q.points.some(a=>((a.x-r.x)/w)**2+((a.y-r.y)/h)**2<1),msg+' intruded by '+q.id);
      }
      if(q.id>id)continue;
      const dx=(q.x-r.x)/(1.14*(r.rx+q.rx)+8),dy=(q.y-r.y)/(1.14*(r.ry+q.ry)+8);
      assert(dx*dx+dy*dy>=1,msg+' touches chamber '+q.id);
      const a=boxes[id];
      if(a.h+63<box.l||a.l-63>box.h||a.b+63<box.t||a.t-63>box.b)continue;
      // Permit shared throats only at real junctions or at the gate.
      for(const p of r.points){
        if(p.x+63<box.l||p.x-63>box.h||p.y+63<box.t||p.y-63>box.b)continue;
        for(const o of q.points){
          if(q.id===r.parent&&Math.max(q.length-o.d,p.d)<=92)continue;
          if(q.parent===r.parent&&Math.max(o.d,p.d)<=(r.parent===0?120:92))continue;
          if((p.x-o.x)**2+(p.y-o.y)**2<63**2)assert.fail(msg+' crosses gallery '+q.id);
        }
      }
    }
  }
}
for(const seed of seeds)check(seed);
console.log('Wild nest geometry passed for '+seeds.length+' seeds.');
