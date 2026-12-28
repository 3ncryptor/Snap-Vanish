"""Renders the popup's empty room: late sun through a window onto a plaster wall. Needs numpy and Pillow."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

W, H, S = 1280, 720, 2
w, h = W * S, H * S
rng = np.random.default_rng(4)


def soft_noise(scale: float) -> np.ndarray:
    small = rng.normal(0, 1, (max(2, int(h / scale)), max(2, int(w / scale)))).astype(np.float32)
    big = np.asarray(Image.fromarray(small).resize((w, h), Image.BICUBIC))
    return (big - big.mean()) / big.std()


def blur(mask: Image.Image, near: float, far: float) -> np.ndarray:
    """Shadows get softer the further they fall from what casts them, here from left to right."""
    a = np.asarray(mask.filter(ImageFilter.GaussianBlur(near * S)), np.float32) / 255
    b = np.asarray(mask.filter(ImageFilter.GaussianBlur(far * S)), np.float32) / 255
    t = np.linspace(0, 1, w, dtype=np.float32)[None, :]
    return a * (1 - t) + b * t


FLOOR = int(h * 0.845)
yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
u, v = xx / w, yy / h

# Sunlight through six panes, slanted by the angle of the sun.
sun = Image.new("L", (w, h), 0)
pen = ImageDraw.Draw(sun)
for column in range(3):
    for row in range(3):
        left, top = 0.40 + column * 0.135, 0.06 + row * 0.215
        corners = [(left, top), (left + 0.123, top), (left + 0.123, top + 0.198), (left, top + 0.198)]
        pen.polygon([((x + (y - 0.06) * -0.20) * w, (y + (x - 0.40) * 0.30) * h) for x, y in corners], fill=255)
# A plant outside the window breaks up the light.
leaves = Image.new("L", (w, h), 255)
pen = ImageDraw.Draw(leaves)
for stem in range(9):
    x, y = w * (0.80 + rng.uniform(-0.05, 0.10)), h * (0.90 + rng.uniform(-0.05, 0.05))
    heading = np.radians(-100 - stem * 9 + rng.uniform(-6, 6))
    for step in range(15):
        nx, ny = x + np.cos(heading) * h * 0.048, y + np.sin(heading) * h * 0.048
        pen.line((x, y, nx, ny), fill=0, width=int(3 * S))
        x, y, heading = nx, ny, heading - 0.035
        for side in (-1, 1):
            a, length = heading + side * 0.85, h * 0.075 * (1 - step / 19)
            tip = (x + np.cos(a) * length, y + np.sin(a) * length)
            mid = (x + np.cos(a) * length * 0.45, y + np.sin(a) * length * 0.45)
            wide = length * 0.13
            pen.polygon([(x, y), (mid[0] - np.sin(a) * wide, mid[1] + np.cos(a) * wide), tip, (mid[0] + np.sin(a) * wide, mid[1] - np.cos(a) * wide)], fill=0)
light = blur(sun, 3.2, 6.5) * (0.22 + 0.78 * blur(leaves, 5, 10))

plaster = soft_noise(260) * 0.012 + soft_noise(48) * 0.006 + soft_noise(7) * 0.005 + soft_noise(2.4) * 0.006
ambient = 0.30 + 0.10 * np.exp(-(((u - 0.62) / 0.42) ** 2 + ((v - 0.42) / 0.5) ** 2)) - 0.10 * np.clip(0.35 - u, 0, 1) - 0.05 * v
wall_color = np.array([0.80, 0.765, 0.72], np.float32)
sky, warm = np.array([0.86, 0.96, 1.10], np.float32), np.array([1.32, 1.06, 0.76], np.float32)
wall = wall_color * (ambient[..., None] * sky + light[..., None] * 0.86 * warm) * (1 + plaster[..., None])

# Oak boards: long grain, dark seams, and a dim reflection of the sunlit wall.
depth = np.clip((yy - FLOOR) / (h - FLOOR), 0, 1)
board_x = (u - 0.5) / (0.55 + depth * 0.75)
board = np.floor(board_x * 15)
shade = np.sin(board * 12.9898) * 43758.5453
shade = shade - np.floor(shade)
seam = np.exp(-((((board_x * 15) % 1) - 0.5) ** 2 - 0.25) ** 2 / 0.0002)
grain = np.asarray(Image.fromarray(rng.normal(0, 1, (h // 60, w // 3)).astype(np.float32)).resize((w, h), Image.BICUBIC))
mirror = np.asarray(Image.fromarray((np.clip(light[::-1], 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(26 * S)), np.float32) / 255
mirror = np.roll(mirror, FLOOR - (h - FLOOR), axis=0)
oak = np.array([0.42, 0.295, 0.195], np.float32)
floor = oak * ((0.40 + 0.18 * depth + shade * 0.07 + grain * 0.02) * (1 - seam * 0.35))[..., None] * sky + (mirror * (0.34 - 0.16 * depth))[..., None] * warm * 0.55

room = np.where((yy >= FLOOR)[..., None], floor, wall)
# Skirting board, with light on its top edge and contact shadow below.
skirt = int(h * 0.052)
band = (yy >= FLOOR - skirt) & (yy < FLOOR)
room[band] = (wall * 1.07)[band]
room[FLOOR - skirt : FLOOR - skirt + 2 * S] *= 1.16
room[FLOOR - skirt - 3 * S : FLOOR - skirt] *= 0.86
room *= 1 - 0.55 * np.exp(-np.abs(yy - FLOOR) / (5 * S))[..., None]

room *= (1 - 0.30 * ((u - 0.55) ** 2 * 1.5 + (v - 0.45) ** 2 * 1.4))[..., None]  # lens falloff
glow = np.asarray(Image.fromarray((np.clip(room, 0, 1) * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(30 * S)), np.float32) / 255
room = room * 0.94 + glow * 0.10
room = room * (1 + room * 0.10) / (1 + room * 0.32)  # soft highlights, like film
image = Image.fromarray((np.clip(room, 0, 1) ** (1 / 1.30) * 255).astype("uint8")).resize((W, H), Image.LANCZOS)
pixels = np.asarray(image, np.float32) + rng.normal(0, 1.7, (H, W, 1))
Image.fromarray(np.clip(pixels, 0, 255).astype("uint8")).save("static/room.jpg", quality=88)
