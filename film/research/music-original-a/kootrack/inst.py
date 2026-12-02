"""Synthesized instruments and sound effects. All mono unless stated. Peak about 1.0 at vel 1."""
import numpy as np
from scipy import signal
from .dsp import *  # noqa


def _norm(x, peak=1.0):
    m = np.abs(x).max()
    return x * (peak / m) if m > 0 else x


# ---------------------------------------------------------------- drums
def kick(vel=1.0, kind="funk", seed=0):
    dur = 0.4 if kind == "funk" else 0.3
    t = tt(dur)
    r = rng(seed)
    if kind == "funk":      # rounder, slightly longer, boom-bap
        f = 47 + 100 * np.exp(-t / 0.016) + 20 * np.exp(-t / 0.08)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.13)
    else:                   # disco / house: tighter, more knock
        f = 52 + 150 * np.exp(-t / 0.011) + 16 * np.exp(-t / 0.055)
        body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.1)
    nz = r.standard_normal(len(t))
    beater = butter(nz, [2200, 5500], "bp") * np.exp(-t / 0.003) * 0.55        # felt beater on the head
    skin = butter(nz, [90, 700], "bp") * np.exp(-t / 0.02) * 0.25
    x = sat((body + skin) * (0.75 + 0.45 * vel), 2.2) + beater * vel
    x = peak_eq(x, 380, -5, 1.2)                                               # take the box out
    return fade(_norm(x) * vel, 0.0005, 0.03)


def snare(vel=1.0, seed=0):
    """Fat funk snare: two shell modes, snare wires through a body resonance, stick crack."""
    t = tt(0.38)
    r = rng(seed)
    det = r.uniform(0.985, 1.015)
    f1 = 176 * det * (1 + 0.35 * np.exp(-t / 0.014))
    tone = np.sin(2 * np.pi * np.cumsum(f1) / SR) * np.exp(-t / 0.075) * 0.9
    tone += np.sin(2 * np.pi * 286 * det * t) * np.exp(-t / 0.05) * 0.4
    tone += np.sin(2 * np.pi * 412 * det * t) * np.exp(-t / 0.03) * 0.2
    nz = r.standard_normal(len(t))
    wires = butter(nz, [700, 7500], "bp") * (0.7 * np.exp(-t / 0.11) + 0.5 * np.exp(-t / 0.02))
    wires = wires + svf(nz, 1900, 2.0, "bp") * np.exp(-t / 0.09) * 0.5         # shell resonance colours the wires
    crack = butter(nz, [2500, 9000], "bp") * np.exp(-t / 0.005) * 0.7
    x = tone * (0.55 + 0.45 * vel) + wires * (0.3 + 0.7 * vel) * 0.9 + crack * vel
    if vel < 0.45:  # ghost notes: darker, shorter
        x = butter(x, 2800, "lp") * np.exp(-t / 0.045)
    return fade(_norm(sat(x, 1.8)) * vel, 0.0003, 0.03)


def clap(vel=1.0, seed=0):
    t = tt(0.32)
    r = rng(seed)
    out = np.zeros(len(t))
    offs = [0.0, 0.008 + r.uniform(-.002, .002), 0.017 + r.uniform(-.002, .002), 0.027 + r.uniform(-.002, .002)]
    for j, off in enumerate(offs):        # four hands, each its own noise and colour
        k = int(off * SR)
        nz = butter(r.standard_normal(len(t)), [r.uniform(700, 1000), r.uniform(2300, 3200)], "bp")
        dec = 0.006 if j < 3 else 0.06
        out[k:] += nz[: len(t) - k] * np.exp(-t[: len(t) - k] / dec) * (0.8 if j < 3 else 1.0)
    return fade(_norm(out) * vel, 0.0003, 0.02)


_HATF = np.array([205.3, 304.4, 369.6, 522.7, 540.0, 800.0])


def hat(vel=1.0, open_=False, seed=0, dur=None):
    r = rng(seed)
    dur = dur or (0.38 if open_ else 0.08)
    t = tt(dur)
    n = len(t)
    met = sum(pulse(f * 2.37 * r.uniform(0.99, 1.01), n, r.random()) for f in _HATF)
    met = butter(met, [5200, 10500], "bp")
    nz = butter(r.standard_normal(n), [6000, 11500], "bp")
    env = np.exp(-t / (0.1 if open_ else 0.009 + 0.016 * vel))
    x = (met * 0.45 + nz * 0.55) * env * np.minimum(t / 0.0012, 1.0)
    x = butter(x, 9500 + 2500 * vel, "lp", 2)
    return fade(_norm(x) * vel ** 1.3, 0.0003, 0.012)


def shaker(vel=1.0, seed=0):
    t = tt(0.11)
    r = rng(seed)
    nz = butter(r.standard_normal(len(t)), [4500, 10500], "bp")
    env = np.minimum(t / 0.018, 1.0) ** 1.5 * np.exp(-np.maximum(t - 0.018, 0) / 0.022)
    return _norm(nz * env) * vel


def tamb(vel=1.0, seed=0):
    t = tt(0.16)
    r = rng(seed)
    nz = butter(r.standard_normal(len(t)), 6000, "hp")
    j = sum(np.sin(2 * np.pi * f * t + r.random() * 6) for f in r.uniform(6500, 12000, 7))
    env = np.exp(-t / 0.035) + 0.3 * np.exp(-t / 0.09)
    return _norm((nz * 0.6 + j * 0.12 * (1 + nz * 0.5)) * env) * vel


def rim(vel=1.0, seed=0):
    t = tt(0.06)
    x = np.sin(2 * np.pi * 1740 * t) * np.exp(-t / 0.006) + 0.6 * np.sin(2 * np.pi * 470 * t) * np.exp(-t / 0.012)
    x += butter(rng(seed).standard_normal(len(t)), 3000, "hp") * np.exp(-t / 0.002) * 0.5
    return _norm(x) * vel


def tom(freq, vel=1.0, seed=0):
    t = tt(0.5)
    r = rng(seed)
    f = freq * (1 + 0.22 * np.exp(-t / 0.03))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / 0.16) + 0.35 * np.sin(ph * 1.59) * np.exp(-t / 0.07) + 0.18 * np.sin(ph * 2.14) * np.exp(-t / 0.045)
    nz = r.standard_normal(len(t))
    x += butter(nz, [300, 3000], "bp") * np.exp(-t / 0.01) * 0.45 + svf(nz, freq * 2.5, 3.0, "bp") * np.exp(-t / 0.05) * 0.2
    return fade(_norm(sat(x, 1.5)) * vel, 0.0005, 0.05)


def conga(freq, vel=1.0, slap=False, seed=0):
    t = tt(0.3)
    r = rng(seed)
    f = freq * r.uniform(0.99, 1.01) * (1 + 0.08 * np.exp(-t / 0.012))
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) * np.exp(-t / (0.04 if slap else 0.11))
    x += 0.3 * np.sin(ph * 1.52) * np.exp(-t / 0.035) + 0.15 * np.sin(ph * 2.9) * np.exp(-t / 0.015)
    nz = r.standard_normal(len(t))
    x += butter(nz, [900, 4500], "bp") * np.exp(-t / (0.006 if slap else 0.004)) * (0.9 if slap else 0.3)
    x += svf(nz, freq * 1.5, 4.0, "bp") * np.exp(-t / 0.03) * 0.25
    return fade(_norm(x) * vel, 0.0008, 0.03)


def cymbal(dur=2.2, seed=0):
    r = rng(seed)
    t = tt(dur)
    n = len(t)
    met = sum(pulse(f, n, r.random()) for f in r.uniform(2500, 9000, 14))
    x = butter(met, 3500, "hp") * 0.5 + butter(r.standard_normal(n), 5000, "hp")
    env = np.exp(-t / (dur * 0.22)) * 0.8 + np.exp(-t / 0.03) * 0.6
    return fade(_norm(x * env), 0.001, 0.2)


# ---------------------------------------------------------------- bass
def bass(midi, dur, vel=1.0, slide_from=None, pop=False, seed=0):
    """Finger-style electric bass: saw+pulse through an enveloped lowpass plus a clean sine fundamental."""
    n = int((dur + 0.03) * SR)
    t = np.arange(n) / SR
    f = np.full(n, float(mtof(midi)))
    if slide_from is not None:
        f *= 2 ** ((slide_from - midi) / 12 * np.exp(-t / 0.035))
    r = rng(seed)
    osc = saw(f, ph0=r.random()) * 0.7 + pulse(f, ph0=r.random(), width=0.42) * 0.6
    top = (2600 if pop else 1500) * (0.5 + 0.7 * vel)
    fc = 190 + top * np.exp(-t / (0.05 if pop else 0.09)) + 260 * np.exp(-t / 0.5)
    x = svf(osc, fc, 1.1 if pop else 0.9)
    x += sine(f) * 0.9 * np.exp(-t / 1.2)
    pluck = butter(r.standard_normal(n), [700, 2600], "bp") * np.exp(-t / 0.004) * (0.5 if pop else 0.22)
    env = np.exp(-t / (0.9 if not pop else 0.35))
    rel = int(0.03 * SR)
    env[-rel:] *= np.linspace(1, 0, rel) ** 2
    x = sat((x + pluck) * env * (0.5 + 0.5 * vel), 1.8)
    return fade(x * 0.8 * (0.35 + 0.65 * vel), 0.002, 0.004)


def bass_ghost(vel=0.5, seed=0):
    t = tt(0.07)
    r = rng(seed)
    x = np.sin(2 * np.pi * 82 * t) * np.exp(-t / 0.018) + butter(r.standard_normal(len(t)), [300, 1500], "bp") * np.exp(-t / 0.008) * 0.7
    return fade(_norm(x) * vel * 0.6, 0.001, 0.01)


# ---------------------------------------------------------------- keys
def rhodes(midi, dur, vel=0.8, seed=0):
    """Two-pair FM electric piano, voiced warm (suitcase-like): soft tine, bark only when hit hard. Mono."""
    f = float(mtof(midi))
    hold = dur
    n = int((hold + 0.35) * SR)
    t = np.arange(n) / SR
    r = rng(seed)
    kscale = np.clip((84 - midi) / 40, 0.2, 1.4)
    idx_body = (0.25 + 1.7 * vel ** 2.0) * kscale * (0.2 + 0.8 * np.exp(-t / 0.28))
    f1 = f * (1 + r.uniform(-0.0006, 0.0006))
    body = np.sin(2 * np.pi * f1 * t + idx_body * np.sin(2 * np.pi * f1 * t + r.random()))
    idx_tine = (0.15 + 0.9 * vel) * np.exp(-t / 0.045)
    tine = np.sin(2 * np.pi * f * 1.002 * t + idx_tine * np.sin(2 * np.pi * f * 7.0 * t))
    amp = np.exp(-t / (0.45 + 2.2 * kscale))
    x = (body * 0.8 + tine * 0.22 * np.exp(-t / 0.25)) * amp
    k = int(hold * SR)
    x[k:] *= np.exp(-(t[k:] - t[k]) / 0.07)
    thump = np.sin(2 * np.pi * f * 0.5 * t) * np.exp(-t / 0.012) * 0.12 * vel
    x = butter(x + thump, 5200, "lp", 2)
    return fade(x * (0.25 + 0.75 * vel), 0.002, 0.05)


def bell(midi, dur=1.4, vel=0.8, bright=1.0):
    """FM glock / station-chime bell."""
    f = float(mtof(midi))
    t = tt(dur)
    i1 = 1.8 * bright * np.exp(-t / 0.12)
    x = np.sin(2 * np.pi * f * t + i1 * np.sin(2 * np.pi * f * 3.5 * t)) * np.exp(-t / (dur * 0.28))
    x += 0.35 * np.sin(2 * np.pi * f * 2 * t) * np.exp(-t / (dur * 0.18))
    x += 0.12 * np.sin(2 * np.pi * f * 5.41 * t) * np.exp(-t / 0.05)
    return fade(x * vel * 0.7, 0.002, 0.05)


def supersaw(midis, dur, detune=0.09, voices=3, seed=0):
    """Chord of detuned saws, stereo, unfiltered (the mix applies the filter automation)."""
    n = int(dur * SR)
    r = rng(seed)
    out = np.zeros((n, 2))
    for m in midis:
        for v in range(voices):
            d = (v - (voices - 1) / 2) * detune
            s = saw(float(mtof(m + d)), n, r.random())
            p = r.uniform(-0.8, 0.8)
            out += stereo(s, p)
    return out / (len(midis) * voices) ** 0.5


def brass(midi, dur, vel=1.0, seed=0):
    """One horn of a mellow section (think flugelhorn / tenor sax unison): soft attack, dark filter that opens with velocity."""
    n = int((dur + 0.1) * SR)
    t = np.arange(n) / SR
    r = rng(seed)
    f0 = float(mtof(midi))
    x = np.zeros(n)
    for p_ in range(4):                      # four players, each slightly late/flat/sharp
        scoop = 2 ** (-r.uniform(0.3, 0.7) / 12 * np.exp(-t / r.uniform(0.025, 0.045)))
        vib = 1 + r.uniform(0.002, 0.004) * np.sin(2 * np.pi * r.uniform(4.8, 5.8) * t + r.random() * 6) * np.clip((t - 0.15) / 0.2, 0, 1)
        s = pulse(f0 * 2 ** (r.uniform(-0.09, 0.09) / 12) * scoop * vib, ph0=r.random(), width=r.uniform(0.28, 0.4))
        s += 0.5 * saw(f0 * 2 ** (r.uniform(-0.06, 0.06) / 12) * scoop * vib, ph0=r.random())
        k = int(r.uniform(0, 0.012) * SR)
        x[k:] += s[: n - k]
    att = np.minimum(t / 0.04, 1.0) ** 0.8
    fc = 350 + (1300 + 1500 * vel) * att * (0.6 + 0.4 * np.exp(-t / 0.3))
    x = svf(x / 4, fc, 0.9)
    x = butter(peak_eq(x, 900, 3, 1.0), 4200, "lp", 2)
    breath = butter(r.standard_normal(n), [1500, 5000], "bp") * np.exp(-t / 0.03) * 0.03
    env = att * (0.8 + 0.2 * np.exp(-t / 0.2))
    k = int(dur * SR)
    env[k:] *= np.linspace(1, 0, n - k) ** 1.5
    return sat((x + breath) * env * 1.5, 1.1) * vel


def strings(midi, dur, vel=0.8, seed=0):
    """Disco string section line: returns stereo."""
    n = int((dur + 0.25) * SR)
    t = np.arange(n) / SR
    r = rng(seed)
    out = np.zeros((n, 2))
    for o, g in ((0, 1.0), (12, 0.55)):
        for v in range(4):
            vib = 1 + 0.0045 * np.sin(2 * np.pi * r.uniform(4.8, 6.2) * t + r.random() * 6)
            s = saw(float(mtof(midi + o + r.uniform(-0.12, 0.12))) * vib, ph0=r.random())
            out += stereo(s * g, r.uniform(-0.9, 0.9))
    out = butter(butter(out, 3800, "lp"), 300, "hp") / 4
    env = np.minimum(t / 0.07, 1.0) ** 1.3
    k = int(dur * SR)
    env[k:] *= np.exp(-(t[k:] - t[k]) / 0.08)
    return out * env[:, None] * vel


def whistle(midi, dur, vel=0.8, seed=0):
    """Soft calliope / pan-flute voice for the train passage: two slightly detuned pipes, gentle chiff."""
    n = int((dur + 0.15) * SR)
    t = np.arange(n) / SR
    r = rng(seed)
    f0 = float(mtof(midi))
    x = np.zeros(n)
    for d in (-0.05, 0.06):
        f = f0 * 2 ** (d / 12) * 2 ** (-0.5 / 12 * np.exp(-t / 0.04)) * (1 + 0.005 * np.sin(2 * np.pi * r.uniform(4.6, 5.4) * t + r.random() * 6) * np.clip(t / 0.3, 0, 1))
        x += sine(f) + 0.3 * sine(f * 2) * np.exp(-t / 0.5) + 0.06 * sine(f * 3)
    chiff = svf(r.standard_normal(n), f0 * 2, 3.0, "bp") * np.exp(-t / 0.025) * 0.5
    air = svf(r.standard_normal(n), f0, 6.0, "bp") * 0.35
    env = np.minimum(t / 0.035, 1.0) * (0.85 + 0.15 * np.exp(-t / 0.3))
    k = int(dur * SR)
    env[k:] *= np.exp(-(t[k:] - t[k]) / 0.05)
    return butter((x * 0.42 + chiff + air) * env, 4500, "lp", 2) * vel * 0.6


# ---------------------------------------------------------------- plucked strings
def pluck(midi, dur, t60=1.5, bright=4000.0, damp=0.5, pick=0.17, seed=0, vel=1.0):
    """Karplus-Strong string via an IIR comb (fast). Mono."""
    f = float(mtof(midi))
    period = SR / f
    N = int(np.floor(period - damp))
    frac = period - damp - N
    g = 10 ** (-3.0 / (f * t60))
    n = int(dur * SR)
    r = rng(seed)
    exc = np.zeros(n)
    L = int(period)
    burst = r.uniform(-1, 1, L)
    burst = butter(burst, min(bright * (0.5 + 0.5 * vel), 0.45 * SR), "lp", 1)
    exc[:L] = burst
    p = max(1, int(period * pick))
    exc[p:] -= exc[:-p].copy() * 0.8
    a = np.zeros(N + 3)
    a[0] = 1.0
    a[N:N + 3] -= g * np.convolve([1 - frac, frac], [1 - damp, damp])
    y = signal.lfilter([1.0], a, exc)
    return _norm(y) * vel


def guitar_chank(midis, dur=0.07, vel=1.0, up=False, seed=0, wah=1600.0):
    """Muted funk guitar strum: 3-4 plucked strings a few ms apart, band-passed like a parked wah."""
    r = rng(seed)
    n = int((dur + 0.08) * SR)
    out = np.zeros(n)
    order = list(midis)[::-1] if up else list(midis)
    for i, m in enumerate(order):
        s = pluck(m, dur + 0.05, t60=0.5, bright=6500, damp=0.5, pick=0.12, seed=seed * 7 + i, vel=1.0)
        k = int(i * r.uniform(0.003, 0.006) * SR)
        out[k:k + len(s)] += s[: n - k]
    t = np.arange(n) / SR
    env = np.ones(n)
    k = int(dur * SR)
    env[k:] = np.exp(-(t[k:] - t[k]) / 0.012)
    x = svf(out * env, wah, 1.6, "bp") * 1.4 + butter(out * env, 500, "hp") * 0.35
    return fade(_norm(sat(x, 1.5)) * vel, 0.0005, 0.01)


def gayageum(midi, dur, vel=1.0, grace=None, seed=0):
    """Korean zither flavour: bright silk pluck, quick upward bend into pitch, wide slow vibrato (nonghyeon)."""
    n = int(dur * SR)
    raw = pluck(midi, dur * 1.25 + 0.1, t60=1.2, bright=4200, damp=0.45, pick=0.11, seed=seed, vel=1.0)
    t = np.arange(len(raw)) / SR
    bend = -0.9 * np.exp(-t / 0.045) if grace is None else (grace - midi) * (t < 0.07)
    vib = 0.42 * np.sin(2 * np.pi * 5.6 * t) * np.clip((t - 0.14) / 0.25, 0, 1) * np.exp(-t / 1.2)
    y = warp(raw, 2 ** ((bend + vib) / 12))[:n]
    y = np.pad(y, (0, max(0, n - len(y))))
    y = peak_eq(peak_eq(y, 260, 5, 1.2), 2400, 2, 1.0)
    tk = np.arange(n) / SR
    thunk = np.sin(2 * np.pi * 190 * tk) * np.exp(-tk / 0.012) * 0.25
    return fade((y + thunk) * vel, 0.0005, 0.05)


def janggu(kind="kung", vel=1.0, seed=0):
    t = tt(0.3)
    r = rng(seed)
    if kind == "kung":      # low, skin, left head
        f = 88 * (1 + 0.5 * np.exp(-t / 0.02))
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.11)
        x += butter(r.standard_normal(len(t)), [200, 900], "bp") * np.exp(-t / 0.01) * 0.4
    else:                   # "deok": thin stick on right head
        x = np.sin(2 * np.pi * 640 * t) * np.exp(-t / 0.018) + 0.5 * np.sin(2 * np.pi * 1130 * t) * np.exp(-t / 0.012)
        x += butter(r.standard_normal(len(t)), [1500, 5000], "bp") * np.exp(-t / 0.006) * 0.7
    return fade(_norm(x) * vel, 0.0005, 0.02)


# ---------------------------------------------------------------- world percussion (replaceable by game SFX)
def ball_bounce(vel=1.0, seed=0):
    """Basketball on hardwood: low thud, hollow rubber 'poing', floor slap."""
    t = tt(0.4)
    r = rng(seed)
    f = 52 + 70 * np.exp(-t / 0.014)
    thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.085)
    fp = 248 * (1 + 0.16 * np.exp(-t / 0.02)) * r.uniform(0.97, 1.03)
    poing = np.sin(2 * np.pi * np.cumsum(fp) / SR) * np.exp(-t / 0.05) * 0.55
    poing += np.sin(2 * np.pi * np.cumsum(fp * 2.02) / SR) * np.exp(-t / 0.028) * 0.2
    air = svf(r.standard_normal(len(t)), 420, 5.0, "bp") * np.exp(-t / 0.045) * 0.5
    slap = butter(r.standard_normal(len(t)), [1500, 6000], "bp") * np.exp(-t / 0.004) * 0.45
    x = sat(thud * 1.1 + poing + air + slap * vel, 1.6)
    return fade(_norm(x) * vel, 0.0004, 0.04)


def squeak(f0=2900.0, dur=0.09, vel=1.0, seed=0):
    """Sneaker squeak on a gym floor: stick-slip chirp."""
    r = rng(seed)
    t = tt(dur)
    u = t / dur
    f = f0 * (0.82 + 0.3 * np.sin(np.pi * u) ** 0.7 + 0.05 * u) * (1 + 0.012 * r.standard_normal(len(t)).cumsum() / 20)
    ph = 2 * np.pi * np.cumsum(f) / SR
    x = np.sin(ph) + 0.45 * np.sin(2 * ph) + 0.2 * np.sin(3 * ph)
    rough = 0.65 + 0.35 * np.sign(np.sin(2 * np.pi * r.uniform(85, 140) * t))
    env = np.minimum(t / 0.006, 1) * np.minimum((dur - t) / 0.012, 1)
    x = butter(x * rough * env, [1800, 9000], "bp")
    return _norm(x) * vel


def swish(seed=0):
    """Ball through a net."""
    r = rng(seed)
    t = tt(0.5)
    fc = 5500 * np.exp(-t / 0.2) + 1300
    x = svf(r.standard_normal(len(t)), fc, 2.2, "bp")
    env = np.minimum(t / 0.012, 1) * np.exp(-t / 0.11)
    flick = np.zeros(len(t))
    for k in (0.19, 0.25, 0.3):
        i = int(k * SR)
        flick[i:] += np.exp(-t[: len(t) - i] / 0.012) * 0.3
    x = x * (env + flick * np.exp(-t / 0.2))
    return _norm(x)


def clack(vel=1.0, heavy=False, seed=0):
    """Train wheel on a rail joint. heavy = the 'dum' of da-dum."""
    t = tt(0.22)
    r = rng(seed)
    nz = r.standard_normal(len(t))
    f1, f2 = (1250, 2350) if heavy else (1750, 3150)
    met = svf(nz, f1, 9.0, "bp") * np.exp(-t / 0.022) + svf(nz, f2, 11.0, "bp") * np.exp(-t / 0.014) * 0.7
    lowf = (74 if heavy else 104) * (1 + 0.5 * np.exp(-t / 0.01))
    thunk = np.sin(2 * np.pi * np.cumsum(lowf) / SR) * np.exp(-t / (0.06 if heavy else 0.035))
    tick = butter(nz, 4000, "hp") * np.exp(-t / 0.002) * 0.4
    x = met * 0.9 + thunk * (1.0 if heavy else 0.55) + tick
    return fade(_norm(sat(x, 1.4)) * vel, 0.0004, 0.03)


# ---------------------------------------------------------------- fx
def room_tone(dur, seed=0):
    r = rng(seed)
    n = int(dur * SR)
    nz = r.standard_normal((n, 2))
    x = butter(np.cumsum(nz, axis=0) * 0.01, 60, "hp") * 0.5 + butter(nz, [200, 1800], "bp") * 0.25
    return butter(x, 4000, "lp") * 0.3


def pencil_stroke(dur, seed=0, pitch=1.0):
    """Graphite on paper: grainy band noise with a hand-speed envelope."""
    r = rng(seed)
    t = tt(dur)
    n = len(t)
    u = t / dur
    speed = np.sin(np.pi * u) ** 0.6 * (0.75 + 0.25 * np.sin(2 * np.pi * (2.3 * u + r.random())))
    grain = np.abs(butter(r.standard_normal(n), 220, "lp")) * 12 + 0.25
    nz = r.standard_normal(n)
    x = svf(nz, (2400 + 2600 * speed) * pitch, 1.3, "bp") + 0.3 * butter(nz, 6000, "hp")
    return fade(x * speed * np.clip(grain, 0, 1.6), 0.01, 0.02) * 0.5


def paper_rip(dur=0.62, seed=0):
    """Stereo paper tear moving left to right: dense fibre crackle with a rising band."""
    r = rng(seed)
    t = tt(dur)
    n = len(t)
    u = t / dur
    out = np.zeros((n, 2))
    dens = 600 + 5200 * u ** 1.4
    imp = (r.random(n) < dens / SR) * r.uniform(0.3, 1.0, n)
    grains = signal.lfilter([1.0], [1, -0.985], imp)
    nz = r.standard_normal(n)
    body = svf(nz, 700 + 4300 * u ** 1.2, 1.1, "bp") * 1.2 + butter(nz, 5200, "hp") * 0.6
    low = svf(nz, 260 + 200 * u, 2.5, "bp") * 0.5
    env = np.minimum(t / 0.012, 1) * (0.45 + 0.55 * u) * np.minimum((dur - t) / 0.004, 1)
    x = (body * (0.25 + np.clip(grains, 0, 3)) + low) * env
    pan = -0.75 + 1.5 * u
    a = (pan + 1) * np.pi / 4
    out[:, 0] = x * np.cos(a)
    out[:, 1] = x * np.sin(a)
    dec = butter(r.standard_normal(n), 2500, "hp") * np.clip(grains, 0, 3) * env * 0.4
    out[:, 0] += np.roll(dec, 37)
    out[:, 1] -= np.roll(dec, 61)
    return out / np.abs(out).max()


def crickets(dur, seed=0):
    r = rng(seed)
    n = int(dur * SR)
    t = np.arange(n) / SR
    out = np.zeros((n, 2))
    for c in range(5):
        f = r.uniform(3900, 5200)
        rate = r.uniform(1.9, 2.8)
        ph = (t * rate + r.random()) % 1.0
        chirp = (ph < 0.22) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * r.uniform(52, 68) * t)))
        chirp = butter(chirp.astype(float), 900, "lp", 1)
        x = np.sin(2 * np.pi * f * t) * chirp * r.uniform(0.4, 1.0)
        out += stereo(x, r.uniform(-0.9, 0.9))
    return out * 0.2


def steam(dur=0.6, seed=0):
    r = rng(seed)
    t = tt(dur)
    x = butter(r.standard_normal(len(t)), 3500, "hp") * np.minimum(t / 0.02, 1) * np.exp(-t / (dur * 0.35))
    return _norm(x)


def door_hiss(dur=0.7, seed=0):
    """Subway doors: pneumatic 'pshh' then a soft thunk."""
    r = rng(seed)
    t = tt(dur)
    x = svf(r.standard_normal(len(t)), 5200 * np.exp(-t / 0.5) + 900, 1.0, "bp") * np.minimum(t / 0.03, 1) * np.exp(-t / (dur * 0.3))
    k = int((dur - 0.12) * SR)
    tk = t[: len(t) - k]
    x[k:] += np.sin(2 * np.pi * 95 * tk) * np.exp(-tk / 0.03) * 0.8
    return _norm(x)
