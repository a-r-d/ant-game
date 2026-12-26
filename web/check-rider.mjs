import { meshCount } from './check-bundle.mjs';
import assert from 'node:assert/strict';

const xyz=[0,1,2];
const point=(m,[x,y,z])=>xyz.map(i=>x*m[i]+y*m[4+i]+z*m[8+i]+m[12+i]);
const delta=(a,b)=>xyz.map(i=>a[i]-b[i]);
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

// Find the nearest point on the posed triangles. Unlike the client's ray
// along the leg, this also measures a claw hanging beyond the leaf margin.
function gap(foot,vertices,indices){
  let nearest=Infinity;
  for(let i=0;i<indices.length;i+=3){
    const a=vertices[indices[i]],b=vertices[indices[i+1]],c=vertices[indices[i+2]];
    const normal=cross(delta(b,a),delta(c,a)),n=dot(normal,normal);
    if(n<1e-16)continue;
    const height=dot(delta(foot,a),normal);
    if(height*height>=nearest*n)continue;
    let inside=true;
    for(const [start,end] of [[a,b],[b,c],[c,a]]){
      const edge=delta(end,start),v=delta(foot,start);
      if(dot(cross(edge,v),normal)>=0)continue;
      inside=false;
      const t=Math.max(0,Math.min(1,dot(edge,v)/dot(edge,edge)));
      const d=xyz.map(k=>v[k]-t*edge[k]);
      nearest=Math.min(nearest,dot(d,d));
    }
    if(inside)nearest=height*height/n;
  }
  return Math.sqrt(nearest);
}

export function checkRider(load,loadRig,sim,advance,asset,info) {
  const scene=load('client'),poses=loadRig(scene),rider=24;
  const mesh=name=>{
    const b=asset(name+'.bin'),{vertices,indices}=info[name];
    return {
      rows:Array.from({length:vertices},(_,i)=>new Float32Array(b.buffer,b.byteOffset+48*i,12)),
      indices:new Uint32Array(b.buffer,b.byteOffset+48*vertices,indices)
    };
  };
  const leaf=mesh('cargo3'),body=mesh('worker'),bark=mesh('twig');
  // Keep the original bark triangles in the landing area. The renderer
  // uses a smaller height grid, so this checks that approximation too.
  const landing=[];
  for(let i=0;i<bark.indices.length;i+=3){
    const triangle=bark.indices.subarray(i,i+3);
    if(triangle.some(k=>{
      const [x,,z]=bark.rows[k];
      return bark.rows[k][11]===-5 && x<0 && z>-7 && z<-1;
    }))landing.push(...triangle);
  }
  const claws=Array.from({length:6},(_,leg)=>{
    const tips=body.rows.filter(v=>v[11]===11+3*leg && v[1]===0);
    assert.equal(tips.length,2);
    return xyz.map(i=>(tips[0][i]+tips[1][i])*.5);
  });
  function pose(m,joint){
    const k=Math.floor(m[15]),f=m[15]-k,next=(k>=24?24:0)+(k+1)%24;
    const socket=i=>poses.subarray(16*(i*28+joint),16*(i*28+joint+1));
    const b=socket(next);
    return socket(k).map((v,i)=>v+(b[i]-v)*f);
  }
  const errors=[],transfer=[];
  function checkGrip(cargo,m,riding){
    const grip=pose(cargo,27);
    for(const joint of [3,6]){
      const jaw=point(pose(cargo,joint),[0,.166,.474]);
      assert(Math.hypot(...delta(jaw,grip.subarray(12)))<1e-5,'Carrier lost her grip');
    }
    const vertices=leaf.rows.map(([x,y,z])=>{
      const t=Math.min(1,Math.max(0,(y-.095)/.145)),fold=1-t*t*(3-2*t);
      x*=1-fold;y-=.032*fold;z-=.026*fold;
      const s=cargo[7],c=cargo[11];
      return point(cargo,point(grip,[x*c-y*s,x*s+y*c,z]));
    });
    const scale=Math.hypot(...m.subarray(4,7)),up=xyz.map(i=>m[4+i]/scale);
    assert(scale>.15 && scale<.45);
    let nearest=Infinity;
    for(const [leg,claw] of claws.entries()){
      const side=leg%2,pair=leg>>1;
      if(riding && (m[15]+12*(side+pair))%24>=12)continue;
      const byte=(m[7+side*4]>>(8*pair))&255;
      const p=point(m,point(pose(m,11+3*leg),claw));
      const foot=xyz.map(i=>p[i]+up[i]*(byte-128)/1024);
      const edge=gap(foot,vertices,leaf.indices);
      if(riding)errors.push(edge);
      else nearest=Math.min(nearest,edge,gap(foot,bark.rows,landing));
    }
    // At the pinched edge the claws can straddle both surfaces.
    if(!riding)transfer.push(nearest);
  }
  // A search can wait for traffic or be cancelled without dispatching anyone.
  sim.begin(2027,0);
  const initial=advance(0,scene).slice();
  for(const action of [15,5]){
    scene.control(action,0,0);
    scene.render(0,0,1.6);
    const state=new Uint32Array(scene.memory.buffer,scene.status(),8);
    assert.equal(state[0],0);
    assert.equal(state[6],action===15?4:0);
    assert.equal(new Uint32Array(scene.memory.buffer,scene.counts(),meshCount)[rider],0);
    assert.deepEqual(advance(0,scene),initial);
  }

  for(const [side,worker,aspect] of [[0,32,1.6],[1,80,393/852]]){
    sim.begin(2027,1068);
    const packet=advance(0,scene).slice();
    scene.control(7,side,0);
    scene.control(15,0,0);
    let tone,landed=false,entered=false;
    for(let tick=0;tick<=16*12;tick++){
      if(tick && tick%12===0)advance(1,scene);
      const render=()=>scene.render(tick%12/12,1/12,aspect);
      let ptr=render();
      const mem=scene.memory.buffer;
      const counts=new Uint32Array(mem,scene.counts(),meshCount);
      const status=new Uint32Array(mem,scene.status(),8);
      const group=slot=>{
        const start=counts.slice(0,slot).reduce((n,c)=>n+c,0);
        return Array.from({length:counts[slot]},(_,i)=>new Float32Array(mem,ptr+64*(start+i),16));
      };
      assert.equal(status[0],worker);
      assert(status[2] && !status[3]);
      if(status[6]&2){
        assert(landed && counts[11] && !counts[rider] && counts[7],'Missing rider-free delivery replay');
        entered=true;
        break;
      }
      const loads=group(7);
      if(!tick){
        const carrier=loads.find(m=>m[14]>1 && m[14]<5);
        assert(carrier);
        tone=carrier[3];
      }
      const cargo=loads.find(m=>m[3]===tone);
      assert(cargo);
      const riders=group(rider);
      const m=riders.find(m=>Math.abs(m[14]-cargo[14])<1.5);
      // Z is the carrier's coordinate along the twig. After the broad
      // portion the minim steps across the tapered tip onto the bark.
      if(cargo[14]>=-4.5){
        assert.equal(status[6],8);
        assert(m,'Lost the rider on the crossing');
        checkGrip(cargo,m,cargo[14]>=-1.95);
      }else if(m && m[5]>.16 && m[12]<cargo[12]-.3)landed=true;
      if(!tick){
        const snapshot=m.slice(),camera=new Float32Array(mem,scene.camera(),16).slice();
        ptr=render();
        assert.deepEqual(group(rider)[riders.indexOf(m)],snapshot);
        assert.deepEqual(new Float32Array(mem,scene.camera(),16),camera);
        assert.deepEqual(advance(0,scene),packet);
      }
    }
    assert(entered);
  }
  errors.sort((a,b)=>a-b);
  const p95=errors[Math.floor(.95*errors.length)];
  console.log(errors.length,'riding stance samples, p95 gap in body lengths',p95.toFixed(5));
  console.log(transfer.length,'step-off frames, worst nearest-claw gap',Math.max(...transfer).toFixed(5));
  assert(errors.length>200 && p95<.005 && errors.at(-1)<.02,'Rider missed the leaf');
  assert(transfer.length>30 && Math.max(...transfer)<.035,'Rider lost contact during dismount');
}
