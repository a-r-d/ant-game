"""Build a standalone HTML file with no CDN, server, fetch or package manager."""
import base64
import hashlib
import json
import os
from pathlib import Path
import struct
import subprocess
import sys

from footing import crossing, entrance, reach

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "web/src"
DIST = ROOT / "web/dist"
ART = DIST / "art"
TARGET = "wasm32-unknown-unknown"


def build():
    toolchain = os.environ.get("ANT_TOOLCHAIN")
    # Keep native development on the pinned toolchain. An offline workstation
    # may already have the browser target installed on stable instead.
    if not toolchain and not os.environ.get("RUSTUP_TOOLCHAIN"):
        def installed(flag):
            result = subprocess.run(["rustc", *flag, "--target", TARGET, "--print", "target-libdir"],
                                    cwd=ROOT, capture_output=True, text=True)
            return result.returncode == 0 and any(Path(result.stdout.strip()).glob("libstd-*.rlib"))

        if not installed([]) and installed(["+stable"]):
            toolchain = "stable"
            print("Using installed +stable Wasm target for this build.", file=sys.stderr)
    cargo = ["cargo"] + (["+" + toolchain] if toolchain else [])
    subprocess.run(cargo + ["build", "--locked", "--release", "--target", TARGET,
                           "-p", "ant-worker", "-p", "ant-client"], cwd=ROOT, check=True)
    subprocess.run([sys.executable, "-B", "tools/blender/bake/bake.py"], cwd=ROOT, check=True)
    package()


def package():
    def load(name):
        return (SOURCE / name).read_text(encoding="utf-8")

    def enc(binary):
        return base64.b64encode(binary).decode("ascii")

    info = json.loads((ART / "index.json").read_text())
    files = {}
    for name in ("twig", "banks", "worker", "worker-low", "alate", "leaf-low", "leaf",
                 "cargo1", "cargo2", "cargo3", "cargo4", "chamber", "garden", "cache", "brood",
                 "queen", "alcove", "egg", "hollow", "midden", "husk",
                 "ration", "flake", "tip", "glade", "clod", "annex", "store-leaf",
                 "vault", "mycelium", "reach", "piper", "inga", "tuft", "backdrop", "wing", "larva", "pupa", "lining", "cacao", "recess",
                 "duff", "understory", "buttress", "rainforest", "groundcover",
                 "butterfly", "perch", "beetle", "blossom", "midge", "cuts", "poses", "loam"):
        files[name + ".bin"] = enc((ART / (name + ".bin")).read_bytes())
    for name in ("twig", "bark-normal", "banks", "glade", "leaf", "cargo1", "cargo2", "cargo3", "cargo4"):
        files[name + ".png"] = enc((ART / (name + ".png")).read_bytes())
    lanes = json.loads((ROOT / "assets/crossing/crossing.route.json").read_text())["lanes"]
    for key in ("left", "right"):
        assert len(lanes[key]) == 185
    points = [row for key in ("left", "right") for row in lanes[key]]
    files["lanes.bin"] = enc(
        b"".join(struct.pack("<6f", *row["p"], *row["n"]) for row in points)
        + b"".join(struct.pack("<f", row["s"]) for row in points)
        + crossing((ART / "twig.bin").read_bytes(), info["twig"])
        + entrance((ART / "banks.bin").read_bytes(), info["banks"])
        + reach((ART / "reach.bin").read_bytes(), info["reach"]))
    target = ROOT / os.environ.get("CARGO_TARGET_DIR", "target") / TARGET / "release"
    for name in ("ant_client.wasm", "ant_worker.wasm"):
        files[name] = enc((target / name).read_bytes())
    # Only the simulation binary affects replay compatibility. Changes to
    # cameras, UI, art or shaders can ship without invalidating a colony.
    simulation = hashlib.sha256((target / "ant_worker.wasm").read_bytes()).hexdigest()
    validation = load("save-format.js")
    shaders = {key: load("scene." + key) for key in ("wgsl", "vert", "frag")}
    journeys = load("journeys.js")
    for scene in ("forest", "gallery", "nursery", "queen", "harvest", "taproot", "strata", "flight", "moon"):
        photo = (ROOT / "assets/scene" / f"journey-{scene}.jpg").read_bytes()
        uri = "data:image/jpeg;base64," + base64.b64encode(photo).decode("ascii")
        journeys = journeys.replace(f"__JOURNEY_{scene.upper()}__", uri)
    script = "\n".join([
        "'use strict';",
        "const files=" + json.dumps(files) + ";",
        "const info=" + json.dumps(info) + ";",
        "const shaders=" + json.dumps(shaders) + ";",
        "const workerSource=" + json.dumps(validation + "\n" + load("worker.js")) + ";",
        "const simulationBuild=" + json.dumps(simulation) + ";",
        validation, load("local-slot.js"), load("saves.js"),
        load("webgpu.js"), load("webgl.js"), load("trails.js"), load("territory.js"), load("forest.js"),
        load("benchmark.js"), load("provisions.js"), load("journal-data.js"), load("journal.js"),
        load("deep-layout.js"), load("deep-link.js"), load("deep-world.js"), load("deep-earth.js"), load("deep-grove.js"),
        load("deep-life.js"), load("deep-face.js"), load("deep-trace.js"), load("deep-memory.js"), load("deep-archive.js"), load("deep-miniature.js"), load("deep-album.js"), load("deep-works.js"), load("deep-story.js"),
        load("deep-root.js"), load("deep-shoots.js"), load("deep-husk.js"), load("deep-night.js"), load("deep-fireflies.js"), load("deep-canopy.js"), load("deep-mouth.js"), load("deep-loam.js"), load("deep-deadwood.js"), load("deep-flora.js"), load("deep-bridge.js"), load("deep-weather.js"),
        load("deep-cave.js"), load("deep-furnish.js"),
        load("deep-rig.js"), load("deep-geode.js"), load("deep-veil.js"), load("deep-cathedral.js"), load("deep-salt.js"), load("deep-parade.js"), load("deep-walk.js"), load("deep-walk-eye.js"), load("deep-walk-ui.js"), load("deep-lens.js"), load("deep-atlas.js"),
        load("deep-director.js"), load("deep-cinema.js"), load("deep-preparation.js"), load("deep-paths.js"), load("deep-relief.js"), load("deep-court.js"), load("deep-district.js"), load("deep-farm.js"), load("deep-cistern.js"), load("deep-catchment.js"), load("deep-strata.js"), load("deep-strata-stats.js"), load("deep-timelapse.js"), load("deep-city-ribbon.js"), load("deep-projects.js"), load("deep-labor.js"), load("deep-badges.js"), load("deep-roster.js"), load("deep-worker-record.js"), load("deep-pin-portrait.js"), load("deep-pins.js"), load("deep-view.js"), journeys, load("main.js")])
    html = load("index.html").replace("/*STYLE*/", load("style.css") + "\n" + load("deep.css") + "\n" + load("deep-atlas.css") + "\n" + load("deep-history.css") + "\n" + load("deep-cinema.css") + "\n" + load("deep-walk-ui.css") + "\n" + load("journeys.css") + "\n" + load("deep-preparation.css") + "\n" + load("deep-paths.css") + "\n" + load("deep-projects.css") + "\n" + load("deep-roster.css") + "\n" + load("deep-pins.css") + "\n" + load("deep-album.css")).replace("/*BUNDLE*/", script)
    # Fingerprint the standalone build, including shaders, art and both Wasm modules.
    html = html.replace("/*BENCHMARK_BUILD*/", hashlib.sha256(html.encode("utf-8")).hexdigest())
    (DIST / "index.html").write_text(html, encoding="utf-8")
    print(f"Open {DIST / 'index.html'} ({len(html) / 1e6:.1f} MB)")


if __name__ == "__main__":
    if sys.argv[1:] == ["--pack-only"]:
        package()
    else:
        build()
