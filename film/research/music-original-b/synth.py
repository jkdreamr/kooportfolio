"""Self-made sound sources for "Koo: The World Premiere" soundtrack B.
Everything here is synthesized from math (numpy/scipy). No samples are loaded.
"""
import numpy as np
import scipy.signal as sg

SR = 48000
rng = np.random.default_rng(20261201)


def mtof(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=float) - 69.0) / 12.0)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


def noise(n):
    return rng.standard_normal(n)


def lp(x, f, order=2):
    return sg.sosfilt(sg.butter(order, min(f, SR * 0.45), 'low', fs=SR, output='sos'), x, axis=0)


def hp(x, f, order=2):
    return sg.sosfilt(sg.butter(order, f, 'high', fs=SR, output='sos'), x, axis=0)


def bp(x, lo, hi, order=2):
    return sg.sosfilt(sg.butter(order, [lo, min(hi, SR * 0.45)], 'band', fs=SR, output='sos'), x, axis=0)


def fade(x, a=0.002, r=0.01):
    n = len(x)
    na, nr = min(int(a * SR), n // 2), min(int(r * SR), n // 2)
    e = np.ones(n)
    if na > 0:
        e[:na] = np.linspace(0, 1, na)
    if nr > 0:
        e[-nr:] *= np.cos(np.linspace(0, np.pi / 2, nr)) ** 2
    return x * (e if x.ndim == 1 else e[:, None])


def phase(f):
    return 2 * np.pi * np.cumsum(f) / SR


def sweep_lp(x, cutoff, order=4):
    """Time-varying low-pass: crossfade through a bank of static filters."""
    bank = np.geomspace(120, 18000, 10)
    idx = np.interp(np.log(np.clip(cutoff, 121, 17999)), np.log(bank), np.arange(len(bank)))
    out = np.zeros_like(x)
    for i, fc in enumerate(bank):
        w = np.clip(1 - np.abs(idx - i), 0, 1)
        if w.max() <= 0:
            continue
        y = lp(x, fc, order)
        out += y * (w if x.ndim == 1 else w[:, None])
    return out


def harm_bank(ph, amps, decays=None, t=None):
    """Additive oscillator: sum_k amps[k]*sin((k+1)*ph)*exp(-t*decays[k])."""
    out = np.zeros_like(ph)
    for k, a in enumerate(amps):
        if a == 0:
            continue
        s = a * np.sin((k + 1) * ph)
        if decays is not None:
            s *= np.exp(-t * decays[k])
        out += s
    return out


def stereo(l, r=None):
    return np.stack([l, l if r is None else r], axis=1)


# ---------------------------------------------------------------- drums
def kick(v=1.0, f0=54.0, length=0.36, punch=1.0):
    t = tt(length)
    f = f0 + 150 * punch * np.exp(-t / 0.011) + 58 * np.exp(-t / 0.05)
    body = np.sin(phase(f))
    env = np.exp(-np.maximum(t - 0.03, 0) / 0.085)
    click = bp(noise(len(t)), 2200, 7000) * np.exp(-t / 0.0022) * 0.45
    knock = np.sin(2 * np.pi * 1100 * t) * np.exp(-t / 0.0015) * 0.3
    x = np.tanh(2.6 * body * env) * 0.72 + click + knock
    return fade(np.clip(x, -0.95, 0.95), 0.0003, 0.02) * v


def snare(v=1.0, tune=1.0, tail=0.13):
    t = tt(0.34)
    b1 = np.sin(phase((188 + 110 * np.exp(-t / 0.008)) * tune)) * np.exp(-t / 0.060)
    b2 = np.sin(phase((332 + 60 * np.exp(-t / 0.006)) * tune)) * np.exp(-t / 0.035)
    nz = bp(noise(len(t)), 1400, 11000) * (0.75 * np.exp(-t / 0.035) + 0.25 * np.exp(-t / tail))
    snap = bp(noise(len(t)), 2200, 9000) * np.exp(-t / 0.006) * 0.8
    x = np.tanh(1.8 * (0.45 * b1 + 0.18 * b2 + 1.0 * hp(nz, 1800) + 0.25 * nz + 1.3 * snap))
    return fade(x, 0.0003, 0.03) * v * 0.8


def clap(v=1.0):
    t = tt(0.32)
    env = np.zeros(len(t))
    for d, a in ((0, 0.8), (0.0105, 0.9), (0.0205, 1.0)):
        m = t >= d
        env[m] += a * np.exp(-(t[m] - d) / 0.0045)
    m = t >= 0.029
    env[m] += 0.9 * np.exp(-(t[m] - 0.029) / 0.075)
    l = bp(noise(len(t)), 850, 5200) * env
    r = bp(noise(len(t)), 900, 5600) * env
    return fade(stereo(l, r), 0.0003, 0.03) * v * 0.7


def rim(v=1.0):
    t = tt(0.08)
    x = (np.sin(2 * np.pi * 1730 * t) * 0.6 + np.sin(2 * np.pi * 812 * t) * 0.5
         + np.sin(2 * np.pi * 455 * t) * 0.3) * np.exp(-t / 0.011)
    x += hp(noise(len(t)), 4000) * np.exp(-t / 0.002) * 0.4
    return fade(x, 0.0002, 0.01) * v * 0.6


def hat(v=1.0, decay=0.028, base=None, bright=1.0):
    base = base or 530 * (1 + 0.02 * rng.standard_normal())
    t = tt(decay * 7 + 0.02)
    met = np.zeros(len(t))
    for r in (2.0, 3.0, 4.16, 5.43, 6.79, 8.21):
        met += np.sign(np.sin(2 * np.pi * base * r * t + rng.uniform(0, 6.28)))
    met = bp(met, 6500, 15000, 2) / 3.0
    nz = hp(noise(len(t)), 7500 * bright, 3)
    env = np.exp(-t / decay)
    x = lp((0.32 * met + 0.75 * nz) * env, 15000, 2)
    return fade(x, 0.0004, 0.01) * v * 0.45


def shaker(v=1.0, length=0.07):
    t = tt(length)
    env = np.minimum(t / 0.012, 1) * np.exp(-np.maximum(t - 0.012, 0) / (length * 0.3))
    return fade(bp(noise(len(t)), 4500, 11000) * env, 0.001, 0.01) * v * 0.35


def crash(v=1.0, length=2.2):
    t = tt(length)

    def one():
        met = np.zeros(len(t))
        for r in rng.uniform(2.2, 14, 14):
            met += np.sin(2 * np.pi * 410 * r * t + rng.uniform(0, 6.28))
        return hp(met / 5 + noise(len(t)) * 0.8, 2800, 2)
    env = np.exp(-t / (length * 0.22)) * (1 - 0.6 * np.exp(-t / 0.01))
    x = stereo(one() * env, one() * env)
    return fade(x, 0.001, 0.2) * v * 0.3


def membrane(f, decay, modes=((1, 1), (1.59, .5), (2.14, .3), (2.30, .2), (2.65, .12)), drop=0.25, tdrop=0.03):
    t = tt(decay * 6)
    x = np.zeros(len(t))
    for r, a in modes:
        ff = f * r * (1 + drop * np.exp(-t / tdrop))
        x += a * np.sin(phase(ff)) * np.exp(-t / (decay / r ** 0.7))
    return x, t


def janggu_kung(v=1.0):
    """Left (low) head of a janggu, struck with the soft mallet."""
    x, t = membrane(92, 0.11, drop=0.35, tdrop=0.02)
    x += lp(noise(len(t)), 900) * np.exp(-t / 0.006) * 0.5
    return fade(np.tanh(1.5 * x), 0.0005, 0.04) * v * 0.75


def janggu_deok(v=1.0):
    """Right (high) head, thin bamboo stick: dry crack."""
    x, t = membrane(410, 0.030, modes=((1, 1), (1.47, .7), (2.09, .5), (2.9, .3), (3.6, .2)), drop=0.1, tdrop=0.005)
    x += bp(noise(len(t)), 1800, 7000) * np.exp(-t / 0.007) * 0.9
    return fade(np.tanh(1.3 * x), 0.0002, 0.02) * v * 0.6


def buk(v=1.0):
    """Barrel drum: low thud plus wooden stick click."""
    x, t = membrane(64, 0.20, drop=0.5, tdrop=0.025)
    x += bp(noise(len(t)), 500, 2500) * np.exp(-t / 0.005) * 0.6
    x += np.sin(2 * np.pi * 1150 * t) * np.exp(-t / 0.004) * 0.3
    return fade(np.tanh(1.8 * x), 0.0005, 0.08) * v * 0.85


# ------------------------------------------------------ picture-world percussion
def ball_bounce(v=1.0, pitch=1.0):
    """Basketball on hardwood: hollow rubber 'pong' plus floor slap, with a sub thump so it works as a kick."""
    t = tt(0.30)
    pong = np.sin(phase(pitch * (210 + 160 * np.exp(-t / 0.006)))) * np.exp(-t / 0.035)
    ring = np.sin(phase(pitch * 392 * np.ones(len(t)))) * np.exp(-t / 0.05) * 0.25
    slap = bp(noise(len(t)), 700, 4200) * np.exp(-t / 0.006) * 0.8
    sub = np.sin(phase(52 + 60 * np.exp(-t / 0.02))) * np.exp(-t / 0.085) * 0.9
    x = np.tanh(1.5 * (pong + ring + slap)) * 0.7 + np.tanh(1.5 * sub) * 0.75
    return fade(x, 0.0003, 0.03) * v


def squeak(v=1.0, f=2600.0, length=0.09, up=True):
    """Sneaker squeak: narrow, slightly unstable chirp."""
    t = tt(length)
    sweep = np.linspace(0.86, 1.08, len(t)) if up else np.linspace(1.06, 0.9, len(t))
    ff = f * sweep * (1 + 0.012 * np.sin(2 * np.pi * 70 * t))
    ph = phase(ff)
    x = np.sin(ph + 0.9 * np.sin(2 * ph)) + 0.35 * np.sin(2.01 * ph)
    env = np.minimum(t / 0.008, 1) * np.minimum((length - t) / 0.02, 1)
    env = env * (0.75 + 0.25 * np.sin(2 * np.pi * 48 * t))
    return bp(x * env, 1500, 7000) * v * 0.25


def net_swish(v=1.0):
    t = tt(0.35)
    env = np.minimum(t / 0.04, 1) * np.exp(-np.maximum(t - 0.05, 0) / 0.09)
    x = sweep_lp(hp(noise(len(t)), 1500), np.linspace(9000, 2500, len(t))) * env
    return stereo(x, np.roll(x, 90)) * v * 0.4


def rail_clack(v=1.0, pitch=1.0):
    """Steel wheel over a rail joint: metallic tick plus body thump."""
    t = tt(0.16)
    x = np.zeros(len(t))
    for f, a, d in ((1320, .5, .012), (2110, .4, .008), (3470, .3, .006), (640, .5, .020)):
        x += a * np.sin(2 * np.pi * f * pitch * t + rng.uniform(0, 6.28)) * np.exp(-t / d)
    x += bp(noise(len(t)), 900, 6000) * np.exp(-t / 0.004) * 0.7
    x += np.sin(phase(pitch * (95 + 50 * np.exp(-t / 0.01)))) * np.exp(-t / 0.04) * 0.9
    return fade(np.tanh(1.4 * x), 0.0002, 0.02) * v * 0.6


def train_horn(dur=1.1, m=(62, 69), v=1.0):
    t = tt(dur)
    out = np.zeros((len(t), 2))
    for i, n in enumerate(m):
        for det in (-0.07, 0.06):
            f = mtof(n + det) * (1 - 0.012 * np.exp(-t / 0.08))
            ph = phase(f)
            x = harm_bank(ph, [1 / (k + 1) ** 1.2 for k in range(14)])
            pan = 0.5 + 0.35 * (1 if det > 0 else -1)
            out[:, 0] += x * (1 - pan)
            out[:, 1] += x * pan
    env = np.minimum(t / 0.09, 1) * np.minimum((dur - t) / 0.25, 1)
    out = sweep_lp(out, 900 + 1800 * env) * env[:, None]
    return out * v * 0.16


def paper_rip(dur=0.85, v=1.0):
    """Paper tearing: dense random crackle bursts through a rising band-pass."""
    n = int(dur * SR)
    t = np.arange(n) / SR
    dens = np.interp(t, [0, dur * 0.15, dur * 0.8, dur], [0.002, 0.02, 0.05, 0.08])
    imp = (rng.uniform(size=n) < dens) * rng.uniform(0.3, 1, n)
    grain = np.exp(-np.arange(int(0.004 * SR)) / (0.0009 * SR))
    amp = np.convolve(imp, grain)[:n]
    amp = amp / amp.max()
    a = noise(n) * amp
    cut = np.interp(t, [0, dur], [2500, 9000])
    l = sweep_lp(hp(a, 900), cut)
    r = sweep_lp(hp(np.roll(a, 31) * (0.7 + 0.3 * rng.uniform(size=n)), 1100), cut * 1.1)
    env = np.interp(t, [0, 0.03, dur * 0.85, dur], [0, 0.6, 1.0, 0])
    pan = np.linspace(0.25, 0.75, n)
    return np.stack([l * env * (1 - pan) * 2, r * env * pan * 2], axis=1) * v * 0.5


def pencil_stroke(dur=0.5, v=1.0):
    n = int(dur * SR)
    t = np.arange(n) / SR
    x = bp(noise(n), 1800, 6500)
    wob = 0.6 + 0.4 * lp(noise(n), 35) * 6
    env = np.sin(np.pi * t / dur) ** 0.7
    return x * np.clip(wob, 0.1, 1.6) * env * v * 0.05


def room_tone(dur, v=1.0):
    n = int(dur * SR)
    l = lp(np.cumsum(noise(n)) * 0.002, 400)
    r = lp(np.cumsum(noise(n)) * 0.002, 400)
    x = hp(stereo(l, r), 60)
    x += stereo(hp(noise(n), 3000), hp(noise(n), 3000)) * 0.004
    return x / (np.abs(x).max() + 1e-9) * v * 0.012


# ------------------------------------------------------------ pitched voices
def gayageum(f, dur, v=1.0, bend=-0.6, vib=18.0, vib_rate=5.6, vib_delay=0.16, bright=1.0, slide=0.0):
    """Plucked silk-string zither. Additive string: pluck-position comb, slight inharmonicity, two slightly
    detuned polarisations per partial (slow beating), two-stage decay, slide-in, nonghyeon vibrato that
    grows then relaxes, finger/plectrum noise through the string comb, and wooden body resonances."""
    dur = max(dur, 0.25) + 0.6
    t = tt(dur)
    vramp = np.clip((t - vib_delay) / 0.18, 0, 1) * np.exp(-np.maximum(t - vib_delay, 0) / 1.4)
    rate = vib_rate * (1 + 0.08 * np.sin(2 * np.pi * 0.7 * t + rng.uniform(0, 6.28)))
    cents = bend * 100 * np.exp(-t / 0.030) + vib * vramp * np.sin(phase(rate) - 2 * np.pi * vib_rate * vib_delay) \
        + 4.0 * np.exp(-t / 0.12) + slide * 100 * np.clip(1 - t / 0.11, 0, 1) ** 2
    ph = phase(f * 2 ** (cents / 1200))
    K = int(min(30, 15000 // f))
    p = 0.14 + 0.05 * rng.uniform()
    T0 = 1.25 * (260.0 / f) ** 0.4
    x = np.zeros(len(t))
    Binh = 0.00035
    for k in range(1, K + 1):
        amp = np.sin(k * np.pi * p) / k ** (1.45 - 0.30 * bright * v) * (1 + 0.15 * rng.standard_normal())
        st = k * np.sqrt(1 + Binh * k * k)
        fast = (1 + 0.85 * (k - 1) ** 1.55) / (T0 * 0.75)
        slow = (1 + 0.05 * k) / (T0 * 2.2)
        w2 = 0.30 / k ** 2
        env = (1 - w2) * np.exp(-t * fast) + w2 * np.exp(-t * slow)
        beat = 0.25 * rng.uniform(0.2, 1.0)
        x += amp * env * (np.sin(st * ph + rng.uniform(0, 0.3)) + 0.45 * np.sin(st * ph + 2 * np.pi * beat * t + rng.uniform(0, 6.28)))
    # excitation noise: short burst through a comb at the string pitch (reads as finger on silk)
    nb = noise(len(t)) * np.exp(-t / 0.004)
    dly = max(2, int(SR / f))
    comb = sg.lfilter([1.0], np.r_[1.0, np.zeros(dly - 1), -0.88], nb)
    tok = bp(comb, 300, 5200) * 0.16 * (0.6 + 0.6 * v)
    x = (x + tok) * (1 - np.exp(-t / 0.0009))
    # wooden body (paulownia box): broad low resonances plus a knock
    for fc, q, g in ((115, 3.0, 2.5), (238, 4.0, 2.0), (455, 5.0, 1.5), (1250, 3.0, 1.2)):
        b_, a_ = sg.iirpeak(fc, q, fs=SR)
        x = x + (g - 1) * 0.35 * sg.lfilter(b_, a_, x)
    knock = (np.sin(2 * np.pi * 118 * t) * np.exp(-t / 0.035) + 0.6 * np.sin(2 * np.pi * 236 * t) * np.exp(-t / 0.02)) * 0.10 * v
    x = x + knock
    return fade(x, 0.0, 0.15) * v * 0.33


def rhodes(f, dur, v=1.0):
    dur = dur + 0.25
    t = tt(dur)
    ph = phase(f * np.ones(len(t)))
    I = (0.35 + 1.5 * v) * np.exp(-t / 0.55) + 0.12
    car = np.sin(ph + I * np.sin(ph))
    tine = np.sin(14 * ph + 0.5 * np.sin(ph)) * np.exp(-t / 0.06) * 0.14 * v if f * 14 < 20000 else 0
    amp = np.exp(-t / (2.4 * (220 / f) ** 0.3)) * (1 - np.exp(-t / 0.002))
    x = np.tanh(1.3 * (car + tine) * amp)
    return fade(x, 0.0, 0.22) * v * 0.42


def bell(f, dur=1.0, v=1.0):
    t = tt(dur + 0.3)
    ph = phase(f * np.ones(len(t)))
    x = np.sin(ph) * np.exp(-t / 0.5) + 0.45 * np.sin(4.0 * ph + 0.3) * np.exp(-t / 0.10) \
        + 0.2 * np.sin(6.27 * ph) * np.exp(-t / 0.04) + 0.25 * np.sin(2 * ph) * np.exp(-t / 0.25)
    x *= (1 - np.exp(-t / 0.001))
    return fade(x, 0, 0.1) * v * 0.35


def pluck_lead(f, dur, v=1.0, tau=0.22, det=9.0, bright=1.0):
    """Bright modern pluck: three detuned band-limited saws, upper harmonics die first (acts as a filter envelope)."""
    dur = dur + 0.18
    t = tt(dur)
    out = np.zeros((len(t), 2))
    K = int(min(40, 14000 // f))
    amps = [1 / (k + 1) ** 1.15 for k in range(K)]
    decs = [(1 + 0.9 * k / bright) / tau * 0.35 for k in range(K)]
    for d, pan in ((-det, 0.2), (0.0, 0.5), (det, 0.8)):
        ph = phase(f * 2 ** (d / 1200) * np.ones(len(t))) + rng.uniform(0, 6.28)
        x = harm_bank(ph, amps, decs, t)
        out[:, 0] += x * (1 - pan)
        out[:, 1] += x * pan
    sub = np.sin(phase(f * 0.5 * np.ones(len(t)))) * 0.25
    out += sub[:, None]
    env = (1 - np.exp(-t / 0.0015)) * np.exp(-t / (tau * 4))
    hold = np.minimum(1, np.maximum(0, (dur - t) / 0.12))
    return out * (env * hold)[:, None] * v * 0.30


def stab(freqs, dur, v=1.0, tau=0.16, bright=1.0):
    """Garage chord stab: organ-ish saw/square blend with a fast harmonic decay."""
    dur = dur + 0.15
    t = tt(dur)
    out = np.zeros((len(t), 2))
    for i, f in enumerate(freqs):
        K = int(min(28, 11000 // f))
        amps = [(1 / (k + 1)) * (1.0 if k % 2 == 0 else 0.55) for k in range(K)]
        decs = [(0.6 + 0.9 * k / bright) / tau * 0.3 for k in range(K)]
        for d in (-7, 7):
            ph = phase(f * 2 ** (d / 1200) * np.ones(len(t))) + rng.uniform(0, 6.28)
            x = harm_bank(ph, amps, decs, t)
            pan = 0.5 + (0.32 if d > 0 else -0.32) * (1 if i % 2 else -1)
            out[:, 0] += x * (1 - pan)
            out[:, 1] += x * pan
    env = (1 - np.exp(-t / 0.002)) * np.minimum(1, np.maximum(0, (dur - t) / 0.10)) * np.exp(-t / (tau * 5))
    return out * env[:, None] * v * 0.10


def pad(freqs, dur, v=1.0, voices=5, spread=14.0, kcut=5200.0, attack=0.35, release=0.6):
    t = tt(dur + release)
    out = np.zeros((len(t), 2))
    for f in freqs:
        K = int(max(3, min(24, kcut // f)))
        amps = [1 / (k + 1) ** 1.15 for k in range(K)]
        for vi in range(voices):
            d = spread * (vi / (voices - 1) - 0.5) * 2 if voices > 1 else 0
            drift = 1 + 0.0009 * np.sin(2 * np.pi * rng.uniform(0.1, 0.5) * t + rng.uniform(0, 6.28))
            ph = phase(f * 2 ** (d / 1200) * drift) + rng.uniform(0, 6.28)
            x = harm_bank(ph, amps)
            pan = rng.uniform(0.1, 0.9)
            out[:, 0] += x * np.sqrt(1 - pan)
            out[:, 1] += x * np.sqrt(pan)
    env = np.minimum(t / attack, 1) * np.minimum(1, np.maximum(0, (dur + release - t) / release))
    return out * env[:, None] * v * 0.035


def bass(f, dur, v=1.0, glide_from=None, grit=1.0, tone=1.0):
    """Mono garage bass: clean sine sub plus an organ/pluck mid layer."""
    t = tt(dur + 0.03)
    ff = f * np.ones(len(t))
    if glide_from:
        ff = f * (glide_from / f) ** np.exp(-t / 0.035)
    ph = phase(ff)
    sub = np.sin(ph)
    K = int(min(12, 2400 // f))
    mid = sum(np.sin((k + 1) * ph) / (k + 1) * np.exp(-t * (k * 3.2 / tone)) for k in range(1, K))
    mid = np.tanh(1.6 * grit * (mid + 0.4 * np.sin(2 * ph)))
    env = np.minimum(t / 0.004, 1) * (0.8 + 0.2 * np.exp(-t / 0.08)) * np.minimum(1, np.maximum(0, (dur + 0.03 - t) / 0.03))
    x = lp(sub, 160) * 0.72 + hp(lp(mid, 2600 * tone), 120) * 0.62 * tone
    return x * env * v * 0.55


def koo_vox(f, dur, v=1.0, voices=3, formant=1.0):
    """Formant 'koo' chop: /k/ burst, breath, then a sung /u/ from a small unison of glottal-pulse voices.
    Fully synthetic. Stereo."""
    dur = dur + 0.14
    t = tt(dur)
    on = 0.045
    vt = np.maximum(t - on, 0)
    out = np.zeros((len(t), 2))
    for i in range(voices):
        det = (0, -13, 11)[i % 3] + rng.normal(0, 2)
        fs_ = formant * (1.0, 1.05, 0.96)[i % 3]
        cents = det - 90 * np.exp(-vt / 0.035) + 22 * np.clip((vt - 0.10) / 0.18, 0, 1) * np.sin(2 * np.pi * rng.uniform(5.0, 5.9) * vt + rng.uniform(0, 6.28))
        cents = cents + lp(noise(len(t)), 10) * 25
        ph = phase(f * 2 ** (cents / 1200))
        K = int(min(48, 10000 // f))
        src = harm_bank(ph, [1 / (k + 1) ** 1.8 for k in range(K)])
        shim = 1 + lp(noise(len(t)), 30) * 1.2
        venv = np.clip(vt / 0.035, 0, 1) ** 1.5 * np.minimum(1, np.maximum(0, (dur - t) / 0.11))
        breath = hp(noise(len(t)), 1200) * 0.04 * (0.5 + 0.5 * np.sin(ph))
        src = (src * shim + breath) * venv
        y = np.zeros(len(t))
        for fc, q, g in ((310, 5.0, 1.0), (740, 8, 0.38), (2450, 10, 0.045), (3400, 10, 0.02)):
            b_, a_ = sg.iirpeak(fc * fs_, q, fs=SR)
            y += g * sg.lfilter(b_, a_, src)
        pan = (0.5, 0.15, 0.85)[i % 3]
        out[:, 0] += y * np.sqrt(1 - pan)
        out[:, 1] += y * np.sqrt(pan)
    k = bp(noise(len(t)), 1100, 3200) * (np.exp(-t / 0.005) + 0.3 * np.exp(-((t - 0.022) / 0.012) ** 2))
    asp = bp(noise(len(t)), 600, 2200) * np.exp(-((t - 0.035) / 0.018) ** 2) * 0.25
    out = out * (0.9 / np.sqrt(voices)) * 1.6 + ((k + asp) * 0.42)[:, None]
    return fade(out, 0.0005, 0.05) * v * 0.5


def whistle_lead(f, dur, v=1.0, glide_from=None):
    """Soft sine/triangle lead for the counter-melody."""
    t = tt(dur + 0.2)
    ff = f * np.ones(len(t))
    if glide_from:
        ff = f * (glide_from / f) ** np.exp(-t / 0.05)
    vib = 1 + 0.006 * np.clip((t - 0.2) / 0.3, 0, 1) * np.sin(2 * np.pi * 5.2 * t)
    ph = phase(ff * vib)
    x = np.sin(ph) + 0.22 * np.sin(2 * ph) + 0.12 * np.sin(3 * ph) + 0.05 * np.sin(5 * ph)
    env = np.minimum(t / 0.03, 1) * np.minimum(1, np.maximum(0, (dur + 0.2 - t) / 0.2))
    return x * env * v * 0.22
