// Optional WebGPU smoke test. Build the local bundle first with python3 web/build.py.
// From the project root, with Deno 2.9+ and ffmpeg on PATH:
// deno run --unstable-webgpu --allow-read=web/dist --allow-run=ffmpeg web/check-gpu.mjs
// Add --allow-write=frame.png before the script and frame.png after it to save a still.
// A second positional argument selects the starting game second, default 1066.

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
const begin = bundle.indexOf('const files=');
const end = bundle.indexOf('async function boot()', begin);
if (begin < 0 || end < 0) throw Error('Missing browser bundle code');
const factory = new Function('createImageBitmap', '"use strict";\n' + bundle.slice(begin,end) +
  '\nreturn {webgpu,loadMeshes,asset:key=>decode(files[key]),source:shaders.wgsl};');
const {webgpu,loadMeshes,asset,source} = factory(decodePng);
const wasm = async name => (await WebAssembly.instantiate(asset('ant_'+name+'.wasm'))).instance.exports;
const sim = await wasm('worker'), client = await wasm('client');
const cuts=client.cuts();
new Uint8Array(client.memory.buffer,cuts,256).set(asset('cuts.bin'));
const lanes = client.lanes();
new Uint8Array(client.memory.buffer, lanes, client.lane_words()*4).set(asset('lanes.bin'));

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
const draw = await webgpu(canvas, await loadMeshes(), new Float32Array(asset('poses.bin').buffer), source);
const start = Number(Deno.args[1] ?? 1066);
if (!Number.isInteger(start) || start < 0 || start > 3600) throw Error('Expected a second from 0 to 3600');
if (sim.begin(2027,start) !== client.version()) throw Error('Wasm versions do not match');
const n = sim.advance(0);
const words = new Uint32Array(sim.memory.buffer, sim.buffer(), n);
const input = client.input();
new Uint32Array(client.memory.buffer, input, n).set(words);
if (!client.accept(n)) throw Error('Malformed simulation snapshot');

function sample(seconds) {
  const n=sim.advance(seconds);
  new Uint32Array(client.memory.buffer,client.input(),n).set(
    new Uint32Array(sim.memory.buffer,sim.buffer(),n));
  if(!client.accept(n))throw Error('Malformed flight snapshot');
}

async function render(width, height, {cut=false, benchmark=null}={}) {
  canvas.width = width;
  canvas.height = height;
  const ptr = benchmark===null
    ? client.render(cut ? 0.21 : 0.44, 0.016, width/height)
    : client.benchmark(benchmark);
  const memory = client.memory.buffer;
  const counts = new Uint32Array(memory, client.counts(), 12);
  const camera = new Float32Array(memory, client.camera(), 16);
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

try {
  await render(640,400);
  const bytes = await render(1280,800);
  if (Deno.args[0]) {
    const order = format.startsWith('bgra') ? 'bgra' : 'rgba';
    const png = await convert(bytes, ['-f','rawvideo','-pix_fmt',order,'-s','1280x800'],
      ['-c:v','png','-f','image2pipe']);
    await Deno.writeFile(Deno.args[0], png, {createNew:true});
  }
  // Inspect an insert partway through the lift at Vine.
  sim.begin(2027,1063);
  sample(0);
  client.control(11,3,0);
  await render(640,400,{cut:true});
  // The full crowd and a close approach exercise the expanded instance buffer.
  await render(640,360,{benchmark:0});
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
  const counts = new Uint32Array(client.memory.buffer,client.counts(),12);
  if(counts[10]!==16)throw Error('Expected all 16 winged ants at the entrance');
} finally {
  device.destroy();
}
