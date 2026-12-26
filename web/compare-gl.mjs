// Optional fixed-shot comparison. See docs/benchmark.md for the Firefox setup.
// This deliberately waits on a pixel, so the timings include a driver readback.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [a,b,shot='carrier',option] = process.argv.slice(2);
const paired = option==='--paired';
const surface = new Map([
  ['cacao',    {start:1644, distance:13.48, worker:'', key:'7', place:/CACAO/i}],
  ['entrance', {start:3439, distance:7.25, worker:'', key:'0', place:/ENTRANCE/i}],
  ['approach', {start:1638, distance:5.4, worker:'Worker #51 · Cacao'}],
  ['margin',   {start:1643, distance:5.4, worker:'Worker #51 · Cacao'}],
  ['lift',     {start:1644, distance:5.4, worker:'Worker #51 · Cacao · Carrying'}],
]).get(shot);
if (!a || !b || (option && !paired) || (!surface && !['opening','carrier'].includes(shot)))
  throw Error('Usage: node web/compare-gl.mjs before.html after.html [carrier|opening|cacao|approach|margin|lift|entrance] [--paired]');
const {firefox} = createRequire(import.meta.url)('playwright-core');
const browser = await firefox.launch({
  headless:true, executablePath:process.env.FIREFOX_BIN,
  firefoxUserPrefs:{'webgl.force-enabled':true,'webgl.disabled':false,'gfx.webrender.software':true},
});
const viewport = surface ? {width:960,height:600} : {width:820,height:520};
const warmup = 5, frames = 12;
const runs = [];
const median = xs => {
  const sorted = [...xs].sort((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
};

const errors = [];
async function openShot(label) {
  const page = await browser.newPage({viewport,deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    // Drive the same animation callback as live play. Read the actual camera
    // sent to the driver, since selecting an ant doesn't settle the lens.
    let paint, time=1000;
    window.requestAnimationFrame = fn=>{paint=fn; return 1};
    window.uploads = 0;
    window.step = (dt=0)=>{time+=dt; paint?.(time); return document.querySelector('#message').hidden};
    const gl = WebGL2RenderingContext.prototype, upload = gl.uniformMatrix4fv;
    gl.uniformMatrix4fv = function(location,transpose,data,...rest) {
      if (data.length===16) {
        window.view = data;
        window.uploads++;
      }
      return upload.call(this,location,transpose,data,...rest);
    };
  });
  const url = pathToFileURL(label==='A'?a:b);
  url.search = surface ? '?gpu=gl&seed=2027&start='+surface.start : '?gpu=gl&view=carrier&seed=2027&start=1066';
  if (shot==='entrance') url.search += '&side=east';
  if (surface?.worker) url.search += '&bay&view=delivery&ant=51';
  await page.goto(url.href);
  await page.waitForFunction(()=>window.step(),null,{polling:175});
  if (surface) {
    // Use ordinary free-play controls, then advance less than one tick.
    if (surface.key) await page.keyboard.press(surface.key);
    await page.keyboard.press('h');
    await page.evaluate(()=>window.step(350));
  } else if (shot==='carrier') {
    await page.keyboard.press('Space');
    await page.evaluate(()=>{for(let i=0;i<5;i++)window.step(740)});
  }
  const setup = await page.evaluate(()=>{
    const gl = document.querySelector('#forest').getContext('webgl2');
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const pixel = new Uint8Array(4);
    const camera = Array.from(window.view);
    window.measure = ()=>{
      const prior = window.uploads;
      const start = performance.now();
      window.step();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
      const ms = performance.now()-start;
      if (window.uploads===prior) throw Error('Skipped a frame');
      if (document.hidden || !window.view.every((x,j)=>x===camera[j]) || gl.isContextLost() || gl.getError())
        throw Error('Lost the fixed shot or graphics context');
      return ms;
    };
    return {
      camera, renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
      width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
      worker:document.querySelector('#focus').textContent,
      clock:document.querySelector('#clock').textContent,
    };
  });
  assert.deepEqual(errors,[]);
  assert.equal(setup.width,viewport.width);
  assert.equal(setup.height,viewport.height);
  const t = surface?.start ?? 1066;
  const clock = Math.floor(t/60)+':'+String(t%60).padStart(2,'0');
  const distance = surface?.distance ?? (shot==='carrier' ? 4.907175 : 10.5);
  assert.equal(setup.clock,clock);
  assert.equal(setup.worker,surface?.worker ?? 'Worker #30 · Vine · Carrying');
  assert(Math.abs(setup.camera[15]-distance)<.0001);
  if (surface?.place) assert.match(await page.locator('#place').textContent(),surface.place);
  if (runs.length) assert.deepEqual(setup,runs[0].setup);
  const run = {label,setup,samples:[]};
  runs.push(run);
  return {page,run};
}

try {
  // Keep the original whole-load comparison. For paired samples, rotate
  // which of two isolated pages draws first to balance short-term drift.
  const groups = paired ? [['A','B'],['B','A']] : [['A'],['B'],['B'],['A']];
  for (const labels of groups) {
    const shots = [];
    for (const label of labels) shots.push(await openShot(label));
    for (let i=0; i<warmup+frames; i++) {
      for (const {page,run} of shots) {
        const ms = await page.evaluate(()=>window.measure());
        if (i>=warmup) run.samples.push(ms);
      }
      if (paired) shots.reverse();
    }
    assert.deepEqual(errors,[]);
    for (const {page,run} of shots) {
      run.medianMs=median(run.samples);
      console.error(run.label,shot,run.medianMs,'ms');
      await page.goto('about:blank');
      await page.close();
    }
  }
  const result = label=>runs.filter(r=>r.label===label).flatMap(r=>r.samples).sort((a,b)=>a-b);
  const percentile95 = xs=>xs[Math.ceil(.95*xs.length)-1];
  const before=result('A'), after=result('B');
  // Keep the original sample order inside each pair, even when B ran first.
  const savings = [];
  if (paired) for (let j=0; j<runs.length; j+=2) {
    const [first,second] = runs.slice(j,j+2);
    const sign = first.label==='A' ? 1 : -1;
    first.samples.forEach((ms,i)=>savings.push(sign*(ms-second.samples[i])));
  }
  const hash = file=>createHash('sha256').update(readFileSync(file)).digest('hex');
  console.log(JSON.stringify({
    shot,paired,browser:browser.version(),warmup,frames,sha256:[hash(a),hash(b)],
    beforeMs:median(before),afterMs:median(after),
    pairedSavingsMs:paired ? median(savings) : undefined,
    pairedWins:paired ? savings.filter(ms=>ms>0).length : undefined,
    beforeP95Ms:percentile95(before),afterP95Ms:percentile95(after),runs,
  },null,2));
} finally {
  await browser.close();
}
