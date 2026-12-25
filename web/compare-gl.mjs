// Optional fixed-shot comparison. See docs/benchmark.md for the Firefox setup.
// This deliberately waits on a pixel, so the timings include a driver readback.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const [a,b,shot='carrier'] = process.argv.slice(2);
if (!a || !b || !['opening','carrier'].includes(shot))
  throw Error('Usage: node web/compare-gl.mjs before.html after.html [carrier|opening]');
const {firefox} = createRequire(import.meta.url)('playwright-core');
const browser = await firefox.launch({
  headless:true, executablePath:process.env.FIREFOX_BIN,
  firefoxUserPrefs:{'webgl.force-enabled':true,'webgl.disabled':false,'gfx.webrender.software':true},
});
const viewport = {width:820,height:520};
const warmup = 5, frames = 12;
const runs = [];
const median = xs => {
  const sorted = [...xs].sort((a,b)=>a-b);
  return (sorted[(sorted.length-1)>>1]+sorted[sorted.length>>1])/2;
};

try {
  const page = await browser.newPage({viewport,deviceScaleFactor:1});
  const errors = [];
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
  // Reverse order in the second pair to balance warm caches and clock drift.
  for (const label of ['A','B','B','A']) {
    const url = pathToFileURL(label==='A'?a:b);
    url.search = '?gpu=gl&view=carrier&seed=2027&start=1066';
    await page.goto(url.href);
    await page.waitForFunction(()=>window.step(),null,{polling:175});
    if (shot==='carrier') {
      await page.keyboard.press('Space');
      await page.evaluate(()=>{for(let i=0;i<5;i++)window.step(740)});
    }
    const {setup,samples} = await page.evaluate(({warmup,frames})=>{
      const gl = document.querySelector('#forest').getContext('webgl2');
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const pixel = new Uint8Array(4), samples = [];
      const camera = Array.from(window.view);
      for (let i=0; i<warmup+frames; i++) {
        const prior = window.uploads;
        const start = performance.now();
        window.step();
        gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
        const ms = performance.now()-start;
        if (window.uploads===prior) throw Error('Skipped a frame');
        if (document.hidden || !window.view.every((x,j)=>x===camera[j]) || gl.isContextLost() || gl.getError())
          throw Error('Lost the fixed shot or graphics context');
        if (i>=warmup) samples.push(ms);
      }
      const setup = {
        camera, renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER),
        width:gl.drawingBufferWidth,height:gl.drawingBufferHeight,
        worker:document.querySelector('#focus').textContent,
        clock:document.querySelector('#clock').textContent,
      };
      return {setup,samples};
    },{warmup,frames});
    assert.deepEqual(errors,[]);
    assert.equal(setup.width,viewport.width);
    assert.equal(setup.height,viewport.height);
    assert.equal(setup.clock,'17:46');
    assert.equal(setup.worker,'Worker #30 · Vine · Carrying');
    assert(Math.abs(setup.camera[15]-(shot==='carrier'?4.907175:10.5))<.0001);
    if (runs.length) assert.deepEqual(setup,runs[0].setup);
    runs.push({label,setup,medianMs:median(samples),samples});
    console.error(label,shot,median(samples),'ms');
  }
  const result = label=>median(runs.filter(r=>r.label===label).flatMap(r=>r.samples));
  const hash = file=>createHash('sha256').update(readFileSync(file)).digest('hex');
  console.log(JSON.stringify({
    shot,browser:browser.version(),warmup,frames,sha256:[hash(a),hash(b)],
    beforeMs:result('A'),afterMs:result('B'),runs,
  },null,2));
  await page.goto('about:blank');
  await page.close();
} finally {
  await browser.close();
}
