// Independent word offsets and batch slots for the v16 Wasm contract.
// All scenarios use six rows per nest. Heliconia remains the fourth row.
export const PATCHES=6, REPORTS=23, REPORT=36, PATCH_REPORT=5, HELICONIA=21, WINNER=95, CANOPY=96;
export const PROCESSED=114, EXPLORATION=116, NURSERY_WORK=188;
export const DIG=190, DIG_STRIDE=4, STORE=198, STORE_STRIDE=4;
export const ROOT=206, ROOT_STRIDE=6, GARDEN=218, GARDEN_STRIDE=6;
export const RANGE=230, STOCK=231, STOCK_STRIDE=3, CUTS=255;
export const INTERIOR=335, PORT=336, PORT_STRIDE=900, TRANSIT=7;
export const WILDS=2136, SITES=2137, SITE_STRIDE=4, WING=2145, WING_STRIDE=3;
export const BROOD_AT=2151, BROOD_STRIDE=18, VISITS=2187, VISIT_AT=2188, VISIT_STRIDE=40;
export const CULTIVATION=2268, CULTIVATE_AT=2269, CULTIVATE_STRIDE=87;
export const SANITATION=2443, SANITATION_AT=2444, SANITATION_STRIDE=19, HEADER=2482;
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
export const egg=17, larva=37, pupa=38, lining=39, sprites=40, meshCount=sprites+1;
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

// Share the browser's Wasm initialization with the Node and Deno checks.
// Stop before DOM startup. Only the WebGPU check needs a bitmap decoder.
export function adapters(bundle, bitmap) {
  const begin = bundle.indexOf('const files=');
  const end = bundle.indexOf('async function boot()', begin);
  if (begin < 0 || end < 0) throw Error('Missing browser bundle code');
  const factory = new Function('createImageBitmap', '"use strict";\n' + bundle.slice(begin,end) +
    '\nreturn {webgpu,loadMeshes,loadRig,asset:key=>decode(files[key]),source:shaders.wgsl};');
  return factory(bitmap);
}
