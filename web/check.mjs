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
// Protocol v2. Colony summaries precede the two reports and the race result.
const REPORTS=23, REPORT=21, PATCH_REPORT=5, WINNER=65, HEADER=66;
function load(name) {
  return new WebAssembly.Instance(new WebAssembly.Module(asset('ant_'+name+'.wasm'))).exports;
}
try {
  execFileSync('cargo',['run','--locked','--release','-p','simulator','--',
    '--minutes','30','--seed','2027','--scout-detours','--trips','--out',join(dir,'trace')],{cwd:root,stdio:'inherit'});
  const trips = csv('trips').filter(row=>row[2]!=='Home');
  const colonies = csv('colonies');
  const flights=csv('events').filter(row=>row[2]==='flight');
  const sim=load('worker'),client=load('client');
  assert.equal(client.version(),2);
  assert.equal(sim.begin(2027,0),client.version());
  const lane=client.lanes();
  new Uint8Array(client.memory.buffer,lane,185*12*4).set(asset('lanes.bin'));
  const routes=['Home','Guava','Cecropia','Vine'];
  function advance(seconds){
    const n=sim.advance(seconds);
    const frame=new Uint32Array(sim.memory.buffer,sim.buffer(),n);
    const input=client.input();
    new Uint32Array(client.memory.buffer,input,n).set(frame);
    assert(client.accept(n));
    return frame;
  }
  const batches=()=>new Uint32Array(client.memory.buffer,client.counts(),11);
  function firstFlightAfter(start) {
    const first=flights.find(row=>Number(row[0])>start);
    assert(first);
    const winners=flights.filter(row=>row[0]===first[0]);
    return [Number(first[0]),winners.reduce((mask,row)=>mask|(row[1]==='West'?1:2),0)];
  }
  let cursor=0;
  for(let t=1;t<=1800;t++){
    const frame=advance(1);
    assert.equal(frame[1],t);
    assert.equal(frame[WINNER],0);
    for(let i=HEADER;i<frame.length;i+=6) {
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
      const report=REPORTS+side*REPORT;
      assert.deepEqual([...frame.subarray(report,report+4)],[0,+row[13],+row[11],+row[30]]);
      for(let p=1;p<=3;p++){
        const i=report+6+(p-1)*PATCH_REPORT;
        const hauling=trips.filter(([s,,route,scout,start,end])=>s===row[1]&&route===routes[p]&&
          scout==='0'&&start<=t&&end>t).length;
        assert.equal(frame[i+2],hauling);
        assert.equal(frame[i+3],Number(row[p+16]));
        assert.equal(frame[i+4],(side?[80,62,46]:[46,62,80])[p-1]);
      }
    }
    if(t%29===0 || t===1066) for(const side of [0,1]){
      client.control(7,side,0);
      for(const f of [0,.5]){
        const models=client.render(f,.016,1.6);
        const counts=batches();
        const values=new Float32Array(client.memory.buffer,models,counts.reduce((a,b)=>a+16*b,0));
        assert(values.every(Number.isFinite));
        const status=new Uint32Array(client.memory.buffer,client.status(),6);
        const active=trips.filter(([s,,,,start,end])=>(s==='East'?1:0)===side && start<=t && end>t);
        assert.equal(status[4],active.length);
        assert.equal(status[5],active.filter(([,,,scout,start,end])=>scout==='0' && 2*(t+f)>=Number(start)+Number(end)).length);
        // One contact shadow per drawn worker, then up to 60 pollen sprites.
        const shadows=counts[3]+counts[4], sprites=counts[10];
        assert(sprites>=shadows && sprites<=Math.min(256,shadows+60));
        const last=values.length-16*sprites;
        for(let i=0;i<sprites;i++)assert.equal(values[last+16*i+3]<0,i>=shadows);
      }
    }
  }
  assert.equal(cursor,trips.length);
  sim.prefer(1,2);
  assert.equal(advance(0)[21],2);
  // Race scoring follows event order even when several seconds are batched.
  // The first launch is simultaneous, the next belongs to just one colony.
  for(const start of [840,1200]){
    const [second,winner]=firstFlightAfter(start);
    sim.begin(2027,start);
    sim.start_race();
    sim.prefer(1,1,60);
    const before=advance(second-start-1);
    assert.equal(before[21],0);
    assert.equal(before[WINNER],0);
    assert.equal(advance(1)[WINNER],winner);
    for(const side of [0,1]){
      client.control(7,side,0);
      client.render(0,.016,1.6);
      assert.equal(batches()[9],winner & (1<<side) ? 16 : 0);
    }
    assert.equal(advance(60)[WINNER],winner);
  }
  // Exercise the packaged worker adapter too. Send an order during asynchronous
  // startup, then try to control the opposing nest before the next tick.
  const source=JSON.parse(bundle.match(/^const workerSource=(.+);$/m)[1]);
  const frames=[];
  const receive=new Function('postMessage','let onmessage;\n'+source+'\nreturn onmessage;')(frame=>frames.push(frame));
  const send=data=>receive({data});
  await Promise.all([
    send({wasm:asset('ant_worker.wasm'),version:client.version(),seed:29,start:1066,race:true}),
    send({order:[0,1,60]}),send({order:[1,1,60]}),send({seconds:59}),
    send({seconds:1}),send({seconds:60}),send({seconds:49}),send({seconds:1}),
  ]);
  assert.equal(frames.length,8);
  assert(frames.every(frame=>!frame.error && frame[21]===0));
  assert.equal(frames[3][REPORTS],1);
  assert.equal(frames[4][11],0);
  assert.equal(frames[6][WINNER],0);
  assert.equal(frames[7][WINNER],1);
  console.log('Native and Wasm match across 1,800 seconds and '+cursor+' shared trips.');
} finally {
  rmSync(dir,{recursive:true,force:true});
}
