"""Step 1: SAM draws the outline of every person -> work/outlines/<model>/<person>.npy and .npz

In the source the people are only 60 to 150 pixels tall. So the model does not get the whole picture but, for each
person, a crop that travels along and is enlarged to the full input size. Every person is computed twelve times:
three crop sizes, each also mirrored, each tracked forwards and backwards. The mean is calmer than any single pass
and closes gaps where one pass loses a blurred leg.

    segment.py --download     only fetch the model
    segment.py --sample       short test with three people, result in work/sample.png
    segment.py                everything; people already done are skipped, so it can be stopped and resumed
    segment.py red_a ...      only these people, even if they are done already
"""
import argparse
import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor

import cv2
import numpy as np
import torch
import transformers

from common import HEIGHT, MODEL, OUTLINES, WIDTH, WORK, crop, crop_box, empty, frame, pixels_per_metre, to_image
from matting import distance

# Both take the same calls. SAM 3 needs an account that Meta has given access to: https://huggingface.co/facebook/sam3
MODELS = {
    "sam2.1": ("facebook/sam2.1-hiera-large", "Sam2VideoModel", "Sam2VideoProcessor"),
    "sam3": ("facebook/sam3", "Sam3TrackerVideoModel", "Sam3TrackerVideoProcessor"),
}
PASSES = [(size, mirrored) for size in (2.5, 3.1, 3.9) for mirrored in (False, True)]     # crop size in metres
DIRECTIONS = (False, True)                       # start at the first good frame or, backwards, at the last
STORED_SIZE, STORED = 3.9, 512                   # crop of the averaged outline: metres and points
SCALE = 8                                        # stored is the model value * 8 as a whole number from -127 to 127
CHECK = 256                                      # size at which the start frames are checked


def load_people():
    people = json.load(open(WORK / "people.json"))
    return {n: {k: {int(i): v for i, v in w.items()} for k, w in p.items()} for n, p in people.items()}


def start_frames(name, people, at_most=8, spacing=22):
    """Frames that show the person clearly: alone, fully in the picture, upright, not merged with anyone"""
    me, score = people[name], {}
    for i, b in me["box"].items():
        ppm = pixels_per_metre(i, me["position"][i])
        w, h = (b[2] - b[0]) / ppm, (b[3] - b[1]) / ppm
        edge = min(b[0], b[1], WIDTH - b[2], HEIGHT - b[3]) / ppm
        near = min([9.] + [abs(to_image(i, [[*o["position"][i], 1.15]])[0, 0] - (b[0] + b[2]) / 2) / ppm
                           for n, o in people.items() if n != name and i in o["window"]
                           and abs(o["window"][i][3] - me["window"][i][3]) < 2.2 * ppm])
        score[i] = -abs(h - 1.8) * 1.5 - max(w - 0.9, 0) * 1.5 - max(0.3 - edge, 0) * 3 - max(1.5 - near, 0)
    out = []
    for i in sorted(score, key=score.get, reverse=True):
        if len(out) < at_most and all(abs(i - j) >= spacing for j in out) and (not out or score[i] > score[out[0]] - 1.2):
            out.append(i)
    return sorted(out)


class Tracker:
    def __init__(self):
        name, model, processor = MODELS[MODEL]
        try:
            self.model = getattr(transformers, model).from_pretrained(name)
            self.processor = getattr(transformers, processor).from_pretrained(name)
        except OSError as e:
            sys.exit(f"Could not load {name}: {e}\nRun segment.py --download first; SAM 3 also needs access from Meta.")
        self.prepare()

    def prepare(self):
        if not torch.cuda.is_available():
            sys.exit("No graphics card found (torch.cuda.is_available() is False).")
        self.dtype = torch.bfloat16
        self.model = self.model.to("cuda", dtype=self.dtype).eval()
        self.side = int(self.processor.target_size)
        images = self.processor.image_processor
        self.mean, self.std = (torch.tensor(v, device="cuda").view(3, 1, 1) for v in (images.image_mean, images.image_std))

    @torch.inference_mode()
    def load(self, crops):
        """BGR crops -> normalised frames on the graphics card"""
        out = []
        for c in crops:
            x = torch.from_numpy(c[..., ::-1].copy()).to("cuda").permute(2, 0, 1).float() / 255
            out.append(((x - self.mean) / self.std).to(self.dtype))
        return out

    @torch.inference_mode()
    def follow(self, frames, boxes, check, backwards):
        """boxes: {frame: box}; check(frame, mask) -> 0..1, is this start any good? Returns masks and the checks."""
        session = self.processor.init_video_session(inference_device="cuda", dtype=self.dtype)
        for k, x in enumerate(frames):
            session.add_new_frame(x, k)
        session.video_height = session.video_width = self.side

        def start(k):
            self.processor.add_inputs_to_inference_session(session, frame_idx=k, obj_ids=1, input_boxes=[[boxes[k]]])
            return self.model(session, frame_idx=k).pred_masks[0, 0].float().cpu().numpy()

        quality = {k: float(check(k, start(k))) for k in boxes}
        good = [k for k in quality if quality[k] >= 0.55] or [max(quality, key=quality.get)]
        if len(good) < len(boxes):               # forget bad starts and begin again with the good ones only
            session.reset_inference_session()
            for k in good:
                start(k)
        out = None
        first = max(good) if backwards else min(good)
        for reverse in (backwards, not backwards):
            for o in self.model.propagate_in_video_iterator(session, start_frame_idx=first, reverse=reverse):
                m = (o.pred_masks[0, 0].float() * SCALE).round().clamp(-127, 127).to(torch.int8).cpu().numpy()
                if out is None:
                    out = np.full((len(frames), *m.shape), -127, np.int8)
                out[o.frame_idx] = m
        return out, quality


def merge(job):
    """Mean of all passes of one frame in one common crop, and how well each pass agrees with it"""
    i, position, masks = job
    x0, y0, s = crop_box(i, position, STORED_SIZE)
    total, weight, moved = np.zeros((STORED, STORED), np.float32), np.zeros((STORED, STORED), np.float32), []
    for size, m in masks:
        ex, ey, es = crop_box(i, position, size)
        n = m.shape[0]
        f = s / STORED * n / es
        shift = [(.5 * s / STORED + a - b) * n / es - .5 for a, b in ((x0, ex), (y0, ey))]
        w = cv2.warpAffine(m.astype(np.float32), np.array([[f, 0, shift[0]], [0, f, shift[1]]]), (STORED, STORED),
                           flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REPLICATE)
        # A small crop says nothing about what lies outside of it
        inside = [(np.arange(STORED) * f + v >= 0) & (np.arange(STORED) * f + v <= n - 1) for v in shift]
        inside = np.outer(inside[1], inside[0])
        total += w * inside
        weight += inside
        moved.append((w, inside))
    mean = total / np.maximum(weight, 1)
    mean[weight == 0] = -127
    agreement = [((w > 0) & (mean > 0) & inside).sum() / max((((w > 0) | (mean > 0)) & inside).sum(), 1) for w, inside in moved]
    return np.clip(mean.round(), -127, 127).astype(np.int8), agreement


def compute(tracker, name, people, passes=PASSES, directions=DIRECTIONS, limit=None):
    me = people[name]
    frames = sorted(me["window"])
    starts = start_frames(name, people)
    if not starts:
        raise RuntimeError(f"{name}: there is no frame that shows this person alone")
    if limit:
        middle = frames.index(starts[len(starts) // 2])
        frames = frames[max(0, middle - limit // 2):middle + limit // 2]
        starts = [i for i in starts if i in frames]
    results = [[] for _ in frames]
    with ThreadPoolExecutor(8) as pool:
        for size, mirrored in passes:
            where = [crop_box(i, me["position"][i], size) for i in frames]
            loaded = tracker.load(pool.map(lambda job: crop(frame(job[0]), job[1], tracker.side, mirrored), zip(frames, where)))
            boxes, moving = {}, {}
            for i in starts:
                k = frames.index(i)
                x0, y0, s = where[k]
                q = [(v - (x0, y0)[n % 2] + .5) / s for n, v in enumerate(me["box"][i])]
                q = [1 - q[2], q[1], 1 - q[0], q[3]] if mirrored else q
                boxes[k] = [v * tracker.side for v in q]
                d = distance(crop(frame(i), where[k], CHECK, mirrored), crop(empty(i), where[k], CHECK, mirrored))
                near = np.zeros((CHECK, CHECK), bool)
                r = [int(v * CHECK) for v in q]
                near[max(r[1] - 2, 0):r[3] + 3, max(r[0] - 2, 0):r[2] + 3] = True
                moving[k] = (d > 34) & near

            def check(k, mask):
                m = cv2.resize(mask, (CHECK, CHECK), interpolation=cv2.INTER_LINEAR) > 0
                return (m & moving[k]).sum() / max((m | moving[k]).sum(), 1)

            for backwards in directions:
                masks, quality = tracker.follow(loaded, boxes, check, backwards)
                masks = masks[:, :, ::-1] if mirrored else masks
                for k, m in enumerate(masks):
                    results[k].append((size, m))
            print(f"    {size} m{' mirrored' if mirrored else '':9s} starts " +
                  ", ".join(f"{frames[k]}: {q:.2f}" for k, q in quality.items()), flush=True)
            del loaded
        merged = list(pool.map(merge, [(i, me["position"][i], r) for i, r in zip(frames, results)]))
    return (np.array(frames), np.stack([m for m, _ in merged]), np.array([a for _, a in merged], np.float32),
            np.array([crop_box(i, me["position"][i], STORED_SIZE) for i in frames]))


def contact_strip(name, frames, masks, where):
    """To look at: the crop with the outline drawn into it"""
    row = []
    for k in np.linspace(0, len(frames) - 1, 6).astype(int):
        b = crop(frame(int(frames[k])), where[k], 768)
        m = cv2.resize(masks[k].astype(np.float32), (768, 768), interpolation=cv2.INTER_CUBIC)
        c, _ = cv2.findContours((m > 0).astype(np.uint8), cv2.RETR_LIST, cv2.CHAIN_APPROX_NONE)
        cv2.drawContours(b, c, -1, (0, 255, 255), 1)
        cv2.putText(b, f"{name} {frames[k]}", (140, 150), 0, .8, (255, 255, 255), 2)
        row.append(b[120:648, 120:648])
    return np.hstack(row)


def sample(tracker, people):
    start, count, rows = time.time(), 0, []
    for name in ("referee", "blue_e", "goalkeeper_left"):
        print(name, flush=True)
        frames, masks, _, where = compute(tracker, name, people, PASSES[2:3], (False,), limit=40)
        rows.append(contact_strip(name, frames, masks, where))
        count += len(frames)
    cv2.imwrite(str(WORK / "sample.png"), np.vstack(rows))
    each = (time.time() - start) / count
    total = sum(len(p["window"]) for p in people.values()) * len(PASSES) * len(DIRECTIONS)
    print(f"{each * 1000:.0f} ms per frame and pass, everything takes about {total * each / 60:.0f} minutes, "
          f"graphics memory up to {torch.cuda.max_memory_allocated() / 2**30:.1f} GB -> work/sample.png")


def main():
    parser = argparse.ArgumentParser(description="Outline every person with SAM")
    parser.add_argument("people", nargs="*")
    parser.add_argument("--download", action="store_true", help="only fetch the model")
    parser.add_argument("--sample", action="store_true", help="short test with three people")
    args = parser.parse_args()
    tracker = Tracker()
    if args.download:
        print(f"{MODELS[MODEL][0]} is ready.")
        return
    people = load_people()
    if args.sample:
        sample(tracker, people)
        return
    unknown = [n for n in args.people if n not in people]
    if unknown:
        sys.exit(f"Unknown: {', '.join(unknown)}. There are: {', '.join(people)}")
    OUTLINES.mkdir(parents=True, exist_ok=True)
    todo = args.people or [n for n in people if not (OUTLINES / f"{n}.npz").exists()]
    work = {n: len(people[n]["window"]) for n in todo}
    start = time.time()
    for k, name in enumerate(todo):
        print(f"[{k + 1}/{len(todo)}] {name}", flush=True)
        frames, masks, agreement, where = compute(tracker, name, people)
        (OUTLINES / f"{name}.npz").unlink(missing_ok=True)     # a person only counts as done once this is back
        np.save(OUTLINES / f"{name}.npy", masks)
        np.savez(OUTLINES / f"{name}.npz", frames=frames, boxes=where, agreement=agreement)
        done = sum(list(work.values())[:k + 1])
        left = (time.time() - start) / done * (sum(work.values()) - done)
        print(f"    done, about {left / 60:.0f} minutes left", flush=True)


if __name__ == "__main__":
    main()
