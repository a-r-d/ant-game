let sim;
onmessage = async ({data})=>{
  try {
    if(data.wasm) {
      sim=(await WebAssembly.instantiate(data.wasm)).instance.exports;
      if((data.fork?sim.begin_fork():sim.begin(data.seed,data.start))!==data.version)throw Error('Incompatible Wasm versions');
    }
    if(data.order)sim.prefer(...data.order);
    const n=sim.advance(data.seconds||0);
    if(!n)throw Error('Simulation snapshot too large');
    const words=new Uint32Array(sim.memory.buffer,sim.buffer(),n).slice();
    postMessage(words,[words.buffer]);
  } catch(error) {postMessage({error:String(error)})}
};
