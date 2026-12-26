// Run node web/check-footing.mjs after python3 -B web/build.py.
// Seed 2027, both colonies, first 30 minutes. Sample the middle 21 lengths
// of the twig 18 ms after each whole second, then one 60 Hz frame later.
// Reconstruct the full rig's stance claws on the CPU for both LODs. This
// tests transforms and ground data, not the GPU implementation of skinning.
import { adapters, outdoor, reach, workerTone } from './check-bundle.mjs';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bundle = readFileSync(new URL('dist/index.html', import.meta.url), 'utf8');
const files = JSON.parse(bundle.match(/^const files=(.+);$/m)[1]);
const info = JSON.parse(bundle.match(/^const info=(.+);$/m)[1]);
const bytes = key => Buffer.from(files[key], 'base64');
const load = name => new WebAssembly.Instance(new WebAssembly.Module(bytes('ant_' + name + '.wasm'))).exports;
const floats = data => new Float32Array(data.buffer, data.byteOffset, data.length / 4);
const worker = floats(bytes('worker.bin'));

// Independent of the sampled heightfield. Index the original terrain faces
// by their projected bounds, then cast a vertical ray at each foot.
export function surface(name, include) {
  const mesh = bytes(name + '.bin');
  const vertices = floats(mesh);
  const indices = new Uint32Array(mesh.buffer, mesh.byteOffset + 48 * info[name].vertices, info[name].indices);
  const cells = new Map();
  const cell = x => Math.floor(x * 8);
  const key = (i, j) => j * 4096 + i;
  for (let k = 0; k < indices.length; k += 3) {
    const a = 12 * indices[k], b = 12 * indices[k + 1], c = 12 * indices[k + 2];
    if (!include(vertices[a + 11], vertices[a + 10], vertices[a], vertices[a + 2])) continue;
    const [x, y, z] = vertices.subarray(a, a + 3);
    const u = vertices[b] - x, v = vertices[b + 1] - y, w = vertices[b + 2] - z;
    const p = vertices[c] - x, q = vertices[c + 1] - y, r = vertices[c + 2] - z;
    const det = u * r - w * p;
    if (Math.abs(det) < 1e-9) continue;
    const triangle = (dx, dz) => {
      const s = ((dx - x) * r - (dz - z) * p) / det;
      const t = ((dz - z) * u - (dx - x) * w) / det;
      return Math.min(s, t, 1 - s - t) >= -1e-6 ? y + s * v + t * q : -Infinity;
    };
    for (let j = cell(z + Math.min(0, w, r)); j <= cell(z + Math.max(0, w, r)); j++) {
      for (let i = cell(x + Math.min(0, u, p)); i <= cell(x + Math.max(0, u, p)); i++) {
        const id = key(i, j);
        if (!cells.has(id)) cells.set(id, []);
        cells.get(id).push(triangle);
      }
    }
  }
  return (x, z) => {
    let top = -Infinity;
    for (const hit of cells.get(key(cell(x), cell(z))) ?? []) top = Math.max(top, hit(x, z));
    assert(Number.isFinite(top), 'A planted foot missed the ' + name);
    return top;
  };
}

// The first vertex of the foot sweep sits at the ankle. The two claw
// tips are the only tarsal vertices at ground level at rest.
const toes = Array.from({length: 6}, (_, leg) => {
  const joint = 11 + 3 * leg;
  const tips = [];
  let heel;
  for (let k = 0; k < info.worker.vertices * 12; k += 12) {
    if (worker[k + 11] !== joint) continue;
    heel ??= worker.slice(k, k + 3);
    if (worker[k + 1] === 0) tips.push(k);
  }
  assert(heel[1] > .02 && heel[1] < .025);
  assert.equal(tips.length, 2);
  const center = axis => (worker[tips[0] + axis] + worker[tips[1] + axis]) / 2;
  return {joint, heel, tip: [center(0), 0, center(2)]};
});

export function stance(m, checkAnkles = false) {
  const phase = m[15], first = Math.floor(phase), fraction = phase - first;
  const next = (first >= 24 ? 24 : 0) + (first + 1) % 24;
  const feet = [];
  const bits = new Uint32Array(m.buffer,m.byteOffset,16);
  const packed = [7,11].map(i=>bits[i]-0x3f800000);
  const [a,b] = packed.map(i=>i>>>21);
  const lateral = ((a&63)-32)/256, forward = ((b&63)-32)/256;
  const turn = (((a>>>6)|((b>>>6)<<3))-32)/256;
  for (let leg = 0; leg < 6; leg++) {
    const pair = leg >> 1, side = leg % 2;
    if ((phase + 12 * (pair + side)) % 24 >= 12) continue; // swing
    const {joint, heel, tip} = toes[leg];
    const pose = (frame, k) => poses[16 * (frame * 28 + joint) + k];
    const bone = k => pose(first, k) * (1 - fraction) + pose(next, k) * fraction;
    // Same two packed words as the vertex shader. During stance the
    // tripod sweeps back at constant speed with the measured steering.
    const stroke = .25 - ((phase+12*(pair+side))%24)/24;
    function point([x, y, z], dy, fade=1) {
      const local = k => x * bone(k) + y * bone(k + 4) + z * bone(k + 8) + bone(k + 12);
      const a = local(0) + fade*stroke*(lateral+turn*z);
      const b = local(1), c = local(2) + fade*stroke*(forward-turn*x);
      const world = k => a * m[k] + b * m[k + 4] + c * m[k + 8] + m[k + 12];
      return {x:world(0), y:world(1) + dy, z:world(2)};
    }
    assert(m[7] >= 1 && m[11] >= 1 && m.every(Number.isFinite));
    const q = ((packed[side] >>> (7*pair)) & 127) - 64;
    const low = Math.max(-32, Math.min(32,q));
    const correction = (low+3.2*(q-low))/1024;
    feet.push(point(tip, correction));
    if (checkAnkles) {
      // Mirror footLift at the ankle end of the shaft, including the
      // small part of the fade toward the knee above y = .021.
      const t = Math.max(0, (heel[1] - .021) / (.245 - .021));
      const dy = correction + .006 + .021*Math.abs(m[1]) - .59*Math.min(0, correction);
      const fade = 1 - t*t*(3-2*t);
      const p = point(heel, dy*fade, fade);
      if (p.y < ground(p.x, p.z)) buried++;
    }
  }
  return feet;
}

const sim = load('worker'), client = load('client');
const poses = adapters(bundle).loadRig(client);
assert.equal(bytes('lanes.bin').length, client.lane_words() * 4);

const ground = surface('twig', material => material === -5);
const errors = [], loaded = [], empty = [];
const frame = 1 / 60;
let samples = 0, closePairs = 0, buried = 0;

// Compare measured steps across repeated crossings. Normalize each stride
// by its own body size so worker-to-worker reach is separate from scale,
// route speed and the smaller reconnaissance rig.
const cadence = [new Map(),new Map(),new Map()];
function measureGait(m,later){
  if(!later || Math.abs(m[14])>6) return;
  const size = Math.hypot(m[0],m[1],m[2]);
  const kind = size < .9 ? 2 : Number(m[15]>=24);
  const cycles = ((later[15]-m[15]+24)%24)/24;
  const length = Math.hypot(later[12]-m[12],later[13]-m[13],later[14]-m[14]);
  const table = cadence[kind];
  if(!table.has(m[3]))table.set(m[3],[]);
  table.get(m[3]).push([cycles/frame,length/(size*cycles)]);
}
const percentile=(values,q)=>values.sort((a,b)=>a-b)[Math.floor(q*values.length)];
function summarizeGait(){
  const profiles=cadence.map((table,kind)=>{
    const profile=new Map(),hz=[];
    for(const [id,rows] of table) if(rows.length>=10){
      profile.set(id,percentile(rows.map(row=>row[1]),.5));
      hz.push(...rows.map(row=>row[0]));
    }
    const stride=[...profile.values()],lo=percentile(stride,.1),hi=percentile(stride,.9);
    console.log(['Empty','Loaded','Scout'][kind],profile.size,'workers, median Hz',
      percentile(hz,.5).toFixed(2),'p10 to p90 reach',lo.toFixed(3),hi.toFixed(3));
    assert(profile.size>=25 && hi-lo>.026,'Workers lost their individual reach');
    return profile;
  });
  let shared=0;
  for(const [id,d] of profiles[0])if(profiles[1].has(id)){
    const ratio=profiles[1].get(id)/d;
    assert(ratio>.75 && ratio<.87,'Cargo should shorten the same worker’s stride');
    shared++;
  }
  console.log(shared,'individual workers observed with and without cargo');
  assert(shared>30);
}

const onTwig = m => Math.abs(m[14]) <= 10.5;
function crossing(fraction, include = onTwig) {
  const ptr = client.render(fraction, frame, 1.6);
  const [twig, banks, leaves, near, far] = new Uint32Array(client.memory.buffer, client.counts(), 5);
  const trail = new Map();
  for (let i = 0; i < near + far; i++) {
    const m = new Float32Array(client.memory.buffer, ptr + 64 * (twig + banks + leaves + i), 16);
    if (!include(m)) continue;
    // The next render reuses instance memory and can change the batch
    // ordering. The tone seeded by worker ID is unique in this fixture.
    assert(!trail.has(m[3]), 'Ambiguous worker tone on the crossing');
    trail.set(m[3], m.slice());
  }
  return trail;
}

for (const side of [0, 1]) {
  assert.equal(sim.begin(2027, 0), client.version());
  client.control(7, side, 0);
  client.control(8, 0, 0);
  client.control(2, 3, 0);
  for (let t = 1; t <= 1800; t++) {
    const n = sim.advance(1), input = client.input();
    new Uint32Array(client.memory.buffer, input, n).set(new Uint32Array(sim.memory.buffer, sim.buffer(), n));
    assert(client.accept(n));
    const trail = crossing(.018), next = crossing(.018 + frame);
    for (const [tone, m] of trail) {
      // Center proximity is a crowding indicator, not a mesh intersection test.
      for (const p of trail.values()) {
        if (p[3] <= tone) continue;
        if (Math.abs(m[12] - p[12]) < 0.26 && Math.abs(m[14] - p[14]) < 0.86) closePairs++;
      }
      samples++;
      const feet = stance(m, true);
      for (const {x, y, z} of feet) errors.push(Math.abs(y - ground(x, z)));
      // Compare each claw with itself during the same 12-key support
      // interval. Discard lift-off, touchdown and phase wrap.
      const later = next.get(tone);
      measureGait(m,later);
      if (!later || later[15] < m[15] || Math.floor(later[15] / 12) !== Math.floor(m[15] / 12)) continue;
      const after = stance(later);
      const slip = m[15] >= 24 ? loaded : empty;
      for (const [i, foot] of feet.entries()) {
        slip.push(Math.hypot(foot.x - after[i].x, foot.z - after[i].z));
      }
    }
  }
}

function check(label, values, p95, p99) {
  values.sort((a, b) => a - b);
  const quantile = q => values[Math.floor(values.length * q)];
  console.log(label, 'in body lengths · median', quantile(.5).toFixed(5),
    'p95', quantile(.95).toFixed(5), 'p99', quantile(.99).toFixed(5));
  assert(quantile(.95) < p95 && quantile(.99) < p99, 'Excessive ' + label.toLowerCase());
}

summarizeGait();
assert(samples > 5000, 'Insufficient traffic on the crossing');
assert.equal(errors.length, 3 * samples);
assert(loaded.length > 10000 && empty.length > 10000, 'Too few consecutive stance samples');
console.log(samples, 'worker samples,', closePairs, 'close pairs,', errors.length, 'planted feet');
console.log(buried, 'ankle samples below the bark');
assert(buried < errors.length * .02, 'Frequent ankle clipping on the twig');
check('Vertical error', errors, .013, .028);
console.log(loaded.length, 'loaded and', empty.length, 'empty stance samples at 60 Hz');
check('Loaded stance slip per frame', loaded, .002, .0045);
check('Empty stance slip per frame', empty, .0035, .007);
assert(closePairs < samples / 100, 'Frequent crowding on the twig');

// The raised root meets the flat bank at each end. Its crown must support
// the outer feet around the bends as well as the centers of both lanes.
// Select by world position so disabling the foot correction fails this test.
const fork = surface('glade', (material, band) => material === -2 && (band === 9 || band === 5));
const onRoot = m => m[12] > 11 && Math.abs(m[14] - 43.5) < 3.5;
const gaps = [];
for (const side of [0, 1]) {
  assert.equal(sim.begin_frontier(2027, 3200), client.version());
  client.control(7, side, 0);
  client.control(11, 7, 0);
  for (let t = 3201; t <= 3770; t++) {
    const n = sim.advance(1);
    new Uint32Array(client.memory.buffer, client.input(), n).set(new Uint32Array(sim.memory.buffer, sim.buffer(), n));
    assert(client.accept(n));
    for (const m of crossing(.018, onRoot).values()) {
      for (const {x, y, z} of stance(m)) gaps.push(Math.abs(y - fork(x, z)));
    }
  }
}
assert(gaps.length > 5000, 'Insufficient traffic on the root');
console.log(gaps.length, 'planted feet on the root');
check('Root vertical error', gaps, .006, .012);

// Follow the first recruits around opposite shoulders of Inga and back
// with a load. Recover the ground from the actual rendered tiles, without
// using the simulation seed to predict the tile orientation or elevation.
const dirt = surface('reach', () => true);
const grove = [];
for (const [seed, side, id, cut] of [[2027, 0, 51, 1644], [2, 1, 49, 1566]]) {
  const begin = side ? sim.begin_canopy : sim.begin_waste_bay;
  assert.equal(begin(seed, cut - 19), client.version());
  client.control(14, 0, 0);
  client.control(7, side, 0);
  for (let t = cut - 18; t <= cut + 18; t++) {
    const n = sim.advance(1);
    new Uint32Array(client.memory.buffer, client.input(), n).set(new Uint32Array(sim.memory.buffer, sim.buffer(), n));
    assert(client.accept(n));
    if (t === cut - 18) {
      client.control(11, 10, 0);
      client.control(9, id, 0);
      outdoor(client, 0, 1.6, .75);
    }
    for (let j = 0; j < 8; j++) {
      const {batch, workers} = outdoor(client, j / 8, 1.6, 1 / 8);
      // Around the cut, the jaw and head take over the two packed channels.
      if (Math.abs(t + j / 8 - cut) < 1) continue;
      const worker = workers.find(m => m[3] === workerTone(id));
      assert(worker && (worker[15] >= 24) === (t >= cut), 'Unexpected Cacao pose for #' + id + ' at ' + (t + j / 8));
      const tiles = batch(reach);
      for (const {x, y, z} of stance(worker)) {
        const m = tiles.find(m => Math.abs(m[12] - x) <= 4 && Math.abs(m[14] - z) <= 4);
        assert(m, 'Missing tile beneath a Cacao worker');
        const axis = i => (x - m[12]) * m[i] + (z - m[14]) * m[i + 2];
        grove.push(Math.abs(y - m[13] - m[5] * dirt(axis(0), axis(8))));
      }
    }
  }
}
assert(grove.length > 1500 && Math.max(...grove) < .002, 'Missed a Cacao foothold');
check('Cacao vertical error', grove, .00055, .0006);
