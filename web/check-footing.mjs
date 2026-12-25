// Run node web/check-footing.mjs after python3 -B web/build.py.
// Seed 2027, both colonies, first 30 minutes. Sample once per second,
// 18 ms after each whole simulated second, over the middle 21 lengths of the twig.
// Reconstruct the full rig's stance claws on the CPU for both LODs. This
// tests transforms and ground data, not the GPU implementation of skinning.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const bundle = readFileSync(new URL('dist/index.html', import.meta.url), 'utf8');
const files = JSON.parse(bundle.match(/^const files=(.+);$/m)[1]);
const info = JSON.parse(bundle.match(/^const info=(.+);$/m)[1]);
const bytes = key => Buffer.from(files[key], 'base64');
const load = name => new WebAssembly.Instance(new WebAssembly.Module(bytes('ant_' + name + '.wasm'))).exports;
const floats = data => new Float32Array(data.buffer, data.byteOffset, data.length / 4);
const poses = floats(bytes('poses.bin'));
const worker = floats(bytes('worker.bin'));

// Independent of the sampled heightfield. Index the original bark faces
// by their projected bounds, then cast a vertical ray at each foot.
function bark() {
  const mesh = bytes('twig.bin');
  const vertices = floats(mesh);
  const indices = new Uint32Array(mesh.buffer, mesh.byteOffset + 48 * info.twig.vertices, info.twig.indices);
  const cells = new Map();
  const cell = x => Math.floor(x * 8);
  const key = (i, j) => j * 128 + i;
  for (let k = 0; k < indices.length; k += 3) {
    const a = 12 * indices[k], b = 12 * indices[k + 1], c = 12 * indices[k + 2];
    if (vertices[a + 11] !== -5) continue;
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
    assert(Number.isFinite(top), 'A planted foot missed the twig');
    return top;
  };
}

// The two claw tips are the only tarsal vertices at ground level at rest.
const toes = Array.from({length: 6}, (_, leg) => {
  const joint = 11 + 3 * leg;
  const tips = [];
  for (let k = 0; k < info.worker.vertices * 12; k += 12) {
    if (worker[k + 11] === joint && worker[k + 1] === 0) tips.push(k);
  }
  assert.equal(tips.length, 2);
  const center = axis => (worker[tips[0] + axis] + worker[tips[1] + axis]) / 2;
  return {joint, x: center(0), z: center(2)};
});

const ground = bark();
const errors = [];
function stance(m) {
  const phase = m[15], first = Math.floor(phase), fraction = phase - first;
  const next = (first >= 24 ? 24 : 0) + (first + 1) % 24;
  for (let leg = 0; leg < 6; leg++) {
    const pair = leg >> 1, side = leg % 2;
    if ((phase + 12 * (pair + side)) % 24 >= 12) continue; // swing
    const {joint, x, z} = toes[leg];
    const pose = (frame, k) => poses[16 * (frame * 28 + joint) + k];
    const bone = k => pose(first, k) * (1 - fraction) + pose(next, k) * fraction;
    const local = k => x * bone(k) + z * bone(k + 8) + bone(k + 12);
    const world = k => local(0) * m[k] + local(1) * m[k + 4] + local(2) * m[k + 8] + m[k + 12];
    const byte = (m[4 * side + 7] >> (8 * pair)) & 255;
    const correction = m[7] > 1 ? (byte - 128) / 1024 : 0;
    errors.push(Math.abs(world(1) + correction - ground(world(0), world(2))));
  }
}

const sim = load('worker'), client = load('client');
const cuts = client.cuts(), lanes = client.lanes(), length = client.lane_words() * 4;
new Uint8Array(client.memory.buffer, cuts, 256).set(bytes('cuts.bin'));
assert.equal(bytes('lanes.bin').length, length);
new Uint8Array(client.memory.buffer, lanes, length).set(bytes('lanes.bin'));

let samples = 0, closePairs = 0;
for (const side of [0, 1]) {
  assert.equal(sim.begin(2027, 0), client.version());
  client.control(7, side, 0);
  client.control(8, 0, 0);
  client.control(2, 3, 0);
  for (let t = 1; t <= 1800; t++) {
    const n = sim.advance(1), input = client.input();
    new Uint32Array(client.memory.buffer, input, n).set(new Uint32Array(sim.memory.buffer, sim.buffer(), n));
    assert(client.accept(n));
    const ptr = client.render(0.018, 0.016, 1.6);
    const [twig, banks, leaves, near, far] = new Uint32Array(client.memory.buffer, client.counts(), 5);
    const trail = [];
    for (let i = 0; i < near + far; i++) {
      const m = new Float32Array(client.memory.buffer, ptr + 64 * (twig + banks + leaves + i), 16);
      if (Math.abs(m[14]) > 10.5) continue;
      // Center proximity is a crowding indicator, not a mesh intersection test.
      for (const p of trail) {
        if (Math.abs(m[12] - p[12]) < 0.26 && Math.abs(m[14] - p[14]) < 0.86) closePairs++;
      }
      trail.push(m);
      samples++;
      stance(m);
    }
  }
}

errors.sort((a, b) => a - b);
const quantile = q => errors[Math.floor(errors.length * q)];
assert(samples > 5000, 'Insufficient traffic on the crossing');
assert.equal(errors.length, 3 * samples);
console.log(samples, 'worker samples,', closePairs, 'close pairs,', errors.length, 'planted feet');
console.log('Vertical error in body lengths · median', quantile(.5).toFixed(4),
  'p95', quantile(.95).toFixed(4), 'p99', quantile(.99).toFixed(4));
assert(quantile(.95) < .025 && quantile(.99) < .06, 'Excessive foot drift above or below the bark');
assert(closePairs < samples / 100, 'Frequent crowding on the twig');
