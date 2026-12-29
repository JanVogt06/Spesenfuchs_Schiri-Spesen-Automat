"""Preparation 4: colour the empty stadium as an evening under floodlights, once -> work/night.png (16 bit)

After that it is only moved with the camera, so nothing in the surroundings can flicker.
A pixel holds light * 65535 * 0.9.
"""
import cv2
import numpy as np
from scipy.ndimage import gaussian_filter1d, median_filter

from common import CENTRE, LUMA, PAN_START, PANORAMA_FOCAL, TILT_START, WORK, blur, panorama, pitch_lines, smoothstep

CHALK = .12                                      # width of a line in metres


def to_panorama(metres):
    d = np.asarray(metres, float) - CENTRE
    return np.c_[(np.arctan2(d[:, 0], -d[:, 1]) - PAN_START) * PANORAMA_FOCAL,
                 (-d[:, 2] / np.hypot(d[:, 0], d[:, 1]) - np.tan(TILT_START)) * PANORAMA_FOCAL], np.linalg.norm(d, axis=1)


def strokes(shape, lines, width):
    m = np.zeros(shape, np.uint8)
    for line in lines:
        line = np.asarray(line, float)
        line = np.c_[line, np.zeros(len(line))] if line.shape[1] == 2 else line
        t = np.linspace(0, len(line) - 1, max(400, len(line)))
        q, r = to_panorama(np.stack([np.interp(t, np.arange(len(line)), line[:, k]) for k in range(3)], 1))
        for i in range(len(q) - 1):
            cv2.line(m, tuple(int(z) for z in q[i] * 16), tuple(int(z) for z in q[i + 1] * 16), 255,
                     max(3, int(width * PANORAMA_FOCAL / r[i])), cv2.LINE_AA, 4)
    return blur(m, 1).astype(np.float32) / 255


def trace(raised, line):
    """A chalk line as it runs in the panorama: centre, direction across, width and opacity, one point per pixel.
    The centre is read from the photo and smoothed along the line, because the calibration is off by a pixel or two.
    The width comes from the calibration: from the photo it would be frayed."""
    line = np.asarray(line, float)
    t = np.linspace(0, len(line) - 1, 40 * len(line))
    metres = np.stack([np.interp(t, np.arange(len(line)), line[:, k]) for k in (0, 1)], 1)
    side = np.gradient(metres, axis=0)
    side = np.c_[-side[:, 1], side[:, 0]] / (np.linalg.norm(side, axis=1, keepdims=True) + 1e-9) * CHALK / 2
    on_grass = lambda m: to_panorama(np.c_[m, np.zeros(len(m))])[0]
    q, edge = on_grass(metres), on_grass(metres + side) - on_grass(metres - side)
    way = np.r_[0, np.cumsum(np.linalg.norm(np.diff(q, axis=0), axis=1))]
    s = np.arange(0, way[-1], 1.0)
    q, edge = (np.stack([np.interp(s, way, x[:, k]) for k in (0, 1)], 1) for x in (q, edge))
    across = np.gradient(q, axis=0)
    across = np.c_[-across[:, 1], across[:, 0]] / (np.linalg.norm(across, axis=1, keepdims=True) + 1e-9)
    width = np.abs((edge * across).sum(1))       # foreshortened, less than a pixel on the far side

    reach = width / 2 + 4
    o = np.linspace(-1, 1, 41)
    p = q[:, None] + across[:, None] * (o[None] * reach[:, None])[..., None]
    profile = cv2.remap(raised, p[..., 0].astype(np.float32), p[..., 1].astype(np.float32), cv2.INTER_LINEAR)
    profile = np.maximum(profile - .25 * profile.max(1, keepdims=True), 0)
    total = profile.sum(1) + 1e-6
    offset = (profile * o).sum(1) / total * reach
    spread = np.sqrt(np.maximum((profile * o ** 2).sum(1) / total * reach ** 2 - offset ** 2, 0))
    seen = smoothstep(profile.max(1), .03, .10) * (spread < 1.3 * median_filter(spread, 301, mode="nearest")) + 1e-3
    offset = gaussian_filter1d(offset * seen, 25, mode="nearest") / gaussian_filter1d(seen, 25, mode="nearest")
    drawn = np.maximum(width * 1.15, 1.3)
    return q + across * offset[:, None], across, drawn, np.clip(width * 1.15 / drawn, .45, 1)


def chalk_lines(raised, fine=4):
    """All chalk lines with clean edges, 0..1"""
    h, w = raised.shape
    m = np.zeros((h * fine, w * fine), np.uint8)
    for line in pitch_lines():
        centre, across, width, opacity = trace(raised, line)
        a, b = (((centre + sign * across * width[:, None] / 2 + .5) * fine - .5) * 16 for sign in (-1, 1))
        for i in range(len(centre) - 1):
            x0, y0 = (np.minimum(a[i], b[i]) / 16 - 40).astype(int).clip(0)
            part = m[y0:y0 + 160, x0:x0 + 160]   # brighter wins where lines meet
            if not part.size:                    # beyond the edge of the panorama
                continue
            q = (np.array([a[i], a[i + 1], b[i + 1], b[i]]) - np.array([x0, y0]) * 16).round().astype(np.int32)
            np.maximum(part, cv2.fillConvexPoly(np.zeros(part.shape, np.uint8), q, round(255 * float(opacity[i])), cv2.LINE_8, 4), out=part)
    return blur(cv2.resize(m, (w, h), interpolation=cv2.INTER_AREA).astype(np.float32) / 255, .5)


def paint():
    im = panorama().astype(np.float32) / 255
    h, w = im.shape[:2]
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    # Position on the pitch for every pixel
    pan, steep = PAN_START + u / PANORAMA_FOCAL, np.tan(TILT_START) + v / PANORAMA_FOCAL
    t = np.where(steep > 1e-3, CENTRE[2] / np.maximum(steep, 1e-3), np.nan)
    X, Y = CENTRE[0] + np.sin(pan) * t, CENTRE[1] - np.cos(pan) * t
    ground = np.isfinite(X)
    X, Y = np.where(ground, X, -9e3), np.where(ground, Y, -9e3)
    luma = im @ LUMA
    outside = np.where(ground, np.maximum.reduce([-Y, Y - 68, -X, X - 105, np.zeros_like(X)]), 99.)
    outside = np.minimum(outside, 99)
    green = smoothstep(im[..., 1] - im[..., 0], .05, .16) * smoothstep(im[..., 1] - im[..., 2], -.01, .035)
    grass = blur((green * (outside < 7)).astype(np.float32), 1.2)
    grass = np.where(outside <= 0, 1, grass)
    raised = im.min(2) - blur(cv2.erode(im.min(2), np.ones((15, 15))), 6)
    chalk = chalk_lines(raised.astype(np.float32)) * ground
    bare = im - (raised * np.clip(strokes((h, w), pitch_lines(), .7) * 1.4, 0, 1))[..., None].clip(0)     # grass without the chalk of the photo
    floor = (bare @ LUMA)[..., None] * np.array([.60, .93, .34], np.float32) + bare * .10
    floor = floor ** 1.18 * (1 - chalk[..., None]) + np.array([.70, .80, .68], np.float32) * chalk[..., None]
    floor *= np.exp(-(outside / 4.2) ** 1.3)[..., None]
    # Surroundings: the sky turns to night, boards and stands only catch stray light from the grass
    edge = np.array([np.argmax(outside[:, x] < 3.2) for x in range(0, w, 8)], float)
    edge = blur(np.interp(np.arange(w), np.arange(0, w, 8), edge).astype(np.float32)[None], 25)[0]
    height = np.maximum(edge[None] - v, 0)
    sky = smoothstep(luma, .60, .80) * (1 - smoothstep(im.max(2) - im.min(2), .10, .25)) * smoothstep(height, 150, 215)
    sky = blur(sky.astype(np.float32), 2.5)[..., None]
    goals = np.zeros((h, w), np.uint8)
    for x0, x1 in ((-2.6, .25), (104.75, 107.6)):
        q, _ = to_panorama([[x, y, z] for x in (x0, x1) for y in (30., 38.) for z in (-.05, 2.62)])
        cv2.fillConvexPoly(goals, cv2.convexHull(q.astype(np.float32)).round().astype(np.int32), 255)
    goals = blur(goals, 3).astype(np.float32)[..., None] / 255
    no_sky = im * (1 - sky) + .10 * sky          # remove the sky before blurring, or it glows
    t = smoothstep(height, 60, 260)[..., None]
    far = blur(no_sky, 4.5) * (1 - t) + blur(no_sky, 10) * t + (im - blur(im, 5)) * .55 * goals
    posts = strokes((h, w), [[[x, 30.34, 0], [x, 30.34, 2.44], [x, 37.66, 2.44], [x, 37.66, 0]] for x in (0, 105)], .12)
    posts = posts[..., None] * .92
    far_luma = (far @ LUMA)[..., None]
    tone = .62 * np.tanh(far_luma / .62) * np.array([.72, .94, .70], np.float32) + (far - far_luma) * .34
    around = np.clip(tone, 0, 1) * (.060 + .30 * np.exp(-height / 70) + .10 * np.exp(-height / 230))[..., None] * 1.55
    around *= (1 - .55 * smoothstep(Y, 68, 69) * ground * smoothstep(outside, 0, 6))[..., None]
    around += np.exp(-(height / 240) ** 2)[..., None] * np.array([.016, .030, .014], np.float32)
    around += np.array([.020, .030, .015], np.float32)
    out = np.nan_to_num(around * (1 - grass[..., None]) + floor * grass[..., None])
    return out * (1 - posts) + np.array([.50, .58, .50], np.float32) * posts


if __name__ == "__main__":
    cv2.imwrite(str(WORK / "night.png"), np.clip(paint() * 65535 * .9, 0, 65535).astype(np.uint16))
    print("Night panorama -> work/night.png")
