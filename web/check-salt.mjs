// Run with Node from web/check-salt.mjs. No browser or GPU required.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=['layout','lens','link','salt'].map(n=>readFileSync(new URL('./src/deep-'+n+'.js',import.meta.url),'utf8')).join('\n');
const {deepLayout,deepLink,deepGrade,deepSaltMesh,deepSalt}=new Function(src+
  '\nreturn {deepLayout,deepLink,deepGrade,deepSaltMesh,deepSalt}')();
const rooms=deepLayout(2027,true,false,true,true,true);
const cut=deepLink(rooms,true);
const a=rooms[cut.parent],b=rooms[cut.join];
assert(cut.drain&&a.id===159&&b.id===162&&!cut.open);
let draws=0,uploads=0;
const gl=new Proxy({
  getShaderParameter:()=>true,getProgramParameter:()=>true,
  drawArrays(){draws++},bufferData(){uploads++}
},{get:(o,k)=>o[k]||(()=>{})});
const draw=deepSalt(gl,[...rooms,cut]);
const frame={eye:[a.x,7,a.y],vp:new Float32Array(16)};
cut.progress=.999;draw(frame);
assert.equal(uploads,0);assert.equal(draws,0);
cut.open=true;cut.progress=1;
draw(frame);draw(frame);
assert.equal(uploads,1);assert.equal(draws,2);
const vertices=deepSaltMesh(cut,a,b);
assert(vertices.length>0&&vertices.length%24===0&&vertices.every(Number.isFinite));
assert.deepEqual(vertices,deepSaltMesh(cut,a,b));

function distance(x,z){
  let best=Infinity;
  for(let i=1;i<cut.points.length;i++){
    const p=cut.points[i-1],q=cut.points[i],u=q.x-p.x,v=q.y-p.y;
    const t=Math.max(0,Math.min(1,((x-p.x)*u+(z-p.y)*v)/(u*u+v*v)));
    best=Math.min(best,(p.x+t*u-x)**2+(p.y+t*v-z)**2);
  }
  return Math.sqrt(best);
}
// Reproduce the pitched, triangulated deepCave vault, including
// its local rock relief and the grade applied after triangulation.
const samples=new Map();
function sample(x,z){
  const key=x+z*8192;
  if(samples.has(key))return samples.get(key);
  const d=distance(x,z);
  const {sin,cos}=Math;
  const warp=.82*sin(.33*x+.44*z)+.57*cos(.58*x-.29*z)+.63*sin(.15*x-.26*z);
  const h=(d>=23?Math.max((23-d)*4,-6):33*Math.sqrt(1-(d/23)**3))
    +.84*warp+.94*sin(.087*x+.072*z)+deepGrade(z);
  samples.set(key,h);
  return h;
}
function roof(x,z){
  const x0=Math.floor(x/2)*2,z0=Math.floor(z/2)*2;
  const u=(x-x0)/2,v=(z-z0)/2;
  return sample(x0,z0)*(1-Math.max(u,v))+sample(x0+2,z0+2)*Math.min(u,v)
    +Math.abs(u-v)*(u>v?sample(x0+2,z0):sample(x0,z0+2));
}
let inner=Infinity,outer=0,headroom=Infinity;
const peaks=[0,0];
for(let i=0;i<vertices.length;i+=24){
  const tri=[0,8,16].map(j=>{
    const [x,y,z,t]=vertices.subarray(i+j,i+j+4);
    if(t<.17||t>.83)peaks[+(t>.83)]=Math.max(peaks[+(t>.83)],y);
    return [x,y+deepGrade(z),z];
  });
  // Include interior samples since a facet can span multiple tiles.
  for(let j=0;j<=6;j++)for(let k=0;k<=6-j;k++){
    const [x,y,z]=tri[0].map((v,d)=>((6-j-k)*v+j*tri[1][d]+k*tri[2][d])/6);
    const lateral=distance(x,z);
    inner=Math.min(inner,lateral);outer=Math.max(outer,lateral);
    headroom=Math.min(headroom,roof(x,z)-y);
  }
}
console.log({triangles:vertices.length/24,inner,outer,headroom,peaks});
assert(inner>20&&outer<23&&headroom>.35&&peaks.every(y=>y>8));
