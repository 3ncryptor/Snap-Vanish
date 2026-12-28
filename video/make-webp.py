"""Joins the frames in out/frames into the looping picture at the top of the README. Needs Pillow."""
from pathlib import Path

from PIL import Image

FRAME_MS = 1000 * 2 / 30  # every second frame of a 30 fps video

files = sorted(Path("out/frames").glob("*.jp*g"), key=lambda path: int("".join(filter(str.isdigit, path.stem))))
frames = [Image.open(path).convert("RGB") for path in files]
ends = [round((i + 1) * FRAME_MS) for i in range(len(frames))]
durations = [end - start for start, end in zip([0, *ends], ends)]
frames[0].save("out/snap-vanish.webp", save_all=True, append_images=frames[1:], duration=durations, loop=0, quality=50, method=4)
print(f"{len(frames)} frames, {Path('out/snap-vanish.webp').stat().st_size / 1e6:.1f} MB")
