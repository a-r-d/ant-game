// Exercise the packaged worker across real message/transfer boundaries. Keep
// an uninterrupted Wasm instance independent of the save and replay logic.
import assert from 'node:assert/strict';
import { on } from 'node:events';
import { Worker } from 'node:worker_threads';
import { DIG, GARDEN, HEADER, PORT, PORT_STRIDE, PROCESSED, REPORTS, REPORT, STORE, TRANSIT,
  gardeners, gardenWork } from './check-bundle.mjs';

function player(source){
  const thread=new Worker(`
    const {parentPort}=require('node:worker_threads');
    const postMessage=(data,transfer)=>parentPort.postMessage(data,transfer);
    let onmessage;
    ${source}
    parentPort.on('message', data=>onmessage({data}));
  `,{eval:true,execArgv:[]});
  const replies=on(thread,'message',{signal:AbortSignal.timeout(30000)});
  return {
    async send(data){
      thread.postMessage(data);
      const {value:[reply]}=await replies.next();
      assert(!reply.error,reply.error);
      return reply;
    },
    close:()=>thread.terminate(),
  };
}

// Give invalid fields valid envelope checksums to exercise the bounds checks
// and the independent comparison against the reconstructed simulation.
function reseal({format,version,seed,start,second,actions,words,search}){
  const fields=[format,version,seed,start,second,actions,words];
  if(format===2)fields.push(search);
  const text=JSON.stringify(fields);
  let check=2166136261;
  for(const c of text)check=Math.imul(check^c.charCodeAt(0),16777619);
  return {format,version,seed,start,second,actions,words,...(format===2?{search}:{}),check:check>>>0};
}

// Exercise the same storage adapter that the dialog uses. No browser
// permissions or real user data are needed in CI.
async function checkSlot(localSlot,record){
  let raw=null,loaded;
  const browser={
    localStorage:{
      getItem:()=>raw,
      setItem(key,value){assert.equal(key,'leafcutters.free-play');raw=value},
    },
    navigator:{},
  };
  const options={version:record.version,phase:()=>.25,capture:async()=>({saved:record}),
    restore:(data,phase)=>{loaded={data,phase}}};
  const slot=localSlot(options,browser);
  assert.equal(slot.read(),null);
  await slot.save(null);
  const original=raw, seen=slot.read();
  assert.equal(seen.seed,record.seed);
  assert.equal(seen.seconds,record.second);
  await localSlot(options,browser).load(seen);
  assert.deepEqual(loaded,{data:record,phase:.25});
  loaded=null;
  raw=JSON.stringify({...JSON.parse(original),build:'3d748862f84ea0f64d4ec2d60c85549f35bb773f5cd14e3cc9f1ed8513e038da'});
  await slot.load(slot.read());
  assert.deepEqual(loaded,{data:record,phase:.25});
  // The pre-search build may supply only ordinary colonies. Reading a
  // legacy slot must not overwrite it, even when replay will be attempted.
  raw=JSON.stringify({...JSON.parse(original),
    build:'a61b16f28fa93471162361855c2f1c749f54db2b096e971eb7be42c284e550fa'});
  const prior=raw;
  loaded=null;
  if(record.format===1){
    await slot.load(slot.read());
    assert.deepEqual(loaded,{data:record,phase:.25});
  }else{
    assert(slot.read().error);
    await assert.rejects(slot.load(slot.read()));
    assert.equal(loaded,null);
  }
  assert.equal(raw,prior);
  loaded=null;
  for(const broken of ['{','x'.repeat(262145), ...[
    {format:2},{build:'older'},{phase:.75},{phase:1},{savedAt:-1},{record:null},
  ].map(delta=>JSON.stringify({...JSON.parse(original),...delta}))]){
    raw=broken;
    assert(slot.read().error);
    await assert.rejects(slot.load(slot.read()));
    assert.equal(raw,broken);
    assert.equal(loaded,null);
  }
  browser.navigator.locks={request:async(key,write)=>write()};
  await assert.rejects(slot.save(seen),/another tab/);
  await assert.rejects(slot.load(seen),/another tab/);
  raw=original;
  browser.localStorage.setItem=()=>{throw Error('quota')};
  await assert.rejects(slot.save(seen),/storage/);
  assert.equal(raw,original);
  Object.defineProperty(browser,'localStorage',{get(){throw Error('denied')}});
  assert.throws(()=>slot.read(),/unavailable/);
  await assert.rejects(slot.save(seen),/unavailable/);
  assert.equal(loaded,null);
}

export async function checkSave(source,wasm,version,localSlot){
  const sim=new WebAssembly.Instance(new WebAssembly.Module(wasm)).exports;
  const init={wasm,version,seed:2027,start:1733,wasteBay:true,freePlay:true};
  const advance=seconds=>{
    const n=sim.advance(seconds);
    return new Uint32Array(sim.memory.buffer,sim.buffer(),n).slice();
  };
  const original=player(source), restored=player(source);
  const save=async game=>{
    const {saved,saveError}=await game.send({save:true});
    assert(saved,saveError);
    const record=JSON.parse(JSON.stringify(saved));
    assert.deepEqual(record,reseal(record));
    return record;
  };
  const resume=async (record,expected)=>{
    const reply=await restored.send({resume:record});
    assert.equal(reply.resumed,true,reply.resumeError);
    assert.equal(reply.seed,record.seed);
    assert.equal(reply.start,record.start);
    assert.equal(reply.second,expected[1]);
    assert.deepEqual(record.words,[...expected]);
    assert.deepEqual(reply.words,expected);
    assert.deepEqual(reply.search,record.search);
  };
  async function both(message){
    const expected=advance(message.seconds||0);
    for(const game of [original,restored]){
      assert.deepEqual(await game.send(message),expected,'colony diverged at '+expected[1]);
    }
    return expected;
  }
  // Mirror crates/ant-sim/tests/priorities.rs. Only the restored game
  // changes priority. Keep the original running as the nursery control.
  async function comparePriority(){
    sim.begin_waste_bay(init.seed,174);
    const initial=await both({...init,start:174});
    assert.deepEqual([...initial.slice(DIG,DIG+4)],[6,1,6,1]);
    assert.deepEqual([...initial.slice(STORE,STORE+4)],[20,0,18,0]);
    assert.deepEqual([...initial.slice(GARDEN,GARDEN+4)],[5,0,0,1]);
    const selected=await restored.send({store:[0,1],garden:[0,0]});
    sim.favor_store(0,1);
    sim.favor_garden(0,0);
    assert.deepEqual(selected,advance(0));
    assert.equal(selected[DIG+1],1,'Priority changed work already done');
    const choice=await save(restored);
    assert.deepEqual(choice.actions,[[174,'store',0,1],[174,'garden',0,0]]);
    // Override the chosen order, then reload before the first assignment.
    const garden=await restored.send({garden:[0,1],seconds:1});
    assert.deepEqual([garden[GARDEN+1],garden[STORE+3]],[2,1]);
    await resume(choice,selected);
    for(let t=175;t<=290;t++){
      const [nursery,store]=await Promise.all([original.send({seconds:1}),restored.send({seconds:1})]);
      assert.deepEqual(store,advance(1),'Priority replay diverged at '+t);
      // For this interval both colonies keep the same census, garden
      // credits and surface trips. Only West changes unloading slots.
      assert.deepEqual(store.subarray(0,DIG),nursery.subarray(0,DIG));
      assert.deepEqual(store.subarray(HEADER),nursery.subarray(HEADER));
      assert.deepEqual(store.subarray(PORT+PORT_STRIDE,PORT+2*PORT_STRIDE),
        nursery.subarray(PORT+PORT_STRIDE,PORT+2*PORT_STRIDE));
      assert.equal(nursery[PORT],store[PORT]);
      for(let i=0;i<store[PORT];i++){
        const at=PORT+4+i*TRANSIT;
        assert.deepEqual(store.subarray(at,at+6),nursery.subarray(at,at+6));
      }
      if(t===175){
        assert.deepEqual([nursery[DIG+1],nursery[STORE+1]],[2,0]);
        assert.deepEqual([store[DIG+1],store[STORE+1]],[0,2]);
      }
      for(const [frame,open,firstUse,slot] of [[nursery,280,290,1],[store,265,269,20]]){
        const ids=gardenWork(frame,0).subarray(0,36);
        assert.equal(frame[STORE],t<open?20:36);
        if(t<firstUse)assert(!ids.subarray(20).some(Boolean),'Early shelf use at '+t);
        if(t===firstUse)assert.equal(ids[20],slot===20?58:62);
        if(t>=267&&t<=269){
          const carrier=Array.from({length:frame[PORT]},(_,i)=>{
            const at=PORT+4+i*TRANSIT;
            return frame.subarray(at,at+TRANSIT);
          }).find(row=>row[0]===22);
          assert(carrier,'Missing carrier #22 at '+t);
          assert.deepEqual([...carrier],[22,2,202,264,t<269?2:3,t<269?267:269,slot]);
          assert.equal(ids[slot],t<269?0:58,'Reservation counted as a delivery');
        }
        if(t===269){
          assert.equal(frame[PORT+1],1<<slot);
          assert.equal(frame[DIG+2],slot===20?6:36);
          assert.deepEqual([frame[3],frame[7],frame[REPORTS+2],frame[8],frame[PROCESSED]],[40,3921,1,58,56]);
        }
        if(t===270||t===271){
          const pickup=gardeners(frame,0).find(job=>job[1]===58);
          assert(pickup,'Missing cutting #58 at '+t);
          assert.deepEqual([...pickup],[1,58,slot,0,270]);
          assert.equal(ids[slot],t===270?58:0);
        }
      }
      if(t===267)await resume(await save(restored),store);
    }
  }
  try{
    // Queue several commands before initialization completes. Save before
    // the next tick with one held trail and one expiring at exactly t+60.
    sim.begin_waste_bay(init.seed,init.start);
    const [initial,west,east,queued]=await Promise.all([
      original.send(init),
      original.send({order:[0,2],dig:[0,0],store:[1,1],garden:[1,0],soil:[1,1]}),
      original.send({order:[1,1,60]}),
      save(original),
    ]);
    assert.deepEqual(initial,advance(0));
    assert.deepEqual([...initial.slice(PORT+4,PORT+11)],[51,7,1558,1730,2,1733,0]);
    sim.prefer(0,2,0); sim.dig(0,0); sim.favor_store(1,1); sim.favor_garden(1,0); sim.close_soil(1,1);
    assert.deepEqual(west,advance(0));
    sim.prefer(1,1,60);
    assert.deepEqual(east,advance(0));
    assert.equal(east[11],2);
    assert.equal(east[REPORTS+REPORT],60);
    assert.deepEqual(queued.actions,[
      [1733,'order',0,2,0],[1733,'dig',0,0],[1733,'store',1,1],
      [1733,'garden',1,0],[1733,'soil',1,1],[1733,'order',1,1,60],
    ]);
    // This six-order colony was captured from published 6d9cce05.
    // Its original format, action history and every snapshot word contribute.
    assert.equal(queued.check,1928361302);
    await checkSlot(localSlot,queued);
    await restored.send({...init,seed:42,start:0});
    await resume(queued,east);
    for(let t=1;t<=65;t++){
      const frame=await both({seconds:1});
      assert.equal(frame[11],2);
      assert.equal(frame[REPORTS+REPORT],Math.max(0,60-t));
      if(t===2){
        assert.equal(frame[PORT+4],51);
        assert.equal(frame[PORT+8],3);
        assert(gardenWork(frame,0)[0]>0);
      }
    }
    // New commands after a restore must retain the earlier history as well.
    sim.prefer(1,2,60); sim.dig(0,1);
    await both({order:[1,2,60],dig:[0,1],seconds:8});
    const later=await save(restored);
    assert.deepEqual(later,await save(original));
    await resume(later,advance(0));
    for(let i=0;i<10;i++)await both({seconds:60});

    // Refusing a malformed save must preserve the active session, including
    // its action history. A different seed tests failure after replay.
    const before=await save(restored);
    const changed=queued.words.slice();
    changed[changed.length-1]++;
    const badActions=[
      [[1733,'order',2,1,0]],[[1733,'order',1,8,0]],[[1733,'order',0,2,59]],
      [[1733,'dig',1,2]],[[1733,'unknown',0,1]],[[1734,'dig',0,1]],
      Array(4097).fill([1733,'store',0,1]),
    ];
    for(const record of [
      null,{...queued,extra:1},
      {...queued,check:(queued.check+1)>>>0},
      reseal({...later,actions:later.actions.slice().reverse()}),
      ...[{format:2},{version:version+1},{seed:42},{second:86401},{second:1732},
        {second:1733.5},{words:changed},{words:queued.words.slice(1)},
        ...badActions.map(actions=>({actions}))].map(change=>reseal({...queued,...change})),
    ]){
      const reply=await restored.send({resume:record});
      assert(reply.resumeError && !reply.words);
      assert.deepEqual(await restored.send({seconds:0}),advance(0));
    }
    assert.deepEqual(await save(restored),before);
    await both({seconds:1});

    await comparePriority();

    // Restore a partially excavated fungus annex, then cross the actual
    // opening and the first jobs in the new room in both sessions.
    sim.begin_waste_bay(init.seed,433);
    const digging=await original.send({...init,start:433});
    assert.deepEqual([...digging.slice(GARDEN,GARDEN+2)],[236,2]);
    await resume(await save(original),advance(0));
    assert.equal((await both({seconds:1}))[GARDEN],238);
    assert.equal((await both({seconds:1}))[GARDEN],240);
    for(let i=0;i<7;i++)await both({seconds:60});
    assert.equal(advance(0)[GARDEN],240);

    // An elapsed game can outgrow the two-hour limit on the initial seek.
    sim.begin_waste_bay(42,7200);
    await original.send({...init,seed:42,start:7200});
    await original.send({seconds:60});
    await resume(await save(original),advance(60));
    await both({seconds:1});

    // Play continues after an extra command fills the journal.
    const full=await save(original);
    full.actions=Array(4096).fill([7200,'dig',0,1]);
    await resume(reseal(full),advance(0));
    assert.equal((await save(restored)).actions.length,4096);
    sim.dig(0,0);
    await both({dig:[0,0],seconds:1});
    assert((await restored.send({save:true})).saveError);
    await both({seconds:1});

    // Load a search colony into ordinary play, then load an ordinary
    // colony back into that slot. The recorded mode must win over the URL.
    sim.begin_search(init.seed,0);
    const opening=await original.send({...init,search:true,start:0});
    assert.deepEqual(opening,{words:advance(0),search:[0,0]});
    const departure=await save(original);
    assert.equal(departure.format,2);
    await resume(departure,opening.words);
    // Worker 24's turn at 316 is still private until her return at 343.
    for(const seconds of [60,60,60,60,60,16,26,1]){
      const words=advance(seconds),search=[sim.missed(0),sim.missed(1)];
      assert.deepEqual(search,[words[1]===343?343:0,0]);
      for(const game of [original,restored]){
        assert.deepEqual(await game.send({seconds}),{words,search});
      }
    }
    const searched=await save(original);
    assert.deepEqual(searched.search,[343,0]);
    await checkSlot(localSlot,searched);
    assert.deepEqual(searched,await save(restored));
    const forged=reseal({...searched,search:[0,0]});
    assert.match((await restored.send({resume:forged})).resumeError,/replay/);
    assert.deepEqual(searched,await save(restored));
    await resume(queued,east);
    assert.deepEqual(await restored.send({seconds:0}),east);
    assert.deepEqual(await save(restored),queued);
    await resume(searched,advance(0));
    // Replay the second scout's departure and successful return, with
    // both sessions retaining the missed expedition as a journal entry.
    for(const seconds of [20,59,1]){
      const words=advance(seconds);
      for(const game of [original,restored]){
        assert.deepEqual(await game.send({seconds}),{words,search:[343,0]});
      }
    }

    for(const mode of [{freePlay:false},{wasteBay:false,wilds:true},{race:true},{lush:true},{noDig:true},
      {gallery:true},{tour:true},{view:'passing'},{fork:true}]){
      await restored.send({...init,start:0,...mode});
      assert((await restored.send({save:true})).saveError);
      assert((await restored.send({resume:queued})).resumeError);
    }
    console.log('Save replay matched live Wasm through deposit, timed orders and excavation.');
  }finally{
    await Promise.all([original.close(),restored.close()]);
  }
}
