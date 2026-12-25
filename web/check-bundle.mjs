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
