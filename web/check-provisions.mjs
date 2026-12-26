import assert from 'node:assert/strict';
import { HEADER, REPORTS, REPORT, PATCH_REPORT, PORT, PORT_STRIDE, TRANSIT,
  PROCESSED, STOCK, STOCK_STRIDE, gardeners, gardenWork, credit } from './check-bundle.mjs';

const east=1,cecropia=2,heliconia=4,start=3225;
const report=REPORTS+REPORT,port=PORT+PORT_STRIDE;

// Exercise the bundled message handler and its save replay, independently
// stepping a second Wasm instance without the handler or journal.
function worker(source){
  let reply;
  const handle=new Function('postMessage','let onmessage;\n'+source+'\nreturn onmessage;')(value=>{reply=value});
  return async data=>{
    reply=null;
    await handle({data});
    assert(reply && !reply.error,reply?.error);
    return reply;
  };
}

function trip(f,id){
  for(let k=HEADER;k<f.length;k+=6){
    if(f[k]===east && f[k+1]===id)return [...f.subarray(k,k+6)];
  }
}
function carrier(f,id){
  for(let i=0;i<f[port];i++){
    const k=port+4+i*TRANSIT;
    if(f[k]===id)return [...f.subarray(k,k+TRANSIT)];
  }
}

// A preference cannot recall #91. Both runs bring her to the entrance
// and then the store at the same times. The extra traffic changes which
// cutting she delivers and sends it to the slower second garden.
function trace(f,{id,patch,depart,entrance,slot,cutting,gardener,bed}){
  const t=f[1],deposit=entrance+5,pickup=deposit+1;
  if(t>=depart && t<entrance)assert.deepEqual(trip(f,id),[east,id,patch,0,depart,entrance]);
  if(t>=entrance && t<=deposit){
    assert(!trip(f,id));
    const phase=t===deposit?3:t>=entrance+3?2:0;
    const since=phase===3?deposit:phase===2?entrance+3:entrance;
    assert.deepEqual(carrier(f,id),[id,patch,depart,entrance,phase,since,phase?slot:0xffffffff]);
  }
  if(t===deposit || t===pickup)assert.equal(gardenWork(f,east)[slot],cutting);
  if(t===pickup+1)assert.notEqual(gardenWork(f,east)[slot],cutting);
  if(t>=pickup && t<=pickup+credit(bed)){
    const job=gardeners(f,east).find(g=>g[1]===cutting);
    assert(job,`No gardener on cutting #${cutting} at ${t}`);
    assert.deepEqual([...job],[gardener,cutting,slot,bed,pickup]);
  }
}

function checkGap(f,food,ordered){
  const t=f[1],first=ordered?3299:3336;
  trace(f,{id:91,patch:heliconia,depart:3213,entrance:3325,slot:+ordered,
    cutting:ordered?1209:1183,gardener:ordered?1:88,bed:+ordered});
  if(ordered)trace(f,{id:93,patch:cecropia,depart:3226,entrance:3288,
    slot:0,cutting:1183,gardener:1,bed:0});

  assert.equal(food.left,ordered?Math.max(0,start+60-t):0);
  assert.equal(food.preference,food.left?cecropia:0);
  const switchAt=ordered?3226:3285;
  if(t<=3285)assert.equal(food.target,t>=switchAt?cecropia:heliconia);
  if(t===start){
    assert.equal(food.seconds,78);
    assert.equal(food.mouths,116);
    assert.equal(food.reserve,9149);
    assert.deepEqual([food.outbound,food.loaded,food.tunnel,food.stored,food.lifted],[5,0,0,0,0]);
    assert.equal(f[report+6+PATCH_REPORT],52); // Reported Cecropia, not live stock.
    assert.equal(food.option,ordered?0:cecropia);
    assert.equal(food.wait,111);
    assert(food.gap);
  }
  if(!ordered && t===3305){
    assert.deepEqual([food.reserve,food.loaded,food.tunnel,food.stored,food.lifted],[0,13,0,0,0]);
  }
  if(ordered && t>start)assert(!food.gap);
  if(!ordered && t<3335)assert(food.gap);

  // The first possible meal moves from trip to tunnel to storage to job.
  // Keep the same deadline through all four phases in this uncongested case.
  if(t<first){
    const {kind,id,due,entrance,patch}=food.next;
    const redirected=ordered && t>start;
    const arrives=redirected?3288:3325;
    assert.equal(due,arrives+11);
    assert.equal(food.wait,due-t);
    assert.equal(kind,t<arrives?'trip':t<arrives+5?'tunnel':t===arrives+5?'store':'job');
    assert.equal(id,t<arrives+5?(redirected?93:91):1183);
    if(t<arrives)assert.equal(entrance,arrives);
    if(t<arrives+5)assert.equal(patch,redirected?cecropia:heliconia);
    assert.equal(food.processed,1182);
    if(t<=arrives+5)assert.equal(food.delivered,t===arrives+5?1183:1182);
  }
  if(t===first){
    assert.equal(food.processed,1183);
    assert.equal(food.reserve,ordered?904:190);
    assert.equal(food.next.id,1184);
    assert.equal(food.next.due,ordered?3301:3339);
  }
  // Credit happens before upkeep. A job due on the next tick can pay it,
  // even when the current packet has an empty reserve.
  if(!ordered && t===3338)assert(!food.gap && food.wait===1 && !food.reserve);
  if(ordered && t===3338){
    assert.equal(food.processed,1210);
    assert.equal(food.reserve,4559);
  }
}

export async function checkProvisions(load,source,wasm,journalData){
  // Exclusive claims exhaust the available stock while 22 pieces are
  // still attached. Those workers keep their assignments after the switch.
  const handoff=worker(source);
  const version=load('client').version();
  let packet=await handoff({wasm,version,seed:15,start:3059,freePlay:true,wasteBay:true});
  assert.deepEqual([...packet.slice(STOCK+STOCK_STRIDE,STOCK+STOCK_STRIDE+2)],[0,22]);
  assert.equal(journalData(packet,east).food.target,cecropia);
  packet=await handoff({seconds:1});
  const {target,alternate,option,routes}=journalData(packet,east).food;
  assert.deepEqual([target,alternate,option],[heliconia,cecropia,0]);
  const previousTrail=routes.find(route=>route.id===cecropia);
  assert.deepEqual([previousTrail.available,previousTrail.hauling],[0,43]);

  for(const [seed,lush,ordered,deliveries] of [
    [15,false,false,[1559,1366]], [15,false,true,[1556,1357]],
    [2027,false,false,[1410,1527]], [15,true,false,[2203,1559]], [2027,true,false,[2173,1588]],
  ]){
    const sim=load('worker');
    const version=(lush?sim.begin_lush_waste_bay:sim.begin_waste_bay)(seed,start);
    const options={wasm,version,seed,start,freePlay:!lush,wasteBay:true,lush};
    let send=worker(source),f=await send(options);
    function match(seconds){
      const n=sim.advance(seconds);
      assert.deepEqual(f,new Uint32Array(sim.memory.buffer,sim.buffer(),n));
    }
    match(0);
    if(ordered){
      const before=f.slice();
      f=await send({order:[east,cecropia,60]});
      sim.prefer(east,cecropia,60);
      match(0);
      before[report]=60;
      before[21]=cecropia;
      assert.deepEqual(f,before,'The paused order changed more than the preference and timer');
    }
    const gap=seed===15&&!lush,empty=[];
    let minimum=Infinity,previous;
    for(let t=start;t<=3600;t++){
      if(t>start)f=await send({seconds:1});
      assert.equal(f[1],t);
      const {food}=journalData(f,east);
      match(t===start?0:1);
      assert.equal(food.reserve,f[17]);
      assert.equal(food.delivered,f[18]);
      assert.equal(food.processed,f[PROCESSED+east]);
      assert(f[7]>0,'West exhausted its food');
      minimum=Math.min(minimum,food.reserve);
      if(!food.reserve)empty.push(t);
      if(gap){
        checkGap(f,food,ordered);
        if(t>start){
          const fed=gardeners(f,east).filter(g=>g[4]+credit(g[3])===t);
          assert.equal(food.processed-previous,fed.length);
        }
      }else assert(!food.gap,'Food warning during the healthy control window');
      previous=food.processed;
      if(ordered && t===3284){
        const {saved}=await send({save:true});
        assert.deepEqual(saved.actions,[[start,'order',east,cecropia,60]]);
        send=worker(source);
        await send(options);
        const replay=await send({resume:JSON.parse(JSON.stringify(saved))});
        assert(replay.resumed,replay.resumeError);
        assert.deepEqual(replay.words,f);
      }
    }
    assert.deepEqual(empty,gap&&!ordered?
      [...Array.from({length:31},(_,i)=>3305+i),3338,3341,3344,3347,3350]:[]);
    if(ordered)assert.equal(minimum,718);
    assert.deepEqual([f[8],f[18]],deliveries);
  }
}
