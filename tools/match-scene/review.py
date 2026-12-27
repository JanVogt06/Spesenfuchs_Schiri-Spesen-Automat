"""Step 5: does anything jump or go missing? -> list and pictures in work/review/

  suspicious.png    the most suspicious spots, source on the left, cut-out on the right
  <person>.png      film strip of every person, every sixth frame
"""
import json
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import CROP_CENTRE, FRAMES, WORK, crop, crop_box, frame, pixels_per_metre, to_image
from cutouts import load_outlines

OUT = WORK / "review"


def load_positions():
    people = json.load(open(WORK / "people.json"))
    return {n: {int(i): v for i, v in p["position"].items() if i in p["window"]} for n, p in people.items()}


def load_cutout(i):
    return cv2.imread(str(WORK / "cutouts" / f"{i:04d}.png"), cv2.IMREAD_UNCHANGED).astype(np.float32)


def areas(job):
    """Visible area of every person in square metres"""
    cv2.setNumThreads(1)
    i, where = job
    a = load_cutout(i)[..., 3] / 255
    out = {}
    for name, p in where.items():
        ppm = pixels_per_metre(i, p)
        x, y = to_image(i, [[*p, CROP_CENTRE]])[0]
        if 1.3 * ppm < x < a.shape[1] - 1.3 * ppm and y + 1.2 * ppm < a.shape[0]:
            q = a[max(int(y - 1.2 * ppm), 0):int(y + 1.2 * ppm), int(x - ppm):int(x + ppm)]
            out[name] = float(q.sum() / ppm ** 2)
    return i, out


def pair(name, i, p):
    """Source and cut-out in front of an even dark green, without the light and fades of the film"""
    box, cutout = crop_box(i, p, 2.9), load_cutout(i)
    a = cutout[..., 3:] / 255
    new = (np.array([38, 78, 30]) * (1 - a) + cutout[..., :3] * a).astype(np.uint8)
    out = np.hstack([crop(x, box, 300) for x in (frame(i), new)])
    cv2.putText(out, f"{name} {i}", (6, 20), 0, .6, (255, 255, 255), 2)
    return out


def sheet(pairs, columns=4):
    pairs = pairs + [np.zeros_like(pairs[0])] * (-len(pairs) % columns)
    return np.vstack([np.hstack(pairs[k:k + columns]) for k in range(0, len(pairs), columns)])


def strip(job):
    cv2.setNumThreads(1)
    name, where = job
    cv2.imwrite(str(OUT / f"{name}.png"), sheet([pair(name, i, p) for i, p in sorted(where.items())[::6]]))


if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    everyone = load_positions()
    with ProcessPoolExecutor(8) as pool:
        area = dict(pool.map(areas, [(i, {n: w[i] for n, w in everyone.items() if i in w}) for i in range(FRAMES)]))
        list(pool.map(strip, everyone.items()))
    spots = []
    for name, where in everyone.items():
        for i in where:
            around = [area[j][name] for j in range(i - 5, i + 6) if j != i and name in area.get(j, {})]
            if name in area[i] and len(around) > 5:
                m = np.median(around)
                spots.append((abs(area[i][name] - m) / max(m, .15), name, i, f"area {area[i][name]:.2f} instead of {m:.2f} m2"))
    for name, person in load_outlines().items():
        for i, value in zip(person["frames"], person["agreement"].mean(1)):
            if name in area[int(i)]:             # at the edge of the picture there is little to agree on
                spots.append((1 - float(value), name, int(i), f"the passes agree only to {value:.0%}"))
    spots = [s for s in sorted(spots, reverse=True) if s[0] > .2]
    print(f"{len(spots)} suspicious spots (off by more than 20 %)")
    chosen = []
    for _, name, i, text in spots:
        if len(chosen) < 24 and i in everyone[name] and all(name != m or abs(i - j) > 5 for m, j in chosen):
            chosen.append((name, i))
            print(f"  {name:18s} frame {i:3d}: {text}")
    if chosen:
        cv2.imwrite(str(OUT / "suspicious.png"), sheet([pair(n, i, everyone[n][i]) for n, i in chosen]))
