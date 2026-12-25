// End-to-end protocol test without a browser or npm dependencies.
// Uses a fresh native trace as the reference for the compiled Wasm worker.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const root = fileURLToPath(new URL('../', import.meta.url));
const dist = join(root,'web/dist');
const dir = mkdtempSync(join(tmpdir(),'leafcutter-parity-'));
const csv = file => readFileSync(join(dir,'trace',file+'.csv'),'utf8').trim().split('\n').slice(1).map(line=>line.split(','));
const bundle=readFileSync(join(dist,'index.html'),'utf8');
const files=JSON.parse(bundle.match(/^const files=(.+);$/m)[1]);
const asset = name => Buffer.from(files[name],'base64');
function load(name) {
  return new WebAssembly.Instance(new WebAssembly.Module(asset('ant_'+name+'.wasm'))).exports;
}
try {
  execFileSync('cargo',['run','--locked','--release','-p','simulator','--',
    '--minutes','30','--seed','2027','--scout-detours','--trips','--out',join(dir,'trace')],{cwd:root,stdio:'inherit'});
  const trips = csv('trips').filter(row=>row[2]!=='Home');
  const colonies = csv('colonies');
  const sim=load('worker'),client=load('client');
  assert.equal(sim.begin(2027,0),client.version());
  const lane=client.lanes();
  new Uint8Array(client.memory.buffer,lane,185*12*4).set(asset('lanes.bin'));
  const routes=['Home','Guava','Cecropia','Vine'];
  let cursor=0;
  for(let t=1;t<=1800;t++){
    const n=sim.advance(1);
    const frame=new Uint32Array(sim.memory.buffer,sim.buffer(),n);
    assert.equal(frame[1],t);
    const input=client.input();
    new Uint32Array(client.memory.buffer,input,n).set(frame);
    assert(client.accept(n));
    for(let i=23;i<n;i+=6) {
      const [s,id,route,scout,start,end]=frame.subarray(i,i+6);
      if(start===t) assert.deepEqual([s?'East':'West',String(id),routes[route],String(scout),String(start),String(end)],trips[cursor++]);
    }
    if(t%60===0) for(let side=0;side<2;side++){
      const row=colonies[t/60*2+side];
      const j=3+side*10;
      assert.equal(frame[j],Number(row[2]));
      assert.equal(frame[j+2],Number(row[9]));
      assert.equal(frame[j+5],row.slice(16,20).reduce((a,x)=>a+Number(x),0));
      assert.equal(frame[j+6],Number(row[26]));
    }
    if(t%29===0 || t===1066) for(const side of [0,1]){
      client.control(7,side,0);
      for(const f of [0,.5]){
        const models=client.render(f,.016,1.6);
        const counts=new Uint32Array(client.memory.buffer,client.counts(),10);
        const values=new Float32Array(client.memory.buffer,models,counts.reduce((a,b)=>a+16*b,0));
        assert(values.every(Number.isFinite));
        const status=new Uint32Array(client.memory.buffer,client.status(),6);
        const active=trips.filter(([s,,,,start,end])=>(s==='East'?1:0)===side && start<=t && end>t);
        assert.equal(status[4],active.length);
        assert.equal(status[5],active.filter(([,,,scout,start,end])=>scout==='0' && 2*(t+f)>=Number(start)+Number(end)).length);
        assert.equal(counts[3]+counts[4],counts[9]);
      }
    }
  }
  assert.equal(cursor,trips.length);
  sim.prefer(1,2);
  const n=sim.advance(0);
  assert.equal(new Uint32Array(sim.memory.buffer,sim.buffer(),n)[21],2);
  console.log('Native and Wasm match across 1,800 seconds and '+cursor+' shared trips.');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
