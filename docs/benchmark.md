# A thousand workers at the creek

[Run the graphics benchmark](https://a-r-d.github.io/ant-game/?benchmark) · [Inspect frame 30](https://a-r-d.github.io/ant-game/?benchmark=frame&time=30) · [Graphics milestone](graphics-milestone.md#acceptance-run)

Watch the whole procession, then ride with worker 1 from one bank to the other. She rounds the entrance, leaves her fragment and starts back up the twig. Her position and the camera are functions of time, so a dropped frame changes neither her trip nor the next camera position.

## Reproduce a run

Build with `python3 -B web/build.py` and append a query to `web/dist/index.html`, or use the public links below. No server or packages are required to run the built page.

| Link | Workload |
| --- | --- |
| [Full run](https://a-r-d.github.io/ant-game/?benchmark) | 1920 × 1080. A 15-second accelerated warm-up, then three 60-second passes at normal speed. |
| [Force WebGL 2](https://a-r-d.github.io/ant-game/?benchmark&gpu=gl) | The same run with the fallback renderer. Check the reported backend before comparing. |
| [Quick check](https://a-r-d.github.io/ant-game/?benchmark=smoke) | 960 × 540. A 1.5-second warm-up and one six-second pass at 10×. Use this to check the page and JSON export. |
| [Fixed frame](https://a-r-d.github.io/ant-game/?benchmark=frame&time=36) | Render once at 1920 × 1080. Set `time` between 0 and 60 seconds. Press H to hide or restore the panel for screenshots. |

Keep the tab visible. Hiding it interrupts the measurement. The canvas keeps a fixed render size even when the window scales the image down. After the final pass choose **Save JSON**. Record the device, GPU, power mode, refresh rate and browser settings alongside the file. Use **Exit test** to return to the normal crossing.

## What runs

The [Rust traffic script](../crates/ant-client/src/benchmark.rs) places 200 workers on each of five nested loops from the entrance to Cecropia. They are about 21.5% of live worker size so ten lanes can fit on one twig. The loops have different speeds. Space within a lane, gait, size, color and cargo vary by stable ID. The fixed seed is 2027. Both close and distant views use the game's meshes, poses, twig height field, batched renderer, sun and lens passes.

The [browser harness](../web/src/benchmark.js) starts the Rust client directly. There is no simulation worker, economy, ordering, picking or free camera in the timed route. Pickup and drop are scripted. The full-sized harvest animation and local traffic interactions belong to [live play](browser.md).

| Time | What to inspect |
| --- | --- |
| 0 to 10 s | All 1,000 bodies should be in frame. Green fragments travel toward the nest. |
| 10 to 20 s | The lens moves in toward the outside loaded lane. |
| 20 to 40 s | Worker 1 crosses the twig. The lens rises to clear moss near the second bank. |
| 40 to 50 s | The camera orbits as she drops the load and turns back. |
| 50 to 60 s | A return to the overview and a second close-up of the same worker. |

## Reading the JSON

Each pass reports frame count, elapsed time, average fps, intervals over 16.7 ms and the minimum submitted worker count during the first ten seconds. For each series the report gives the minimum, mean, median, p95, p99 and maximum. Percentiles use nearest rank. The build identifier hashes the standalone HTML before the identifier itself is inserted.

| Field | Interpretation |
| --- | --- |
| `intervalMs` | Wall time between animation callbacks, including the callback after the last submission. Includes browser scheduling and stalls. |
| `rustMs`, `submitMs`, `mainMs` | CPU time for the Rust scene update, host draw submission and the two together. Browser timer precision can round short samples to zero. |
| `drawn`, `detailed`, `low` | Submitted worker instances after culling. These counts include bodies hidden behind other objects. |
| `drawCalls`, `uploadBytes` | Draws inferred from nonempty batches across sun, scene and lens passes, plus the size of the per-frame instance upload. Excludes startup mesh uploads, the camera uniform and driver-internal operations. |
| `firstSubmitMs`, `firstFrameCpuMs` | Time from navigation to the first submission and the CPU cost of that first warm-up frame. Cache state can affect both. |
| `gpuMs`, `simulationMs`, `snapshotAgeMs` | Null. GPU timestamps are unavailable here and there is no simulation data transfer in this test. |

Run `cargo test --locked -p ant-client` for framing, route continuity and repeatable transforms. After a full build, `node web/check.mjs` checks the packed Wasm workload against both graphics buffer budgets. Check the [hardware goals](architecture.md#performance-budgets-and-evidence) separately on a named device. Software rendering is useful for inspecting frames and testing the report.

## Compare two builds at the same camera position

[compare-gl.mjs](../web/compare-gl.mjs) measures the live WebGL 2 scene in Firefox. Save two standalone HTML builds. The optional tool needs Node, `playwright-core` on the Node module path and its matching Firefox. Set `FIREFOX_BIN` if the Playwright Firefox executable is outside the default cache. The game and the CI build have no Playwright dependency.

```sh
node web/compare-gl.mjs before.html after.html carrier > carrier.json
node web/compare-gl.mjs before.html after.html opening > opening.json
node web/compare-gl.mjs before.html after.html cacao > cacao.json
node web/compare-gl.mjs before.html after.html approach > approach.json
node web/compare-gl.mjs before.html after.html margin > margin.json
node web/compare-gl.mjs before.html after.html lift > lift.json
node web/compare-gl.mjs before.html after.html entrance > entrance.json
node web/compare-gl.mjs before.html after.html lift --paired > paired-lift.json
```

The two creek shots start with worker 30 carrying a piece of Vine at 17:46 on seed 2027. The opening camera is 10.5 body lengths away. The carrier test pauses the simulation and advances the camera five times by 740 ms to reach a distance of 4.907 body lengths. Freezing time on the first frame would leave the camera at the crossing even though the worker is selected.

The Cacao and entrance comparisons use 960 × 600. The stand view starts in free play at 27:24 and presses **7**. The other three follow worker 51 on the bend at 27:18, at the blade at 27:23 and lifting the first piece at 27:24. The entrance control opens East in free play at 57:19 and presses **0**. Each shot advances 350 ms before the fixed-camera samples. Use the same machine and browser for both builds. Compare the median and 95th percentile in milliseconds and inspect the samples for drift between passes.

Each command loads A, B, B, A. The two creek shots use 820 × 520. Each load gets five warm-up frames and twelve timed frames. The script checks the renderer, drawing buffer, worker, clock and all 16 camera values. It also checks that each frame submitted a camera. The JSON includes the two build hashes, individual samples and pooled medians. Swap the file arguments and repeat if the machine is warming up.

If speeds change within a run, append `--paired` to the shot name. This holds two isolated pages open and measures one frame at a time, waiting for one page to finish before drawing the other. The order alternates each frame. The second pair of loads reverses the startup order. Both pages must remain visible to Firefox. The JSON adds `pairedWins` (how many of the 24 comparisons favored B) and `pairedSavingsMs` (the median of the individual A minus B differences). Run one comparison at a time on an otherwise idle machine.

Timing includes a synchronous one-pixel readback on each frame. This makes the browser wait for rendering to finish. It also adds synchronization cost. Use these numbers to compare builds in the same environment. Use the moving crowd test above for frame pacing.

### Foot placement on the twig

Run `node web/check-footing.mjs` after the browser build. The comparison with [2f2704c](https://github.com/a-r-d/ant-game/commit/2f2704c97867c3434c6cd3a928be805cc1be5cc5) uses the original crossing fixture on seed 2027. For the first 1,800 seconds on both banks, sample at 18 ms after each second and again 1/60 second later. Reconstruct the detailed rig on the CPU and compare each foot with the bark triangles. Exclude liftoff, touchdown and phase wrap from the slip comparisons. The measurements below cover 57,329 worker poses and 171,987 supporting legs. They cannot detect every intersection between frames.

| Contact measure in worker body lengths unless marked | Before | Current |
| --- | ---: | ---: |
| Loaded horizontal slip, p95 per frame | 0.00371 | 0.00169 |
| Empty horizontal slip, p95 per frame | 0.00537 | 0.00290 |
| Absolute vertical claw error, p95 | 0.01130 | 0.01139 |
| Absolute vertical claw error, p99 | 0.02457 | 0.02407 |
| Sampled ankles below bark | 12,420 (7.22%) | 1,972 (1.15%) |

In the middle twelve body lengths, group observations by worker and role and require at least ten observations. Cadence is the median number of full walk cycles per simulated second, calculated from the phase change. Reach is distance per cycle divided by the worker’s own length. The ranges show the 10th to 90th percentiles of individual medians. The same 83 workers appear both with and without cargo. Another 65 were sampled as scouts.

| Role | Earlier cycles/s | Current cycles/s | Earlier reach | Current reach |
| --- | ---: | ---: | ---: | ---: |
| Empty | 6.23 | 5.50 | 0.219 to 0.220 | 0.222 to 0.275 |
| Loaded | 8.27 | 6.78 | 0.165 to 0.165 | 0.180 to 0.223 |
| Scout | 14.76 | 11.43 | 0.219 to 0.221 | 0.251 to 0.310 |

The [free-play passing test](../web/check-passing.mjs) also measured 0.00154 p95 slip over 22,716 contacts for the returning carriers. The indoor task animations and scripted crowd benchmark have their own timing.

### Live grove and stride views

Firefox 157, WebGL 2, Linux, Mesa llvmpipe software rendering, device scale 1. These short runs include a synchronous pixel readback. They cannot establish hardware frame rates. The previous build was [2f2704c](https://github.com/a-r-d/ant-game/commit/2f2704c97867c3434c6cd3a928be805cc1be5cc5). The probe used seed 2027, five warm-up frames, then twelve samples advancing the browser clock by 1/60 second each. It alternated the order of two isolated pages per frame. The camera, clock and selected worker matched across 72 paired samples. Each new view was timed alone.

| View at startup | 1280 × 800 median ms, before → current | 390 × 844 median ms, before → current | Current draws, wide / portrait |
| --- | ---: | ---: | ---: |
| [Cacao at 27:24](https://a-r-d.github.io/ant-game/?view=cacao) | 206.5 → 213 | 115 → 115.5 | 25 / 25 |
| [Passing at 19:22](https://a-r-d.github.io/ant-game/?view=passing) | 183 → 185.5 | 131 → 133 | 20 / 24 |
| [Carrier at 17:46](https://a-r-d.github.io/ant-game/?view=carrier) | 375 → 386.5 | 159 → 158.5 | 24 / 22 |
| [Grove at 27:39](https://a-r-d.github.io/ant-game/?view=grove) | 285.5 | 178 | 29 / 29 |
| [Roots at 27:39](https://a-r-d.github.io/ant-game/?view=buttress) | 225 | 110 | 20 / 25 |
| [Stride at 49:05, quarter speed](https://a-r-d.github.io/ant-game/?view=stride&slow) | 264.5 | 176 | 22 / 22 |

In the original Cacao view the new trees add three draws and 22,314 submitted triangles across the color and shadow passes. The distant canopy skips the shadow pass. Passing and Carrier retained the same draw and triangle counts. Small timing differences fall within run-to-run noise.

### Cacao forest comparison

A separate Firefox 157 WebGL 2 run on Linux compared the original Cacao clearing at `ff6f663` with the layered grove. Mesa llvmpipe rendered at 960 × 600. Each view used two loads of each build in A, B, B, A order. After the initial frame and five warm-up frames, the probe advanced 1/60 second per sample within the same simulation tick. It waited for GL completion and read one pixel. The comparison checked all 16 camera values and the worker state on each frame. The fixed shots above hold a single instant for easier spot checks.

| View in seed 2027 | Before median / p95 (ms) | Grove median / p95 (ms) | Triangles per frame, before / grove |
| --- | ---: | ---: | ---: |
| Stand at 27:24 | 185 / 228 | 210.5 / 253 | 1,111,267 / 658,081 |
| Worker 51 on the bend at 27:18 | 103 / 107 | 113.5 / 125 | 973,341 / 774,429 |
| Worker 51 at the margin at 27:23 | 116 / 129 | 122 / 130 | 944,191 / 630,597 |

Each timing summarizes 24 samples per build and view. Triangle counts include both shadow and color passes plus the final screen triangle. Both builds slowed during the second wide pass. Culling cut the number of triangles by 20% to 41%, but rendering the denser vegetation and light cost 5% to 14% more time on this software renderer. Physical GPU performance remains unmeasured.

### Outdoor worker back faces

The next pass kept the grove, all worker triangles, the full shadow pass and the same simulation. Only the WebGL 2 outdoor worker color draw changed. Back-face culling lets the rasterizer reject inward-facing views of closed body parts before shading them. The bake tests check face orientation and paired edges. Only buried bristle roots can have open edges.

The table shows median / p95 milliseconds on Firefox 157, Mesa llvmpipe, Linux, 960 × 600. Use comparisons within this table. The machine's rendering speed varied between runs.

| View, seed 2027 | Before the grove `ff6f663` | Grove `330a46e` | Grove with culling |
| --- | ---: | ---: | ---: |
| Stand at 27:24 | 235.5 / 284 | 259.5 / 305 | 217 / 237 |
| Worker 51 lifting at 27:24 | 138 / 154 | 152 / 168 | 138 / 145 |
| Worker 51 on the bend at 27:18 | 119.5 / 124 | 131 / 139 | 117 / 127 |
| East entrance at 57:19 | 223.5 / 249 | 228 / 246 | 137.5 / 146 |

Separate page loads gave mixed results. In one A, B, B, A run, the lift median rose from 130 to 136.5 ms even as p95 fell from 156 to 151 ms. To control for drift, the three-build run above loaded each build in its own page, drew one page at a time and cycled through all six possible orders. Starting at the listed second, the probe advanced 140 ms on the first warm-up frame, then 1/60 second per frame for five more warm-ups and 24 measurements. Each measurement waited for GL completion and a one-pixel read. It checked the camera and worker state at each step. The two grove builds also matched per-batch instance counts, draw counts and triangle counts.

Culling won all 96 matched comparisons against the grove release. A separate check toggling only the culling state on the same frozen frame won 70 of 72 pairs. The paired mode above provides a simpler two-build check at a fixed instant. These measurements cover software WebGL 2. They give no estimate of speed on a physical GPU or on WebGPU.

### Grove wildlife and ground cover

This run compares [f2823cd](https://github.com/a-r-d/ant-game/commit/f2823cd9a2bd8b657a815971175f9b42c584725f) with the animated grove and creek beetle. Firefox 157 ran WebGL 2 on Mesa llvmpipe, Linux, Core i7-10700, device scale 1. The portrait runs use the same desktop machine. Each time includes the animation callback and a synchronous one-pixel readback. These are software rendering measurements. They exclude presentation and cannot predict a phone or graphics card's frame rate.

The two builds ran in separate pages, alternating which page drew first on each frame. A second pass reversed the page creation order. Both passes used seed 2027 and advanced the scene by 1/60 second per frame. After five warm-up frames per pass, each build contributed 24 samples per row, covering the same 12 moving phases twice. The creek rows sample the scripted 1,000-worker route at 1 and 30 seconds. Camera values, worker counts and worker transform hashes matched in all 192 pairs.

Times give the median and nearest-rank p95 in milliseconds. Geometry columns give medians for the previous and new builds, including the shadow and lens passes.

| View | Pixels | Previous ms | Wildlife ms | Draws | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Grove, 27:39 | 1280 × 800 | 512.5 / 568 | 514.5 / 662 | 29 → 35 | 739,349 → 749,633 |
| Roots, 27:39 | 1280 × 800 | 291.5 / 361 | 318.5 / 418 | 20 → 26 | 464,327 → 474,047 |
| Cacao, 27:24 | 1280 × 800 | 441 / 598 | 464 / 562 | 25 → 31 | 680,395 → 690,679 |
| Grove, 27:39 | 390 × 844 | 319.5 / 412 | 345.5 / 425 | 29 → 35 | 629,631 → 639,351 |
| Roots, 27:39 | 390 × 844 | 175.5 / 317 | 194.5 / 332 | 25 → 31 | 500,269 → 509,989 |
| Cacao, 27:24 | 390 × 844 | 186.5 / 232 | 209 / 258 | 25 → 31 | 638,505 → 648,789 |
| Creek overview, 0:01 | 960 × 540 | 933.5 / 1336 | 939 / 1427 | 20 → 20 | 2,647,429 → 2,647,429 |
| Creek tracking, 0:30 | 960 × 540 | 732.5 / 838 | 746.5 / 1027 | 20 → 20 | 2,871,045 → 2,871,045 |

In each forest shot, the ground cover, flower and butterfly add three draws in color and three in shadow. The desktop Grove median changed by less than 1%, but its p95 rose by 94 ms. The three portrait medians rose by 8% to 12%. The Roots camera can still submit the flower and butterfly outside the visible clearing because its culling bounds allow room for motion and shadows. The two passes sample a short part of each route. Run-to-run variation was large on some views. For example, the old portrait Roots medians were 145.5 and 258.5 ms on successive passes.

The creek measurements use the final correction for a Guava leaf shading error found in the first crowd run. The six forest timings precede that change. Their last frames matched byte for byte on replay after the fix.

### Cacao flowers and grove visibility

This run compares [f32ddcc](https://github.com/a-r-d/ant-game/commit/f32ddcc3641709933d3c6c43e942138579d82185) with the close flower and the tighter grove bounds. Firefox 157 ran WebGL 2 on Mesa llvmpipe, Linux, Core i7-10700, device scale 1. Both sizes use desktop software rendering. Each sample includes one moving frame and a synchronous one-pixel readback. It excludes display presentation.

The four paired views use seed 2027. Each pass warms up for five frames, then samples 12 consecutive phases spaced 1/60 second apart in colony time. The pages alternate which one renders first, and the second pass reverses page creation order. The camera, clock, selected worker, visible worker count and worker transform hash matched across all 96 pairs. Flower has no preceding view, so it runs once at each size.

Times show median / nearest-rank p95 in milliseconds. The paired change is the median of the 24 individual differences, current minus previous. A positive change means the frame took longer. Draw and triangle counts include the shadow and final screen passes.

| View | Pixels | Previous ms | Current ms | Paired change, ms | Draws | Triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Grove, 27:39 | 390 × 844 | 255 / 431 | 255 / 410 | +12.5 | 35 → 33 | 639,351 → 464,695 |
| Roots, 27:39 | 390 × 844 | 148.5 / 179 | 144 / 180 | +4 | 31 → 31 | 509,989 → 432,809 |
| Cacao, 27:24 | 390 × 844 | 259 / 356 | 280.5 / 343 | +13 | 31 → 31 | 648,789 → 571,609 |
| Flower, 27:39 | 390 × 844 | n/a | 188 / 214 | n/a | 31 | 414,791 |
| Cacao, 27:24 | 1280 × 800 | 375.5 / 435 | 388.5 / 447 | +9.5 | 31 → 31 | 690,679 → 613,499 |
| Flower, 27:39 | 1280 × 800 | n/a | 329.5 / 357 | n/a | 31 | 415,219 |

At 390 × 844 the Grove camera drops the bank behind it and four distant cutting blades. That saves 174,656 submitted triangles, or 27.3%, across both passes. Wider views keep the simple blossoms. Only a close view of the trunk submits the detailed flower cluster and its visitor.

The portrait timings show no consistent speedup. In Roots the pooled median fell, yet the median of the matched frame differences rose by 4 ms. The portrait Cacao camera took longer in both passes. Its previous and current medians were 226 and 235 ms on the first pass and 307.5 and 314.5 ms on the second. This variation limits what the short run can tell us. Physical GPU performance and phone frame rates remain unmeasured.
