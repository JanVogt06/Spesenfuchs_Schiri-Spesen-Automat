"""Step 3: the scene under floodlights. Empty stadium, graphics on the grass, people in front -> work/rendered/

    render.py                 everything            render.py 108 210     only these frames
"""
import sys
from concurrent.futures import ProcessPoolExecutor
from functools import lru_cache

import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d

from common import (CAMERA, CENTRE, FRAMES, HEIGHT, INPUT, LUMA, OFFSET, WIDTH, WORK, blur, empty, frame,
                    measured_ball, panorama_map, rotation, smoothstep, to_image, to_pitch)

FADE = 14                                        # frames
GOLD = np.array([84, 206, 255], np.float32) / 255                  # blue, green, red
MINT = np.array([190, 255, 214], np.float32) / 255
NIGHT = np.array([16, 24, 9], np.float32) / 255 * .8


@lru_cache(maxsize=1)
def measured():
    """Path of the referee and the offside line, converted from the first camera calibration to the better one"""
    s, old = np.load(INPUT / "scene.npz"), np.load(INPUT / "camera_first.npz")
    centre, distortion, cameras = old["C"], float(old["k"]), old["p"]
    last = OFFSET + FRAMES - 1

    def convert(a, x, y):
        q = (np.array([x, y, 0.0]) - centre) @ rotation(*cameras[a][[0, 1, 3]]).T
        if q[2] <= 1:
            return x, y
        u = q[:2] / q[2] * cameras[a][2]
        m = to_pitch(a - OFFSET, [u * (1 + distortion * ((u / 960) ** 2).sum()) + [WIDTH / 2, HEIGHT / 2]])[0]
        return tuple(m) if np.isfinite(m).all() else (x, y)

    x, y, line_start = s["SX"], s["SY"], int(s["g"][0])
    q = np.array([convert(a, x[a], y[a]) if OFFSET <= a <= last else (x[a], y[a]) for a in range(len(x))])
    change = q - np.c_[x, y]
    change[:OFFSET], change[last + 1:] = change[OFFSET], change[last]
    referee = np.c_[x, y] + gaussian_filter1d(change, 2, axis=0)
    return referee, line_start, s["li"]


@lru_cache(maxsize=1)
def night():
    return cv2.imread(str(WORK / "night.png"), cv2.IMREAD_UNCHANGED)


def ribbon(i, points, width, opacity):
    """Ribbon on the grass: points and width in metres, opacity per point"""
    p = np.asarray(points, float)
    t = np.gradient(p, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    n = np.c_[-t[:, 1], t[:, 0]] * width / 2
    a, b = to_image(i, p + n), to_image(i, p - n)
    m = np.zeros((HEIGHT * 4, WIDTH * 4), np.uint8)                        # drawn at four times the size for smooth edges
    for k in range(len(p) - 1):
        q = np.array([a[k], a[k + 1], b[k + 1], b[k]])
        if np.isfinite(q).all() and np.abs(q).max() < 6000:
            cv2.fillConvexPoly(m, (((q + .5) * 4 - .5) * 16).round().astype(np.int32), round(255 * float(opacity[k])), cv2.LINE_8, 4)
    return cv2.resize(m, (WIDTH, HEIGHT), interpolation=cv2.INTER_AREA).astype(np.float32) / 255


def render(i):
    cv2.setNumThreads(1)
    a = i + OFFSET                               # numbering of the camera data
    path, line_start, line_x = measured()
    line_end, (rx, ry) = line_start + len(line_x) - 1, path[a]
    im = frame(i).astype(np.float32) / 255
    cutout = cv2.imread(str(WORK / "cutouts" / f"{i:04d}.png"), cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    people, alpha = cutout[..., :3], cutout[..., 3]
    background = empty(i).astype(np.float32) / 255
    out = cv2.remap(night(), *panorama_map(i), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE).astype(np.float32) / 65535 / .9
    yy, xx = np.mgrid[0:HEIGHT, 0:WIDTH].astype(np.float32)
    # Position on the pitch below every pixel
    g = to_pitch(i, np.c_[xx[::4, ::4].ravel(), yy[::4, ::4].ravel()]).reshape(HEIGHT // 4, WIDTH // 4, 2)
    ok = np.isfinite(g).all(2)
    X, Y = (cv2.resize(np.where(ok, g[..., k], -999).astype(np.float32), (WIDTH, HEIGHT)) for k in (0, 1))
    grass = smoothstep(Y, -2.2, -.2) * smoothstep(X, -3.5, -.5) * (1 - smoothstep(X, 105.5, 108.5)) * (1 - smoothstep(Y, 68.3, 70.5))
    # Shadows of the players: where the picture next to a person is darker than the empty grass.
    # The people themselves are left out of the mean, or they would get a dark halo.
    near = blur(cv2.dilate((alpha > .5).astype(np.uint8), cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (45, 25))).astype(np.float32), 6)
    free = (alpha < .02).astype(np.float32)
    ratio = blur((im @ LUMA) * free, 2) / np.maximum(blur((background @ LUMA) * free, 2), .02)
    shadow = 1 - np.clip(np.where(blur(free, 2) > .05, ratio, 1), .45, 1)
    out *= (1 - shadow * near * grass * (1 - alpha))[..., None]
    # Floodlight over the pitch, a cone around the referee
    cone = np.exp(-(np.hypot(X - rx, Y - ry) / 10.5) ** 2)
    light = (.80 + .62 * cone) * (1 - .42 * np.clip(((xx - 960) / 1100) ** 2 + ((yy - 600) / 760) ** 2, 0, 1.2))
    out *= (1 + (light * (1 - .35 * smoothstep(yy, 820, 1080)) - 1) * np.clip(grass, 0, 1))[..., None]
    # Offside line
    strength = float(smoothstep(a, line_start - 1, line_start + 7) * (1 - smoothstep(a, 234, 246)))
    if strength > .003:
        lx = float(line_x[np.clip(a, line_start, line_end) - line_start])
        q = np.c_[np.full(70, lx), np.linspace(0, 68, 70)]
        zone = np.where((X < lx) & (X > lx - 9), 1 - (lx - X) / 9, 0) ** 1.5 * grass * (Y > 0) * (Y < 68) * .24 * strength
        out += np.array([.55, .95, .62], np.float32) * zone[..., None]
        core = (ribbon(i, q, .16, np.ones(70)) * .96 * strength)[..., None]
        out += MINT * (blur(ribbon(i, q, .55, np.ones(70)), 7) * .38 * strength)[..., None]
        out = out * (1 - core) + np.array([.93, 1, .95], np.float32) * core
    # Trail of the referee: the last seconds, fading towards the back and ending at the ring
    t0 = max(OFFSET - 30, a - 170)
    t = np.linspace(t0, a, int((a - t0) * 1.2) + 2)
    q = np.stack([np.interp(t, np.arange(len(path)), path[:, k]) for k in (0, 1)], 1)
    age = np.clip(1 - (a - t) / 170, 0, 1) ** 1.3
    age[np.hypot(q[:, 0] - rx, q[:, 1] - ry) < 1.3] = 0
    trail = (ribbon(i, q, .30, age) * .9)[..., None]
    out += GOLD * (blur(ribbon(i, q, .8, age), 9) * .42)[..., None]
    out = out * (1 - trail) + GOLD * trail
    # Ring around the feet with two slowly turning arcs, computed at three times the size
    c = to_image(i, [[rx, ry]])[0]
    x0, x1 = int(max(c[0] - 170, 0)), int(min(c[0] + 170, WIDTH))
    y0, y1 = int(max(c[1] - 90, 0)), int(min(c[1] + 90, HEIGHT))
    if x1 > x0 and y1 > y0:
        gy, gx = np.mgrid[y0 * 3:y1 * 3, x0 * 3:x1 * 3]
        p = to_pitch(i, np.c_[(gx.ravel() + 1) / 3, (gy.ravel() + 1) / 3]) - [rx, ry]
        r, w = np.hypot(*p.T).reshape(gx.shape), np.arctan2(p[:, 1], p[:, 0]).reshape(gx.shape)
        m = np.maximum.reduce([(r < 1.05) * (.16 + .30 * (r / 1.05) ** 3), ((r > 1.05) & (r < 1.27)) * 1.,
                               ((r > 1.5) & (r < 1.66) & (np.cos(2 * (w - a * .045)) > .25)) * .85]).astype(np.float32)
        m = cv2.resize(m, (x1 - x0, y1 - y0), interpolation=cv2.INTER_AREA)[..., None]
        part = out[y0:y1, x0:x1] + GOLD * blur(m[..., 0], 8)[..., None] * .5
        out[y0:y1, x0:x1] = part * (1 - m) + GOLD * m
    # The people in front; whoever stands in the cone gets more light. Slightly sharpened, because the source is
    # heavily compressed. The blur for that only sees the person, or it would pull grass into the rim.
    aa = alpha[..., None]
    smooth = blur(people * aa, 1.6) / np.maximum(blur(alpha, 1.6), .02)[..., None]
    people = np.clip(people + (people - smooth) * .55 * smoothstep(aa, .5, 1), 0, 1)
    people = (people * .92 + (people @ LUMA)[..., None] * .06) * np.clip(light * .85 + .30, 0, 1.15)[..., None]
    out = out * (1 - aa) + people * aa
    # The ball is hard to find in the evening light
    if 131 <= a <= 246:
        ball = measured_ball()
        c = np.array([np.interp(i, list(ball), [q[k] for q in ball.values()]) for k in (0, 1)])
        x, y = to_pitch(i, [c], .12)[0]
        radius = max(4.2, .155 * CAMERA[a][2] / np.linalg.norm([x - CENTRE[0], y - CENTRE[1], CENTRE[2]]))
        if -50 < c[0] < WIDTH + 50:
            e, strength = np.hypot(xx - c[0], yy - c[1]), float(smoothstep(a, 130, 136) * (1 - smoothstep(a, 236, 246)))
            in_front = alpha * (im.max(2) < .62) * (e > radius - .5)           # dark clothes, but not the rim of the ball itself
            m = ((1 - smoothstep(e, radius - 1, radius + .6)) * strength * (1 - in_front))[..., None]
            out += (np.exp(-(e / (radius * 2.6)) ** 2) * .35 * strength)[..., None]
            out = out * (1 - m) + m
    # Into the night at both ends, so that the loop does not jump
    last = OFFSET + FRAMES - 1
    f = min(smoothstep(a, OFFSET - 1, OFFSET + FADE), 1 - smoothstep(a, last - FADE, last))
    out = np.clip((out * f + NIGHT * (1 - f)) * 255, 0, 255).round().astype(np.uint8)
    cv2.imwrite(str(WORK / "rendered" / f"{i:04d}.png"), out)


if __name__ == "__main__":
    wanted = [int(x) for x in sys.argv[1:]] or range(FRAMES)
    missing = [i for i in wanted if not (WORK / "cutouts" / f"{i:04d}.png").exists()]
    if missing:
        sys.exit(f"{len(missing)} frames without people (first {missing[0]}): run cutouts.py first.")
    (WORK / "rendered").mkdir(exist_ok=True)
    with ProcessPoolExecutor(8) as pool:
        print(len(list(pool.map(render, wanted))), "frames -> work/rendered")
