"""Step 2: outlines and colour distance become cut-out people -> work/cutouts/<frame>.png (colour and opacity)

SAM knows where a person ends. The colour distance to the empty stadium knows whether something is missing. So:
  - the outline comes from SAM,
  - a part it lacks but that clearly stands out from the grass (shoe, forearm, ball at the foot) is added,
  - bare grass inside the outline (between the legs) is removed.

    cutouts.py                everything            cutouts.py 108 210    only these frames
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import (FRAMES, HEIGHT, OUTLINES, WIDTH, WORK, blur, ellipse, empty, frame, pitch_lines, pixels_per_metre,
                    to_image, to_pitch)
from matting import FINE, cut_out, distance, enlarge, is_grass, outline_from_distance

SCALE = 8                                        # see segment.py
OUTSIDE = -16.0
_open = {}


def load_outlines():
    """Open all files once. The masks stay on disk and are only read piece by piece."""
    if not _open:
        for path in sorted(OUTLINES.glob("*.npz")):
            z = np.load(path)
            _open[path.stem] = {"frames": z["frames"], "boxes": z["boxes"], "agreement": z["agreement"],
                                "masks": np.load(path.with_suffix(".npy"), mmap_mode="r")}
    return _open


def model_value(person, k, r):
    """Outline of a person on the rectangle r at four times the size; > 0 means person"""
    x0, y0, x1, y1 = r
    m, (bx, by, s) = person["masks"][k], person["boxes"][k]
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


def find_ball(i, b, d, lines):
    """A ball lying free: small, round, white, on the grass, not on a line"""
    m = (blur(d, .8) > 40).astype(np.uint8)
    m[855:1005, 1720:1865] = 0                   # the trophy of the broadcaster
    n, labels, stats, centres = cv2.connectedComponentsWithStats(m)
    out = []
    for k in range(1, n):
        x, y, w, h, count = stats[k]
        if not 25 < count < 400 or max(w, h) > 2.4 * min(w, h):
            continue
        p = to_pitch(i, [centres[k]])[0]
        if not (np.isfinite(p).all() and -.5 < p[0] < 105.5 and 0 < p[1] < 67) or y + h > HEIGHT - 3:
            continue
        part = np.s_[y:y + h, x:x + w]
        q = labels[part] == k
        area = count / pixels_per_metre(i, p) ** 2
        if .012 < area < .1 and b[part][q].min(1).mean() > 115 and d[part][q].mean() > 66 and lines[part][q].mean() < .6:
            out.append([x - 8, y - 8, x + w + 8, y + h + 8])
    return out


def is_shadow(b, background):
    """Shadow is darkened grass: the same colour, only weaker. A leg has a different one."""
    b, background = b.astype(np.float32), background.astype(np.float32)
    c = (b * background).sum(2) / np.maximum((background * background).sum(2), 1)
    return (c > .5) & (np.linalg.norm(b - c[..., None] * background, axis=2) < 11)


def final_outline(b, background, value, lines, balls, ppm):
    """The outline at four times the size, 0/1, and how many pixels were added and removed"""
    s = (value > 0).astype(np.uint8)
    d = blur(enlarge(distance(b, background)), .8 * FINE)
    grass = is_grass(enlarge(background.astype(np.float32)))
    # Missing parts: further from the outline than the colour fringe reaches, and thicker than a stroke
    rest = ((outline_from_distance(b, background) > .5) & (cv2.dilate(s, ellipse(6 * FINE + 1)) == 0) & grass).astype(np.uint8)
    rest &= ~(enlarge(is_shadow(b, background).astype(np.float32)) > .5)
    rest = cv2.morphologyEx(rest, cv2.MORPH_OPEN, ellipse(int(3.5 * FINE) | 1))
    # What lies close together belongs together: knee, calf and shoe alone would be too small or too far away
    n, group = cv2.connectedComponents(cv2.dilate(rest, ellipse(6 * FINE + 1)))
    near = cv2.dilate(s, ellipse(17 * FINE + 1)) > 0
    on_line, is_ball = (cv2.resize(x, (s.shape[1], s.shape[0]), interpolation=cv2.INTER_NEAREST) > 0 for x in (lines, balls))
    new = np.zeros_like(s)
    for k in range(1, n):
        q = (group == k) & (rest > 0)
        strong, area = d[q].mean(), q.sum() / (FINE * ppm) ** 2
        clear = strong > 45 or (strong > 30 and area > .03)
        if is_ball[q].any() or (near[q].any() and clear and (on_line[q].mean() < .5 or strong > 60)):
            new |= q.astype(np.uint8)
    if new.any():
        tight = outline_from_distance(b, background, .58) > .5
        new = (tight & (cv2.dilate(new, ellipse(7 * FINE + 1)) > 0)).astype(np.uint8)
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
    red = np.minimum(colour[..., 2], 1.4 * colour[..., 1] + 12)
    out = colour.copy()
    out[..., 2] = colour[..., 2] * (1 - board) + red * board
    return out


def compute(i):
    cv2.setNumThreads(1)
    b, background = frame(i), empty(i)
    lines, windows, present = line_mask(i), [], []
    for name, person in load_outlines().items():
        k = np.searchsorted(person["frames"], i)
        if k < len(person["frames"]) and person["frames"][k] == i:
            x, y, s = person["boxes"][k]
            windows.append([x, y, x + s, y + s])
            present.append((name, person, k))
    found = find_ball(i, b, distance(b, background), lines)
    balls = np.zeros((HEIGHT, WIDTH), np.uint8)
    for x0, y0, x1, y1 in found:
        balls[max(y0, 0):y1, max(x0, 0):x1] = 1
    out = np.zeros((HEIGHT, WIDTH, 4), np.uint8)
    added = removed = 0
    for r in join_rectangles(windows + found):
        x0, y0, x1, y1 = r
        value = np.full(((y1 - y0) * FINE, (x1 - x0) * FINE), OUTSIDE, np.float32)
        in_red = value.copy()                    # the red players and the orange goalkeeper keep their red
        for name, person, k in present:
            x, y, s = person["boxes"][k]
            if x < x1 and y < y1 and x + s > x0 and y + s > y0:
                m = model_value(person, k, r)
                value = np.maximum(value, m)
                if name.startswith("red_") or name == "goalkeeper_left":
                    in_red = np.maximum(in_red, m)
        part = np.s_[y0:y1, x0:x1]
        position = to_pitch(i, [[(x0 + x1) / 2, (y0 + y1) / 2]])[0]
        ppm = pixels_per_metre(i, position) if np.isfinite(position).all() else 50
        shape, plus, minus = final_outline(b[part], background[part], value, lines[part], balls[part], ppm)
        a, colour = cut_out(b[part], background[part], shape.astype(np.float32))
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
