"""Cuts the README's looping pictures out of the frames in out/frames. Needs Pillow."""
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image

FRAMES = Path(sys.argv[1] if len(sys.argv) > 1 else "out/frames")
DESIGN = Path("../design")
FRAME_MS = 1000 * 2 / 30  # every second frame of a 30 fps video
# Name: (width, quality, the parts of the trailer to join). The times are the ones in src/trailer/when.ts.
LOOPS = {
    "snap-vanish": (800, 55, ((375, 1200), (1605, 1680))),
    "clips/dust": (480, 60, ((392, 448),)),
    "clips/portal": (480, 60, ((526, 600),)),
    "clips/fire": (480, 60, ((616, 690),)),
    "clips/hedge": (480, 60, ((708, 778),)),
    "clips/shrink": (480, 60, ((782, 838),)),
    "clips/fly": (480, 60, ((1064, 1138),)),
    "clips/shield": (480, 60, ((946, 998),)),
    "clips/whip": (480, 60, ((1002, 1048),)),
    "clips/butterflies": (480, 60, ((856, 928),)),
}


def make(name: str) -> str:
    width, quality, parts = LOOPS[name]
    files = sorted(FRAMES.glob("*.jp*g"), key=lambda path: int("".join(filter(str.isdigit, path.stem))))
    chosen = [files[i] for start, end in parts for i in range(start // 2, end // 2)]
    frames = [Image.open(path).convert("RGB").resize((width, width * 9 // 16), Image.LANCZOS) for path in chosen]
    ends = [round((i + 1) * FRAME_MS) for i in range(len(frames))]
    durations = [end - start for start, end in zip([0, *ends], ends)]
    path = DESIGN / f"{name}.webp"
    path.parent.mkdir(exist_ok=True)
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=quality, method=4)
    return f"{path}: {len(frames)} frames, {path.stat().st_size / 1e6:.2f} MB"


if __name__ == "__main__":
    with ProcessPoolExecutor(4) as pool:
        print(*pool.map(make, LOOPS), sep="\n")
