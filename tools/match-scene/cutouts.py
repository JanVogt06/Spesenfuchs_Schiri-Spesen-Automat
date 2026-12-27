"""Step 2: outlines and colour distance become cut-out people -> work/cutouts/<frame>.png (colour and opacity)

  - The outline comes from SAM, the ball from input/ball.json.
  - SAM is weak where the edge of the picture cuts a person. There, everything that clearly stands out from the
    empty grass is added. Not elsewhere: inside the picture such parts are only ghosts of the video compression.
  - Bare grass inside the outline (between the legs) is removed.

    cutouts.py                everything            cutouts.py 108 210    only these frames
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache

import cv2
import numpy as np

from common import (FRAMES, HEIGHT, OUTLINES, WIDTH, WORK, blur, ellipse, empty, frame, measured_ball, pitch_lines,
                    pixels_per_metre, to_image)
from matting import FINE, cut_out, distance, enlarge, is_grass, outline_from_distance

SCALE = 8                                        # see segment.py
OUTSIDE = -16.0
HEAD_ROWS = 220                                  # rows of a stored mask above the shoulders
_open = {}


def load_outlines():
    """Open all files once. The masks stay on disk and are only read piece by piece."""
    if not _open:
        for path in sorted(OUTLINES.glob("*.npz")):
            z = np.load(path)
            _open[path.stem] = {"frames": z["frames"], "boxes": z["boxes"], "agreement": z["agreement"],
                                "masks": np.load(path.with_suffix(".npy"), mmap_mode="r")}
    return _open


@lru_cache(maxsize=1)
def load_windows():
    """Rectangle around every person in every frame"""
    return {name: person["window"] for name, person in json.load(open(WORK / "people.json")).items()}


def steady_mask(name, person, k):
    """The mask of one frame. The assistant referee gets help from the neighbouring frames, because his black legs run
    in front of a black board and his head in front of white letters, which stick to it."""
    masks = person["masks"]
    if name != "assistant_referee":
        return masks[k]
    m = masks[k].astype(np.float32)
    if 0 < k < len(masks) - 1:                   # a leg that is there before and after was not gone in between
        m = np.maximum(m, np.minimum(masks[k - 1], masks[k + 1]))
    head = HEAD_ROWS + 20                        # head and shoulders hardly move within the crop: take the usual shape
    calm = np.median(masks[max(k - 3, 0):k + 4, :head], axis=0)
    t = np.clip((head - np.arange(head)) / 20, 0, 1)[:, None]
    m[:head] = calm * t + m[:head] * (1 - t)
    return m


def model_value(name, person, k, r):
    """Outline of a person on the rectangle r at four times the size; > 0 means person"""
    x0, y0, x1, y1 = r
    m, (bx, by, s) = steady_mask(name, person, k), person["boxes"][k]
    f = m.shape[0] / s
    shift = (1 / (2 * FINE) + x0 - bx) * f - .5, (1 / (2 * FINE) + y0 - by) * f - .5
    return cv2.warpAffine(m.astype(np.float32), np.array([[f / FINE, 0, shift[0]], [0, f / FINE, shift[1]]]),
                          ((x1 - x0) * FINE, (y1 - y0) * FINE), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP,
                          borderMode=cv2.BORDER_CONSTANT, borderValue=OUTSIDE * SCALE) / SCALE


def join_rectangles(rectangles):
    """Merge overlapping rectangles"""
    out = []
    for r in rectangles:
        r = [max(int(r[0]), 0), max(int(r[1]), 0), min(int(np.ceil(r[2])), WIDTH), min(int(np.ceil(r[3])), HEIGHT)]
        if r[2] - r[0] < 4 or r[3] - r[1] < 4:
            continue
        again = True
        while again:
            again = False
            for q in out:
                if r[0] < q[2] and q[0] < r[2] and r[1] < q[3] and q[1] < r[3]:
                    out.remove(q)
                    r = [min(r[0], q[0]), min(r[1], q[1]), max(r[2], q[2]), max(r[3], q[3])]
                    again = True
                    break
        out.append(r)
    return out


def line_mask(i):
    """Chalk lines: there the empty stadium is slightly off without anybody being there"""
    m = np.zeros((HEIGHT, WIDTH), np.uint8)
    for line in pitch_lines():
        t = np.linspace(0, len(line) - 1, 200)
        p = np.stack([np.interp(t, np.arange(len(line)), line[:, k]) for k in (0, 1)], 1)
        u = to_image(i, p)
        for a, b, q in zip(u[:-1], u[1:], p):
            if np.isfinite([a, b]).all() and np.abs([a, b]).max() < 5000:
                cv2.line(m, tuple(int(v) for v in a), tuple(int(v) for v in b), 1, max(4, int(.34 * pixels_per_metre(i, q))))
    return m


def ball_shape(ball, r):
    """The ball on the rectangle r at four times the size, 0/1. Partly hidden, it only covers the leg in front of it."""
    m = np.zeros(((r[3] - r[1]) * FINE, (r[2] - r[0]) * FINE), np.uint8)
    if ball:
        x, y, w, h = ball
        centre = [int(((v - o + .5) * FINE - .5) * 16) for v, o in ((x, r[0]), (y, r[1]))]
        cv2.ellipse(m, centre, (int(w / 2 * FINE * 16), int(h / 2 * FINE * 16)), 0, 0, 360, 1, -1, cv2.LINE_8, 4)
    return m


def is_shadow(b, background):
    """Shadow is darkened grass: the same colour, only weaker. A leg has a different one."""
    b, background = b.astype(np.float32), background.astype(np.float32)
    c = (b * background).sum(2) / np.maximum((background * background).sum(2), 1)
    return (c > .5) & (np.linalg.norm(b - c[..., None] * background, axis=2) < 11)


def final_outline(b, background, value, lines, near_person, at_edge):
    """The outline at four times the size, 0/1, and how many pixels were added and removed.
    near_person: rectangles where somebody can be; at_edge: strip along the edge of the picture"""
    s = (value > 0).astype(np.uint8)
    d = blur(enlarge(distance(b, background)), .8 * FINE)
    grass = is_grass(enlarge(background.astype(np.float32)))
    new = np.zeros_like(s)
    if at_edge.any():
        big = lambda x: cv2.resize(x, (s.shape[1], s.shape[0]), interpolation=cv2.INTER_NEAREST) > 0
        rest = ((outline_from_distance(b, background) > .5) & (cv2.dilate(s, ellipse(2 * FINE + 1)) == 0) & grass).astype(np.uint8)
        rest &= ~(enlarge(is_shadow(b, background).astype(np.float32)) > .5)
        rest = cv2.morphologyEx(rest, cv2.MORPH_OPEN, ellipse(2 * FINE + 1))
        n, group = cv2.connectedComponents(rest)
        for k in range(1, n):
            q = group == k
            if (q & big(at_edge)).any() and d[q].mean() > 45 and big(near_person)[q].mean() > .7 and big(lines)[q].mean() < .5:
                new |= q.astype(np.uint8)
        if new.any():                            # close the seam to the outline of SAM
            new = cv2.morphologyEx(s | new, cv2.MORPH_CLOSE, ellipse(4 * FINE + 1)) & (d > 30) & (cv2.dilate(new, ellipse(4 * FINE + 1)) > 0)
            new = new.astype(np.uint8)
    # Bare grass inside the outline: only areas, no single points
    bare = ((d < 13) & grass & (s > 0)).astype(np.uint8)
    bare = cv2.morphologyEx(bare, cv2.MORPH_OPEN, ellipse(2 * FINE + 1))
    return ((s | new) & (1 - bare)).astype(np.uint8), int((new & (1 - s)).sum()) // FINE ** 2, int(bare.sum()) // FINE ** 2


def without_board_red(colour, background):
    """In front of the red board the coarse colour of the source tints hair and black red. Whoever wears no red
    gets at most as much red there as skin has."""
    background = background.astype(np.float32)
    board = (background[..., 2] - background[..., 1] > 60) & (background[..., 2] - background[..., 0] > 60)
    board = np.clip(blur(cv2.dilate(board.astype(np.float32), ellipse(7)), 1.5), 0, 1)
    red = np.minimum(colour[..., 2], 1.25 * colour[..., 1] + 10)
    out = colour.copy()
    out[..., 2] = colour[..., 2] * (1 - board) + red * board
    return out


def compute(i):
    cv2.setNumThreads(1)
    b, background = frame(i), empty(i)
    lines, crops, present = line_mask(i), [], []
    near_person, at_edge = np.zeros((HEIGHT, WIDTH), np.uint8), np.ones((HEIGHT, WIDTH), np.uint8)
    at_edge[:-3, 3:-3] = 0
    for name, person in load_outlines().items():
        k = np.searchsorted(person["frames"], i)
        if k < len(person["frames"]) and person["frames"][k] == i:
            x, y, s = person["boxes"][k]
            crops.append([x, y, x + s, y + s])
            present.append((name, person, k))
            x0, y0, x1, y1 = (int(v) for v in load_windows()[name][str(i)])
            near_person[y0:y1 + 1, x0:x1 + 1] = 1
    ball = measured_ball().get(i)
    if ball:
        x, y, w, h = ball
        crops.append([x - w, y - h, x + w, y + h])
    out = np.zeros((HEIGHT, WIDTH, 4), np.uint8)
    added = removed = 0
    for r in join_rectangles(crops):
        x0, y0, x1, y1 = r
        value = np.full(((y1 - y0) * FINE, (x1 - x0) * FINE), OUTSIDE, np.float32)
        in_red = value.copy()                    # the red players and the orange goalkeeper keep their red
        for name, person, k in present:
            x, y, s = person["boxes"][k]
            if x < x1 and y < y1 and x + s > x0 and y + s > y0:
                m = model_value(name, person, k, r)
                value = np.maximum(value, m)
                if name.startswith("red_") or name == "goalkeeper_left":
                    in_red = np.maximum(in_red, m)
        part = np.s_[y0:y1, x0:x1]
        shape, plus, minus = final_outline(b[part], background[part], value, lines[part], near_person[part], at_edge[part])
        a, colour = cut_out(b[part], background[part], (shape | ball_shape(ball, r)).astype(np.float32))
        no_red = cv2.resize(((in_red < value) | (value < -8)).astype(np.float32), (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)
        colour = np.where(no_red[..., None] > .5, without_board_red(colour, background[part]), colour)
        out[part] = np.dstack([colour, a * 255]).round().astype(np.uint8)
        added, removed = added + plus, removed + minus
    cv2.imwrite(str(WORK / "cutouts" / f"{i:04d}.png"), out)
    return i, added, removed, int((out[..., 3] > 127).sum())


if __name__ == "__main__":
    people = json.load(open(WORK / "people.json"))
    missing = [n for n in people if not (OUTLINES / f"{n}.npz").exists()]
    if missing:
        sys.exit(f"No outlines yet for {', '.join(missing)}: run segment.py first.")
    (WORK / "cutouts").mkdir(exist_ok=True)
    wanted = [int(x) for x in sys.argv[1:]] or range(FRAMES)
    with ProcessPoolExecutor(8) as pool:
        r = list(pool.map(compute, wanted))
    print(f"{len(r)} frames -> work/cutouts. Added {sum(x[1] for x in r)}, removed {sum(x[2] for x in r)} "
          f"of {sum(x[3] for x in r)} pixels")
    for i, added, removed, _ in sorted(r, key=lambda x: -max(x[1], x[2]))[:8]:
        print(f"  frame {i:3d}: added {added}, removed {removed}")
