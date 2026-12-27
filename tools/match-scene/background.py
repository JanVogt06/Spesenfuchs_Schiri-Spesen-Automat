"""Preparation 2: the empty stadium for every frame, exactly as it looked at that moment -> work/background/

The panorama alone is too sharp and too even: the camera blurs while it pans, and the exposure drifts. So the
background is built from the neighbouring frames, turned onto the current one. The panorama only fills in
where somebody was standing all the time.
"""
import sys
from concurrent.futures import ProcessPoolExecutor

import cv2
import numpy as np

from common import CAMERA, FRAMES, HEIGHT, OFFSET, WIDTH, WORK, ellipse, frame, panorama_view, rotation

TOP = 340                                        # nobody ever stands above this row
STEPS = (2, 4, 6, 9, 13, 18, 25, 34)
OVERLAYS = [(1340, 0, 1870, 165), (1715, 850, 1870, 1010)]          # score, trophy


def without_overlays():
    m = np.ones((HEIGHT, WIDTH), np.uint8)
    for x0, y0, x1, y1 in OVERLAYS:
        m[y0:y1, x0:x1] = 0
    return m


def masked_blur(x, mask, sigma):
    """Gaussian over x, but only where the mask holds. Computed on a small copy, the result is smooth anyway."""
    h, w = mask.shape
    f = max(1, int(sigma // 4))
    small = (max(w // f, 1), max(h // f, 1))
    weight = cv2.GaussianBlur(cv2.resize(mask, small, interpolation=cv2.INTER_AREA), (0, 0), sigma / f)
    v = cv2.GaussianBlur(cv2.resize(x * mask[..., None], small, interpolation=cv2.INTER_AREA), (0, 0), sigma / f)
    v /= np.maximum(weight, 1e-3)[..., None]
    return (cv2.resize(v, (w, h), interpolation=cv2.INTER_LINEAR),
            cv2.resize(weight, (w, h), interpolation=cv2.INTER_LINEAR))


def coarse_people(i):
    """Generous: everything that clearly differs from the panorama. An offset of two pixels does not count."""
    b, p = frame(i).astype(np.float32), panorama_view(i).astype(np.float32)
    # Match the exposure: differences over large areas are light, not people
    m = np.ones((HEIGHT, WIDTH), np.float32)
    for _ in range(3):
        u, _weight = masked_blur(b - p, m, 45)
        m = (np.abs(b - p - u).max(2) < 14).astype(np.float32)
    p = np.clip(p + np.clip(u, -30, 30), 0, 255)
    k = np.ones((5, 5), np.uint8)
    beyond = np.maximum(b - cv2.dilate(p, k), 0) + np.maximum(cv2.erode(p, k) - b, 0)
    m = (cv2.GaussianBlur(beyond, (0, 0), 1.2).max(2) > 11).astype(np.uint8)
    m = cv2.morphologyEx(m, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    return cv2.dilate(m, ellipse(19))


def turn(source, target):
    """Homography from one frame to another, from the camera data alone"""
    k = lambda f: np.array([[f, 0, WIDTH / 2], [0, f, HEIGHT / 2], [0, 0, 1.0]])
    p, q = CAMERA[source + OFFSET], CAMERA[target + OFFSET]
    return k(q[2]) @ rotation(*q[[0, 1, 3]]) @ rotation(*p[[0, 1, 3]]).T @ np.linalg.inv(k(p[2]))


def refine(source, target, valid):
    """The offset that is left after the camera data, from tracked points"""
    a, b = (cv2.cvtColor(x, cv2.COLOR_BGR2GRAY) for x in (source, target))
    p = cv2.goodFeaturesToTrack(a, 500, 0.003, 14, mask=valid)
    if p is None or len(p) < 40:
        return np.eye(3)
    q, s, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None, winSize=(21, 21), maxLevel=2)
    r, t, _ = cv2.calcOpticalFlowPyrLK(b, a, q, None, winSize=(21, 21), maxLevel=2)
    ok = (s[:, 0] > 0) & (t[:, 0] > 0) & (np.linalg.norm(p - r, axis=2)[:, 0] < 0.5)
    if ok.sum() < 40:
        return np.eye(3)
    m, _ = cv2.findHomography(p[ok], q[ok], cv2.USAC_MAGSAC, 1.0, maxIters=3000, confidence=0.999)
    corners = np.array([[[0, TOP], [WIDTH, TOP], [WIDTH, HEIGHT], [0, HEIGHT]]], float)
    if m is None or np.abs(cv2.perspectiveTransform(corners, m) - corners).max() > 12:
        return np.eye(3)
    return m


def load_coarse(i):
    return cv2.imread(str(WORK / "coarse" / f"{i:04d}.png"), 0)


def save_coarse(i):
    cv2.setNumThreads(1)
    cv2.imwrite(str(WORK / "coarse" / f"{i:04d}.png"), coarse_people(i))


def build(i):
    cv2.setNumThreads(1)
    target, free = frame(i), (1 - load_coarse(i)) & without_overlays()
    stack, valid = [], []
    for d in sorted({s * sign for s in STEPS for sign in (-1, 1)}, key=abs):
        j = i + d
        if not 0 <= j < FRAMES:
            continue
        h, m = turn(j, i), (1 - load_coarse(j)) & without_overlays()
        warp = lambda matrix, x, how: cv2.warpPerspective(x, matrix, (WIDTH, HEIGHT), flags=how)
        first = warp(h, frame(j), cv2.INTER_LINEAR)
        common = warp(h, m, cv2.INTER_NEAREST) & free
        common[:TOP - 60] = 0
        h = refine(first, target, cv2.erode(common, np.ones((9, 9), np.uint8)) * 255) @ h
        w = warp(h, frame(j), cv2.INTER_CUBIC)[TOP:].astype(np.float32)
        g = cv2.erode(warp(h, m, cv2.INTER_NEAREST), np.ones((3, 3), np.uint8))[TOP:]
        # Match the exposure
        both = (g & free[TOP:]).astype(np.float32)
        u, weight = masked_blur(target[TOP:].astype(np.float32) - w, both, 30)
        stack.append(w + np.where(weight[..., None] > 0.02, u, 0))
        valid.append(g)
    s, g = np.stack(stack), np.stack(valid)
    s[g == 0] = np.nan
    fill = panorama_view(i)[TOP:].astype(np.float32)
    f = free[TOP:].astype(np.float32)
    u, weight = masked_blur(target[TOP:].astype(np.float32) - fill, f, 30)
    fill += np.where(weight[..., None] > 0.02, u, 0)
    s = np.sort(s, axis=0)                       # nan ends up last
    n = g.sum(0).astype(int)
    pick = lambda k: np.take_along_axis(s, np.broadcast_to(k[None, ..., None], (1, *n.shape, 3)), 0)[0]
    median = (pick(np.maximum((n - 1) // 2, 0)) + pick(np.maximum(n // 2, 0))) / 2
    result = np.where(n[..., None] >= 2, np.nan_to_num(median), fill)
    u, weight = masked_blur(target[TOP:].astype(np.float32) - result, f, 12)
    result += np.where(weight[..., None] > 0.05, u, 0)
    out = panorama_view(i)
    out[TOP:] = np.clip(result, 0, 255).round().astype(np.uint8)
    cv2.imwrite(str(WORK / "background" / f"{i:04d}.png"), out)
    rest = np.abs(target[TOP:].astype(np.float32) - result).max(2)[f > 0]
    return i, float(np.median(rest)), float(np.percentile(rest, 95)), float((n < 2).mean())


if __name__ == "__main__":
    for folder in ("coarse", "background"):
        (WORK / folder).mkdir(parents=True, exist_ok=True)
    wanted = list(map(int, sys.argv[1:])) or range(FRAMES)
    with ProcessPoolExecutor(12) as pool:
        list(pool.map(save_coarse, range(FRAMES), chunksize=8))
        r = list(pool.map(build, wanted))
    print("Difference on free ground: median %.1f, 95 %% below %.1f; filled from the panorama %.2f %%" % (
        np.median([x[1] for x in r]), np.median([x[2] for x in r]), 100 * np.mean([x[3] for x in r])))
    print("weakest frames:", [(x[0], round(x[2], 1)) for x in sorted(r, key=lambda x: -x[2])[:6]])
