# Listening to a trail

The [browser scene](../../docs/browser.md) starts silent. Enable sound to hear the creek under the twig. Move toward a tree and the water recedes behind the leaves. Follow a forager in close and listen for two quick bites when she cuts a fragment, then a softer brush when she reaches the nest.

## Browser sound

The [Web Audio mixer](../../web/src/forest.js) filters one generated stereo noise buffer into a creek, little groups of ripples, fluttering foliage and brief close-up effects. Weather runs in real time, even at 8× or on pause. Hiding the tab suspends audio. Muting fades out and suspends the same context so repeated toggles reuse it. Everything runs offline.

The camera's focus point sets the creek level. The active worker's trip in the [simulation snapshot](../../crates/ant-protocol/src/lib.rs) determines cut and delivery times. Scouts never carry fragments. Picking a worker already on the way home skips her cut. Pausing, releasing the worker or zooming out stops tracking close-up effects. These sounds are deliberately exaggerated to make individual actions easier to notice.

This first mix has a single switch. Separate controls for the forest and close-up effects, distant calls and sparse instrumental music remain future listening experiments. The [offline planner](../../tools/audio/plan_cues.py) below is for auditioning recorded trips separately.

## Plan a close-up from real trips

From the repository root, record an experiment to a new directory. Use Python 3 with the standard library to select one shot. The following example follows West's Guava route from second 60 up to, but excluding, second 180.

```sh
cargo run --release -p simulator -- --seed 2027 --minutes 4 --trips --out runs/listen
python3 tools/audio/plan_cues.py runs/listen/trips.csv \
  --side West --route Guava --at patch --start 60 --duration 120 > runs/listen/cuts.csv
python3 -B -m unittest discover -s tools/audio
```

Use `--at nest` instead for a shot at the entrance. The two perspectives are alternatives. Select `West` or `East` and one of `Home` (the private shrub), `Guava`, `Cecropia` or `Vine`. Keep the shot within the recorded run. A departing worker's scheduled return can fall beyond the end of the experiment.

| Perspective | Cue names | Intended sounds |
| --- | --- | --- |
| Patch | `leaf_snip`, `leaf_nibble`, `leaf_tear` | A crisp cut, two soft bites, a little fibrous tear |
| Nest | `leaf_brush`, `leaf_settle`, `leaf_flick` | Leaves brushing, a fragment settling, a short papery flick |

The planner skips scouts. Cuts occur at the trip midpoint, when [the simulation marks the worker as carrying](../../crates/ant-protocol/src/lib.rs). Returns occur at arrival. Each output row gives the absolute simulation `second`, the `side`, `route`, `ant` and `depart` fields for finding the original trip, a proposed `cue` and its `gain_db` adjustment.

A stable draw breaks simultaneous ties. After each cue the planner waits 6 to 13 seconds before considering another. This caps a continuous shot at ten sounds per minute even on a crowded trail. Plan the whole shot at once to preserve this spacing across edits. Cue gains range from -30 to -24 dB relative to the source clip. Use short, dry clips with matched levels and audition the result before treating those values as final.
