<h1 align="center">Leafcutters</h1>
<p align="center">Two colonies, a fallen twig, and a creek in the Belizean rainforest.</p>
<p align="center">
  <strong><a href="https://a-r-d.github.io/ant-game/">Play in your browser</a></strong>
  &nbsp; · &nbsp; <a href="https://a-r-d.github.io/ant-game/?case=fork">Follow scout 64</a>
  &nbsp; · &nbsp; <a href="docs/design.md">Project goals</a>
  &nbsp; · &nbsp; <a href="docs/graphics-milestone.md">Art direction</a>
  &nbsp; · &nbsp; <a href="docs/architecture.md">Architecture</a>
</p>

[![Leafcutters carrying bright green fragments across the creek in the running 3D game](assets/scene/browser.jpg)](https://a-r-d.github.io/ant-game/)

The idea came from stopping to watch a line of leafcutters in Belize. From a few steps away, all you see is a ribbon of green. Get closer and you can spend ten minutes watching one ant wrestle a leaf over a twig.

We want to build an open-source strategy game that’s just as satisfying to leave running as a screensaver. **The creek crossing is the first playable scene.** Two colonies forage, raise brood and compete for the same trees. Follow a worker home, steer the colony toward a different plant, or let the ants decide. The full competitive game is still [on the drawing board](docs/prototype.md).

## Nine seconds with a scout

[Start at 32:02](https://a-r-d.github.io/ant-game/?case=fork). The West colony is sending workers to a crowded Cecropia. Scout 64 is on her way home from Guava. When she arrives at **32:11**, watch the plant name change. The last Cecropia carriers are still on the trail when the first new Guava load gets home.

Replay it and use **? → Foraging preference** to favor Cecropia before she returns. [See why that one decision matters.](docs/dynamics.md#the-fork-at-3211)

| At the crossing | Controls |
| --- | --- |
| Follow a worker | Click an ant or her leaf, or press **A** to find a carrier |
| Explore the twig | Drag to pan, right-drag to orbit, scroll or pinch to zoom |
| Look down from above / reset the view | **O** / **Home** |
| Switch colonies / open the field guide | **C** / **?** |
| Pause / resume | **Space** |
| Leave the forest on screen | **F** for full screen, **H** to hide the controls |

## Inside the colony

| Read | Explore |
| --- | --- |
| [Project goals and game design](docs/design.md) | Automatic play, taking over a colony and handing it back |
| [First graphics milestone](docs/graphics-milestone.md) | What a trail should look like from overhead and at ant height |
| [Architecture and performance goals](docs/architecture.md) | The path toward 100,000 simulated ants and 50,000 visible at 60 fps |
| [Browser scene](docs/browser.md) | Camera controls, the renderer and how the game gets to GitHub Pages |
| [Colony dynamics](docs/dynamics.md) · [Early experiments](docs/simulation.md) | When to abandon a tree and what makes a detour stick |
| [The Twig](docs/prototype.md) · [Playtests](docs/playtests.md) | A proposed competitive match and ways to test it |
| [Headless simulation](docs/headless.md) · [Rust guide](docs/rust.md) | Replays, experiments, tests and fast local builds |

## Build the crossing

With rustup and Python 3.10+ installed, run these commands from the repository root.

```sh
rustup target add wasm32-unknown-unknown
python3 -B web/build.py
```

Open `web/dist/index.html` in a browser with WebGPU or WebGL 2. The file works offline. It includes both Rust WebAssembly modules, the [workers](assets/worker/README.md), [leaf fragments](assets/foliage/README.md) and [twig](assets/crossing/README.md). Compare the screenshot above with the [Blender still](assets/scene/preview.jpg).

A Web Worker runs the simulation. A second Rust module builds the scene and controls the camera. JavaScript currently submits GPU commands and handles the interface. Moving GPU submission to wgpu is a longer-term goal. The [sound cue planner](assets/audio/README.md) is ready for experiments, but the scene is still silent.

## Run a day in the forest

The same simulation runs natively without a browser or GPU. Run a full day, then record six shorter experiments in a fresh directory.

```sh
cargo run --release -p simulator -- --hours 24 --scout-detours
cargo run --release -p simulator -- --tour runs/first-look
```

Open `runs/first-look/index.html` and compare cases 3, 4 and 5 at the same time on the slider. A one-minute order can leave both colonies competing for the same tree for hours.

[MIT license](LICENSE) · [Builds and deployments](https://github.com/a-r-d/ant-game/actions/workflows/check.yml)
