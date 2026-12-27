"""Preparation 3: who is where and when? Follows every person in metres on the pitch -> work/people.json

It looks for the shirts, because they stay apart even in a crowd. The result tells SAM whom to follow
and limits where a person can be at all.
"""
import json
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.optimize import linear_sum_assignment

from common import FRAMES, HEIGHT, INPUT, OFFSET, WIDTH, WORK, blur, empty, frame, pixels_per_metre, to_image, to_pitch
from matting import distance

CHEST = 1.15                                     # height of the middle of the shirt in metres
HALF_WIDTH, BELOW, ABOVE = 1.25, -0.35, 2.2      # room around a person in metres

# Fragments of the same person, matched by hand (numbers of the tracks, sorted by colour and first frame).
# Left out, and so never in the clip: the staff in bibs behind the corner and at the lower left edge.
TRACKS = 89
CHAINS = {
    "assistant_referee": [71, 35],
    "goalkeeper_right": [42],
    "goalkeeper_left": [49, 79],
    "blue_a": [2, 13], "blue_b": [0, 11, 14], "blue_c": [1], "blue_d": [3], "blue_e": [4], "blue_f": [6, 17],
    "blue_g": [7], "blue_h": [9], "blue_i": [12], "blue_j": [15, 16], "blue_k": [18],
    "red_a": [53, 62], "red_b": [54, 63, 70], "red_c": [55, 69, 73], "red_d": [56], "red_e": [57], "red_f": [58],
    "red_g": [64, 82], "red_h": [67, 80, 81], "red_i": [68], "red_j": [72, 78, 83], "red_k": [84, 87], "red_l": [86],
}


def find_shirts(i):
    """Patches in shirt colours: (colour, x, y, area in square metres)"""
    cv2.setNumThreads(1)
    b = frame(i)
    seen = blur(distance(b, empty(i)), 0.7) > 30
    blue, green, red = (b[..., k].astype(int) for k in range(3))
    colours = {
        "red": seen & (red - green > 55) & (red - blue > 40) & (green - blue < 34),
        "orange": seen & (red > 170) & (green - blue > 30) & (red - green > 45),
        "blue": seen & (blue - red > 32),
        "green": seen & (green - red > 45) & (green > 120) & (green - blue > 20),
        "dark": seen & (b.max(2) < 88) & (blue - red > -12),
    }
    out = []
    for colour, m in colours.items():
        m = cv2.morphologyEx(m.astype(np.uint8), cv2.MORPH_CLOSE, np.ones((7, 5), np.uint8))
        n, _, stats, centres = cv2.connectedComponentsWithStats(m)
        for k in range(1, n):
            _, y0, w, h, area = stats[k]
            if area < 30 or y0 < 380:
                continue
            p = to_pitch(i, [centres[k]], CHEST)[0]
            if not np.isfinite(p).all() or not (-3 < p[0] < 108 and -3.5 < p[1] < 72):
                continue
            ppm = pixels_per_metre(i, p)
            if 0.3 < h / ppm < 2.1 and 0.15 < w / ppm < 1.9 and area / ppm ** 2 > 0.07:
                out.append((colour, float(p[0]), float(p[1]), float(area / ppm ** 2)))
    return out


def link(found, gap=20, reach=1.1):
    """Join the shirts of all frames into tracks, each colour on its own"""
    finished, active = [], []
    for i in range(FRAMES):
        for colour in {t["colour"] for t in active} | {f[0] for f in found[i]}:
            tracks = [t for t in active if t["colour"] == colour]
            shirts = [f for f in found[i] if f[0] == colour]
            taken = set()
            if tracks and shirts:
                cost = np.array([[np.hypot(t["x"] + t["vx"] * (i - t["i"]) - f[1],
                                           0.6 * (t["y"] + t["vy"] * (i - t["i"]) - f[2])) for f in shirts] for t in tracks])
                for a, b in zip(*linear_sum_assignment(np.minimum(cost, 9))):
                    t, f, dt = tracks[a], shirts[b], i - tracks[a]["i"]
                    if cost[a, b] < reach + 0.05 * dt:
                        g = 0.25 if len(t["seen"]) > 4 else 0.5
                        t["vx"] = (1 - g) * t["vx"] + g * np.clip((f[1] - t["x"]) / dt, -.45, .45)
                        t["vy"] = (1 - g) * t["vy"] + g * np.clip((f[2] - t["y"]) / dt, -.45, .45)
                        t.update(i=i, x=f[1], y=f[2])
                        t["seen"].append((i, f[1], f[2]))
                        taken.add(b)
            for b, f in enumerate(shirts):
                if b not in taken:
                    active.append(dict(colour=colour, i=i, x=f[1], y=f[2], vx=0.0, vy=0.0, seen=[(i, f[1], f[2])]))
        finished += [t for t in active if i - t["i"] > gap]
        active = [t for t in active if i - t["i"] <= gap]
    return finished + active


def window(i, p):
    """Rectangle in the image that holds a running person at p; None if out of sight"""
    u = to_image(i, [[p[0], p[1], BELOW], [p[0], p[1], ABOVE], [p[0], p[1], CHEST]])
    if not np.isfinite(u).all():
        return None
    half = HALF_WIDTH * pixels_per_metre(i, p)
    x0, x1, y0, y1 = u[2, 0] - half, u[2, 0] + half, u[1, 1], u[0, 1]
    if x1 < 2 or x0 > WIDTH - 2 or y0 > HEIGHT - 2:
        return None
    return [float(max(x0, 0)), float(max(y0, 0)), float(min(x1, WIDTH)), float(min(y1, HEIGHT))]


def paths(tracks):
    """Smooth path of every person: {name: {frame: (x, y)}}"""
    out = {}
    for name, parts in CHAINS.items():
        seen = np.array(sorted({s[0]: s for t in parts for s in tracks[t]["seen"]}.values()))
        first, last = int(seen[0, 0]), int(seen[-1, 0])
        frames = np.arange(first, last + 1)
        x, y = (gaussian_filter1d(np.interp(frames, seen[:, 0], seen[:, k]), 2.0, mode="nearest") for k in (1, 2))
        n = min(8, len(frames) - 1)
        path = {int(i): (float(p), float(q)) for i, p, q in zip(frames, x, y)}
        # Continue at both ends until the person has really left the picture
        for k in range(1, 40):
            for i, step, end in ((first - k, -1, 0), (last + k, 1, -1)):
                if 0 <= i < FRAMES and (i - step) in path:
                    vx, vy = (x[n] - x[0], y[n] - y[0]) if step < 0 else (x[-1] - x[-1 - n], y[-1] - y[-1 - n])
                    p = (x[end] + step * k * vx / n, y[end] + step * k * vy / n)
                    if window(i, p):
                        path[i] = (float(p[0]), float(p[1]))
        out[name] = path
    s = np.load(INPUT / "scene.npz")             # the referee has been measured before
    out["referee"] = {i: (float(s["SX"][i + OFFSET]), float(s["SY"][i + OFFSET])) for i in range(FRAMES)}
    return out


def boxes(job):
    """Boxes around everyone who touches nobody at the moment: good enough to tell SAM whom to follow"""
    cv2.setNumThreads(1)
    i, everyone = job
    d = blur(distance(frame(i), empty(i)), 0.8)
    n, labels, stats, _ = cv2.connectedComponentsWithStats((d > 34).astype(np.uint8))
    owners = {}                                  # patch -> people whose chest lies in it
    for name, path in everyone.items():
        if i not in path or not window(i, path[i]):
            continue
        x, y = to_image(i, [[*path[i], CHEST]])[0]
        r = max(3, int(0.28 * pixels_per_metre(i, path[i])))
        part = labels[max(int(y) - r, 0):int(y) + r + 1, max(int(x) - r, 0):int(x) + r + 1]
        count = np.bincount(part.ravel(), minlength=n)
        count[0] = 0
        for k in np.flatnonzero(count > 6):
            owners.setdefault(int(k), []).append((int(count[k]), name))
    out = {}
    for name in everyone:
        mine = [(c, k) for k, v in owners.items() for c, m in v if m == name]
        if not mine:
            continue
        k = max(mine)[1]
        ppm = pixels_per_metre(i, everyone[name][i])
        x, y, w, h, _ = stats[k]
        inside = x > 2 and x + w < WIDTH - 2 and y + h < HEIGHT - 2
        if len(owners[k]) == 1 and inside and 1.0 < h / ppm < 2.3 and w / ppm < 2.2:
            out[name] = [float(x), float(y), float(x + w), float(y + h)]
    return i, out


if __name__ == "__main__":
    with ProcessPoolExecutor(12) as pool:
        found = list(pool.map(find_shirts, range(FRAMES), chunksize=4))
        tracks = sorted((t for t in link(found) if len(t["seen"]) >= 8), key=lambda t: (t["colour"], t["seen"][0][0]))
        assert len(tracks) == TRACKS, f"{len(tracks)} tracks: the numbers in CHAINS no longer fit"
        everyone = paths(tracks)
        box = dict(pool.map(boxes, [(i, everyone) for i in range(FRAMES)], chunksize=4))
    people = {}
    for name, path in everyone.items():
        frames = sorted(path)
        windows = {i: window(i, path[i]) for i in frames}
        people[name] = {"position": {i: [round(v, 3) for v in path[i]] for i in frames},
                        "window": {i: [round(v, 1) for v in windows[i]] for i in frames if windows[i]},
                        "box": {i: box[i][name] for i in frames if name in box[i]}}
        seen, alone = list(people[name]["window"]), list(people[name]["box"])
        print(f"{name:18s} in sight {seen[0]:3d}-{seen[-1]:3d} ({len(seen):3d}), standing alone in {len(alone):3d}")
    json.dump(people, open(WORK / "people.json", "w"))
