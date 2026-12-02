"""Low level DSP helpers. Everything is synthesized; no samples are loaded."""
import math
import numpy as np
from numba import njit
from scipy import signal

SR = 48000


def mtof(m):
    return 440.0 * 2.0 ** ((np.asarray(m, dtype=float) - 69.0) / 12.0)


def db(x):
    return 10.0 ** (x / 20.0)


def rng(seed):
    return np.random.default_rng(seed)


def tt(dur):
    return np.arange(int(dur * SR)) / SR


@njit(cache=True)
def _svf(x, fc, q, mode):
    n = len(x)
    out = np.empty(n)
    ic1 = 0.0
    ic2 = 0.0
    k = 1.0 / q
    for i in range(n):
        f = fc[i]
        if f > 0.45 * SR:
            f = 0.45 * SR
        if f < 10.0:
            f = 10.0
        g = math.tan(math.pi * f / SR)
        a1 = 1.0 / (1.0 + g * (g + k))
        a2 = g * a1
        a3 = g * a2
        v3 = x[i] - ic2
        v1 = a1 * ic1 + a2 * v3
        v2 = ic2 + a2 * ic1 + a3 * v3
        ic1 = 2.0 * v1 - ic1
        ic2 = 2.0 * v2 - ic2
        if mode == 0:
            out[i] = v2
        elif mode == 1:
            out[i] = v1
        else:
            out[i] = x[i] - k * v1 - v2
    return out


def svf(x, fc, q=0.707, mode="lp"):
    """Time-varying state variable filter. fc may be scalar or array."""
    m = {"lp": 0, "bp": 1, "hp": 2}[mode]
    fc = np.broadcast_to(np.asarray(fc, dtype=float), (len(x),)).copy()
    if x.ndim == 2:
        return np.stack([_svf(np.ascontiguousarray(x[:, c]), fc, q, m) for c in range(2)], axis=1)
    return _svf(np.ascontiguousarray(x, dtype=float), fc, q, m)


@njit(cache=True)
def _saw(freq, ph0):
    n = len(freq)
    out = np.empty(n)
    ph = ph0
    for i in range(n):
        dt = freq[i] / SR
        v = 2.0 * ph - 1.0
        if ph < dt:
            t = ph / dt
            v -= t + t - t * t - 1.0
        elif ph > 1.0 - dt:
            t = (ph - 1.0) / dt
            v -= t * t + t + t + 1.0
        out[i] = v
        ph += dt
        if ph >= 1.0:
            ph -= 1.0
    return out


def saw(freq, n=None, ph0=0.0):
    if np.isscalar(freq):
        freq = np.full(n, float(freq))
    return _saw(np.ascontiguousarray(freq, dtype=float), ph0 % 1.0)


def pulse(freq, n=None, ph0=0.0, width=0.5):
    return 0.5 * (saw(freq, n, ph0) - saw(freq, n, ph0 + width))


def sine(freq, n=None, ph0=0.0):
    if np.isscalar(freq):
        freq = np.full(n, float(freq))
    return np.sin(2 * np.pi * (np.cumsum(freq) / SR) + ph0)


def butter(x, f, kind="lp", order=2):
    f = np.minimum(np.asarray(f, dtype=float), 0.49 * SR)
    sos = signal.butter(order, f, btype={"lp": "low", "hp": "high", "bp": "band"}[kind], fs=SR, output="sos")
    return signal.sosfilt(sos, x, axis=0)


def peak_eq(x, f, gain_db, q=1.0):
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    al = np.sin(w) / (2 * q)
    b = [1 + al * a, -2 * np.cos(w), 1 - al * a]
    aa = [1 + al / a, -2 * np.cos(w), 1 - al / a]
    return signal.lfilter(np.array(b) / aa[0], np.array(aa) / aa[0], x, axis=0)


def shelf(x, f, gain_db, kind="high"):
    a = 10 ** (gain_db / 40)
    w = 2 * np.pi * f / SR
    cs, sn = np.cos(w), np.sin(w)
    al = sn / 2 * np.sqrt(2.0)
    sq = 2 * np.sqrt(a) * al
    if kind == "high":
        b = [a * ((a + 1) + (a - 1) * cs + sq), -2 * a * ((a - 1) + (a + 1) * cs), a * ((a + 1) + (a - 1) * cs - sq)]
        aa = [(a + 1) - (a - 1) * cs + sq, 2 * ((a - 1) - (a + 1) * cs), (a + 1) - (a - 1) * cs - sq]
    else:
        b = [a * ((a + 1) - (a - 1) * cs + sq), 2 * a * ((a - 1) - (a + 1) * cs), a * ((a + 1) - (a - 1) * cs - sq)]
        aa = [(a + 1) + (a - 1) * cs + sq, -2 * ((a - 1) + (a + 1) * cs), (a + 1) + (a - 1) * cs - sq]
    return signal.lfilter(np.array(b) / aa[0], np.array(aa) / aa[0], x, axis=0)


def sat(x, drive=1.5):
    return np.tanh(x * drive) / np.tanh(drive)


def fade(x, a=0.002, r=0.01):
    x = x.copy()
    na, nr = min(int(a * SR), len(x)), min(int(r * SR), len(x))
    if na > 0:
        w = np.linspace(0, 1, na)
        x[:na] = (x[:na].T * w).T
    if nr > 0:
        w = np.linspace(1, 0, nr)
        x[-nr:] = (x[-nr:].T * w).T
    return x


def stereo(x, p=0.0):
    """Equal power pan, p in [-1, 1]."""
    if x.ndim == 2:
        return x
    a = (p + 1) * np.pi / 4
    return np.stack([x * np.cos(a), x * np.sin(a)], axis=1)


def chorus(x, rate=0.6, depth=0.003, base=0.012, mix=0.5, phase=0.0):
    """Mono or stereo in, stereo out. Two modulated delay lines in quadrature."""
    xs = stereo(x, 0.0) if x.ndim == 1 else x
    n = len(xs)
    idx = np.arange(n, dtype=float)
    t = idx / SR
    out = np.empty_like(xs)
    for c in range(2):
        d = (base + depth * np.sin(2 * np.pi * rate * t + phase + c * np.pi / 2)) * SR
        wet = np.interp(idx - d, idx, xs[:, c], left=0.0)
        out[:, c] = xs[:, c] * (1 - mix * 0.5) + wet * mix
    return out


def delay_pingpong(x, time_s, fb=0.35, taps=5, lp=3500.0):
    """Stereo feedback delay returning only the wet signal."""
    xs = stereo(x, 0.0) if x.ndim == 1 else x
    d = int(time_s * SR)
    out = np.zeros_like(xs)
    src = xs.mean(axis=1)
    g = 1.0
    for k in range(1, taps + 1):
        src = butter(src, lp, "lp", 1)
        g *= fb if k > 1 else 1.0
        sh = np.zeros(len(src))
        if k * d < len(src):
            sh[k * d:] = src[: len(src) - k * d] * g
        out[:, (k + 1) % 2] += sh * 0.85
        out[:, k % 2] += sh * 0.25
    return out


def make_ir(t60, seed, predelay=0.012, bright=5000.0, lo_cut=250.0):
    r = rng(seed)
    n = int((t60 * 1.3 + predelay) * SR)
    t = np.arange(n) / SR
    nz = r.standard_normal((n, 2))
    lo = butter(nz, bright * 0.45, "lp", 2) * np.exp(-6.91 * t / t60)[:, None]
    hi = butter(nz, bright * 0.45, "hp", 2) * np.exp(-6.91 * t / (t60 * 0.45))[:, None]
    ir = butter(butter(lo + hi, bright, "lp", 2), lo_cut, "hp", 2)
    # sparse early reflections
    for k in range(9):
        p = int(r.uniform(0.003, 0.045) * SR)
        ir[p, r.integers(0, 2)] += r.uniform(0.5, 1.5) * (1 if r.random() > 0.5 else -1) * np.abs(ir).max() * 4
    ir = np.concatenate([np.zeros((int(predelay * SR), 2)), ir])
    ir /= np.sqrt((ir ** 2).sum(axis=0)).mean()
    return ir


def convolve(x, ir):
    xs = stereo(x, 0.0) if x.ndim == 1 else x
    out = np.stack([signal.fftconvolve(xs[:, c], ir[:, c])[: len(xs)] for c in range(2)], axis=1)
    return out


def warp(x, ratio):
    """Resample x with a time-varying playback ratio (array, 1.0 = unchanged)."""
    pos = np.concatenate([[0.0], np.cumsum(ratio)[:-1]])
    pos = pos[pos < len(x) - 1]
    return np.interp(pos, np.arange(len(x)), x)


@njit(cache=True)
def _env_follow(x, att, rel):
    n = len(x)
    out = np.empty(n)
    e = 0.0
    for i in range(n):
        v = abs(x[i])
        c = att if v > e else rel
        e = c * e + (1 - c) * v
        out[i] = e
    return out


def comp_gain(side, thresh_db, ratio, attack=0.01, release=0.12, knee=6.0):
    """Feed-forward compressor gain curve (linear) from a mono sidechain."""
    e = _env_follow(np.ascontiguousarray(side), math.exp(-1 / (attack * SR)), math.exp(-1 / (release * SR)))
    lev = 20 * np.log10(e + 1e-9)
    over = lev - thresh_db
    gr = np.where(over <= -knee / 2, 0.0,
                  np.where(over >= knee / 2, over * (1 - 1 / ratio),
                           (1 - 1 / ratio) * (over + knee / 2) ** 2 / (2 * knee)))
    return 10 ** (-gr / 20)


@njit(cache=True)
def _release(g, coef):
    n = len(g)
    out = np.empty(n)
    c = 1.0
    for i in range(n):
        if g[i] < c:
            c = g[i]
        else:
            c = coef * c + (1 - coef) * g[i]
        out[i] = c
    return out


def limiter_gain(x, ceiling_db=-1.2, lookahead=0.004, release=0.09):
    """Lookahead true-peak-aware limiter gain curve for stereo x."""
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    up = signal.resample_poly(x, 4, 1, axis=0)
    pk = np.abs(up).max(axis=1)
    pk = pk[: len(x) * 4].reshape(len(x), 4).max(axis=1)
    c = db(ceiling_db)
    g = np.minimum(1.0, c / np.maximum(pk, 1e-9))
    g = _release(g, math.exp(-1 / (release * SR)))
    w = int(lookahead * SR) | 1
    g = minimum_filter1d(g, 2 * w + 1, mode="nearest")
    g = uniform_filter1d(g, w, mode="nearest")
    return g
