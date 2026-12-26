let ready;
async function initialize(data) {
  const sim=(await WebAssembly.instantiate(data.wasm)).instance.exports;
  const begin=data.wasteBay ? (data.lush ? sim.begin_lush_waste_bay : sim.begin_waste_bay)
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
  return sim;
}
onmessage = async ({data})=>{
  try {
    // Preserve orders issued while the Wasm module is still loading.
    if(data.wasm) ready=initialize(data);
    const sim=await ready;
    if(data.order) {
      const [side,patch,seconds=0]=data.order;
      sim.prefer(side,patch,seconds);
    }
    if(data.dig)sim.dig(...data.dig);
    if(data.store)sim.favor_store(...data.store);
    if(data.garden)sim.favor_garden(...data.garden);
    if(data.soil)sim.close_soil(...data.soil);
    const n=sim.advance(data.seconds||0);
    if(!n)throw Error('Simulation snapshot too large');
    const words=new Uint32Array(sim.memory.buffer,sim.buffer(),n).slice();
    postMessage(words,[words.buffer]);
  } catch(error) {postMessage({error:String(error)})}
};
