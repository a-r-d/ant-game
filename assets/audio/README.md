# Listening to a trail

This directory describes the intended mix. The [offline planner](../../tools/audio/plan_cues.py) turns recorded trips into a cue sheet. No audio files or playback code are included.

## Three independently optional layers

- **Forest.** A quiet bed of flowing water and canopy movement, with distant calls far apart. Let it continue through camera moves. For a long watch, check that a distinctive call or splash never gives away a loop.
- **Music.** Slow instrumental phrases with space for the forest to come through. Leave stretches of silence. A different colony taking the lead should never restart a phrase.
- **Close-up effects.** A few individual leaf sounds when the camera is close enough to see a cut or a delivery. Fade these away as the camera rises. The cues exaggerate the sound of a tiny piece of foliage to make the action readable.

Start silent until the viewer enables sound. Keep each layer independently adjustable. For the first listening test, follow a worker, pull up to the wide view, then leave the camera alone for ten minutes. Listen for repeated accents and check how the unmixed forest feels by itself.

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
