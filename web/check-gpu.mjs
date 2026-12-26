// Optional WebGPU smoke test. Build the local bundle first with python3 web/build.py.
// From the project root, with Deno 2.9+ and ffmpeg on PATH:
// deno run --unstable-webgpu --allow-read=web/dist --allow-run=ffmpeg web/check-gpu.mjs
// Add --allow-write=frame.png before the script and frame.png after it to save a still.
// A second positional argument selects the starting game second, default 1066.
// To save the URL views and tour stills, pass --allow-write=shots and use the arguments
// shots/run views. This creates run-{carrier,harvest,rider,rider-portrait,rider-dismount,guava-full,guava-half,guava-bare,descent,deposited,upper,upper-portrait,entrance,entrance-portrait,passing,passing-portrait,stride,stride-portrait,butterfly,butterfly-portrait,butterfly-flight,butterfly-flight-portrait,beetle,beetle-portrait,grove,grove-portrait,grove-east,grove-east-portrait,buttress,buttress-portrait,buttress-east,buttress-east-portrait,piper,piper-portrait,inga,inga-portrait,cacao,cacao-portrait,cacao-east,cacao-east-portrait,cacao-bare,cacao-bare-portrait,cacao-approach,cacao-approach-portrait,cacao-lift,cacao-lift-portrait,wing-dig,wing-dig-portrait,wing,wing-portrait,nurse,nurse-portrait,nurse-wing,nurse-wing-portrait,cutting,cutting-portrait,cutting-pickup,cutting-pickup-portrait,cutting-press,cutting-press-portrait,cutting-fed,cutting-fed-portrait,scrap-pickup,scrap-pickup-portrait,scrap,scrap-portrait,scrap-drop,scrap-drop-portrait,pile,pile-portrait,compost,compost-portrait,bay,bay-portrait,bay-drop,bay-drop-portrait,bay-full,bay-full-portrait,heliconia,heliconia-portrait,root,root-portrait,nursery,dig,dig-portrait,expanded,store,store-portrait,stocked,annex-empty,annex-dig,annex-dig-portrait,annex-starter,annex,annex-portrait,young,nest,garden,garden-portrait,queen,waste,waste-portrait,fern,tour-carrier,tour-ramp,tour-drop,tour-garden,tour-bite,tour-press}.png.

import { adapters, vault, mycelium, sprites, GARDEN, RANGE, STOCK, PORT, STORE, INTERIOR, REPORTS, WING, SITES, SITE_STRIDE,
  HEADER, VISITS, wing, piper, reach, tuft, storeLeaf, beds, stage, egg, larva, pupa, lining,
  nurse, matchesNurse, bedInstance, CULTIVATION, gardenScene,
  SANITATION, sanitation, wasteScene, hollow, midden, husk, CANOPY_ROUTE,
  workerTone, cacao, duff, understory, buttress, rainforest, groundcover, butterfly, perch, beetle, blossom, midge, STOCK_STRIDE, WASTE_BAY, bay, recess } from './check-bundle.mjs';
async function convert(bytes, input, output) {
  const process = new Deno.Command('ffmpeg', {
    args:['-loglevel','error',...input,'-i','pipe:0','-frames:v','1',...output,'pipe:1'],
    stdin:'piped', stdout:'piped', stderr:'inherit',
  }).spawn();
  const result = process.output();
  const writer = process.stdin.getWriter();
  await writer.write(bytes);
  await writer.close();
  const {success, stdout} = await result;
  if (!success) throw Error('ffmpeg failed to convert a frame');
  return stdout;
}

// The offscreen runtime lacks browser ImageBitmap upload. Decode unpremultiplied
// RGBA and upload the identical texel layout using the native queue.
async function decodePng(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const header = new DataView(bytes.buffer);
  const width = header.getUint32(16), height = header.getUint32(20);
  const rgba = await convert(bytes, ['-f','image2pipe'], ['-pix_fmt','rgba','-f','rawvideo']);
  if (rgba.length !== 4*width*height) throw Error('Unexpected image size');
  return {width, height, rgba};
}
GPUQueue.prototype.copyExternalImageToTexture = function({source}, dst, size) {
  this.writeTexture(dst, source.rgba, {bytesPerRow:source.width*4}, size);
};

// Use the actual worker, client, art, shaders and draw path in the generated
// HTML. Stop before DOM startup and supply only the two browser adapters.
const bundle = Deno.readTextFileSync(new URL('dist/index.html', import.meta.url));
const {webgpu,loadMeshes,loadRig,asset,source} = adapters(bundle,decodePng);
const wasm = async name => (await WebAssembly.instantiate(asset('ant_'+name+'.wasm'))).instance.exports;
const sim = await wasm('worker'), client = await wasm('client');
const poses = loadRig(client);

let output, device, format;
const canvas = {
  width:640, height:400,
  getContext() {
    return {
      configure(options) {
        ({device,format} = options);
        console.log(device.adapterInfo?.description, format);
      },
      getCurrentTexture() {
        output?.destroy();
        output = device.createTexture({
          size:[canvas.width,canvas.height], format,
          usage:GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC,
        });
        return output;
      },
    };
  },
};
const meshes = await loadMeshes();
const draw = await webgpu(canvas, meshes, poses, source);
const saveViews = Deno.args[1] === 'views';
const start = saveViews ? 1066 : Number(Deno.args[1] ?? 1066);
if (!Number.isInteger(start) || start < 0 || start > 3600) throw Error('Expected a second from 0 to 3600');
if (sim.begin(2027,start) !== client.version()) throw Error('Wasm versions do not match');
sample(0);

function sample(seconds, scene=client) {
  const n=sim.advance(seconds);
  new Uint32Array(scene.memory.buffer,scene.input(),n).set(
    new Uint32Array(sim.memory.buffer,sim.buffer(),n));
  if(!scene.accept(n))throw Error('Malformed simulation snapshot');
}

// Use a fresh client per link. The follow command can otherwise choose an ant
// from the previous shot before the new snapshot has built its first poses.
const views = {
  carrier: {start:1066, action:6, worker:30, distance:4.9072},
  harvest: {start:1066, action:12, worker:54, distance:3.7},
  rider: {start:1068, action:15, worker:32},
  'guava-full': {start:47, action:11, arg:1, range:true, attached:40},
  'guava-half': {start:96, action:11, arg:1, range:true, attached:20},
  'guava-bare': {start:150, action:11, arg:1, range:true, attached:0},
  descent: {start:67, action:9, arg:2, interior:true, advance:6},
  deposited: {start:67, action:9, arg:2, interior:true, advance:9},
  upper: {start:299, action:13, arg:1, interior:true},
  entrance: {start:3439, side:1, action:11, arg:0, fraction:.25, wilds:true},
  passing: {start:1162, action:11, arg:11, wilds:true},
  stride: {start:2945, action:11, arg:14, wilds:true},
  flower: {start:1659, action:11, arg:17, visitor:midge},
  butterfly: {start:1659, action:11, arg:15, visitor:butterfly},
  'butterfly-flight': {start:1666, fraction:.23, action:11, arg:15, visitor:butterfly},
  beetle: {start:2945, action:11, arg:16, visitor:beetle},
  grove: {start:1659, action:11, arg:12, wilds:true, landscape:true},
  'grove-east': {start:1659, action:11, arg:12, wilds:true, landscape:true, seed:2, side:1},
  buttress: {start:1659, action:11, arg:13, wilds:true, landscape:true},
  'buttress-east': {start:1659, action:11, arg:13, wilds:true, landscape:true, seed:2, side:1},
  piper: {start:444, action:11, arg:8, wilds:true},
  inga: {start:910, action:11, arg:9, wilds:true},
  cacao: {start:1644, fraction:.35, action:11, arg:10, wilds:true, canopy:true, id:51},
  'cacao-east': {start:1566, fraction:.35, seed:2, side:1, action:11, arg:10, wilds:true, canopy:true, id:49},
  'cacao-bare': {start:1896, action:11, arg:10, wilds:true, canopy:true, bare:true},
  'cacao-approach': {start:1638, fraction:.3, action:9, arg:51, wilds:true, canopy:true},
  'cacao-lift': {start:1644, fraction:.35, action:9, arg:51, wilds:true, canopy:true},
  'wing-dig': {start:1850, action:13, arg:3, wilds:true},
  wing: {start:2100, action:13, arg:3, wilds:true},
  nurse: {start:45, action:16, arg:0, wilds:true, visits:true, id:2},
  'nurse-wing': {start:2191, action:16, arg:10, wilds:true, visits:true, id:30},
  cutting: {start:79, action:17, arg:1, wilds:true, cultivation:true, id:19},
  'cutting-pickup': {start:476, fraction:.6, action:17, arg:104, wilds:true, cultivation:true, id:6},
  'cutting-press': {start:482, fraction:.35, action:17, arg:104, wilds:true, cultivation:true, id:6, annex:true},
  'cutting-fed': {start:483, action:17, arg:104, wilds:true, cultivation:true, id:6, annex:true, fed:true},
  'scrap-pickup': {start:154, fraction:.6, action:18, arg:1, wilds:true, sanitation:true, id:25},
  scrap: {start:159, action:18, arg:1, wilds:true, sanitation:true, id:25, room:true},
  'scrap-drop': {start:162, action:18, arg:1, wilds:true, sanitation:true, id:25, room:true},
  pile: {start:2285, action:13, arg:5, wilds:true, sanitation:true, room:true, ids:[29,30,31]},
  compost: {start:2286, action:13, arg:5, wilds:true, sanitation:true, room:true, ids:[30,31]},
  bay: {start:2337, fraction:.5, action:13, arg:5, wilds:true, bay:true, work:227, depth:8, ids:[10,38]},
  'bay-drop': {start:2353, action:18, arg:53, wilds:true, bay:true, work:240, depth:9, ids:[16]},
  'bay-full': {start:2782, action:13, arg:5, wilds:true, bay:true, work:240, depth:12, ids:[]},
  heliconia: {start:710, action:11, arg:6, frontier:true},
  root: {start:3385, action:11, arg:7, frontier:true},
  nursery: {start:90, action:13, arg:3, frontier:true},
  dig: {start:103, action:13, arg:3, frontier:true},
  expanded: {start:444, action:13, arg:3, frontier:true},
  store: {start:440, action:13, arg:1, frontier:true},
  stocked: {start:2869, action:13, arg:1, frontier:true},
  'annex-empty': {start:3478, action:13, arg:6, frontier:true, work:0},
  'annex-dig': {start:3554, action:13, arg:6, frontier:true, work:151},
  'annex-starter': {start:3600, action:13, arg:6, frontier:true, work:240},
  annex: {start:3907, action:13, arg:6, frontier:true, work:240},
  young: {start:90, action:13},
  nest: {start:1100, action:13},
  garden: {start:1100, action:13, arg:2},
  queen: {start:1100, action:13, arg:4},
  waste: {start:1100, action:13, arg:5},
  fern: {start:1066, action:11, arg:5},
};
function prepareView(scene, view, aspect) {
  const shot = views[view];
  loadRig(scene);
  (view==='passing'||view==='stride'||shot.visitor||shot.landscape||(shot.canopy&&shot.action===9)?sim.begin_waste_bay:shot.bay?sim.begin_lush_waste_bay:shot.canopy?sim.begin_canopy:
    shot.sanitation?sim.begin_sanitation:shot.cultivation?sim.begin_cultivation:
    shot.visits?sim.begin_visits:shot.wilds?sim.begin_wilds:shot.interior?sim.begin_interior:
    shot.range?sim.begin_range:shot.frontier?sim.begin_frontier:sim.begin)(shot.seed??2027,shot.start);
  sample(0,scene);
  if(shot.side)scene.control(7,shot.side,0);
  scene.control(shot.action,shot.arg ?? 0,0);
  let ptr = scene.render(shot.fraction??0,0,aspect);
  if(shot.advance){
    for(let i=0;i<shot.advance;i++){
      scene.render(.999,.5,aspect);
      sample(1,scene);
      ptr=scene.render(0,.5,aspect);
    }
  } else if (view === 'carrier') {
    // Pause simulation after selection. Only the follow camera eases in.
    for (let i=0; i<5; i++) ptr = scene.render(0,0.74,aspect);
  } else if (view === 'harvest') {
    // Match the browser's clock steps and its .999 pose while the next
    // whole-second snapshot is pending. Stop 254 ms into the lift at Vine.
    scene.render(0.71,0.71,aspect);
    for (const fraction of [0.42,0.13]) {
      scene.render(0.999,0.71,aspect);
      sample(1,scene);
      scene.render(fraction,0,aspect);
    }
    ptr = scene.render(0.254,0.124,aspect);
  }
  const memory = scene.memory.buffer;
  const status = new Uint32Array(memory,scene.status(),8);
  const counts = new Uint32Array(memory,scene.counts(),meshes.length);
  const camera = new Float32Array(memory,scene.camera(),16);
  if (!camera.every(Number.isFinite) || (!counts[3] && !shot.visitor && !shot.landscape && !shot.bare && !shot.ids && view!=='annex-empty' && view!=='guava-bare')) throw Error('Invalid camera or missing detailed workers');
  if(!shot.wilds && (counts[larva] || counts[pupa] || counts[lining]))throw Error('Live brood in a legacy view');
  if(view==='entrance'){
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    const approach=Array.from({length:counts[3]},(_,i)=>new Float32Array(memory,ptr+64*(first+i),16))
      .filter(m=>m[14]<-11.5);
    if(status[0] || camera[7]<=0 || counts[11] || approach.length!==8)
      throw Error('Expected the full entrance rush');
    for(const m of approach){
      const dot=i=>[0,1,2].reduce((n,k)=>n+(m[k+12]-camera[k])*camera[k+i],0);
      if(dot(12)<=0 || Math.abs(2.65*dot(4)/dot(12)/aspect)>.9 || Math.abs(2.65*dot(8)/dot(12))>.9)
        throw Error('A worker at the entrance fell outside the frame');
    }
    const loaded=approach.filter(m=>m[15]>=24).sort((a,b)=>a[14]-b[14]);
    if(loaded.length!==6 || [0,2,4].some(i=>Math.abs(loaded[i][12]-loaded[i+1][12])<.4))
      throw Error('Expected three pairs of returning carriers walking side by side');
  } else if(view==='passing'){
    if(status[0] || status[1]!==16 || status[2]!==37 || camera[7]<0 || counts[0]!==1)
      throw Error('Missing the approaching pair on the creek crossing');
  } else if(view==='stride'){
    if(status[0] || status[1]!==70 || status[2]!==77 || counts[3]<4 || counts[buttress] || counts[rainforest])
      throw Error('Expected both directions on the twig and no distant trees');
  } else if(shot.visitor===midge){
    if(status[0] || counts[blossom]!==1 || counts[midge]!==1 || counts[cacao]!==1)
      throw Error('Missing flower or midge');
  } else if(shot.visitor){
    if(status[0] || counts[shot.visitor]!==1 || counts[perch]!==Number(shot.visitor===butterfly) ||
       counts[shot.visitor===butterfly?beetle:butterfly])
      throw Error('Missing visitor or unnecessary distant fauna at '+view);
  } else if(shot.landscape){
    if(status[0] || ![cacao,understory,buttress,rainforest].every(i=>counts[i]===1) || !counts[duff] || !counts[groundcover])
      throw Error('Missing a forest layer at '+view);
  } else if(shot.wilds && shot.action===11){
    const index=shot.arg-8;
    const at=SITES+index*SITE_STRIDE;
    const state=new Uint32Array(memory,scene.input()+4*at,SITE_STRIDE);
    if(!state[0] || !counts[reach] || !counts[tuft] || counts[shot.canopy?cacao:piper+index]!==1 ||
       counts[9]!== (shot.canopy?3:5+index) || Math.abs(camera[2]+camera[14]*camera[15]-state[2])>=6)
      throw Error('Missing generated landscape for '+view);
    if(shot.canopy){
      const input=new Uint32Array(memory,scene.input(),HEADER);
      const [,held,capacity]=input.subarray(STOCK+6*STOCK_STRIDE);
      if(!input[CANOPY_ROUTE] || held!==(shot.bare?0:capacity-1))
        throw Error('Wrong Cacao harvest state');
    }
  } else if(shot.canopy){
    if(status[0]!==shot.arg || status[1]!==7 || status[2]!==Number(view==='cacao-lift') ||
       status[3] || !counts[duff] || !counts[understory] || !counts[cacao])
      throw Error('Lost the first Cacao cutter on approach');
  } else if(shot.bay){
    const frame=new Uint32Array(memory,scene.input(),HEADER);
    const [work,crew,capacity,,,,reserved]=bay(frame,0);
    if(!frame[WASTE_BAY] || status[0] || status[6]!==2 || status[7] || camera[7]>=0 ||
       counts[hollow]!==1 || counts[recess]!==1 || counts[midden]!==1+Number(shot.depth>8) ||
       counts[husk]!==shot.depth || work!==shot.work || capacity!==(work===240?12:8) ||
       counts[3]!==shot.ids.length || counts[4] || crew!==(work===240?0:2))
      throw Error('Wrong excavation state at '+view);
    if(shot.action===18 && (status[3]!==shot.arg || reserved!==9 || sanitation(frame,0)[19]!==shot.arg))
      throw Error('First new place missed its deposit');
  } else if(shot.sanitation){
    const state=new Uint32Array(memory,scene.input(),HEADER);
    const [,,composted]=sanitation(state,0);
    if(!state[SANITATION] || status[0] || status[3]!==(shot.ids?0:shot.arg) || status[6]!==2 ||
       status[7] || camera[7]>=0 || !!counts[hollow]!==!!shot.room ||
       !!counts[midden]!==!!(shot.ids || view==='scrap-drop'))
      throw Error('Wrong worker, pile or chamber at '+view);
    if(shot.ids && (counts[3]+counts[4] || composted!==shot.ids[0]-1))
      throw Error('Expected an unstaffed refuse pile at '+view);
  } else if(shot.cultivation){
    const state=new Uint32Array(memory,scene.input(),HEADER);
    if(!state[CULTIVATION] || status[0] || status[3]!==shot.arg || status[6]!==2 || status[7] ||
        camera[7]>=0 || !!counts[vault]!==!!shot.annex)
      throw Error('Lost the gardener or changed rooms at '+view);
    if(shot.annex && state[GARDEN+4]!==Number(!!shot.fed))
      throw Error('The annex credited a leaf at the wrong time');
  } else if(shot.visits){
    const state=new Uint32Array(memory,scene.input(),HEADER);
    const [id,phase]=nurse(state,0,shot.arg);
    if(!state[VISITS] || status[0] || status[6]!==2 || camera[7]>=0 || id!==shot.id || phase!==2 ||
       stage(beds(state,0)[shot.arg])!==larva)
      throw Error('Expected an assigned nurse tending a larva');
  } else if(shot.wilds){
    const state=new Uint32Array(memory,scene.input(),HEADER);
    const [work,crew,mask]=state.subarray(WING,WING+3);
    if(status[6]!==2 || camera[7]>=0 || !counts[11] || !counts[wing] || counts[lining]!==10 ||
       (view==='wing-dig'?(!crew || work>=270 || mask):(work!==270 || !mask)) || counts[14])
      throw Error('Excavation does not match the new chamber');
    for(const mesh of [egg,larva,pupa]){
      const expected=beds(state,0).filter(word=>word && stage(word)===mesh).length;
      if(!expected || counts[mesh]!==expected)throw Error('Missing brood stage '+mesh+' at '+view);
    }
  } else if(shot.interior){
    const state=new Uint32Array(memory,scene.input(),PORT+4);
    if(!state[INTERIOR]||status[6]!==2||camera[7]>=0||counts[13]||counts[storeLeaf]!==state[REPORTS+2])
      throw Error('Store contents differ from the physical queue');
    if(view==='upper'){
      if(state[STORE]!==36 || state[PORT+1]!==1<<20 || status[0])throw Error('Missing first upper bay deposit');
    }else if(status[0]!==2 || status[2]!==Number(view==='descent') || state[8]!==Number(view==='deposited'))
      throw Error('Delivery credited at wrong phase or wrong worker followed');
  } else if (shot.range) {
    const input=new Uint32Array(memory,scene.input(),STOCK+3);
    if(!input[RANGE] || input[STOCK+1]!==shot.attached || input[STOCK+2]!==40 || counts[9]<3)
      throw Error('Unexpected finite Guava stock');
    const first=counts.slice(0,9).reduce((a,b)=>a+b,0);
    const blade=new Float32Array(memory,ptr+64*first,16);
    for(const i of [3,7,11,15]){
      const expected=shot.attached?-(1+shot.attached/4)*256:-1;
      if(blade[i]!==expected)throw Error('Wrong number of attached layers in '+view);
    }
  } else if (view === 'root') {
    if (status[0] || camera[7]<0 || counts[25]!==1 || Math.abs(camera[14]*camera[15]+camera[2]-43.5)>.1)
      throw Error('Expected the two approaches to Heliconia');
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    const traffic=Array.from({length:counts[3]+counts[4]},(_,i)=>
      new Float32Array(memory,ptr+64*(first+i),16)).filter(m=>Math.abs(m[14]-43.5)<4);
    if(!traffic.some(m=>m[12]<10.5) || !traffic.some(m=>m[12]>13 && m[13]>.55))
      throw Error('Missing traffic on the soil trail or raised root');
  } else if (view === 'heliconia') {
    if (status[0] || camera[7]<0 || counts[9]!==4 || counts[25]!==1 || camera[14]*camera[15]+camera[2]<50)
      throw Error('Expected the far bank and its cutting blade');
  } else if (view.startsWith('annex')) {
    const [work,crew,,,served]=new Uint32Array(memory,scene.input()+GARDEN*4,6);
    if (status[6]!==2 || camera[7]>=0 || counts[0] || counts[11] || counts[12] ||
        counts[vault]!==1 || counts[mycelium]!==Number(shot.work===240) || work!==shot.work)
      throw Error('Missing or premature second fungus bed');
    const wall=ptr+64*counts.slice(0,vault).reduce((a,b)=>a+b,0);
    if (Math.abs(new Float32Array(memory,wall,16)[15]-(1-work/240))>1e-6)
      throw Error('Garden face out of sync with excavation');
    if (counts[sprites]!==counts[3]+counts[4] || (view==='annex-dig' && (crew!==2 || counts[3]<crew)))
      throw Error('Missing crew in the garden annex');
    if ((view==='annex-starter' && served!==1) || (view==='annex' && served<50))
      throw Error('Wrong age of the second fungus garden');
  } else if (view==='store' || view==='stocked') {
    const building=view==='store';
    if (status[6]!==2 || camera[7]>=0 || !counts[11] || counts[27]!==1 || counts[28]!==(building?0:3))
      throw Error('Expected the leaf store and its unprocessed cuttings');
    const chamber=ptr+64*counts.slice(0,11).reduce((a,b)=>a+b,0);
    const work=new Float32Array(memory,chamber,16)[15];
    if(Math.abs(work-(building?115/180:1))>1e-6)
      throw Error('Storage chamber out of sync with excavation');
  } else if (['nursery','dig','expanded'].includes(view)) {
    if (status[6]!==2 || !counts[11] || !counts[14] || counts[25])
      throw Error('Expected a young nursery in the expanded world');
    const chamber=ptr+64*counts.slice(0,11).reduce((a,b)=>a+b,0);
    const remaining = new Float32Array(memory,chamber,16)[11];
    const expected = {nursery:60,dig:76,expanded:360}[view];
    if (Math.abs(remaining-(1-expected/360))>1e-6)
      throw Error('Nursery wall out of sync with excavation');
    if (view==='expanded' && counts[26])throw Error('Unexpected soil after excavation');
  } else if (view === 'rider') {
    if (status[6]!==8 || status[0]!==shot.worker || !status[2] || !counts[24] || !counts[7])
      throw Error('Expected a hitchhiker on the Vine carrier');
  } else if (view === 'nest'||view === 'young') {
    if (status[6]!==2 || camera[7]>=0 || counts[0] || !counts.slice(11,15).every(n=>n===1))
      throw Error('Expected the chamber, cuttings, garden and nursery');
  } else if (view === 'garden') {
    if (status[6]!==2 || camera[7]>=0 || counts[0] || !counts[12] || !counts[21] ||
        counts.slice(15,21).some(Boolean)) throw Error('Expected the garden and fresh cutting');
  } else if (view === 'queen') {
    if (status[6]!==2 || camera[7]>=0 || counts[0] || counts[11] || counts[15]!==1 || counts[16]!==1 || !counts[17])
      throw Error('Expected the queen, the adjoining chamber and eggs');
  } else if (view === 'waste') {
    if (status[6]!==2 || camera[7]>=0 || counts[0] || counts.slice(5,18).some(Boolean) ||
        counts[18]!==1 || counts[19]!==1 || !counts[20])
      throw Error('Expected the waste chamber, heap and carried material');
  } else if (view === 'fern') {
    if (status[0] || camera[7]<=0 || Math.abs(camera[15]-4.82)>0.001 || counts[1]!==1)
      throw Error('Expected the fern beside the crossing');
  } else if (status[0]!==shot.worker || status[1]!==3 || !status[2] || status[3] ||
             camera[7]<=0 || Math.abs(camera[15]-shot.distance)>0.001) {
    throw Error('Wrong worker or camera for '+view);
  }
  const url=view==='entrance'?'?view=entrance&side=east&start=3439':
    view==='passing'?'?view=passing&start='+shot.start:
    (shot.visitor||shot.landscape)?'?view='+view.split('-')[0]+'&start='+shot.start+(shot.side?'&seed=2&side=east':''):
    shot.bay?(shot.action===18?'?bay=busy&view=scrap&scrap='+shot.arg:'?view=bay')+'&start='+shot.start:
    shot.canopy&&shot.action===9?'?view=delivery&bay&ant='+shot.arg+'&start='+shot.start:
    shot.canopy?'?view=cacao&start='+shot.start+(shot.side?'&seed=2&side=east':''):
    shot.sanitation?(shot.ids?'?sanitation&view=waste':'?view=scrap&scrap='+shot.arg)+'&start='+shot.start:
    shot.cultivation?'?view=cutting&cutting='+shot.arg+'&start='+shot.start:
    shot.visits?'?view=nurse&bed='+(shot.arg+1)+'&start='+shot.start:
    shot.wilds?'?view='+(shot.action===13?'wing':view)+'&start='+shot.start:
    shot.interior?(view==='upper'?'?range&view=store&start=299':'?view=delivery'):
    shot.range?'?range=surface&view=1&start='+shot.start:
    view.startsWith('annex')?'?view=annex&start='+shot.start:view==='young'?'?view=nest&start=90':'?view='+view;
  console.log(url, 'second', camera[11], 'worker', status[0], 'distance', camera[15]);
  return ptr;
}

async function render(width, height, {cut=false, benchmark=null, view=null}={}) {
  const scene = view ? await wasm('client') : client;
  let ptr;
  if (view) ptr = prepareView(scene,view,width/height);
  else if (benchmark!==null) ptr = scene.benchmark(benchmark);
  else ptr = scene.render(cut ? 0.21 : 0.44, 0.016, width/height);
  const bytes=await capture(scene,ptr,width,height,cut || view==='harvest',benchmark);
  // A distant bank once hid a whole clearing, even though every mesh
  // was submitted. Re-render without the subject and compare the pixels.
  async function requireVisible(mesh,first,count,minimum,rows=height){
    const mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshes.length);
    const targets=[].concat(mesh).map(id=>{
      const at=counts.slice(0,id).reduce((a,b)=>a+b,first);
      const batch=new Float32Array(mem,ptr+64*at,16*(count??counts[id]));
      return {batch,saved:batch.slice()};
    });
    let bare;
    try {
      for(const {batch} of targets)for(let i=13;i<batch.length;i+=16)batch[i]=-1000;
      bare=await capture(scene,ptr,width,height);
    } finally {
      for(const {batch,saved} of targets)batch.set(saved);
    }
    let visible=0;
    for(let i=0;i<4*width*rows;i+=4)
      if(Math.abs(bytes[i]-bare[i])+Math.abs(bytes[i+1]-bare[i+1])+Math.abs(bytes[i+2]-bare[i+2])>8)visible++;
    if(visible<width*rows*minimum)throw Error('Mesh '+mesh+' obscured at '+view+' ('+visible+' pixels)');
  }
  if(width===1280 && (view==='piper'||view==='inga'))await requireVisible(9,view==='piper'?4:5,1,.02);
  if(views[view]?.visitor){
    const mesh=views[view].visitor;
    await requireVisible(mesh,0,1,mesh===midge?.0007:view==='butterfly-flight'?.003:.008);
    if(mesh===midge)await requireVisible(blossom,0,1,.035);
    if(view==='butterfly')await requireVisible(perch,0,1,.012);
  }
  if(views[view]?.landscape){
    if(views[view].arg===12){
      await requireVisible(cacao,0,1,.012);
      await requireVisible(rainforest,0,1,.035);
      await requireVisible(groundcover,0,null,.008);
      if(width===1280)await requireVisible(butterfly,0,1,.0007);
      await requireVisible(buttress,0,1,.012);
    }else await requireVisible(buttress,0,1,.22);
  }
  if(view==='stride'){
    const mem=scene.memory.buffer,counts=new Uint32Array(mem,scene.counts(),meshes.length);
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    const workers=Array.from({length:counts[3]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
    for(const id of [70,77]){
      const i=workers.findIndex(m=>m[3]===workerTone(id));
      if(i<0 || (workers[i][15]>=24)!==(id===77))throw Error('Wrong stride subject #'+id);
      await requireVisible(3,i,1,.004);
    }
  }
  if(views[view]?.canopy){
    // A side branch can hide behind a neighboring crown. Isolate all
    // three subjects in the actual framebuffer on each approach.
    const shot=views[view];
    if(shot.action===11){
      await requireVisible(cacao,0,1,shot.bare ? .015 : .04);
      // The far edge must be screened by the combined fronds and forest.
      // Separately test the inset trunk layer and low litter at the soil.
      await requireVisible([2,understory,buttress,rainforest],0,null,.80,Math.floor(height/8));
      await requireVisible([understory,buttress],0,1,.10);
      await requireVisible(duff,0,null,.008);
    }
    if(!shot.bare){
      const mem=scene.memory.buffer,counts=new Uint32Array(mem,scene.counts(),meshes.length);
      const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
      const workers=Array.from({length:counts[3]+counts[4]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
      const index=workers.findIndex(m=>m[3]===workerTone(shot.id??shot.arg));
      if(index<0)throw Error('Missing first Cacao worker at '+view);
      if(view!=='cacao-approach')await requireVisible(9,counts[9]-1,1,.025);
      const area=shot.action===9 ? (width===1280 ? .007 : .022) : .001;
      if(index<counts[3])await requireVisible(3,index,1,area);
      else await requireVisible(4,index-counts[3],1,area);
      if(view==='cacao-lift'){
        // The first West carrier set out at 1558. During the lift her
        // insert has a negative phase and uses the blade's own texture.
        const section=5+Math.floor(1558*42/60)%4;
        const start=counts.slice(0,section).reduce((a,b)=>a+b,0);
        const loads=Array.from({length:counts[section]},(_,i)=>new Float32Array(mem,ptr+64*(start+i),16));
        const cutting=loads.findIndex(m=>m[15]<0);
        if(cutting<0)throw Error('Missing Cacao cutting in the jaws');
        await requireVisible(section,cutting,1,width===1280 ? .014 : .03);
      }
    }
  }
  if(view==='passing'){
    // Isolate the two bodies and their different sections separately.
    // Seeing one fragment across both workers should not pass this shot.
    const mem=scene.memory.buffer,counts=new Uint32Array(mem,scene.counts(),meshes.length);
    for(const [id,depart] of [[16,1033],[37,1112]]){
      for(const mesh of [3,5+Math.floor(depart*42/60)%4]){
        const offset=counts.slice(0,mesh).reduce((a,b)=>a+b,0);
        const rows=Array.from({length:counts[mesh]},(_,i)=>new Float32Array(mem,ptr+64*(offset+i),16));
        const index=rows.findIndex(m=>m[3]===workerTone(id));
        if(index<0)throw Error('Missing creek carrier or fragment for #'+id);
        await requireVisible(mesh,index,1,.003);
      }
    }
  }
  if(view==='entrance'){
    // Two loads in separate batches can still obscure each other.
    // Require each blade at the lip to change the picture individually.
    const mem=scene.memory.buffer,counts=new Uint32Array(mem,scene.counts(),meshes.length);
    let at=counts.slice(0,5).reduce((a,b)=>a+b,0),tested=0;
    for(let mesh=5;mesh<9;mesh++)for(let i=0;i<counts[mesh];i++,at++){
      const load=new Float32Array(mem,ptr+64*at,16);
      if(load[14]>=-13.6)continue;
      await requireVisible(mesh,i,1,.002);
      tested++;
    }
    if(tested!==2)throw Error('Missing load at the entrance');
  }
  if(view==='wing-dig')
    for(const mesh of [egg,larva,pupa])await requireVisible(mesh,0,null,.001);
  if(view==='wing'){
    // The nurse used to obscure the middle bed of the new chamber.
    // Isolate its larva from the four others near the main entrance.
    const slots=beds(new Uint32Array(scene.memory.buffer,scene.input(),HEADER),0);
    if(stage(slots[11])!==larva)throw Error('Expected a larva in the middle wing bed');
    const instance=slots.subarray(0,11).filter(word=>word && stage(word)===larva).length;
    await requireVisible(larva,instance,1,.00035);
  }
  if(views[view]?.visits){
    // Independently hide the selected nurse and the young she is tending.
    // A neighboring worker or larva in the same batch cannot pass for her.
    const {arg,id}=views[view],mem=scene.memory.buffer;
    const records=beds(new Uint32Array(mem,scene.input(),HEADER),0);
    const counts=new Uint32Array(mem,scene.counts(),meshes.length);
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    const workers=Array.from({length:counts[3]},(_,i)=>new Float32Array(mem,ptr+64*(first+i),16));
    const index=workers.findIndex(m=>m[15]>=64 && matchesNurse(m,id,0));
    if(index<0)throw Error('Missing detailed nurse #'+id);
    await requireVisible(3,index,1,.03);
    await requireVisible(...bedInstance(records,arg),1,.008);
  }
  if(views[view]?.cultivation){
    // The shelf can fill again before credit. Hide the exact cutting
    // and gardener in turn, independent of any later user of that slot.
    const shot=views[view],mem=scene.memory.buffer;
    const frame=new Uint32Array(mem,scene.input(),HEADER);
    const {workers,leaves}=gardenScene(frame,0,!!shot.annex);
    const counts=new Uint32Array(mem,scene.counts(),meshes.length);
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    const index=workers.findIndex(([id,cut])=>id===shot.id && cut===shot.arg);
    const blade=leaves.indexOf(shot.arg);
    if(index<0 || index>=counts[3] || !matchesNurse(new Float32Array(mem,ptr+64*(first+index),16),shot.id,0))
      throw Error('Missing detailed gardener at '+view);
    if(counts[storeLeaf]!==leaves.length || (blade<0)!==!!shot.fed)
      throw Error('Missing or duplicate stored blade at '+view);
    await requireVisible(3,index,1,.005);
    if(blade>=0)await requireVisible(storeLeaf,blade,1,.001);
  }
  if(views[view]?.bay){
    const shot=views[view],mem=scene.memory.buffer;
    const counts=new Uint32Array(mem,scene.counts(),meshes.length);
    const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
    await requireVisible(recess,0,1,.03);
    for(const [i,id] of shot.ids.entries()){
      if(!matchesNurse(new Float32Array(mem,ptr+64*(first+i),16),id,0))
        throw Error('Wrong worker #'+id+' at '+view);
      await requireVisible(3,i,1,shot.action===18 ? .02 : .0015);
    }
    // Each of the four deposits in the new room must be visible on
    // its own, even when twelve loads occupy the two piles.
    const frame=new Uint32Array(mem,scene.input(),HEADER);
    const places=bay(frame,0).subarray(7);
    for(const [i,place] of places.entries())
      if(place>8)await requireVisible(husk,i,1,shot.action===18 ? .003 : .0007);
    if(shot.depth===12)await requireVisible(midden,1,1,.003);
  }
  if(views[view]?.sanitation){
    const shot=views[view],mem=scene.memory.buffer;
    const frame=new Uint32Array(mem,scene.input(),HEADER);
    const {id,index,scraps}=wasteScene(frame,0,!!shot.room);
    const counts=new Uint32Array(mem,scene.counts(),meshes.length);
    if(counts[husk]!==scraps.length || scraps.join()!==(shot.ids??[shot.arg]).join())
      throw Error('Wrong scraps at '+view);
    if(shot.id){
      const first=counts.slice(0,3).reduce((a,b)=>a+b,0);
      if(id!==shot.id || index<0 || index>=counts[3] ||
         !matchesNurse(new Float32Array(mem,ptr+64*(first+index),16),id,0))
        throw Error('Missing refuse carrier at '+view);
      await requireVisible(3,index,1,.02);
    }
    // Hide each numbered scrap separately, including both survivors
    // after the oldest one turns to compost.
    for(let i=0;i<scraps.length;i++)await requireVisible(husk,i,1,shot.ids ? .001 : .005);
  }
  return bytes;
}

async function capture(scene,ptr,width,height,cut=false,benchmark=null) {
  canvas.width = width;
  canvas.height = height;
  const memory = scene.memory.buffer;
  const counts = new Uint32Array(memory, scene.counts(), meshes.length);
  const camera = new Float32Array(memory, scene.camera(), 16);
  const models = new Float32Array(memory, ptr, counts.reduce((a,b)=>a+b*16,0));
  if(cut){
    // A negative phase marks a fragment between the plant and mandibles.
    const cargo = models.subarray(16*counts.slice(0,5).reduce((a,b)=>a+b,0),
      16*counts.slice(0,9).reduce((a,b)=>a+b,0));
    if(counts[9]!==3 || !cargo.some((v,i)=>i%16===15 && v<0))throw Error('No active cut on Vine');
  }
  if(benchmark===0 && counts[3]+counts[4]!==1000)throw Error('Incomplete wide shot');
  device.pushErrorScope('validation');
  draw(camera, models, counts);
  const data = device.createBuffer({
    size:width*height*4, usage:GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST,
  });
  const encoder = device.createCommandEncoder();
  encoder.copyTextureToBuffer({texture:output}, {buffer:data, bytesPerRow:width*4}, [width,height]);
  device.queue.submit([encoder.finish()]);
  const error = await device.popErrorScope();
  if (error) throw Error(error.message);
  await data.mapAsync(GPUMapMode.READ);
  const bytes = new Uint8Array(data.getMappedRange()).slice();
  data.unmap();
  data.destroy();
  if (!bytes.some((value,i) => value !== bytes[i%4])) throw Error('Flat color frame');
  console.log(width+'x'+height, counts[3]+counts[4], 'workers');
  return bytes;
}

async function save(path, bytes, width=1280, height=800) {
  const order = format.startsWith('bgra') ? 'bgra' : 'rgba';
  const png = await convert(bytes, ['-f','rawvideo','-pix_fmt',order,'-s',width+'x'+height],
    ['-c:v','png','-f','image2pipe']);
  await Deno.writeFile(path, png, {createNew:true});
}

async function checkTour() {
  const scene = await wasm('client');
  loadRig(scene);
  sim.begin(2027,1066);
  sample(0,scene);
  scene.control(10,1,0);
  // Follow one trip through the gallery and onto the pile. Use the
  // original frame pointer so a capture never advances the shot twice.
  let worker=0, began=0, entered=-1, ride=false;
  for (let tick=0; tick<=900; tick++) {
    if (tick && tick%10===0) sample(1,scene);
    const ptr = scene.render((tick%10)/10,tick ? 0.1 : 0,1.6);
    const memory = scene.memory.buffer;
    const status = new Uint32Array(memory,scene.status(),8);
    let name;
    if (status[6]===3) {
      if (!ride) throw Error('Tour entered without a carrier');
      if (entered<0) entered=tick;
      name = ({14:'tour-ramp',60:'tour-drop',190:'tour-garden',255:'tour-bite',264:'tour-press'})[tick-entered];
      if (!name) continue;
      if (tick-entered>60 ? status[0] : status[0]!==worker || !status[2])
        throw Error('Incorrect delivery subject in '+name);
    } else {
      const target = status[2] && !status[3] ? status[0] : 0;
      if (ride && target!==worker) throw Error('Lost the carrier at the entrance');
      if (worker!==target) { worker=target; began=tick; }
      if (!worker || tick-began!==55) continue;
      ride=true;
      name='tour-carrier';
    }
    const camera = new Float32Array(memory,scene.camera(),16);
    const counts = new Uint32Array(memory,scene.counts(),meshes.length);
    if (status[7] || !camera.every(Number.isFinite) || !counts[3])
      throw Error('Expected a clear tour shot with detailed workers');
    if (status[6]===3) {
      if (camera[7]>=0 || counts[0] || !counts[11] || !counts[12])
        throw Error('Expected the chamber and garden');
      if (name==='tour-bite' || name==='tour-press') {
        if (camera[15]>=3.95 || !counts.slice(21,24).every(n=>n===1))
          throw Error('Expected a close view of the gardener and all three pieces');
      }
    } else if (status[6]!==1 || camera[7]<=0 || !counts[0] || !counts.slice(5,9).some(Boolean)) {
      throw Error('Expected the crossing and a leaf carrier');
    }
    console.log(name,'elapsed',tick/10,'worker',status[0],'distance',camera[15]);
    const bytes = await capture(scene,ptr,1280,800);
    if (saveViews) await save(Deno.args[0]+'-'+name+'.png',bytes);
    if (name==='tour-press') return;
  }
  throw Error('Tour failed to visit a carrier and the garden');
}

try {
  await render(640,400);
  const bytes = await render(1280,800);
  if (Deno.args[0] && !saveViews) await save(Deno.args[0],bytes);
  client.control(13,0,0);
  await render(768,480);
  if (new Uint32Array(client.memory.buffer,client.counts(),meshes.length)[11]!==1)
    throw Error('Missing underground chamber');
  client.control(14,0,0);
  // Inspect an insert partway through the lift at Vine.
  sim.begin(2027,1063);
  sample(0);
  client.control(11,3,0);
  await render(640,400,{cut:true});
  // The full crowd and a close approach exercise the expanded instance buffer.
  const overview = await render(640,360,{benchmark:0});
  // Guava petioles and the red flower share UV values. A material mix-up
  // turned the crown on the right bank black while leaving the mesh intact.
  let dark = 0;
  for(let y=164;y<238;y++)for(let x=495;x<542;x++){
    const i=4*(640*y+x);
    if(Math.max(overview[i],overview[i+1],overview[i+2])<30)dark++;
  }
  if(dark>350)throw Error('Dark Guava crown in the creek overview: '+dark+' pixels');
  await render(640,360,{benchmark:30});
  // Exercise the transparent wing draw and a second camera independently of
  // the requested still. The first timed race order launches West at 20:36.
  sim.begin(29,1066);
  sim.start_race();
  sim.prefer(0,1,60);
  sample(0);
  sample(60);
  sample(60);
  sample(50);
  sample(3);
  client.control(11,0,0);
  await render(640,400);
  const counts = new Uint32Array(client.memory.buffer,client.counts(),meshes.length);
  if(counts[10]!==16)throw Error('Expected all 16 winged ants at the entrance');
  for (const view of Object.keys(views)) {
    const shot = await render(1280,800,{view});
    if (saveViews) await save(Deno.args[0]+'-'+view+'.png',shot);
  }
  // Copy rows must be 256-byte aligned. Use a 384px phone frame and
  // advance to the instant the sorter takes the other end of the rib.
  const portrait = await wasm('client');
  prepareView(portrait,'waste',384/832);
  sample(2,portrait);
  const ptr = portrait.render(0,0,384/832);
  const closeup = await capture(portrait,ptr,384,832);
  if (saveViews) await save(Deno.args[0]+'-waste-portrait.png',closeup,384,832);
  const glade = await render(384,832,{view:'heliconia'});
  if (saveViews) await save(Deno.args[0]+'-heliconia-portrait.png',glade,384,832);
  const fork = await render(384,832,{view:'root'});
  if (saveViews) await save(Deno.args[0]+'-root-portrait.png',fork,384,832);
  const nursery = await render(384,832,{view:'dig'});
  if (saveViews) await save(Deno.args[0]+'-dig-portrait.png',nursery,384,832);
  const upper = await render(384,832,{view:'upper'});
  if(saveViews)await save(Deno.args[0]+'-upper-portrait.png',upper,384,832);
  const annex = await render(384,832,{view:'store'});
  if (saveViews) await save(Deno.args[0]+'-store-portrait.png',annex,384,832);
  for (const view of ['entrance','passing','stride','flower','butterfly','butterfly-flight','beetle','grove','grove-east','buttress','buttress-east','piper','inga','cacao','cacao-east','cacao-bare','cacao-approach','cacao-lift','wing-dig','wing','nurse','nurse-wing',
    'cutting','cutting-pickup','cutting-press','cutting-fed','scrap-pickup','scrap','scrap-drop',
    'pile','compost','bay','bay-drop','bay-full','annex-dig','annex']) {
    const shot=await render(384,832,{view});
    if (saveViews) await save(Deno.args[0]+'-'+view+'-portrait.png',shot,384,832);
  }
  const feeding = await render(384,832,{view:'garden'});
  if (saveViews) await save(Deno.args[0]+'-garden-portrait.png',feeding,384,832);
  const ride = await wasm('client');
  const start = prepareView(ride,'rider',384/832);
  const phone = await capture(ride,start,384,832);
  if (saveViews) await save(Deno.args[0]+'-rider-portrait.png',phone,384,832);
  sample(6,ride);
  const walk = ride.render(.35,.1,1.6);
  if (!new Uint32Array(ride.memory.buffer,ride.counts(),meshes.length)[24])
    throw Error('Missing dismount');
  const landing = await capture(ride,walk,1280,800);
  if (saveViews) await save(Deno.args[0]+'-rider-dismount.png',landing);
  await checkTour();
} finally {
  device.destroy();
}
