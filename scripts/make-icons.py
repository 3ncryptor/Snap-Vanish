"""Renders the toolbar icons: a softly lit sphere whose far side breaks into dust. Needs numpy and Pillow."""
import numpy as np
from PIL import Image, ImageDraw

N = 1024
# Radius, number of loose grains and their size. Small icons need a bigger sphere and fewer, larger grains.
DETAIL = {16: (0.37, 10, 0.045), 32: (0.35, 34, 0.026), 48: (0.33, 95, 0.018), 128: (0.30, 620, 0.0082)}


def draw(size: int) -> Image.Image:
    rng = np.random.default_rng(11)
    radius, grains, grain = DETAIL[size]
    cx, cy = 0.13 + radius, 0.5
    y, x = np.mgrid[0:N, 0:N].astype(np.float32) / N
    tile = 0.115 - 0.055 * y + 0.05 * np.exp(-((x - 0.35) ** 2 + (y - 0.25) ** 2) / 0.12)
    picture = np.repeat(tile[..., None], 3, 2) * np.array([1.0, 1.0, 1.03])

    nx, ny = (x - cx) / radius, (y - cy) / radius
    inside = nx**2 + ny**2 < 1
    nz = np.sqrt(np.clip(1 - nx**2 - ny**2, 0, 1))
    lit = np.clip(nx * -0.50 + ny * -0.55 + nz * 0.67, 0, 1)
    shine = np.clip(nx * -0.33 + ny * -0.36 + nz * 0.87, 0, 1) ** 26
    body = 0.20 + 0.72 * lit**0.9 + 0.22 * shine
    # The edge that is crumbling: solid on the left, eaten away in ragged grains towards the right.
    cells = max(6, int(radius / grain * 0.9))
    noise = rng.uniform(0, 1, (int(cells * 2.4), int(cells * 2.4)))
    row = np.clip(((ny + 1.2) * cells).astype(int), 0, noise.shape[0] - 1)
    column = np.clip(((nx + 1.2) * cells).astype(int), 0, noise.shape[1] - 1)
    solid = inside & (nx < 0.12 + (noise[row, column] - 0.35) * 0.75)
    picture[solid] = body[solid][:, None] * np.array([1.0, 0.985, 0.96])

    layer = Image.fromarray((np.clip(picture, 0, 1) * 255).astype("uint8"))
    pen = ImageDraw.Draw(layer)
    for _ in range(grains):
        # Start anywhere on the crumbled part of the sphere and drift right, thinning out on the way.
        away = rng.uniform(0, 1) ** 1.9
        height = rng.uniform(-0.93, 0.93)
        start = rng.uniform(0.0, max(0.05, (1 - height**2) ** 0.5))
        gx = cx + radius * start + away * (0.94 - cx - radius * start)
        gy = cy + radius * height * (1 - away * 0.25) - away * 0.07
        dot = grain * (1 - away * 0.62) * rng.uniform(0.7, 1.15)
        level = int(255 * np.clip(0.95 - away * 0.55 - max(0, gy - cy) * 0.5, 0.25, 1))
        pen.ellipse([N * k for k in (gx - dot, gy - dot, gx + dot, gy + dot)], fill=(level, level, int(level * 0.97)))
    corner = Image.new("L", (N, N), 0)
    ImageDraw.Draw(corner).rounded_rectangle((0, 0, N - 1, N - 1), N * 0.235, fill=255)
    layer.putalpha(corner)
    return layer.resize((size, size), Image.LANCZOS)


for size in DETAIL:
    draw(size).save(f"static/icons/{size}.png")
