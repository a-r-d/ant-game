# Rust engineering guide

[Architecture](architecture.md) · [First graphics milestone](graphics-milestone.md) · [Match tests](playtests.md)

**Implemented today.** The [headless simulator](headless.md) and [browser scene](browser.md) share the same Rust model. The [CI workflow](../.github/workflows/check.yml) covers native tests, Wasm builds, asset validation and native-to-Wasm trip checks. The current browser entry points export a small typed-array interface. The wgpu migration, wasm-bindgen bindings and full WebDriver tests below remain planned.

Write the simulation and renderer in Rust from the first scene. Ship both as WebAssembly. A contributor changing how workers queue at a crossing should be able to check the change, run a failing case and fix it in seconds without starting a browser.

## Keep the build small

Use a virtual Cargo workspace with edition 2024 and resolver 3. Pin one stable compiler release in `rust-toolchain.toml` with rustfmt and Clippy. For the browser checks install [wasm32-unknown-unknown](https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html). Commit the workspace `Cargo.lock`. Pin the wasm-bindgen CLI to the matching library version. Upgrade the toolchain and its lint baseline together in deliberate changes.

| Package | Form | Allowed dependencies within the game |
| --- | --- | --- |
| `ant-protocol` | Portable Rust library | None. Versioned messages and snapshot formats only. |
| `ant-sim` | Portable Rust library | `ant-protocol` |
| `simulator` | Native runner, reports and sweeps | `ant-sim` |
| `ant-worker` | Wasm entry crate, `cdylib` | `ant-sim`, `ant-protocol` |
| `ant-client` | Wasm entry crate, `cdylib` | `ant-protocol`. Owns camera, picking and draw batches. Direct GPU bindings, shaders and HUD currently live in `web/src`. |

All five workspace members support native checks. For fast iteration target the package being edited. Keep browser bindings, clocks, file access and graphics out of their dependency trees. Use Cargo metadata in CI to check the resolved normal dependencies for both targets. A new transitive path from the worker to wgpu or from the client to the simulation should fail the check.

- Enable the wgpu browser WebGPU backend and WGSL support needed by the client. Select only the web-sys APIs in use. Audit dependency features and duplicates with `cargo tree -e features` and `cargo tree -d` for the relevant target.
- Start with modules inside the four crates. Extract a new crate when it isolates a dependency or establishes a useful test boundary. Review the compile cost of new procedural macros and generic-heavy dependencies.
- Keep Blender, texture compression, mesh conversion and asset validation outside Cargo's normal build. A change to ant behavior must never rebake artwork. Load assets and WGSL separately in development so an art or shader edit can refresh without recompiling Rust.
- Use incremental compilation, no LTO and unoptimized workspace code in local dev and test profiles. Keep debug assertions and overflow checks. Start with line tables for backtraces and allow full debug info for debugging. Optimize individual dependencies only after measuring the cost. Reserve release optimization and any Wasm post-processing for benchmark and release jobs.

## The local edit loop

Use rust-analyzer for editor diagnostics and [cargo check](https://doc.rust-lang.org/cargo/commands/cargo-check.html) on the package being changed. Keep a native check and a browser-target check available separately. Checking a native stub alone misses code behind Wasm target flags.

| Change | First check | Next test |
| --- | --- | --- |
| Movement or economy | `cargo check -p ant-sim` | `cargo test -p ant-sim --lib` with an optional test name filter |
| Snapshot layout | `cargo check -p ant-protocol` | `cargo test -p ant-protocol`, then check both Wasm consumers |
| Camera, renderer or HUD | `cargo check -p ant-client --target wasm32-unknown-unknown` | Rebuild the client and inspect the repeatable camera run |
| Worker adapter | `cargo check -p ant-worker --target wasm32-unknown-unknown` | Run the dedicated worker tests and replay a recorded route |

Keep the full CI suite off the save path. For browser iteration, rebuild only the affected entry crate and regenerate only its bindings. A protocol change rebuilds both modules. Preserve the other module and the asset cache across reloads.

### Compile-time targets

Measure elapsed wall time on a named development machine. These initial budgets apply to a small change in a leaf module with dependencies and the relevant target already built.

| Work after a one-line change | Warm median target |
| --- | ---: |
| Check `ant-sim` | ≤ 1 s |
| Compile and run one focused native simulation test | ≤ 3 s |
| Rebuild worker Wasm and generate its bindings | ≤ 5 s |
| Rebuild client Wasm and generate its bindings | ≤ 8 s |

Warm each command once, then time five real edits that change the output. Report the median and slowest run, compiler, hardware, profile and target. A no-op cache hit is a separate measurement. Record a clean build with dependencies already downloaded and a shared-protocol edit separately. Both matter for new contributors.

Capture native baselines with the first simulation and Wasm baselines with the first scene. If a budget is missed or a change slows the median by more than 20% on the same machine, repeat the measurement and inspect [Cargo timings](https://doc.rust-lang.org/cargo/reference/timings.html) with `cargo build --timings` for that package and target. Time binding generation separately. Look for new dependency features, crates rebuilding unnecessarily and expensive linking. Keep timing comparisons on stable hardware. Use shared CI runners for correctness checks.

## Formatting, compiler checks and lint policy

- Use rustfmt defaults for the pinned edition. Run `cargo fmt --all` locally. Reject formatting drift in CI.
- Define [workspace lints](https://doc.rust-lang.org/cargo/reference/workspaces.html#the-lints-table) at the root and require every member to inherit them. Forbid unsafe code in the core and deny ignored must-use results. The two Wasm adapters allow only the symbol-export attributes at their entry points. They use no unsafe blocks. Prefer safe slice operations and checked decoders at the Wasm boundary.
- Run [Clippy](https://doc.rust-lang.org/clippy/usage.html) on native and Wasm code. Treat compiler and Clippy warnings as errors in CI. Start with the default groups. Deny `dbg_macro`, `todo`, `unimplemented`, `unwrap_used` and `expect_used` in production code. Test modules may use explicit expectations with useful failure messages.
- Select additional pedantic or restriction lints individually. Put a justified exception on the smallest affected item with a reason. Keep project-wide suppressions out of the workspace. Use explicit errors for malformed inputs, unavailable adapters and device loss.
- Check shaders separately. Rust compilation cannot validate a WGSL binding layout against a live WebGPU pipeline. Validate the shipped shaders and create each pipeline under WebGPU validation during browser tests.

## Test patterns

Start with a small world, a fixed seed and a list of orders at specific ticks. Advance the simulation directly. Assert externally meaningful outcomes and include the seed, tick, ant or colony ID and recent orders on failure. Never use sleep to advance game time.

| Layer | What to exercise | Example |
| --- | --- | --- |
| Unit tests beside the rule | One transition or boundary, using table-driven cases | At 119 adults the victory timer resets. At 120 fed adults it advances. |
| Native integration tests under `tests/` | Several systems exchanging state | Block a crossing during a return, reroute twice and verify every fragment is delivered, dropped or still carried exactly once. |
| Property tests | Conservation and ownership across generated sequences, with reduced failing inputs saved | No double claims, negative food, stale ID reuse or worker assigned to two jobs. Keep generators as native dev dependencies. |
| Replay fixtures | Run the same orders through native and browser Wasm builds | Compare counts and canonical state at agreed ticks. Report the first divergence and preserve the input. |
| Protocol tests | Round trips and invalid messages | Reject unknown versions, truncated records, impossible counts and stale match IDs without a trap. |
| Wasm adapter tests | Use wasm-bindgen-test in a real browser and dedicated worker | Check startup, transferred buffer reuse, memory growth, pause and restart. |
| Browser end-to-end tests | Drive the built static site with Playwright | Follow the same worker through detail changes, reload, verify WebGPU initialization and test the unsupported-device message. |
| Performance and visual review | Reproduce a fixed route and capture overhead and ground-level views | Use the [graphics acceptance run](graphics-milestone.md#acceptance-run) and [scale workloads](architecture.md#performance-budgets-and-evidence). |

Keep deterministic fixtures portable. Use explicit integer widths, stable ordering and seeded randomness. Exclude render-only fields and wall-clock timestamps from comparisons. Validate saved expected results before updating them. Every fixed simulation bug should leave a small regression test. Replay lengths, property-test case counts and visual tolerances should be explicit.

## CI and delivery

Run the native and Wasm checks in parallel jobs. Cache dependencies and compatible artifacts by toolchain, target, profile and lockfile. Keep the native path independent of WebGPU and browser tooling. Add new native packages to the checks as the workspace grows.

**Formatting and native correctness**

```sh
cargo fmt --all -- --check
cargo check --locked --workspace --all-targets
cargo clippy --locked --workspace --all-targets -- -D warnings
cargo test --locked --workspace
```

**Wasm compilation and linting**

```sh
rustup target add wasm32-unknown-unknown
cargo build --locked -p ant-protocol -p ant-sim --target wasm32-unknown-unknown
cargo clippy --locked -p ant-protocol -p ant-sim --target wasm32-unknown-unknown -- -D warnings
cargo clippy --locked -p ant-client -p ant-worker --target wasm32-unknown-unknown --lib -- -D warnings
python3 -B web/build.py
node web/check.mjs
```

**Wasm execution.** Configure `wasm-bindgen-test-runner` as the Cargo runner for the Wasm target and provide a compatible browser and WebDriver. Set the [test environment](https://wasm-bindgen.github.io/wasm-bindgen/wasm-bindgen-test/browsers.html) per test binary. Use browser mode for client tests and dedicated worker mode for worker tests. Require both suites to execute tests.

```sh
cargo test --locked -p ant-client -p ant-worker --target wasm32-unknown-unknown --lib
```

**Package the browser build.** For release, build both entry crates and generate [ES module bindings](https://wasm-bindgen.github.io/wasm-bindgen/reference/deployment.html) from the resulting Wasm. Use the same path without release optimization for local browser checks.

```sh
cargo build --locked --release --target wasm32-unknown-unknown -p ant-client -p ant-worker
wasm-bindgen --target web --out-dir dist/client target/wasm32-unknown-unknown/release/ant_client.wasm
wasm-bindgen --target web --out-dir dist/worker target/wasm32-unknown-unknown/release/ant_worker.wasm
```

Stage both generated modules, their bindings, the small browser and worker entry scripts, HTML, CSS, WGSL and runtime assets together under one build ID. Check protocol compatibility at startup. Serve the static result over HTTPS with the `application/wasm` MIME type. Run browser smoke tests against this exact output before publishing it. Record compressed download size for both modules and assets.

A machine without a WebGPU adapter can test the unsupported path. Require a successful render on a WebGPU-capable runner for the graphics check. Keep long matches, stress scenes and hardware timing comparisons in separate jobs so they never delay a focused local test.
