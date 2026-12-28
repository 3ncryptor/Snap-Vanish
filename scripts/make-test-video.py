"""Builds fake webcam feeds for the browser tests: a person at a table, with and without a real finger snap per loop.

Usage: python3 scripts/make-test-video.py <output folder>. Needs Pillow and numpy.
"""
import io
import sys
import wave
from pathlib import Path

import numpy as np
from PIL import Image

FPS, LOOP_SECONDS, CLIP_START_SECONDS = 30, 10, 5
ASSETS = Path("tests/e2e/assets")
out = Path(sys.argv[1])
out.mkdir(parents=True, exist_ok=True)

data = (ASSETS / "snapping.mjpeg").read_bytes()
clip = [Image.open(io.BytesIO(b"\xff\xd8\xff" + part)).convert("RGB") for part in data.split(b"\xff\xd8\xff")[1:]]
person = Image.open(ASSETS / "person.jpg").convert("RGB").crop((0, 100, 1280, 820))

rng = np.random.default_rng(1)
with open(out / "webcam.mjpeg", "wb") as video:
    for i in range(FPS * LOOP_SECONDS):
        frame = person.copy()
        frame.paste(clip[min(len(clip) - 1, max(0, i - CLIP_START_SECONDS * FPS))], (60, 40))
        noisy = np.asarray(frame, np.int16) + rng.integers(-3, 4, (720, 1280, 1))
        Image.fromarray(np.clip(noisy, 0, 255).astype(np.uint8)).save(video, "JPEG", quality=88)

with open(out / "calm.mjpeg", "wb") as video:
    for _ in range(FPS):
        noisy = np.asarray(person, np.int16) + rng.integers(-3, 4, (720, 1280, 1))
        Image.fromarray(np.clip(noisy, 0, 255).astype(np.uint8)).save(video, "JPEG", quality=88)

with wave.open(str(ASSETS / "snapping.wav")) as source:
    rate = source.getframerate()
    snap = np.frombuffer(source.readframes(source.getnframes()), np.int16)
t = np.arange(rate * LOOP_SECONDS) / rate
hum = np.sin(2 * np.pi * 220 * t) * 1500  # a steady tone, so the test can tell sound from silence
sound = hum.astype(np.int16)
start = CLIP_START_SECONDS * rate
sound[start : start + len(snap)] += snap
with wave.open(str(out / "mic.wav"), "wb") as target:
    target.setnchannels(1)
    target.setsampwidth(2)
    target.setframerate(rate)
    target.writeframes(sound.tobytes())
