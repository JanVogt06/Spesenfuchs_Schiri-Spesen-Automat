"""Frames, camera, pitch and empty stadium. Frame numbers are those of the finished clip: 0 to 304."""
import json
import os
from functools import lru_cache
from pathlib import Path

import cv2
import numpy as np

HERE = Path(__file__).resolve().parent
INPUT, WORK = HERE / "input", HERE / "work"
WIDTH, HEIGHT = 1920, 1080
FRAMES = 305
OFFSET = 42                                      # frame 0 of the clip in the numbering of the camera data

MODEL = os.environ.get("SCENE_MODEL", "sam2.1")  # set by build.py --model
OUTLINES = WORK / "outlines" / MODEL

_camera = np.load(INPUT / "camera.npz")
SOURCE_FRAME, CENTRE, DISTORTION, CAMERA = _camera["N"], _camera["C"], float(_camera["k"]), _camera["p"]

# The panorama is a cylinder around the camera
PANORAMA_FOCAL = 2790.0
PAN_START, TILT_START = -0.863 - 0.40, 0.097 - 0.215

LUMA = np.array([.114, .587, .299], np.float32)  # brightness from blue, green, red


def smoothstep(x, a, b):
    """0 up to a, 1 from b on, smooth in between"""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def blur(x, sigma):
    return cv2.GaussianBlur(x, (0, 0), sigma)


def ellipse(n):
    return cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


# --- Camera: it stands still and only turns and zooms

def rotation(pan, tilt, roll):
    forward = np.array([np.sin(pan) * np.cos(tilt), -np.cos(pan) * np.cos(tilt), -np.sin(tilt)])
    right = np.array([np.cos(pan), np.sin(pan), 0.0])
    down = np.cross(forward, right)
    if down[2] > 0:
        down = -down
    c, s = np.cos(roll), np.sin(roll)
    return np.stack([c * right + s * down, -s * right + c * down, forward])


def view_rays(i, points):
    """Image points -> viewing directions; the slight lens distortion is removed iteratively"""
    p = CAMERA[i + OFFSET]
    u = np.asarray(points, float) - [WIDTH / 2, HEIGHT / 2]
    d = u.copy()
    for _ in range(6):
        d = u / (1 + DISTORTION * ((d / 960) ** 2).sum(1, keepdims=True))
    return np.c_[d / p[2], np.ones(len(d))] @ rotation(*p[[0, 1, 3]])


def to_image(i, metres):
    """Points on the pitch (x 0..105, y 0 far side..68 near side, z height) -> image points"""
    p, x = CAMERA[i + OFFSET], np.asarray(metres, float)
    if x.shape[1] == 2:
        x = np.c_[x, np.zeros(len(x))]
    q = (x - CENTRE) @ rotation(*p[[0, 1, 3]]).T
    u = q[:, :2] / np.where(q[:, 2:] > 1, q[:, 2:], np.nan) * p[2]
    r2 = ((u / 960) ** 2).sum(1, keepdims=True)
    return np.where(r2 < 12, u * (1 + DISTORTION * r2), np.nan) + [WIDTH / 2, HEIGHT / 2]


def to_pitch(i, points, height=0.0):
    """Image points -> pitch, for points that lie at the given height above the grass"""
    s = view_rays(i, points)
    t = np.where(s[:, 2] < -1e-4, (height - CENTRE[2]) / s[:, 2], np.nan)
    return CENTRE[:2] + s[:, :2] * t[:, None]


def pixels_per_metre(i, position):
    p = CAMERA[i + OFFSET]
    return p[2] / np.linalg.norm(np.array([position[0], position[1], 0.9]) - CENTRE)


# --- Images

@lru_cache(maxsize=64)
def frame(i):
    return cv2.imread(str(WORK / "frames" / f"{i:04d}.png"))


def empty(i):
    """The empty stadium as it looked in this very frame, see background.py"""
    return cv2.imread(str(WORK / "background" / f"{i:04d}.png"))


@lru_cache(maxsize=1)
def measured_ball():
    """{frame: (x, y, width, height)} in image points; the ball is missing where somebody hides it"""
    return {int(i): v for i, v in json.load(open(INPUT / "ball.json")).items()}


@lru_cache(maxsize=1)
def panorama():
    return cv2.imread(str(INPUT / "panorama.png"))


def panorama_map(i):
    """Where in the panorama each image point lies"""
    gx, gy = np.meshgrid(np.linspace(0, WIDTH - 1, 161), np.linspace(0, HEIGHT - 1, 91))
    s = view_rays(i, np.c_[gx.ravel(), gy.ravel()])
    u = (np.arctan2(s[:, 0], -s[:, 1]) - PAN_START) * PANORAMA_FOCAL
    v = (-s[:, 2] / np.hypot(s[:, 0], s[:, 1]) - np.tan(TILT_START)) * PANORAMA_FOCAL
    x, y = np.meshgrid(np.arange(WIDTH, dtype=np.float32) / (WIDTH - 1) * 160,
                       np.arange(HEIGHT, dtype=np.float32) / (HEIGHT - 1) * 90)
    return [cv2.remap(m.reshape(91, 161).astype(np.float32), x, y, cv2.INTER_LINEAR) for m in (u, v)]


def panorama_view(i):
    return cv2.remap(panorama(), *panorama_map(i), cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)


# --- Square crops that travel with a person

CROP_CENTRE = 0.93                               # height of the crop centre above the grass in metres


def crop_box(i, position, size):
    """Top left corner and side of the crop in image points; size in metres"""
    x, y = to_image(i, [[*position, CROP_CENTRE]])[0]
    s = size * pixels_per_metre(i, position)
    return float(x - s / 2), float(y - s / 2), float(s)


def crop(image, box, n, mirrored=False):
    x0, y0, s = box
    f = s / n
    m = np.array([[f, 0, x0 + f / 2 - .5], [0, f, y0 + f / 2 - .5]])
    out = cv2.warpAffine(image, m, (n, n), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
    return out[:, ::-1] if mirrored else out


# --- Chalk lines of the pitch in metres

def _line(x1, y1, x2, y2):
    t = np.linspace(0, 1, int(np.hypot(x2 - x1, y2 - y1) / .7) + 2)[:, None]
    return np.array([x1, y1]) * (1 - t) + np.array([x2, y2]) * t


def _arc(x, y, start, end, n):
    w = np.linspace(start, end, n)
    return np.c_[x + 9.15 * np.cos(w), y + 9.15 * np.sin(w)]


def pitch_lines():
    w = np.arccos(5.5 / 9.15)
    out = [_line(0, 0, 105, 0), _line(0, 68, 105, 68), _line(52.5, 0, 52.5, 68), _arc(52.5, 34, 0, 2 * np.pi, 90)]
    for x, side in ((0, 1), (105, -1)):
        out.append(_line(x, 0, x, 68))
        for depth, half in ((16.5, 20.16), (5.5, 9.16)):
            out += [_line(x, 34 - half, x + side * depth, 34 - half),
                    _line(x + side * depth, 34 - half, x + side * depth, 34 + half),
                    _line(x + side * depth, 34 + half, x, 34 + half)]
    return out + [_arc(11, 34, -w, w, 30), _arc(94, 34, np.pi - w, np.pi + w, 30)]
