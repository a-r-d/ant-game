// Optional asset regeneration from a built game, run from the project root.
// node tools/blender/bake/sample-trails.mjs > assets/crossing/approaches.route.json
// The ordinary Python bake only reads the sampled paths.
import {readFileSync} from 'node:fs';
import {adapters} from '../../../web/check-bundle.mjs';

const game=adapters(readFileSync('web/dist/index.html','utf8'));
const load=name=>new WebAssembly.Instance(new WebAssembly.Module(game.asset('ant_'+name+'.wasm'))).exports;
const scene=load('client'),sim=load('worker');
sim.begin(2027,0);
const header=sim.advance(0); // At the first tick no workers are out yet.
game.loadRig(scene);
scene.control(8,0,0); // One wide overhead view keeps every approach in frame.

// One isolated West trip per cut section, plus a scout at the drip tip.
// The client's own walking, steering and harvesting code positions the feet.
function trace(patch,depart,scout){
  const duration=[0,46,62,80,104][patch];
  const packet=new Uint32Array(header+6);
  packet.set([scene.version(),0,packet.length]);
  packet.set([0,20,patch,scout,depart,depart+duration],header);
  const path=[];
  for(let i=0;i<duration*20;i++){
    packet[1]=depart+Math.floor(i/20);
    new Uint32Array(scene.memory.buffer,scene.input(),packet.length).set(packet);
    if(!scene.accept(packet.length))throw Error('Route snapshot rejected');
    const ptr=scene.render(i%20/20,0,6);
    const [twig,banks,leaves,near,far]=new Uint32Array(scene.memory.buffer,scene.counts(),5);
    if(near+far!==1)throw Error('Worker outside the reference camera');
    const root=new Float32Array(scene.memory.buffer,ptr+64*(twig+banks+leaves),16);
    path.push([root[12],root[14]]);
  }
  return path;
}

// Drop intermediate points within 0.05 body lengths of a straight segment.
function simplify(path){
  const [x,z]=path[0], [u,v]=path.at(-1), a=u-x, b=v-z;
  const den=a*a+b*b || 1;
  let longest=.05,split=0;
  for(let i=1;i<path.length-1;i++){
    const dx=path[i][0]-x, dz=path[i][1]-z;
    const t=Math.min(1,Math.max(0,(dx*a+dz*b)/den));
    const dist=Math.hypot(dx-t*a,dz-t*b);
    if(dist>longest){longest=dist;split=i}
  }
  return split ? [...simplify(path.slice(0,split+1)).slice(0,-1),...simplify(path.slice(split))] :
    [path[0],path.at(-1)].map(pair=>pair.map(n=>Math.round(n*100)/100));
}

const opening=trace(1,1000,0);
// Take each side of the approach only up to its join with the twig.
const routes={
  nest:[opening,opening.slice().reverse()].map(p=>simplify(p.slice(0,p.findIndex(([,z])=>z>=-11.2)))),
};
for (const [i,plant] of ['Guava','Cecropia','Vine','Heliconia'].entries()){
  routes[plant]=[1000,1002,1003,1005,1000].map((depart,j)=>
    simplify(trace(i+1,depart,+(j===4)).filter(([,z])=>z>11.2)));
}
console.log(JSON.stringify(routes));
