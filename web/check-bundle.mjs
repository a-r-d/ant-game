// Independent word offsets and batch slots for the v13 Wasm contract.
// All scenarios use six rows per nest. Heliconia remains the fourth row.
export const PATCHES=6, REPORTS=23, REPORT=36, PATCH_REPORT=5, HELICONIA=21, WINNER=95, CANOPY=96;
export const PROCESSED=114, EXPLORATION=116, NURSERY_WORK=188;
export const DIG=190, DIG_STRIDE=4, STORE=198, STORE_STRIDE=4;
export const ROOT=206, ROOT_STRIDE=6, GARDEN=218, GARDEN_STRIDE=6;
export const RANGE=230, STOCK=231, STOCK_STRIDE=3, CUTS=255;
export const INTERIOR=335, PORT=336, PORT_STRIDE=900, TRANSIT=7;
export const WILDS=2136, SITES=2137, SITE_STRIDE=4, WING=2145, WING_STRIDE=3;
export const BROOD_AT=2151, BROOD_STRIDE=18, HEADER=2187;
export const glade=25, clod=26, annex=27, storeLeaf=28, vault=29, mycelium=30;
export const reach=31, piper=32, inga=33, tuft=34, backdrop=35, wing=36;
export const egg=17, larva=37, pupa=38, lining=39, sprites=40, meshCount=sprites+1;
export const beds=(frame,side)=>frame.subarray(BROOD_AT+side*BROOD_STRIDE,BROOD_AT+side*BROOD_STRIDE+13);
export const stage=word=>(word&255)<18?egg:(word&255)<54?larva:pupa;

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
