# Forest detail at five distances

Each pair shows the same seed, camera and instant in the running game. The left column shows [the previous release](https://github.com/a-r-d/ant-game/tree/b6f0b1d6baa848faac2046851711c8f8124165f7). The right shows this update. Open a frame to inspect the original capture or use a scene link to watch it move.

Firefox rendered the packaged game through WebGL 2 on Linux with Mesa software rendering. Each scene uses seed 2027, a fixed animation clock and one pixel per CSS pixel. The first row shows 1280 × 800 and the second shows 390 × 844. The portrait captures use a narrow browser window. All images are direct JPEG screenshots. They live in the repository and add no bytes to the playable build.

## Cacao at 27:24

[Play this view](https://a-r-d.github.io/ant-game/?gpu=gl&view=cacao&bay&start=1644&seed=2027) · Start with the bright strip of soil to the right of the worker. There are broken chips and small clods in the light, flecks of moss on the shaded side and a fine network of veins between the pale ribs of the cutting blade.

| Before | After |
| --- | --- |
| ![Cacao at 27:24 before](../assets/scene/detail/cacao-before.jpg) | ![Cacao at 27:24 after](../assets/scene/cacao.jpg) |
| ![Cacao at 27:24 in portrait before](../assets/scene/detail/cacao-before-portrait.jpg) | ![Cacao at 27:24 in portrait after](../assets/scene/detail/cacao-portrait.jpg) |

## The grove at 27:39

[Play this view](https://a-r-d.github.io/ant-game/?gpu=gl&view=grove&start=1659&seed=2027) · Look beneath the pods for the pale edge of a cutting moving across the ground. At this distance the small veins fade. The folds, irregular margins and stripes on the prayer plants still catch the light.

| Before | After |
| --- | --- |
| ![The grove at 27:39 before](../assets/scene/detail/grove-before.jpg) | ![The grove at 27:39 after](../assets/scene/grove.jpg) |
| ![The grove at 27:39 in portrait before](../assets/scene/detail/grove-before-portrait.jpg) | ![The grove at 27:39 in portrait after](../assets/scene/detail/grove-portrait.jpg) |

## Buttress roots at 27:39

[Play this view](https://a-r-d.github.io/ant-game/?gpu=gl&view=buttress&start=1659&seed=2027) · Follow the climbing stems on either side of the bracket fungi. The leaves turn and taper along each stem. Fine ribs on the broad blades cross the streaks of light reflected by the damp surface.

| Before | After |
| --- | --- |
| ![Buttress roots at 27:39 before](../assets/scene/detail/buttress-before.jpg) | ![Buttress roots at 27:39 after](../assets/scene/buttress.jpg) |
| ![Buttress roots at 27:39 in portrait before](../assets/scene/detail/buttress-before-portrait.jpg) | ![Buttress roots at 27:39 in portrait after](../assets/scene/detail/buttress-portrait.jpg) |

## Creek crossing at 49:05

[Play this view](https://a-r-d.github.io/ant-game/?gpu=gl&view=stride&slow&start=2945&seed=2027) · Trace the grooves under the front feet of worker 70. Fine strands of wood cross patches of wet bark. In the portrait view, look at the small blemishes on the cutting above her.

| Before | After |
| --- | --- |
| ![Creek crossing at 49:05 before](../assets/scene/detail/stride-before.jpg) | ![Creek crossing at 49:05 after](../assets/scene/stride.jpg) |
| ![Creek crossing at 49:05 in portrait before](../assets/scene/detail/stride-before-portrait.jpg) | ![Creek crossing at 49:05 in portrait after](../assets/scene/detail/stride-portrait.jpg) |

## The East entrance at 57:19

[Play this view](https://a-r-d.github.io/ant-game/?gpu=gl&view=entrance&start=3439&seed=2027) · Compare the path between the carriers to the rough soil beside the fallen leaf. The busiest part of the trail has fewer loose chips. The dark, compressed earth catches the light.

| Before | After |
| --- | --- |
| ![The East entrance at 57:19 before](../assets/scene/detail/entrance-before.jpg) | ![The East entrance at 57:19 after](../assets/scene/entrance.jpg) |
| ![The East entrance at 57:19 in portrait before](../assets/scene/detail/entrance-before-portrait.jpg) | ![The East entrance at 57:19 in portrait after](../assets/scene/detail/entrance-portrait.jpg) |

## What changed under the camera

The old ground had broad color variation but little surface relief at the scale of a worker’s foot. The focus falloff also softened most of the ground around the subject in the plant views. A [procedural soil tile](../tools/blender/bake/loam.py) now supplies both relief and pigment at two scales. The pattern continues across the edges of the ground meshes. The lens keeps more of the middle distance in focus while preserving the soft background in close shots.

The [foliage meshes](../tools/blender/bake/README.md) give the shader a direction along each blade and a distance from the midrib. This lets side veins curve with the blade and keeps small marks attached as it moves. Leaf counts, harvest ranks and the ground heights used by the feet are unchanged.
