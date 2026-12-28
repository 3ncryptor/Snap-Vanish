"""Makes the trailer's soundtrack from nothing but maths. Needs NumPy.

The tune is "In the Hall of the Mountain King" (Edvard Grieg, 1875), which is in the public domain.
It is arranged and played here from scratch, so there is no recording to license either.

Times are in seconds. They come from src/trailer/when.ts: 30 frames a second, 120 beats a minute.
"""
import wave
from functools import lru_cache
from pathlib import Path

import numpy as np

RATE = 44100
LENGTH = 59.5
BEAT = 0.5
CARD_ONE, CLOSER, CARD_TWO, WAKE, SNAP, SHOCK, MYSTIC, DRAGON, WALLPAPER, TINY = 4, 6, 8, 10, 13, 15, 17, 20, 23, 26
WIZARD, HERO, FLY, BACK, LEGEND, LESSON, REVIEWS, LOGO, STINGER = 28, 31, 35, 38, 40, 42, 47, 51.5, 56.5
SNAPS = [0.5, 1.5, 2, 2.5]  # after the start of the lesson; the cat follows at 3.5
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


def hold_music(at, beats):
    """The tune every call centre plays, down a bad line."""
    start, seconds = int(at * RATE), beats * BEAT
    line = np.zeros(int(RATE * (seconds + 1)))
    tune = [2, 4, 6, 7, 9, 6, 9, None, 7, 4, 7, None, 6, 2, 6, None]  # the big tune, half asleep
    for i in range(beats * 2):
        for notes, gain in (((tune[i % 16],) if tune[i % 16] is not None else (), 0.5), ((-10 if i % 4 == 0 else -15,), 0.4 if i % 2 == 0 else 0)):
            for n in notes:
                tone = pluck(note(n), 0.5) * gain
                p = int(i * BEAT / 2 * RATE)
                line[p : p + len(tone)] += tone
        p = int(i * BEAT / 2 * RATE)
        shaker = hat(0.03) * 0.12
        line[p : p + len(shaker)] += shaker
    line = band(line, 380, 2300)[: int(seconds * RATE)]
    wobble = np.arange(len(line)) + 26 * np.sin(np.arange(len(line)) / RATE * 5)
    line = np.interp(wobble, np.arange(len(line)), line)
    put(edges(line / np.abs(line).max(), 0.05, 0.03), at, 0.27)


def braam(at, pitch, gain=0.5):
    """The noise every trailer makes."""
    t = clock(1.9)
    low = sum(saw(note(n) * d, 1.9, 14) for n in (pitch, pitch + 7, pitch + 12) for d in (0.994, 1.006)) / 5
    put(edges(np.tanh(low * 2) * np.exp(-t * 1.5), 0.02, 0.2), at, gain, 0, 0.6)
    put(boom(2, 36), at, gain, 0, 0.4)


def hey():
    """A small crowd."""
    t = clock(0.3)
    crowd = np.zeros(len(t))
    for _ in range(9):
        pitch = rng.uniform(170, 330) * (1 + 0.12 * np.exp(-t * 9))
        crowd += np.sign(np.sin(2 * np.pi * np.cumsum(pitch) / RATE + rng.uniform(0, 6)))
    crowd = band(crowd, 420, 800) + band(crowd, 1700, 2500) * 0.8
    return edges(crowd / np.abs(crowd).max() * np.exp(-t * 7), 0.012, 0.08)


# Notes are counted from A4. The home key is B minor.
def snare(hard=1.0):
    t = clock(0.24)
    return (np.sin(2 * np.pi * (186 * t + 1.6 * (1 - np.exp(-t * 60)))) * np.exp(-t * 24) * 0.7 + hiss(0.24, 1200, 9500) * np.exp(-t * 19)) * hard


def bass(n, seconds):
    t = clock(seconds)
    tone = np.sin(2 * np.pi * note(n) * t) + saw(note(n), seconds, 14) * np.exp(-t * 13) * 0.8 + saw(note(n), seconds, 5) * 0.25
    return edges(np.tanh(tone * 1.5) * np.exp(-t * 2.4), 0.004, 0.03)


def horns(notes, seconds):
    """Three players: a soft start, a bright middle, and a little fall."""
    t = clock(seconds)
    drift = 1 - 0.012 * np.exp(-t * 28)
    out = np.zeros(len(t))
    for n in notes:
        for d in (0.997, 1, 1.0035):
            phase = 2 * np.pi * np.cumsum(note(n) * d * drift) / RATE
            out += sum(np.sin(phase * k) / k * np.clip(t * 60 / k, 0, 1) for k in range(1, 12) if note(n) * k < 9000)
    return edges(np.tanh(out / len(notes) ** 0.6 * 0.42) * (0.7 + 0.3 * np.exp(-t * 7)), 0.014, 0.07)


def glock(n, seconds=0.9):
    t = clock(seconds)
    return (np.sin(2 * np.pi * note(n) * t) + 0.35 * np.sin(2 * np.pi * note(n) * 2.76 * t) * np.exp(-t * 9)) * np.exp(-t * 5)


def choir(notes, seconds):
    t = clock(seconds)
    out = np.zeros(len(t))
    for n in notes:
        for d in (0.993, 1, 1.006):
            f = note(n) * d * (1 + 0.004 * np.sin(2 * np.pi * (4.7 + d) * t + n))
            out += sum(np.sin(2 * np.pi * np.cumsum(f) / RATE * k) / k for k in range(1, 9))
    out = band(out, 380, 1050) + band(out, 60, 400) * 0.3
    return edges(out / np.abs(out).max(), 0.12, 0.25)


@lru_cache(maxsize=None)
def pizz(n, seconds=0.7):
    """A row of plucked strings: high overtones die first, and nobody plucks at quite the same moment."""
    t = clock(seconds)
    out = np.zeros(len(t))
    for late, d in ((0, 1), (0.006, 1.003), (0.011, 0.9965)):
        s = np.clip(t - late, 0, None)
        f = note(n) * d
        for k in range(1, 15):
            if f * k < 9000:
                out += np.sin(2 * np.pi * f * k * s) * np.sin(np.pi * k * 0.23) / k * np.exp(-s * (4.5 + 2.6 * k)) * (t >= late)
    return edges(out + hiss(seconds, 200, 1800) * np.exp(-t * 130) * 0.35, 0.002, 0.08)


@lru_cache(maxsize=None)
def bassoon(n, seconds):
    t = clock(seconds)
    f = note(n) * (1 + 0.004 * np.sin(2 * np.pi * 5.2 * t) * np.clip(t * 4, 0, 1))
    turn = 2 * np.pi * np.cumsum(f) / RATE
    out = np.zeros(len(t))
    for k in range(1, 22):
        pitch = note(n) * k
        out += np.sin(turn * k) * (np.exp(-(((pitch - 480) / 210) ** 2)) + 0.4 * np.exp(-(((pitch - 1150) / 260) ** 2)) + 0.12 / k)
    return edges(out * (0.75 + 0.25 * np.exp(-t * 9)), 0.018, 0.05)


@lru_cache(maxsize=None)
def strings(n, seconds, bite=1.0):
    """Eight players with their own idea of the pitch."""
    t = clock(seconds)
    out = np.zeros(len(t))
    for i in range(8):
        f = note(n) * (1 + (i - 3.5) * 0.0014) * (1 + 0.0035 * np.sin(2 * np.pi * (5 + i * 0.21) * t + i * 2))
        out += ((np.cumsum(f) / RATE + i * 0.37) % 1) * 2 - 1
    out = band(out, 170, 4200) + band(out, 900, 1700) * 0.5
    scratch = hiss(seconds, 1500, 7000) * np.exp(-t * 45) * 2 * bite
    return edges((out / 3.2 + scratch) * (0.6 + 0.4 * bite * np.exp(-t * 11)), 0.012, 0.06)


@lru_cache(maxsize=None)
def timpani(n, hard=1.0):
    t = clock(1.3)
    out = sum(np.sin(2 * np.pi * note(n) * (ratio * t + 0.012 * (1 - np.exp(-t * 30)))) * gain * np.exp(-t * decay) for ratio, gain, decay in ((1, 1, 3.4), (1.5, 0.6, 4.5), (1.99, 0.4, 6), (2.44, 0.25, 8)))
    return edges(np.tanh((out + hiss(1.3, 100, 1200) * np.exp(-t * 60)) * 1.3 * hard), 0.001, 0.2)


def crash(seconds=2.2):
    t = clock(seconds)
    return hiss(seconds, 3200, 15000) * np.exp(-t * 2.3) + hiss(seconds, 5000, 9000) * np.exp(-t * 9) * 0.6


def celesta(n, seconds=0.8):
    return glock(n, seconds) + pluck(note(n) / 2, seconds) * 0.35


# The tune, in eighths: (note, how long). None is a rest. Four bars, then four more a fifth higher.
B, CS, D, E, F, FS, HIGH_A, HIGH_B = -10, -8, -7, -5, -4, -3, 0, 2
CREEP = [(B, 1), (CS, 1), (D, 1), (E, 1), (FS, 1), (D, 1), (FS, 2)]
THEME = CREEP + [(F, 1), (CS, 1), (F, 2), (E, 1), (-9, 1), (E, 2)] + CREEP[:-1] + [(FS, 1), (HIGH_B, 1), (HIGH_A, 1), (FS, 1), (D, 1), (FS, 1), (HIGH_A, 4)]
RISE = [(FS, 1), (-1, 1), (1, 1), (2, 1), (4, 1), (1, 1), (4, 2)]
ANSWER = RISE + [(5, 1), (1, 1), (5, 2), (4, 1), (1, 1), (4, 2)] + RISE + [(5, 1), (1, 1), (5, 1), (1, 1), (4, 4)]
EIGHTH = BEAT / 2
# What the band plays under each half bar: a bass note and a chord.
UNDER = [(-22, (B, D, FS)), (-22, (B, D, FS)), (-23, (CS, F, -1)), (-21, (-9, E, -2)), (-22, (B, D, FS)), (-22, (B, D, FS)), (-19, (D, FS, HIGH_A)), (-19, (D, FS, HIGH_A))]
UNDER_ANSWER = [(-15, (FS, 1, 4)), (-15, (FS, 1, 4)), (-19, (D, 5, 1)), (-15, (FS, 1, 4))] * 2


def play(tune, start, voice, up=0, gain=0.2, pan=0.0, room=0.2, step=EIGHTH, first=0, last=32, short=None):
    """Plays the part of a tune that falls between two eighths."""
    place = 0
    for n, length in tune:
        if n is not None and first <= place < last:
            strong = 1.12 if place % 4 == 0 else 0.92
            stay = min(length, last - place) * step
            put(voice(n + up, short or round(stay * 0.96, 4)), start + (place - first) * step, gain * strong, pan, room)
        place += length


def groove(start, beats, hard=1.0):
    """Boots on a stone floor, with a bounce in them."""
    for i in range(beats):
        at = start + i * BEAT
        put(kick(), at, 0.52 * hard)
        if i % 4 == 2:
            put(kick(0.8), at + BEAT * 0.75, 0.3 * hard)
        if i % 2:
            put(snare(), at, 0.3 * hard, 0, 0.25)
            put(clap(), at + 0.01, 0.26 * hard, 0.15, 0.35)
        for k in range(4):
            late = 0.016 if k % 2 else 0
            put(hat(0.09 if k == 2 else 0.03), at + k * BEAT / 4 + late, (0.12 if k == 2 else 0.05) * hard, 0.35)


def creep_bass(under, start, halves, gain=0.3, first=0, has_offbeat=True):
    """Down on the beat, up between beats: the oldest walk in the book."""
    for i in range(halves):
        root, chord = under[(first + i) % 8]
        for beat in (0, 1):
            at = start + (i * 2 + beat) * BEAT
            put(bass(root - 12 + (7 if beat else 0), 0.24), at, gain)
            if has_offbeat:
                for n in chord:
                    put(pizz(n + 12, 0.3), at + EIGHTH, gain * 0.28, 0.4, 0.25)


def fill(at):
    for k, hard in enumerate((0.45, 0.6, 0.75, 1)):
        put(snare(hard), at - BEAT + k * BEAT / 4, 0.3, 0.1 * k, 0.2)


def roll(at, seconds, n=-34, gain=0.4):
    steps = int(seconds * 16)
    for i in range(steps):
        put(timpani(n, 0.7), at + i / 16, gain * (0.15 + 0.85 * (i / steps) ** 1.6) * 0.5, -0.2, 0.3)


def stab(at, chord, seconds=0.3, gain=0.32):
    """The whole orchestra, at once."""
    put(horns(tuple(n + o for n in chord for o in (-12, 0)), seconds), at, gain, 0.15, 0.45)
    for n in chord:
        put(strings(n + 12, seconds), at, gain * 0.35, -0.3, 0.45)
    put(timpani(chord[0] - 24), at, gain * 1.5, -0.1, 0.35)
    put(kick(1.2), at, gain * 1.4)


def opening():
    hold_music(0, 8)
    braam(CARD_ONE, -34)
    hold_music(CLOSER, 4)
    braam(CARD_TWO, -35, 0.55)
    snore = hiss(0.8, 90, 420) * np.sin(np.pi * clock(0.8) / 0.8)
    put(snore, WAKE + 0.05, 0.16)
    put(celesta(26), WAKE + 0.87, 0.2, 0, 0.8)  # eyes open
    # tiptoe, and then the last note is missing: the snap is that note
    play(CREEP, WAKE + 1, pizz, -12, 0.5, 0, 0.5, last=6, short=0.5)
    play(CREEP, WAKE + 1, bassoon, -12, 0.13, 0.2, 0.3, last=6, short=0.12)


def first_snap():
    put(snap(), SNAP, 1.0, 0.1, 0.8)
    put(boom(2.4), SNAP + 0.02, 0.45, 0, 0.3)
    put(crash(), SNAP + 0.01, 0.2, -0.3, 0.3)
    put(sweep(1.9, False, 500, 9000), SNAP + 0.03, 0.3, 0.3, 0.5)  # dust
    # the beat drops, and the creeping starts for real
    groove(SNAP, 4, 0.72)
    creep_bass([(-22, (B, D, FS))] * 8, SNAP, 2, 0.24)
    play(CREEP, SNAP + 1, bassoon, 0, 0.12, 0.2, 0.3, first=4)
    groove(SHOCK, 4, 0.6)
    creep_bass(UNDER, SHOCK, 2, 0.2)
    play(THEME, SHOCK, pizz, 0, 0.42, -0.1, 0.35, last=8, short=0.5)
    play(THEME, SHOCK, bassoon, -12, 0.2, 0.25, 0.25, last=8)
    for i, at in enumerate((12, 22, 34)):
        put(glock(26 + i * 2, 0.25), SHOCK + at / 30, 0.1, 0.4, 0.2)  # chat


def tricks():
    """Every sound that belongs to something in the picture."""
    for at in (MYSTIC, DRAGON, WIZARD, HERO):
        put(snap(), at + BEAT, 0.7, 0.2, 0.5)
        put(sweep(0.6, False, 800, 9000), at + BEAT, 0.17, 0, 0.4)
    zipper = sum(np.eye(1, int(RATE * 0.44), int(k * 0.0098 * RATE))[0] for k in range(44))
    put(band(zipper, 1200, 7000) * 9, MYSTIC + 1.07, 0.35, 0.5, 0.2)
    put(band(zipper, 1500, 8000)[::-1] * 9, MYSTIC + 2.36, 0.35, 0.5, 0.2)
    # the dragon: hic, a very deep breath, and out
    for at, pan in ((DRAGON + 28 / 30, 0), (DRAGON + 78 / 30, 0.8)):
        t = clock(0.13)
        put(edges(np.sin(2 * np.pi * np.cumsum(340 + 5200 * t) / RATE), 0.004, 0.02), at, 0.32, pan, 0.3)
        put(edges(hiss(0.4, 200, 3500) * np.exp(-clock(0.4) * 9), 0.02, 0.05), at + 0.05, 0.3, pan, 0.2)
    put(sweep(0.38, True, 400, 4500), DRAGON + 35 / 30, 0.3, 0, 0.1)
    t = clock(1.5)
    flicker = 0.75 + 0.25 * np.interp(t * 23, np.arange(40), rng.uniform(-1, 1, 40))
    put(edges((hiss(1.5, 60, 700) + hiss(1.5, 500, 5000) * 0.6) * flicker * np.exp(-np.clip(t - 0.35, 0, None) * 4), 0.03, 0.3), DRAGON + 46 / 30, 0.75, 0, 0.35)
    put(boom(1.4, 42), DRAGON + 46 / 30, 0.45, 0, 0.2)
    put(celesta(25, 0.3), WALLPAPER + 2.07, 0.12)  # a blink
    for i, at in enumerate((14, 24, 34)):
        t = clock(0.22)
        put(edges(np.sin(2 * np.pi * np.cumsum(500 * 1.5**i * (1 + t * 3.5)) / RATE), 0.01, 0.05), TINY + at / 30, 0.1, 0.1 * i, 0.3)
    for i, at in enumerate((36, 46, 56)):
        t = clock(0.4)
        put(np.sin(2 * np.pi * (330 + i * 70) * t * (1 - 0.35 * t)) * np.exp(-t * 11), HERO + at / 30, 0.3, 0.5, 0.4)  # bounced
    put(sweep(0.4, True, 500, 8000), HERO + 2.65, 0.3, 0.3, 0.2)
    put(hiss(0.2, 1500, 12000) * np.exp(-clock(0.2) * 45), HERO + 91 / 30, 0.75, -0.5, 0.6)
    put(edges(hiss(3, 150, 2600), 0.1, 0.1), FLY, 0.06)


def legends():
    # first time round, bars two to four: plucked, low, up to no good
    groove(MYSTIC, 9, 0.6)
    creep_bass(UNDER, MYSTIC, 6, 0.2, first=2)
    play(THEME, MYSTIC, pizz, 0, 0.42, -0.1, 0.35, first=8, short=0.5)
    play(THEME, MYSTIC, bassoon, -12, 0.2, 0.25, 0.25, first=8)
    for i in range(12):  # a harp for the way through the zip
        put(pizz((B, D, FS, HIGH_B)[i % 4] + 12 * (i // 4), 0.7), MYSTIC + 1.5 + i * BEAT / 6, 0.13, np.sin(i) * 0.6, 0.8)
    play(THEME, DRAGON, strings, 0, 0.1, -0.4, 0.3, first=20)
    # the answer: hush. Only fingertips, and one clock
    play(ANSWER, WALLPAPER, pizz, -12, 0.46, 0, 0.45, last=12, short=0.4)
    for i in range(12):
        put(hat(0.02), WALLPAPER + i * EIGHTH, 0.06 if i % 2 else 0.1, 0.4 if i % 2 else -0.4, 0.2)
    # the same tune, two sizes smaller
    play(ANSWER, TINY, celesta, 12, 0.15, 0.2, 0.55, first=12, last=20, short=0.7)
    for i in range(4):
        put(pizz(9 + (i % 2) * 7, 0.2), TINY + i * BEAT, 0.12, -0.3, 0.4)
    # and everybody comes in
    groove(WIZARD, 6, 0.85)
    creep_bass(UNDER_ANSWER, WIZARD, 3, 0.24, first=5)
    play(ANSWER, WIZARD, strings, 0, 0.17, -0.3, 0.35, first=20)
    play(ANSWER, WIZARD, pizz, 12, 0.24, 0.3, 0.4, first=20, short=0.4)
    for i in range(24):  # wings
        put(celesta((FS, 1, 4)[i % 3] + 12 + 12 * ((i // 3) % 2), 0.4), WIZARD + 0.5 + i * BEAT / 5, 0.05, np.sin(i * 4) * 0.7, 0.6)
    roll(WIZARD + 1.5, 1.5)
    fill(HERO)
    # second time round: brass, drums, choir, no more sneaking
    put(crash(), HERO, 0.25, -0.3, 0.4)
    groove(HERO, 14, 1.05)
    creep_bass(UNDER, HERO, 7, 0.3)
    play(THEME, HERO, lambda n, s: horns((n, n - 12), s), 0, 0.27, 0.15, 0.35, last=28)
    play(THEME, HERO, strings, 12, 0.15, -0.35, 0.35, last=28)
    for i in range(7):
        root, chord = UNDER[i]
        put(timpani(root - 12 if root > -21 else root), HERO + i, 0.4, -0.2, 0.3)
        if i >= 4:  # off the ground
            put(choir([n + 12 for n in chord], 1.1), HERO + i, 0.17, 0, 0.6)
    put(crash(), FLY, 0.22, 0.3, 0.4)
    for i in range(12):
        put(celesta((B, D, FS, HIGH_B)[i % 4] + 12 + 12 * (i // 4 % 2), 0.5), FLY + i * EIGHTH, 0.06, 0.5, 0.5)


def comeback():
    # the dust runs backwards, so the band does too
    global mix, wet
    kept, kept_wet = mix, wet
    mix, wet = np.zeros_like(mix), np.zeros_like(wet)
    play(CREEP, 0, pizz, 0, 0.45, 0, 0, short=0.7)
    play(CREEP, 0, strings, 0, 0.12, 0, 0)
    piece = mix[: int(1.7 * RATE)][::-1].copy()
    mix, wet = kept, kept_wet
    start = int((BACK + 0.03) * RATE)
    mix[start : start + len(piece)] += piece
    wet[start : start + len(piece)] += piece * 0.4
    put(crash(1.7)[::-1], BACK + 0.03, 0.22, 0, 0.2)
    put(snap(), BACK + 52 / 30, 0.7, 0.2, 0.5)
    # the legend walks in on tiptoe
    play(CREEP, LEGEND, bassoon, -12, 0.24, 0.2, 0.3)
    play(CREEP, LEGEND, pizz, -12, 0.4, -0.1, 0.4, short=0.5)
    for i in range(4):
        put(bass(-34 + 7 * (i % 2), 0.24), LEGEND + i * BEAT, 0.24)
        if i % 2:
            put(snap(), LEGEND + i * BEAT, 0.38, 0.3, 0.3)
    roll(LEGEND + 1, 1)
    fill(LESSON)


def frenzy(start, eighths, up=0):
    """Twice the speed, and everybody playing."""
    beats = eighths // 4
    put(crash(), start, 0.24, 0.3, 0.4)
    groove(start, beats, 1.05)
    step = EIGHTH / 2
    play(THEME, start, lambda n, s: horns((n, n - 12), s), up, 0.25, 0.15, 0.3, step, last=eighths)
    play(THEME, start, strings, 12 + up, 0.16, -0.35, 0.3, step, last=eighths)
    play(THEME, start, pizz, 12 + up, 0.2, 0.3, 0.3, step, last=eighths, short=0.3)
    for i in range(beats):
        root, chord = UNDER[i % 8]
        put(timpani(root + up - (12 if root > -21 else 0)), start + i * BEAT, 0.38, -0.2, 0.3)
        for k in range(4):
            put(bass(root + up - 12 + (12 if k % 2 else 0), 0.11), start + (i + k / 4) * BEAT, 0.28)
        put(choir([n + 12 + up for n in chord], 0.6), start + i * BEAT, 0.13, 0, 0.5)


def lesson():
    frenzy(LESSON, 28)
    for i, at in enumerate(SNAPS):
        put(snap(), LESSON + at, 0.9, 0.5 - i * 0.3, 0.5)
        put(sweep(0.9, False, 500, 9000), LESSON + at, 0.2, 0.5 - i * 0.3, 0.3)
    # then only the cat is left
    t = clock(0.16)
    put(np.sin(2 * np.pi * 2500 * t) * np.exp(-t * 90) + hiss(0.16, 2500, 9000) * np.exp(-t * 200), LESSON + 3.5, 0.55, 0.5, 0.6)
    put(sweep(0.8, False, 700, 9000), LESSON + 3.5, 0.16, 0.5, 0.4)


def meow(at):
    t = clock(0.62)
    shape = np.interp(t, [0, 0.16, 0.4, 0.62], [520, 760, 690, 430])
    voice = sum(np.sin(2 * np.pi * np.cumsum(shape) * k / RATE) / k**0.7 for k in range(1, 9))
    vowel = np.interp(t, [0, 0.2, 0.62], [0, 1, 0.25])
    sound = band(voice, 500, 1100) * (1 - vowel * 0.4) + band(voice, 1300, 2700) * vowel
    put(edges(sound / np.abs(sound).max(), 0.05, 0.16), at, 0.3, 0, 0.3)


def ending():
    # between the reviews, somebody is still sneaking about
    for i in range(3):
        stab(REVIEWS + i * 1.5, (B, D, FS), 0.35, 0.28)
        if i < 2:
            play(CREEP, REVIEWS + i * 1.5 + 0.5, pizz, 12 * i - 12, 0.36, 0.2 - i * 0.4, 0.4, last=4, short=0.4)
    meow(REVIEWS + 3.12)
    # up, up, up
    for i in range(4):
        play(CREEP, LOGO + i * 0.5, strings, i * 2 - 2, 0.09 + i * 0.025, -0.3, 0.3, EIGHTH / 2, last=4)
        play(CREEP, LOGO + i * 0.5, pizz, i * 2 - 2, 0.2 + i * 0.05, 0.3, 0.3, EIGHTH / 2, last=4, short=0.3)
    roll(LOGO, 1.9, gain=0.55)
    put(sweep(1.9, True, 200, 9000), LOGO, 0.22, 0, 0.3)
    hit = LOGO + 2
    put(snap(), hit, 0.95, 0, 0.8)
    put(boom(1.6), hit, 0.35, 0, 0.3)
    frenzy(hit, 16)
    # and the famous slammed doors
    for at, seconds in ((2, 0.14), (2.25, 0.14), (2.5, 0.4)):
        stab(hit + at, (B, D, FS, HIGH_B), seconds, 0.4)
    put(crash(0.5), hit + 2.5, 0.25, 0, 0.3)
    hold_music(STINGER, 5)


def reverb():
    size = int(RATE * 1.9)
    out = np.zeros_like(mix)
    for side in (0, 1):
        tail = band(rng.standard_normal(size), 180, 5200) * np.exp(-np.arange(size) / RATE * 3.4)
        tail /= np.sqrt((tail**2).sum())
        full = len(mix) + size
        out[:, side] = np.fft.irfft(np.fft.rfft(wet[:, side], full) * np.fft.rfft(tail, full), full)[: len(mix)]
    return out


for part in (opening, first_snap, tricks, legends, comeback, lesson, ending):
    part()
mix += reverb() * 0.5
# sneaking is quiet, so that the hero has somewhere to go
mix *= np.interp(np.arange(len(mix)) / RATE, [SNAP + 0.5, SHOCK, DRAGON + 1.3, DRAGON + 1.5, DRAGON + 2.4, WALLPAPER, WIZARD, HERO], [1, 0.42, 0.42, 1, 0.8, 0.7, 0.7, 1])[:, None]
gate = np.ones(len(mix))  # the silences are real: the reverb stops with the picture
for at in (CARD_ONE, CLOSER, CARD_TWO, WAKE, SNAP, REVIEWS, STINGER):
    i = int(at * RATE)
    gate[i - 900 : i] = np.linspace(1, 0, 900)
mix *= gate[:, None]
mix[int((LENGTH - 0.2) * RATE) :] = 0
mix = np.tanh(mix * 1.15)
mix *= 0.89 / np.abs(mix).max()
Path("public").mkdir(exist_ok=True)
with wave.open("public/soundtrack.wav", "wb") as file:
    file.setnchannels(2)
    file.setsampwidth(2)
    file.setframerate(RATE)
    file.writeframes((mix * 32767).astype("<i2").tobytes())
for start in range(0, 59, 3):
    part = mix[start * RATE : (start + 3) * RATE]
    print(f"{start:2d}s  peak {np.abs(part).max():.2f}  loudness {20 * np.log10(np.sqrt((part**2).mean()) + 1e-9):.0f} dB")
