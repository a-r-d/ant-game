# Crossing still

[The macro view](../../../assets/scene/preview.jpg) is an offline art test. It uses the exported worker, cargo, whole leaf and twig GLBs and the three-dimensional path samples beside the twig.

From the repository root with Blender 4.5 LTS installed, run either command below. The first writes the 1760 × 990 JPEG in the repository. The second renders a smaller, faster draft elsewhere.

```sh
blender --background --factory-startup --python-exit-code 1 --python tools/blender/scene/preview.py
blender --background --factory-startup --python-exit-code 1 --python tools/blender/scene/preview.py -- /tmp/ants.jpg --draft
```

Each worker samples an exported walk cycle at a different phase. The script estimates the stance tripod from the three lowest feet, casts rays onto the bark, and fits the body to the resulting plane. Each carrier's fragment uses the posed LeafGrip transform at her jaws. The script freezes those poses and lights them with Cycles, adding leaf transmission and droplets for the shot.

Positions and phases are staged. The live renderer still needs to drive stride, foot placement and leaf motion from traffic and elapsed time. This still cannot show whether feet slide or workers intersect each other in motion.
