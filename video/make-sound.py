"""Makes the film's soundtrack from nothing but maths, so there is nothing to license. Needs NumPy.

Times are in seconds and match src/timing.ts: 120 beats a minute, half a second a beat.
"""
import wave
from pathlib import Path

import numpy as np

RATE = 44100
LENGTH = 49.5
BEAT = 0.5
SNAP, PORTAL, FLY, FIRE, HEDGE, SHRINK, NO, ALSO_NO, LOGO, LAST_SNAP, ENCORE = 12, 16, 20, 23.5, 27.5, 31.5, 37, 40, 41.5, 43.5, 46.5
TALK = [28, 66, 96, 120, 138, 153, 166, 177, 187, 195, 202, 209]  # frames, from src/timing.ts
rng = np.random.default_rng(7)
mix = np.zeros((int(RATE * LENGTH), 2))
wet = np.zeros_like(mix)  # what goes to the reverb


def clock(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def put(sound, at, gain=1.0, pan=0.0, room=0.0):
    start = int(at * RATE)
    sound = sound[: max(0, len(mix) - start)]
    sides = np.stack([sound * np.sqrt((1 - pan) / 2), sound * np.sqrt((1 + pan) / 2)], 1) * gain * 1.414
    mix[start : start + len(sound)] += sides
    wet[start : start + len(sound)] += sides * room


def band(sound, low, high):
    """Keeps what lies between two pitches, with soft edges."""
    size = len(sound)
    f = np.fft.rfftfreq(size, 1 / RATE)
    keep = 1 / (1 + (f / high) ** 4) * (1 - 1 / (1 + (f / max(low, 1)) ** 4))
    return np.fft.irfft(np.fft.rfft(sound) * keep, size)


def hiss(seconds, low, high):
    sound = band(rng.standard_normal(int(RATE * seconds)), low, high)
    return sound / np.abs(sound).max()


def edges(sound, rise=0.01, fall=0.05):
    t = np.arange(len(sound)) / RATE
    return sound * np.clip(t / rise, 0, 1) * np.clip((t[-1] - t) / fall, 0, 1)


def note(semitones):
    return 440 * 2 ** (semitones / 12)  # 0 is A4


def saw(freq, seconds, bright=12):
    t = clock(seconds)
    return sum(np.sin(2 * np.pi * freq * k * t) / k for k in range(1, bright) if freq * k < 16000) * 0.6


def kick(hard=1.0):
    t = clock(0.42)
    return np.tanh(np.sin(2 * np.pi * (46 * t + 5.2 * (1 - np.exp(-t * 32)))) * np.exp(-t * 8) * 2.2 * hard)


def boom(seconds=2.4, pitch=38):
    t = clock(seconds)
    return np.tanh(np.sin(2 * np.pi * (pitch * t + 4 * (1 - np.exp(-t * 14)))) * np.exp(-t * 2.1) * 2.4)


def clap():
    t = clock(0.3)
    return hiss(0.3, 900, 7000) * (np.exp(-t * 22) + 0.6 * np.exp(-np.abs(t - 0.012) * 300))


def hat(length=0.05):
    return hiss(0.12, 7000, 15000) * np.exp(-clock(0.12) / length * 2)


def snap():
    """Skin on skin: a very short click, then the small body of the palm behind it."""
    t = clock(0.22)
    click = hiss(0.22, 1500, 9000) * np.exp(-t * 190)
    return click * 1.1 + np.sin(2 * np.pi * 1750 * t) * np.exp(-t * 95) * 0.5 + np.sin(2 * np.pi * 820 * t) * np.exp(-t * 60) * 0.35


def sweep(seconds, up=True, low=250, high=6000):
    """Air rushing past, in overlapping slices that climb or fall."""
    out = np.zeros(int(RATE * seconds))
    slices = 14
    width = seconds / slices * 2
    for i in range(slices):
        place = i / (slices - 1)
        center = low * (high / low) ** (place if up else 1 - place)
        piece = hiss(width, center * 0.6, center * 1.7) * np.hanning(int(RATE * width))
        start = int(i * (seconds - width) / (slices - 1) * RATE)
        out[start : start + len(piece)] += piece[: len(out) - start] * (place**1.5 if up else (1 - place))
    return out


def pluck(freq, seconds=0.32):
    t = clock(seconds)
    return (np.sin(2 * np.pi * freq * t) + 0.45 * np.sin(4 * np.pi * freq * t) * np.exp(-t * 14)) * np.exp(-t * 13)


def pad(notes, seconds, bright=5):
    chord = sum(saw(note(n) * (1 + d), seconds, bright) for n in notes for d in (-0.004, 0.0035))
    return edges(chord / len(notes) / 2, 0.25, 0.5)


def hum(at, seconds, gain):
    t = clock(seconds)
    room = hiss(seconds, 60, 900) * 0.5 + np.sin(2 * np.pi * 60 * t) * 0.4 + np.sin(2 * np.pi * 120 * t) * 0.18
    put(edges(room, 0.4, 0.12), at, gain)


def tick(at, gain, high):
    t = clock(0.05)
    put(np.sin(2 * np.pi * (2300 if high else 1750) * t) * np.exp(-t * 130), at, gain, 0.2 if high else -0.2, 0.25)


def trap():
    """The call: room, clock, and a tone that climbs with every line."""
    hum(0, 7.5, 0.05)
    at, step, high = 0.0, 0.5, True
    while at < 7.45:  # the clock runs faster and faster
        tick(at, 0.16 + at * 0.018, high)
        step = 0.5 if at < 3 else max(0.09, step * 0.93)
        at, high = at + step, not high
    for i, frame in enumerate(TALK):
        put(pluck(note(-24 + i * 1.0) * 2, 0.5), frame / 30, 0.17 + i * 0.012, (-1) ** i * 0.45, 0.6)
        put(hiss(0.07, 500, 3000) * np.exp(-clock(0.07) * 60), frame / 30, 0.1)
    t = clock(6.2)
    climb = np.sin(2 * np.pi * np.cumsum(55 * 2 ** (t / 6.2 * 1.6)) / RATE) + 0.5 * np.sin(2 * np.pi * np.cumsum(82.6 * 2 ** (t / 6.2 * 1.6)) / RATE)
    put(edges(climb * (t / 6.2) ** 2.4, 0.1, 0.02), 1.3, 0.22, 0, 0.3)
    put(sweep(2.2), 5.3, 0.3)


def truth():
    put(boom(2.6, 34), 7.5, 0.42, 0, 0.5)
    put(boom(1.8, 31), 10, 0.5, 0, 0.6)


BARS = [(-24, (0, 3, 7)), (-28, (-4, 0, 3)), (-21, (-9, -5, 3)), (-26, (-2, 2, 5))]  # Am F C G


def beat(start, end, drive=1.0, with_drums=True):
    count = round((end - start) / BEAT)
    for i in range(count):
        at = start + i * BEAT
        root, chord = BARS[(int(round((at - SNAP) / BEAT)) // 4) % 4]
        if with_drums:
            put(kick(), at, 0.52 * drive)
            if i % 2:
                put(clap(), at, 0.3 * drive, 0, 0.25)
            for k in range(4):
                put(hat(0.09 if k == 2 else 0.035), at + k * BEAT / 4, (0.13 if k == 2 else 0.07) * drive, 0.3 - 0.2 * k)
        for k in range(4):
            duck = 0.35 if k == 0 and with_drums else 1
            tone = saw(note(root - 12), BEAT / 4 * 0.92, 9)
            put(edges(np.tanh(tone * 1.4), 0.004, 0.03), at + k * BEAT / 4, 0.17 * drive * duck)
            up = chord[(i * 4 + k) % 3] + (12 if (i + k) % 4 == 3 else 0)
            put(pluck(note(up), 0.3), at + k * BEAT / 4, 0.085 * drive, 0.5 if k % 2 else -0.5, 0.5)
        if i % 4 == 0 or i == 0:
            bar = min(4 - int(round((at - SNAP) / BEAT)) % 4, count - i) * BEAT
            put(pad([n - 12 for n in chord], bar + 0.3), at, 0.1 * drive, 0, 0.5)


def exits():
    put(snap(), SNAP, 0.95, 0, 0.8)
    put(boom(3), SNAP + 0.03, 0.62, 0, 0.35)
    put(sweep(2.2, False, 400, 9000), SNAP + 0.05, 0.42, 0.2, 0.5)
    beat(SNAP + 1, PORTAL, 0.85)
    put(sweep(1.0), PORTAL - 1, 0.4)
    beat(PORTAL, FLY)
    crackle = rng.standard_normal(int(RATE * 4)) * (rng.random(int(RATE * 4)) > 0.9965)
    put(edges(band(crackle, 1500, 9000) * 3, 0.1, 0.6), PORTAL, 0.5, -0.1, 0.2)
    put(sweep(1.5, True, 200, 9000), FLY - 1.45, 0.55, 0, 0.3)
    put(boom(2.4, 41), FLY, 0.5, 0, 0.4)
    beat(FLY, FIRE, 0.75, with_drums=False)
    wind = hiss(3.6, 200, 1500) * (0.6 + 0.4 * np.sin(clock(3.6) * 1.5))
    put(edges(wind, 0.2, 0.3), FLY, 0.16)
    for i, n in enumerate((0, 3, 7, 12, 10, 7, 12)):
        put(edges(saw(note(n), 0.62, 6) * np.exp(-clock(0.62) * 2.5), 0.01, 0.1), FLY + i * BEAT, 0.13, 0.15, 0.8)
    put(sweep(1.0), FIRE - 1, 0.42)
    put(boom(2, 40), FIRE, 0.45, 0, 0.3)
    fire = hiss(3, 120, 2400) * np.exp(-clock(3) * 0.9) * (0.7 + 0.3 * np.interp(clock(3), np.arange(0, 3.1, 0.05), rng.random(62)))
    put(edges(fire, 0.05, 0.4), FIRE, 0.4, 0, 0.2)
    beat(FIRE, HEDGE)


def tiptoe():
    """Nothing but the room and somebody leaving it."""
    hum(HEDGE, 4, 0.035)
    for i, n in enumerate((-12, None, -9, None, -5, None, -6, -7, None, -12, None, None, -17)):
        if n is not None:
            put(pluck(note(n), 0.28), HEDGE + 0.5 + i * 0.25, 0.26, 0.4 - i * 0.05, 0.5)
    rustle = hiss(1.9, 1800, 7000) * np.interp(clock(1.9), np.arange(0, 2, 0.08), rng.random(25) ** 2)
    put(edges(rustle, 0.4, 0.5), HEDGE + 1.2, 0.09)


def shrinking():
    put(boom(1.6, 44), SHRINK, 0.55, 0, 0.3)
    beat(SHRINK, SHRINK + 1.5)
    t = clock(2.2)
    put(edges(np.sin(2 * np.pi * np.cumsum(240 * 2 ** (t * 1.7)) / RATE) * (1 - t / 2.2) ** 1.3, 0.02, 0.05), SHRINK + 1.1, 0.2, 0.2, 0.5)
    put(pluck(note(27), 0.25), SHRINK + 3.35, 0.16, 0.2, 0.7)


def ending():
    for at in (NO, ALSO_NO):
        put(kick(1.6), at, 0.75)
        put(clap(), at, 0.2, 0, 0.1)
    for at in (35.5, 38):
        put(pluck(note(-24), 0.6), at, 0.24, 0, 0.3)
    gather = sweep(2.0, True, 200, 9000)
    put(gather, LOGO, 0.45, 0, 0.3)
    swell = pad((-24, -12, -5, 0), 2.0, 7) * (clock(2.0) / 2) ** 2
    put(swell, LOGO, 0.4, 0, 0.4)
    put(snap(), LAST_SNAP, 0.95, 0, 0.9)
    put(boom(3, 38), LAST_SNAP + 0.02, 0.55, 0, 0.4)
    put(pad((-24, -12, -8, -5, 0, 4), 3.0, 7), LAST_SNAP, 0.34, 0, 0.7)  # A major, after all that minor
    hum(ENCORE, 2.7, 0.05)
    for i in range(6):
        tick(ENCORE + i * 0.5, 0.17, i % 2 == 0)
    put(pluck(note(-3), 0.4), ENCORE + 0.8, 0.13, 0.3, 0.4)


def reverb():
    size = int(RATE * 1.9)
    out = np.zeros_like(mix)
    for side in (0, 1):
        tail = band(rng.standard_normal(size), 180, 5200) * np.exp(-np.arange(size) / RATE * 3.4)
        tail /= np.sqrt((tail**2).sum())
        full = len(mix) + size
        out[:, side] = np.fft.irfft(np.fft.rfft(wet[:, side], full) * np.fft.rfft(tail, full), full)[: len(mix)]
    return out


for part in (trap, truth, exits, tiptoe, shrinking, ending):
    part()
mix += reverb() * 0.5
gate = np.ones(len(mix))  # the silences are real: the reverb stops with the picture
for at in (SNAP, HEDGE, 35.5, ENCORE):
    i = int(at * RATE)
    gate[i - 900 : i] = np.linspace(1, 0, 900)
mix *= gate[:, None]
mix[int((LENGTH - 0.27) * RATE) :] = 0
mix = np.tanh(mix * 1.15)
mix *= 0.89 / np.abs(mix).max()
Path("public").mkdir(exist_ok=True)
with wave.open("public/soundtrack.wav", "wb") as file:
    file.setnchannels(2)
    file.setsampwidth(2)
    file.setframerate(RATE)
    file.writeframes((mix * 32767).astype("<i2").tobytes())
for start in range(0, 49, 4):
    part = mix[start * RATE : (start + 4) * RATE]
    print(f"{start:2d}s  peak {np.abs(part).max():.2f}  loudness {20 * np.log10(np.sqrt((part**2).mean()) + 1e-9):.0f} dB")
