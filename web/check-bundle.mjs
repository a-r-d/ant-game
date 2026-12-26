// Independent word offsets and batch slots for the v19 Wasm contract.
// All scenarios use seven rows per nest. Heliconia remains the fourth row.
export const PATCHES=7, REPORTS=23, REPORT=41, PATCH_REPORT=5, HELICONIA=21, WINNER=105, CANOPY=106;
export const PROCESSED=127, EXPLORATION=129, NURSERY_WORK=213;
export const DIG=215, DIG_STRIDE=4, STORE=223, STORE_STRIDE=4;
export const ROOT=231, ROOT_STRIDE=6, GARDEN=243, GARDEN_STRIDE=6;
export const RANGE=255, STOCK=256, STOCK_STRIDE=3, CUTS=283;
export const INTERIOR=363, PORT=364, PORT_STRIDE=900, TRANSIT=7;
export const WILDS=2164, SITES=2165, SITE_STRIDE=4, WING=2177, WING_STRIDE=3;
export const BROOD_AT=2183, BROOD_STRIDE=18, VISITS=2219, VISIT_AT=2220, VISIT_STRIDE=40;
export const CULTIVATION=2300, CULTIVATE_AT=2301, CULTIVATE_STRIDE=87;
export const SANITATION=2475, SANITATION_AT=2476, SANITATION_STRIDE=23, CANOPY_ROUTE=2522;
export const WASTE_BAY=2523, BAY_AT=2524, BAY_STRIDE=19, OUTER_RETURN=2562, HEADER=2570;
export const outside=(frame,index)=>!!(frame[OUTER_RETURN+(index>>>5)] & (1<<(index%32)));
export const bay=(frame,side)=>frame.subarray(BAY_AT+side*BAY_STRIDE,BAY_AT+(side+1)*BAY_STRIDE);
export const hollow=18, midden=19, husk=20;
export const sanitation=(frame,side)=>frame.subarray(SANITATION_AT+side*SANITATION_STRIDE,SANITATION_AT+(side+1)*SANITATION_STRIDE);
export function wasteScene(frame,side,room){
  const state=sanitation(frame,side),[id,scrap,start]=state.subarray(8);
  const age=frame[1]-start;
  const index=!id || (age>=3 && age<13)!==room ? -1 : room?0:gardenScene(frame,side,false).workers.length;
  const scraps=[...(room?state.subarray(11):state.subarray(5,8))].filter(Boolean);
  if(index>=0 && age>=1 && age<8)scraps.push(scrap);
  return {id,index,scraps};
}
export const glade=25, clod=26, annex=27, storeLeaf=28, vault=29, mycelium=30;
export const reach=31, piper=32, inga=33, tuft=34, backdrop=35, wing=36;
export const egg=17, larva=37, pupa=38, lining=39, cacao=40, recess=41, duff=42, understory=43, buttress=44, rainforest=45, groundcover=46;
export const butterfly=47, perch=48, beetle=49, blossom=50, midge=51, sprites=52, meshCount=sprites+1;
export const beds=(frame,side)=>frame.subarray(BROOD_AT+side*BROOD_STRIDE,BROOD_AT+side*BROOD_STRIDE+13);
export const visits=(frame,side)=>frame.subarray(VISIT_AT+side*VISIT_STRIDE,VISIT_AT+(side+1)*VISIT_STRIDE);
export const nurse=(frame,side,slot)=>visits(frame,side).subarray(1+slot*3,4+slot*3);
export const gardenWork=(frame,side)=>frame.subarray(CULTIVATE_AT+side*CULTIVATE_STRIDE,CULTIVATE_AT+(side+1)*CULTIVATE_STRIDE);
export function gardeners(frame,side){
  const data=gardenWork(frame,side);
  return Array.from({length:data[36]},(_,i)=>data.subarray(37+5*i,42+5*i));
}
export const credit=bed=>bed?7:5;
export const home=bed=>bed?12:8;
export function gardenScene(frame,side,annex){
  const t=frame[1];
  const workers=gardeners(frame,side).filter(([,,,bed,start])=>
    (bed===1 && t-start>=3 && t-start<10)===annex);
  const moving=workers.filter(([,,,bed,start])=>t-start<credit(bed)).map(job=>job[1]);
  const stationary=annex?[]:[...gardenWork(frame,side).subarray(0,36)].filter(id=>id && !moving.includes(id));
  return {workers,leaves:[...stationary,...moving]};
}
export const stage=word=>(word&255)<18?egg:(word&255)<54?larva:pupa;

// The shell tint identifies each worker, with a falloff deeper indoors.
export function matchesNurse(m,id,side){
  let n=Math.imul(id+37*side,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  const tone=.86+.28*((n^(n>>>13))>>>0)/4294967296;
  const light=Math.min(1,Math.max(0,m[14]+3.42));
  return Math.abs(m[3]-tone*(.24+.76*light*light*(3-2*light)))<1e-5;
}

export function bedInstance(records,slot){
  const mesh=stage(records[slot]);
  return [mesh,records.subarray(0,slot).filter(word=>word && stage(word)===mesh).length];
}

// Reconstruct keyed simulation draws in exact unsigned 64-bit arithmetic.
export function draw(seed,key,range){
  const u64=x=>BigInt.asUintN(64,x);
  let x=u64(BigInt(seed)+BigInt(key)*0x9e3779b97f4a7c15n);
  x=u64((x^(x>>30n))*0xbf58476d1ce4e5b9n);
  x=u64((x^(x>>27n))*0x94d049bb133111ebn);
  return Number((x^(x>>31n))%BigInt(range));
}

// Outdoor workers and cuttings share an ID-dependent pigment. Round like
// the Wasm f32 operations to distinguish near matches.
export function workerTone(id){
  let n=Math.imul(id+137,0x9e3779b9);
  n=Math.imul(n^(n>>>16),0x85ebca6b);
  const f=Math.fround;
  return f(f(.83)+f(f(.34)*f(((n^(n>>>13))>>>0)/4294967296)));
}

// Views over the actual transform stream. Copy any poses retained across renders.
export function outdoor(scene,fraction,aspect=1.6,dt=1/60){
  const ptr=scene.render(fraction,dt,aspect),mem=scene.memory.buffer;
  const counts=new Uint32Array(mem,scene.counts(),meshCount);
  const status=new Uint32Array(mem,scene.status(),8);
  const camera=new Float32Array(mem,scene.camera(),16);
  const batch=(i,n=counts[i])=>{
    const at=counts.subarray(0,i).reduce((a,b)=>a+b,0);
    return Array.from({length:n},(_,j)=>new Float32Array(mem,ptr+64*(at+j),16));
  };
  return {workers:batch(3,counts[3]+counts[4]),batch,status,camera};
}

// Share the browser's Wasm initialization with the Node and Deno checks.
// Stop before DOM startup. WebGPU supplies a decoder, Node a map surface.
export function adapters(bundle, bitmap, document) {
  const begin = bundle.indexOf('const files=');
  const end = bundle.indexOf('async function boot()', begin);
  if (begin < 0 || end < 0) throw Error('Missing browser bundle code');
  const factory = new Function('createImageBitmap','document', '"use strict";\n' + bundle.slice(begin,end) +
    '\nreturn {webgpu,loadMeshes,loadRig,territory,localSlot,journalData,plantCamera,asset:key=>decode(files[key]),source:shaders.wgsl};');
  return factory(bitmap,document);
}
