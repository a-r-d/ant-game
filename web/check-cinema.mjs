// Run with node web/check-cinema.mjs. No GPU or replay recording required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const source=['layout','world','grove','life','lens'].map(n=>
  readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepWorld,deepCamera,deepLift,deepCradle}=new Function(source+
  '\nreturn {deepWorld,deepCamera,deepLift,deepCradle}')();

function centered({eye,focus,vp}){
  assert([...eye,...focus,...vp].every(Number.isFinite));
  const p=deepLift(focus);
  const axis=k=>vp[k+12]+p.reduce((sum,x,i)=>sum+x*vp[4*i+k],0);
  assert(axis(3)>0&&Math.hypot(axis(0),axis(1))/axis(3)<.001);
}

for(const seed of [2027,17]){
  const world=deepWorld(seed,{queen:true}),{rooms}=world;
  const queen=rooms.find(r=>r.queen),gate=rooms[0];
  const before=JSON.stringify(world);
  for(const aspect of [390/844,16/9]){
    const camera=deepCamera(rooms);
    for(const subject of [gate,queen,{...queen,cradle:deepCradle(queen,0,0)},rooms.find(r=>r.known)]){
      const original=deepCamera(rooms).frame(subject,aspect,.1);
      const first=camera.frame(subject,aspect,.1,1);
      const last=camera.frame(subject,aspect,.1,10);
      assert.notDeepEqual(first.eye,last.eye);
      assert.deepEqual(last,camera.frame(subject,aspect,0,10),'paused shot drift');
      for(const shot of [first,last]){
        centered(shot);
        if(subject.type==='patch')continue;
        const [x,,z]=shot.eye;
        assert(((x-subject.x)/subject.rx)**2+((z-subject.y)/subject.ry)**2<.68);
      }
      assert.deepEqual(camera.frame(subject,aspect,.1,0),original,'legacy camera after film');
    }
  }
  assert.equal(JSON.stringify(world),before,'room inspection wrote to simulation');
}

// Nurse #142 grazes the lip of gallery 16 in both directions near
// seconds 66 and 110. Test intermediate poses, not just integer ticks.
const world=deepWorld(2027,{queen:true}),{rooms,ants}=world;
const camera=deepCamera(rooms),worker=ants[141];
let yaw,turns=0;
for(let second=0;second<112;second++){
  const prev={...worker};
  world.tick();
  for(let i=0;i<12;i++){
    const t=i/12,angle=worker.angle-prev.angle;
    const pose=Object.freeze({...worker,x:prev.x+(worker.x-prev.x)*t,y:prev.y+(worker.y-prev.y)*t,
      angle:prev.angle+Math.atan2(Math.sin(angle),Math.cos(angle))*t});
    const shot=camera.frame(pose,16/9,1/12,1+second+t);
    centered(shot);
    const [x,,z]=shot.eye;
    assert(Math.hypot(x-pose.x,z-pose.y)>7.99,'boom crossed the worker');
    const next=Math.atan2(z-pose.y,x-pose.x);
    if(yaw!=null){
      const arc=Math.abs(Math.atan2(Math.sin(next-yaw),Math.cos(next-yaw)));
      assert(arc<.45,'abrupt yaw at '+(second+t));
      if(arc>.15)turns++;
    }
    yaw=next;
    assert(rooms.some(r=>r.type!=='patch'&&(
      r.open&&((x-r.x)/r.rx)**2+((z-r.y)/r.ry)**2<.93||
      r.points.some(p=>p.d<=r.length*r.progress&&(p.x-x)**2+(p.y-z)**2<441)
    )),'eye outside gallery at '+(second+t));
  }
}
assert(turns<10,'too many rapid corrections');
console.log('Cinema camera · entrance, queen, cradle, canopy and tight nursery turns');
