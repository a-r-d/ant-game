let current;
async function initialize(data) {
  const free=data.freePlay===true&&data.wasteBay===true&&!data.lush&&!data.noDig&&
    !data.race&&!data.fork&&!data.gallery&&!data.view&&!data.tour;
  if(free&&(!saveInt(data.seed,0xffffffff)||!saveInt(data.start,7200)))throw Error('Invalid free play settings.');
  const {module,instance}=await WebAssembly.instantiate(data.wasm);
  const sim=instance.exports;
  const search=free&&data.search===true;
  const rival=!free&&data.wasteBay&&['rival','last'].includes(data.rival);
  const begin=rival ? (seed,start)=>sim.begin_rival(seed,start,+(data.rival==='last'))
    : search ? sim.begin_search
    : data.wasteBay ? (data.lush ? sim.begin_lush_waste_bay : sim.begin_waste_bay)
    : data.canopy ? (data.lush ? sim.begin_lush_canopy : sim.begin_canopy)
    : data.sanitation ? (data.lush ? sim.begin_lush_sanitation : sim.begin_sanitation)
    : data.cultivation ? sim.begin_cultivation
    : data.visits ? sim.begin_visits
    : data.wilds ? (data.lush ? sim.begin_lush : sim.begin_wilds)
    : data.interior ? sim.begin_interior
    : data.range ? sim.begin_range
    : data.frontier ? sim.begin_frontier : sim.begin;
  const closed=data.wasteBay && data.noDig;
  if((data.fork?sim.begin_fork():begin(data.seed,closed?0:data.start))!==data.version)throw Error('Incompatible Wasm versions');
  if(closed){
    // The control disables all excavation before replay, including the
    // first nursery expansion. advance() accepts at most a minute at once.
    sim.dig(0,0);sim.dig(1,0);
    for(let left=Math.min(data.start,7200);left>0;left-=60)sim.advance(Math.min(left,60));
  }
  if(data.race)sim.start_race();
  const history=free?{seed:data.seed,start:data.start,actions:[]}:null;
  return {module,sim,version:data.version,history,second:data.start,search,rival};
}

function snapshot(sim,seconds=0){
  const n=sim.advance(seconds);
  if(!n)throw Error('Simulation snapshot too large');
  return new Uint32Array(sim.memory.buffer,sim.buffer(),n).slice();
}

// The search journal is separate from the fixed renderer packet. Ordinary
// sessions keep their existing wire format, including after a cross-mode load.
function misses(sim){
  return [sim.missed(0),sim.missed(1)];
}

// Only these five controls can be replayed. A message can change several
// settings at the same instant, always before its clock advance.
function apply(sim,[,kind,side,value,duration]){
  switch(kind){
    case 'order': sim.prefer(side,value,duration);break;
    case 'dig': sim.dig(side,value);break;
    case 'store': sim.favor_store(side,value);break;
    case 'garden': sim.favor_garden(side,value);break;
    case 'soil': sim.close_soil(side,value);break;
    default: throw Error('Unknown order.');
  }
}

function update(data){
  const {sim,second,history}=current;
  const seconds=data.seconds===undefined?0:data.seconds;
  if(!saveInt(seconds,60))throw Error('Invalid clock advance.');
  const batch=[];
  for(const kind of ['order','dig','store','garden','soil']){
    if(!Object.hasOwn(data,kind))continue;
    const args=data[kind];
    if(!Array.isArray(args)||args.length<2||args.length>3)throw Error('Invalid order.');
    const row=[second,kind,...args];
    if(kind==='order'&&args.length===2)row.push(0);
    if(!saveAction(row))throw Error('Invalid order.');
    batch.push(row);
  }
  for(const row of batch){
    apply(sim,row);
    if(history){
      if(history.actions.length<SAVE_ACTIONS)history.actions.push(row);
      else history.full=true;
    }
  }
  const words=snapshot(sim,seconds);
  current.second=words[1];
  postMessage(current.rival?{words,bare:[sim.bare_piper(0),sim.bare_piper(1)]}
    :current.search?{words,search:misses(sim)}:words,[words.buffer]);
}

function save(){
  const {history,version,second,sim}=current;
  if(second>SAVE_DAY)throw Error('Saving is limited to the first 24 simulated hours.');
  if(history.full)throw Error('This colony has reached the limit of 4,096 saved orders.');
  const {seed,start,actions}=history;
  const record={format:current.search?2:1,version,seed,start,second,actions:actions.map(row=>row.slice()),words:Array.from(snapshot(sim))};
  if(current.search)record.search=misses(sim);
  record.check=saveCheck(record);
  postMessage({saved:record});
}

function resume(record){
  const {module,version}=current;
  validateSave(record,version);
  const {seed,start,second,actions}=record;
  const sim=new WebAssembly.Instance(module).exports;
  const search=record.format===2;
  const begin=search?sim.begin_search:sim.begin_waste_bay;
  if(begin(seed,0)!==version)throw Error('Incompatible Wasm versions');
  // Clock-only messages have no effect other than elapsed time. Rebuild
  // from zero in bounded advances, splitting exactly at each input.
  let now=0;
  function advanceTo(target){
    while(now<target){
      const step=Math.min(60,target-now);
      if(!sim.advance(step))throw Error('Simulation snapshot too large');
      now+=step;
    }
  }
  for(const action of actions){
    advanceTo(action[0]);
    apply(sim,action);
  }
  advanceTo(second);
  const words=snapshot(sim);
  const reply={resumed:true,words,seed,start,second};
  if(search)reply.search=misses(sim);
  if(words.length!==record.words.length||!words.every((v,i)=>v===record.words[i])||
     (search&&!reply.search.every((v,i)=>v===record.search[i]))){
    throw Error('The replay did not match the saved colony.');
  }
  const history={seed,start,actions:actions.map(row=>row.slice())};
  current={module,sim,version,history,second,search};
  postMessage(reply,[words.buffer]);
}

// A save, replacement or control arriving during initialization must see
// the previous message's completed state, including after a failed load.
let queue=Promise.resolve();
onmessage=({data})=>queue=queue.then(async()=>{
  const loading=data&&Object.hasOwn(data,'resume');
  const saving=data&&Object.hasOwn(data,'save');
  try{
    if(loading||saving){
      if(Object.keys(data).length!==1||(saving&&data.save!==true))throw Error('Invalid save request.');
      if(!current?.history)throw Error('Saves are available only in free play.');
      if(loading)resume(data.resume);
      else save();
      return;
    }
    if(data.wasm)current=await initialize(data);
    update(data);
  }catch(error){
    const message=error.message||String(error);
    postMessage(loading?{resumeError:message}:saving?{saveError:message}:{error:message});
  }
});
