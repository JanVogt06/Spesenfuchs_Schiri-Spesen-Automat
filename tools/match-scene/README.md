# Match scene

Turns `input/clip.mp4` into the files of the landing page: `szene.mp4`, `szene-av1.mp4` and the stills `standbild.jpg`
and `weiterspielen.jpg`.
Every person is cut out of the broadcast and put into an empty stadium at night. The scripts have their own
environment and nothing to do with the app itself. They need `ffmpeg` with x264 and SVT-AV1, and an NVIDIA card.

Run everything from the project root:

```bash
uv run --directory tools/match-scene python segment.py --download   # once, fetches SAM 2.1 Large
uv run --directory tools/match-scene python build.py                # about an hour on an RTX 4080
```

`build.py` can be stopped and started again, finished people are kept. The films end up in `work/final/`, the pictures
to check in `work/review/`. If they look right, copy the films over:

```bash
cp tools/match-scene/work/final/* frontend/src/components/spielszene/
```

Camera, timing and the measured paths are fixed, so `spur.json` next to the films stays valid.

## Steps

`build.py` runs these in order. The first four are skipped when their result is there.

| Script | Does | Result in `work/` |
| --- | --- | --- |
| `extract_frames.py` | single frames of the clip | `frames/` |
| `background.py` | the empty stadium for every frame | `background/` |
| `track_people.py` | who is where, in metres on the pitch | `people.json` |
| `night.py` | the empty stadium as an evening under floodlights | `night.png` |
| `segment.py` | outline of every person with SAM, mean of twelve passes | `outlines/<model>/` |
| `cutouts.py` | outlines and ball become colour and opacity, clean at the edges | `cutouts/` |
| `render.py` | stadium, offside line, trail, ring, people, ball | `rendered/` |
| `encode.py` | the films, with a key frame where the page starts | `final/` |
| `review.py` | list and pictures of spots that jump or look wrong | `review/` |

`common.py` holds the camera and the pitch, `matting.py` the way from an outline to clean edges.

## Fixing single spots

```bash
uv run --directory tools/match-scene python segment.py red_a        # one person again
uv run --directory tools/match-scene python cutouts.py 108 210      # only these frames
uv run --directory tools/match-scene python render.py 108 210
```

## SAM 3

`build.py --model sam3` uses SAM 3 instead. Meta only hands it out after a request on
[its page](https://huggingface.co/facebook/sam3); after that, log in with
`uv run --directory tools/match-scene hf auth login` and fetch it with
`SCENE_MODEL=sam3 uv run --directory tools/match-scene python segment.py --download`. The outlines of both models are
kept side by side. So far this path has only been tried with random weights.

## Input

| File | Content |
| --- | --- |
| `clip.mp4` | the scene as broadcast |
| `camera.npz` | pan, tilt, focal length and roll for every frame |
| `camera_first.npz` | an earlier calibration, which the paths in `scene.npz` were measured with |
| `ball.json` | the ball in every frame as x, y, width and height in pixels, fitted to the clip and checked by eye |
| `scene.npz` | path of the referee, position of the offside line |
| `panorama.png` | the empty stadium, stitched from all frames |
