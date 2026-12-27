"""Runs everything: preparation (only what is missing), outlines, cut-outs, rendering, films and review.

    build.py                  with SAM 2.1 Large
    build.py --model sam3     with SAM 3, if Meta has given your account access
"""
import argparse
import os
import subprocess
import sys
import time

from common import FRAMES, HERE, WORK

PREPARATION = [("extract_frames.py", "frames", FRAMES), ("background.py", "background", FRAMES),
               ("track_people.py", "people.json", None), ("night.py", "night.png", None)]
STEPS = ["segment.py", "cutouts.py", "render.py", "encode.py", "review.py"]


def is_there(name, count):
    path = WORK / name
    return path.exists() if count is None else path.is_dir() and len(list(path.glob("*.png"))) == count


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Build the match scene of the landing page")
    parser.add_argument("--model", choices=("sam2.1", "sam3"), default="sam2.1")
    model = parser.parse_args().model
    WORK.mkdir(exist_ok=True)
    for script in [s for s, name, count in PREPARATION if not is_there(name, count)] + STEPS:
        print(f"=== {script}", flush=True)
        start = time.time()
        if subprocess.run([sys.executable, str(HERE / script)], env={**os.environ, "SCENE_MODEL": model}).returncode:
            sys.exit(f"{script} failed. After fixing it, start again: finished outlines are kept.")
        print(f"    {(time.time() - start) / 60:.1f} minutes", flush=True)
    print("Done. The films are in work/final, the review in work/review.")
