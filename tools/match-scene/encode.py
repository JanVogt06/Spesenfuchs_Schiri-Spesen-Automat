"""Step 4: the rendered frames become the files of the website -> work/final/

The page starts at frame 108 (4.32 s), so that one has to be a key frame in both films. It ends with the still of the
referee waving play on.
"""
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

import cv2

from common import FRAMES, WORK

START = 108
STILLS = {"standbild.jpg": START, "weiterspielen.jpg": 232}
COLOUR = ["-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+faststart", "-an"]
FILMS = {
    "szene.mp4": ["yuv420p", "-c:v", "libx264", "-preset", "slower", "-crf", "17", "-aq-mode", "3", "-g", "400",
                  "-force_key_frames", "4.32"],
    "szene-av1.mp4": ["yuv420p10le", "-c:v", "libsvtav1", "-preset", "4", "-crf", "20", "-g", "54"],
}


def encode(name):
    pixels, *options = FILMS[name]
    target = WORK / "final" / name
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-framerate", "25", "-i", str(WORK / "rendered" / "%04d.png"),
                    "-vf", f"scale=out_color_matrix=bt709:out_range=tv,format={pixels}", *options, *COLOUR, str(target)],
                   check=True, env={**os.environ, "SVT_LOG": "1"})
    frames = subprocess.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "frame=key_frame",
                             "-of", "csv=p=0", str(target)], check=True, capture_output=True, text=True).stdout.split()
    keys = [k for k, line in enumerate(frames) if line.startswith("1")]
    good = len(frames) == FRAMES and START in keys
    print(f"{name}: {target.stat().st_size / 1e6:.1f} MB, {len(frames)} frames, key frames {keys}" + ("" if good else "  WRONG"))
    return good


if __name__ == "__main__":
    there = len(list((WORK / "rendered").glob("*.png")))
    if there != FRAMES:
        sys.exit(f"{there} instead of {FRAMES} frames in work/rendered: let render.py finish first.")
    (WORK / "final").mkdir(exist_ok=True)
    for name, i in STILLS.items():
        cv2.imwrite(str(WORK / "final" / name), cv2.imread(str(WORK / "rendered" / f"{i:04d}.png")),
                    [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1, cv2.IMWRITE_JPEG_OPTIMIZE, 1])
    with ThreadPoolExecutor(2) as pool:
        if not all(list(pool.map(encode, FILMS))):
            sys.exit("One of the films is not right.")
