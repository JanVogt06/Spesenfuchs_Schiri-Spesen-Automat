"""Preparation 1: single frames from input/clip.mp4 -> work/frames/0000.png to 0304.png"""
import subprocess
import tempfile
from pathlib import Path

from common import FRAMES, INPUT, OFFSET, SOURCE_FRAME, WORK

if __name__ == "__main__":
    target = WORK / "frames"
    target.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=WORK) as folder:
        last = int(SOURCE_FRAME[OFFSET + FRAMES - 1])
        subprocess.run(["ffmpeg", "-v", "error", "-i", str(INPUT / "clip.mp4"), "-fps_mode", "passthrough",
                        "-frames:v", str(last), f"{folder}/%04d.png"], check=True)
        for i in range(FRAMES):
            Path(folder, f"{int(SOURCE_FRAME[i + OFFSET]):04d}.png").replace(target / f"{i:04d}.png")
    print(FRAMES, "frames -> work/frames")
