import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src=['layout','link','world','strata-stats'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepStrataStats}=new Function(src+'\nreturn {deepWorld,deepStrataStats}')();

// A worker's edge can be stale on arrival, and her room can be many
// levels away when moving. Crossing a ramp works in either direction.
{
  const rooms=[
    {type:'gate',level:0},
    {type:'garden',level:1,parent:0,stock:7},
    {type:'nursery',level:2,parent:1,stock:2,brood:3},
    {type:'junction',level:2,parent:1,join:2},
    {type:'store',level:3,parent:2,open:false},
    {type:'patch',level:0,parent:0,known:false}
  ].map((r,id)=>Object.freeze({id,length:100,x:100*id,y:0,rx:20,ry:10,open:true,...r}));
  const ants=[
    {room:0,edge:3,distance:49,route:[3],dir:1,cargo:'egg',moving:true},
    {room:1,edge:3,distance:95,route:[-3],dir:-1,x:205,cargo:'leaf',moving:true},
    {room:1,edge:2,x:100},
    {room:2,edge:1,x:201,retiredAt:4},
    {room:4,edge:4,src:rooms[4],job:'digger',wait:2},
    {room:0,edge:5,distance:82,route:[5],job:'scout',moving:true},
    {room:0,edge:1,distance:35,route:[1],moving:true},
    {room:2,edge:1,route:[-1],local:{kind:'exit'},x:201,moving:true}
  ].map((a,i)=>Object.freeze({id:i+1,x:150,y:0,...a}));
  const w=Object.freeze({rooms:Object.freeze(rooms),ants:Object.freeze(ants),time:12});
  const obs=deepStrataStats(w),s=obs.read(),ls=s.levels;
  assert.deepEqual(ants.map(obs.level),[1,2,1,-1,3,0,0,2]);
  assert.deepEqual(ls.map(r=>r.ant),[7,1,2,5]);
  assert.deepEqual(ls.map(r=>r.room),[0,1,2,-1]);
  assert.deepEqual(ls.map(r=>r.ramps),[1,1,1,0]);
  assert.deepEqual(ls.map(r=>r.busy),[0,1,1,0]);
  assert.deepEqual([...s.visitors],[0,1,2,0,0,0]);
  assert.equal(ls[3].digging,1);
  assert.equal(ls[2].brood,3);
  assert.equal(ls[1].food,7);
  assert.equal(ls[2].food,2);
  assert.equal(obs.ride(-1),null);
  assert.equal(obs.ride(4),null);
}

function inspect(w,obs,n){
  const s=obs.read(),ls=s.levels;
  assert.equal(obs.read(),s);
  assert.equal(s.time,w.time);
  assert.equal(ls.length,n+1);
  const active=w.ants.filter(a=>a.retiredAt==null);
  assert.equal(s.active,active.length);
  assert.equal(s.retired,w.ants.length-active.length);
  assert.equal(s.moving,active.filter(a=>a.moving).length);
  assert.equal(s.carrying,active.filter(a=>a.cargo).length);
  assert.equal(s.digging,active.filter(a=>a.job==='digger'&&!a.cargo&&!a.route&&a.src?.id===a.edge&&a.wait<3).length);
  assert.equal(ls[0].total,0);
  assert.equal(ls[1].total,n===12?12:8);
  for(const r of ls){
    const here=active.filter(a=>obs.level(a)===r.level);
    assert.equal(r.active,here.length);
    for(const [cargo,total] of Object.entries(r.cargo))
      assert.equal(total,here.filter(a=>a.cargo===cargo).length);
    const rooms=w.rooms.filter(q=>q.level===r.level&&q.open&&['store','nursery','waste','garden'].includes(q.type));
    assert.equal(r.open,rooms.length);
    assert.equal(r.busy,rooms.filter(q=>s.visitors[q.id]).length);
    assert.equal(r.brood,rooms.reduce((sum,q)=>sum+q.brood,0));
    if(r.open)assert.ok(rooms.some(q=>q.id===r.room));
    if(r.ant){
      const a=obs.ride(r.level);
      assert.ok(here.includes(a));
      assert.ok(a.moving||a.cargo||a.job==='digger');
      assert.notEqual(a.job,'scout');
    }else assert.equal(obs.ride(r.level),null);
  }
  return s;
}
for(const options of [{},{giant:true},{wild:true},{highway:true}]){
  const w=deepWorld(2027,options),obs=deepStrataStats(w);
  const n=options.giant||options.wild||options.highway?12:8;
  const initial=inspect(w,obs,n);
  assert.equal(initial.levels.reduce((sum,r)=>sum+r.open,0),n===12?96:40);
  for(let t=0;t<75;t++)w.tick();
  const s=inspect(w,obs,n);
  assert.ok(s.ramps&&s.moving&&s.carrying);
  console.log(options,s.time,s.active,s.moving,s.carrying,s.ramps,s.digging,s.retired);
}
