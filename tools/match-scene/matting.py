"""From outline, frame and background to opacity and pure colour.

The outline says where a person ends. But the source is smeared there: within three or four pixels the grass
mixes into the colour. Because the background is known, the grass can be taken out again, and the colour at the
rim comes from further inside.
"""
import cv2
import numpy as np

from common import blur, ellipse

FINE = 4                                         # outlines are computed at four times the size
SOLID = 58.0                                     # from this colour distance on, a point on grass counts as opaque


def distance(b, background):
    """Colour distance to the empty stadium. Hue counts more than brightness, which changes with the light"""
    d = b.astype(np.float32) - background.astype(np.float32)
    brightness = d.mean(2)
    hue = np.linalg.norm(d - brightness[..., None], axis=2)
    return np.sqrt(brightness ** 2 + (1.6 * hue) ** 2)


def is_grass(background):
    background = background.astype(np.float32)   # differences of whole numbers would wrap around below zero
    return (background[..., 1] - background[..., 0] > 18) & (background[..., 1] - background[..., 2] > -4)


def enlarge(x):
    return cv2.resize(x, None, fx=FINE, fy=FINE, interpolation=cv2.INTER_CUBIC)


def sharpen_chroma(x, r=3, s=9.0):
    """The source stores colour at half the resolution, so it runs over every edge. Here each point takes the
    colour of those neighbours that are equally bright, which puts the colour edge back onto the brightness edge."""
    x = x.astype(np.float32)
    y = x @ np.array([0.114, 0.587, 0.299], np.float32)
    colour = np.stack([(x[..., 0] - y) * 0.564, (x[..., 2] - y) * 0.713], -1)
    for _ in range(2):
        total, weight = np.zeros_like(colour), np.zeros_like(y)
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                if dx * dx + dy * dy > r * r + 1:
                    continue
                shift = lambda z: np.roll(z, (dy, dx), (0, 1))
                w = np.exp(-((shift(y) - y) / s) ** 2 - (dx * dx + dy * dy) / (r * r))
                total += shift(colour) * w[..., None]
                weight += w
        colour = total / weight[..., None]
    blue, red = colour[..., 0] / 0.564 + y, colour[..., 1] / 0.713 + y
    green = (y - 0.114 * blue - 0.299 * red) / 0.587
    return np.clip(np.stack([blue, green, red], -1), 0, 255)


def outline_from_distance(b, background, share=0.42):
    """Outline without a model, 0..1 at four times the size: everything that clearly stands out from the empty
    stadium. Complete, but a little too wide, so it only supplements the model."""
    d = blur(enlarge(distance(sharpen_chroma(b), background)), 0.5 * FINE)
    strong = blur(cv2.dilate(d, ellipse(6 * FINE + 1)), 1.5 * FINE)
    return np.clip((d - np.clip(share * strong, 20, 75 + 60 * (share > 0.5))) / 12 + 0.5, 0, 1)


def spread(colour, core, sigmas=(0.8, 1.6, 3.2, 6.4)):
    """Continue the colours of the core outwards, the nearest first"""
    out, done = np.zeros_like(colour), np.zeros(core.shape, np.float32)
    for sigma in sigmas:
        g = blur(core, sigma)
        f = blur(colour * core[..., None], sigma) / np.maximum(g, 1e-5)[..., None]
        new = np.clip(g * 10, 0, 1) * (1 - done)
        out += f * new[..., None]
        done += new
    return out / np.maximum(done, 1e-4)[..., None], done


def coverage(b, background):
    """Motion blur: a fast leg covers only a part of the exposure time, the rest is grass. Tells for each pixel
    how much of it is person. Only in front of grass; in front of the boards it would be a guess."""
    d = blur(distance(b, background), 0.7)
    grass = blur(is_grass(background).astype(np.float32), 1.5)
    return 1 - grass * (1 - np.clip(d / SOLID, 0, 1))


def cut_out(b, background, shape):
    """
    b, background: images; shape: outline 0..1 at four times the size.
    Returns the opacity (0..1) and the pure colour of the person, both at image size.
    """
    h, w = b.shape[:2]
    shrink = lambda x: cv2.resize(x, (w, h), interpolation=cv2.INTER_AREA)
    hard = (shape > 0.5).astype(np.uint8)
    # Signed: pixels to the outline, positive inside
    way = (cv2.distanceTransform(hard, cv2.DIST_L2, 5) - cv2.distanceTransform(1 - hard, cv2.DIST_L2, 5)) / FINE
    a = shrink(np.clip(way / 1.6 + 0.5, 0, 1).astype(np.float32))
    depth = shrink(way.astype(np.float32))
    b, background = b.astype(np.float32), background.astype(np.float32)
    # First the blur: take out the share of grass
    dense = coverage(b, background)
    b = np.clip(background + (b - background) / np.maximum(dense, 0.3)[..., None], 0, 255)
    # Colours: the core is pure, the rim takes over from there. Narrow parts only have their middle.
    ridge = (depth >= cv2.dilate(depth, np.ones((3, 3), np.uint8)) - 0.05) & (depth > 0.35)
    core = np.clip((depth - 1.2) / 1.2, 0, 1)
    core = (np.maximum(core, ridge * np.clip(depth / 1.5, 0.15, 1)) * dense ** 2).astype(np.float32)
    rim, found = spread(b, core)
    t = np.clip((depth - 0.6) / 1.8, 0, 1)
    colour = b * t[..., None] + rim * (1 - t[..., None])
    # The middle of a part tells how dense it is, not its smeared rim
    middle, _ = spread(np.repeat(dense[..., None], 3, 2), core)
    a = a * (dense * t + middle[..., 0] * (1 - t))
    return np.where(found > 0.01, a, 0).astype(np.float32), np.clip(colour, 0, 255)
