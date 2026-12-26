// Independent word offsets and batch slots for the v11 Wasm contract.
// Classic runs leave two route rows unused but share the same layout.
export const REPORTS=23, REPORT=26, PATCH_REPORT=5, WINNER=75, CANOPY=76;
export const PROCESSED=88, EXPLORATION=90, NURSERY_WORK=138;
export const DIG=140, DIG_STRIDE=4, STORE=148, STORE_STRIDE=4;
export const ROOT=156, ROOT_STRIDE=6, GARDEN=168, GARDEN_STRIDE=6;
export const RANGE=180, STOCK=181, STOCK_STRIDE=3, CUTS=199;
export const INTERIOR=279, PORT=280, PORT_STRIDE=900, TRANSIT=7, HEADER=2080;
export const glade=25, clod=26, annex=27, storeLeaf=28, vault=29, mycelium=30, sprites=31, meshCount=sprites+1;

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
