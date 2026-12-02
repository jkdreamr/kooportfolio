#!/usr/bin/env python3
"""Koo: The World Premiere, soundtrack candidate B ("Paper Sky 2-Step").
132 BPM, G major pentatonic motif, lift to A major at bar 43. 58 bars = 105.45 s.
Usage: python3 make_track.py [out_dir]   (writes master WAV, stems, beatmap.json)
All sound is synthesized in synth.py. No samples.
"""
import json, os, sys
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
import scipy.signal as sg
from pedalboard import Pedalboard, Reverb, Compressor, HighpassFilter, Chorus, HighShelfFilter, LowShelfFilter, PeakFilter
import synth as S
from synth import SR, mtof

OUT = sys.argv[1] if len(sys.argv) > 1 else 'out'
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(132)

BPM = 132.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
S16 = BEAT / 4
NBARS = 58
N = int(round(NBARS * BAR * SR))
SWING = 0.20  # late 16ths land at 60 percent of the 8th
LIFT_BAR = 43


def T(bar, step=0.0, swing=SWING):
    i = np.floor(step / 2)
    u = step - 2 * i
    w = u * (1 + swing) if u < 1 else (1 + swing) + (u - 1) * (1 - swing)
    return ((bar - 1) * 16 + 2 * i + w) * S16


def G(bar, step=0.0):  # straight grid
    return ((bar - 1) * 16 + step) * S16


RIP = G(5)            # first downbeat
T_GAP0, T_GAP1 = G(26, 8), G(27)
T_PRE0, T_PRE1 = G(34, 14), G(35)
HIT = G(53)
OUTRO = G(54)

STEMS = ['drums', 'bass', 'harmony', 'lead', 'fx']
INST = {  # instrument -> stem
    'kick': 'drums', 'snare': 'drums', 'hats': 'drums', 'perc': 'drums', 'kperc': 'drums', 'world': 'drums', 'cym': 'drums',
    'bass': 'bass',
    'rhodes': 'harmony', 'stab': 'harmony', 'pad': 'harmony',
    'gaya': 'lead', 'pluck': 'lead', 'bell': 'lead', 'vox': 'lead', 'whistle': 'lead',
    'fx': 'fx', 'amb': 'fx',
}
buf, send = {}, {}
SC = []  # sidechain triggers (time, depth)


def layer_of(t):
    if t < RIP - 0.45:
        return 'intro'
    if t >= OUTRO - 0.05:
        return 'free'
    return 'main'


def _get(d, key):
    if key not in d:
        d[key] = np.zeros((N + SR * 4, 2), dtype=np.float32)
    return d[key]


def put(inst, sig, t, g=1.0, pan=0.0, a=0.0, b=0.0, d=0.0, layer=None):
    """Add a sound at time t. a/b/d = sends to room reverb, hall reverb, ping-pong delay."""
    layer = layer or layer_of(t)
    i0 = int(round(t * SR))
    if i0 < 0:
        sig = sig[-i0:]
        i0 = 0
    if sig.ndim == 1:
        th = (pan + 1) * np.pi / 4
        st = np.stack([sig * np.cos(th) * 1.414, sig * np.sin(th) * 1.414], axis=1)
    else:
        st = sig * np.array([min(1, 1 - pan), min(1, 1 + pan)])
    st = (st * g).astype(np.float32)
    n = min(len(st), N + SR * 4 - i0)
    _get(buf, (inst, layer))[i0:i0 + n] += st[:n]
    stem = INST[inst]
    for amt, k in ((a, 'A'), (b, 'B'), (d, 'D')):
        if amt > 0:
            _get(send, (stem, layer, k))[i0:i0 + n] += st[:n] * amt


def hum(ms=4.0):
    return rng.normal(0, ms / 1000.0)


def vv(v, spread=0.08):
    return v * (1 + rng.normal(0, spread))


# ------------------------------------------------------------------ harmony
PROG = [  # (bass midi, rhodes/stab voicing)
    (36, [52, 55, 59, 62]),   # Cmaj9
    (38, [54, 57, 59, 64]),   # D6/9
    (40, [55, 59, 62, 64]),   # Em7 (no F#: it rubbed against the motif's G)
    (35, [55, 57, 59, 62]),   # Gadd9/B
]
TONIC = (31, [55, 59, 62, 69])  # Gadd9, used transposed for the final hit


def tr(bar):
    return 2 if bar >= LIFT_BAR else 0


def chord_idx(bar):
    if 5 <= bar <= 12:
        return (bar - 5) % 4
    if bar == 13:
        return 2
    if bar == 14:
        return 1
    if 15 <= bar <= 30:
        return (bar - 15) % 4
    if bar in (31, 32):
        return 2
    if bar in (33, 34):
        return 1
    if 35 <= bar <= 50:
        return (bar - 35) % 4
    if bar == 51:
        return 0
    if bar == 52:
        return 1
    return 0


def chord(bar):
    r, v = PROG[chord_idx(bar)]
    return r + tr(bar), [n + tr(bar) for n in v]


# motif: (midi, start step within 2-bar phrase, length in 16ths)
MOTIF1 = [(76, 0, 2), (79, 2, 2), (81, 4, 6), (79, 10, 3), (86, 14, 6), (83, 20, 2), (81, 22, 8)]
MOTIF2 = [(76, 0, 2), (79, 2, 2), (81, 4, 6), (79, 10, 3), (76, 14, 6), (74, 20, 2), (79, 22, 10)]
COUNTER = [(83, 0, 6), (86, 6, 8), (88, 14, 14), (86, 32, 6), (83, 38, 8), (81, 46, 8), (79, 54, 10)]  # 4 bars


def motif(bar0, which, voice, inst, octave=0, g=1.0, pan=0.0, a=0.0, b=0.0, d=0.0, stretch=1.0, legato=0.9, notes=None, **kw):
    seq = notes if notes is not None else (MOTIF1 if which == 1 else MOTIF2)
    for i, (m, st, ln) in enumerate(seq):
        t = T(bar0, st * stretch) + hum(3)
        f = mtof(m + 12 * octave + tr(bar0))
        acc = 1.0 if st % 4 == 0 else 0.86
        k2 = dict(kw)
        if voice is S.gayageum and ln >= 6:   # long notes: scoop from a tone below, wide nonghyeon
            k2['slide'] = -2.0
            k2['vib'] = max(k2.get('vib', 18), 45)
            k2['vib_delay'] = 0.14
        put(inst, voice(f, ln * stretch * S16 * legato, vv(acc, 0.09), **k2), t, g, pan, a, b, d)


# ------------------------------------------------------------------ drums
KICK = [S.kick(1.0), S.kick(1.0, f0=46), S.kick(1.0, f0=48)]
SNR = [S.snare(1.0, tune=tn) for tn in (1.0, 1.02, 0.98, 1.01)]
GHOST = [S.snare(1.0, tune=1.12, tail=0.06) for _ in range(4)]
CLAP = [S.clap() for _ in range(3)]
HATC = [S.hat(1.0, 0.022) for _ in range(6)]
HATM = [S.hat(1.0, 0.045) for _ in range(4)]
HATO = [S.hat(1.0, 0.16) for _ in range(3)]
SHK = [S.shaker() for _ in range(6)]
RIM = S.rim()
KUNG, DEOK, BUK = S.janggu_kung(), S.janggu_deok(), S.buk()
pick = lambda L: L[rng.integers(len(L))]


def k_(bar, step, v=1.0, sc=0.6):
    t = T(bar, step)
    put('kick', pick(KICK), t, 0.92 * v)
    SC.append((t, sc * min(v, 1.0)))


def sn_(bar, step, v=1.0, clap=0.55):
    t = T(bar, step) + hum(2)
    put('snare', pick(SNR), t, 0.8 * v, a=0.10, b=0.03)
    if clap:
        put('snare', pick(CLAP), t - 0.004, clap * v, a=0.12)


def gh_(bar, step, v=0.3):
    put('snare', pick(GHOST), T(bar, step) + hum(4), vv(v, 0.15), pan=0.08, a=0.08)


def hat_(bar, step, v=1.0, kind='c', pan=0.22):
    L = {'c': HATC, 'm': HATM, 'o': HATO}[kind]
    put('hats', pick(L), T(bar, step) + hum(3), vv(0.55 * v, 0.1), pan=pan + rng.normal(0, 0.05), a=0.04)


def shk_(bar, v=1.0, steps=range(16)):
    for s in steps:
        acc = (1.0, 0.45, 0.7, 0.5)[s % 4]
        put('perc', pick(SHK), T(bar, s) + hum(4) - 0.006, vv(0.5 * v * acc, 0.12), pan=-0.35, a=0.05)


def rim_(bar, step, v=1.0):
    put('perc', RIM, T(bar, step) + hum(2), 0.6 * v, pan=0.3, a=0.15, d=0.12)


def jang(bar, step, kind, v=1.0):
    t = T(bar, step) + hum(3)
    if kind in ('kung', 'deong'):
        put('kperc', KUNG, t, 0.8 * v, pan=-0.25, a=0.12)
    if kind in ('deok', 'deong'):
        put('kperc', DEOK, t, 0.75 * v, pan=0.3, a=0.15)
    if kind == 'gideok':
        put('kperc', DEOK, t - 0.045, 0.35 * v, pan=0.3, a=0.15)
        put('kperc', DEOK, t, 0.75 * v, pan=0.3, a=0.15)
    if kind == 'buk':
        put('kperc', BUK, t, 0.85 * v, pan=0.0, a=0.18, b=0.05)


def groove(bar, style, var=0, v=1.0, fill=None):
    alt = (bar % 2 == 0)
    if style == 'light':
        shk_(bar, 0.7 * v)
        for s in (2, 6, 10, 14):
            hat_(bar, s, 0.6 * v)
        rim_(bar, 4, 0.7)
        rim_(bar, 12, 0.8)
        if alt:
            rim_(bar, 15, 0.45)
        return
    if style in ('2step', 'full'):
        k_(bar, 0)
        k_(bar, 10, 0.92)
        if alt:
            k_(bar, 7, 0.6, sc=0.3)
        if var == 1 or (style == 'full' and alt):
            k_(bar, 15, 0.55, sc=0.25)
        if fill != 'drop':
            sn_(bar, 4)
            sn_(bar, 12)
        for s, gv in ((7, 0.22), (9, 0.3), (15, 0.26)) if not alt else ((3, 0.2), (9, 0.26), (13, 0.2)):
            gh_(bar, s, gv * v)
        for s in (2, 6, 10, 14):
            hat_(bar, s, 0.95 * v, 'm' if s != 14 or not alt else 'o')
        for s in (1, 3, 5, 7, 9, 11, 13, 15):
            if rng.uniform() < (0.75 if style == 'full' else 0.5):
                hat_(bar, s, 0.38 * v)
        if style == 'full':
            for s in (0, 4, 8, 12):
                hat_(bar, s, 0.5 * v)
            rim_(bar, 11 if alt else 3, 0.5)
        shk_(bar, (0.8 if style == 'full' else 0.6) * v)
    if style == '4x4':
        for s in (0, 4, 8, 12):
            k_(bar, s, 1.0 if s in (0, 8) else 0.9)
        k_(bar, 10 if not alt else 7, 0.6, sc=0.25)
        if alt:
            k_(bar, 15, 0.5, sc=0.2)
        sn_(bar, 4, 1.0, clap=0.7)
        sn_(bar, 12, 1.0, clap=0.7)
        for s, gv in ((7, 0.26), (9, 0.32), (15, 0.3)) if not alt else ((3, 0.24), (9, 0.3), (13, 0.26), (14, 0.2)):
            gh_(bar, s, gv)
        for s in (2, 6, 10, 14):
            hat_(bar, s, 0.72 * v, 'o')
        for s in range(16):
            if s % 4 != 2:
                hat_(bar, s, (0.5 if s % 2 == 0 else 0.36) * v)
        shk_(bar, 0.9 * v)
        jang(bar, 3, 'deok', 0.5)
        jang(bar, 6, 'kung', 0.5)
        jang(bar, 11, 'gideok', 0.55)
        jang(bar, 14, 'deok', 0.45)
    if fill == 'roll':  # ghost-snare run into the next bar
        for s, gv in ((12.5, 0.3), (13, 0.4), (13.5, 0.35), (14, 0.5), (14.5, 0.45), (15, 0.65), (15.5, 0.6)):
            put('snare', pick(GHOST), G(bar, s), gv, a=0.1)
        k_(bar, 14, 0.7, sc=0.3)


def approach(nr):
    """Diatonic note just below the next root (G major before the lift, A major after)."""
    scale = {(p + (2 if LIFTED[0] else 0)) % 12 for p in (7, 9, 11, 0, 2, 4, 6)}
    n = nr - 1
    while n % 12 not in scale:
        n -= 1
    return n


LIFTED = [False]


def bassline(bar, style='garage', v=1.0, grit=1.0, tone=1.0):
    r, _ = chord(bar)
    nr = chord(bar + 1)[0] if bar < 52 else TONIC[0] + 2
    LIFTED[0] = bar >= LIFT_BAR
    if style == 'long':
        notes = [(0, 14, r, 0.8)]
    elif style == 'garage':
        notes = [(0, 2.6, r, 1.0), (3, 1.6, r, 0.85), (6, 1.2, r + 12, 0.8), (10, 2.6, r, 1.0), (14, 1.4, r + 7, 0.8)]
        if bar % 2 == 0:
            notes = [(0, 2.6, r, 1.0), (3, 1.6, r, 0.85), (7, 0.9, r + 12, 0.75), (8, 1.4, r + 7, 0.8), (10, 2.6, r, 1.0), (13, 0.9, r + 12, 0.7), (15, 0.9, approach(nr), 0.75)]
    elif style == 'drive':  # climax: pumping off-beat 8ths plus octave pops
        notes = [(0, 1.6, r, 1.0), (2, 1.5, r, 0.9), (4, 1.2, r + 12, 0.7), (6, 1.5, r, 0.9), (8, 1.4, r, 0.95), (10, 1.5, r, 0.9), (12, 1.2, r + 12, 0.7), (14, 1.3, r + 7, 0.85)]
        if bar % 2 == 0:
            notes[-1] = (14, 0.9, r + 7, 0.85)
            notes.append((15, 0.9, approach(nr), 0.8))
    elif style == 'roll':  # train: steady 8ths, root/octave
        notes = [(s, 1.5, r + (12 if s % 8 == 6 else 0), 0.9 if s % 4 == 0 else 0.7) for s in range(0, 16, 2)]
    elif style == 'sparse':
        notes = [(0, 5, r, 1.0), (10, 3, r, 0.8)] if bar % 2 else [(0, 5, r, 1.0), (10, 1.5, r + 12, 0.7), (13, 2.5, r + 7, 0.75)]
    prev = None
    for st, ln, m, vel in notes:
        f = mtof(m)
        put('bass', S.bass(f, ln * S16, vel * v, glide_from=prev if (prev and abs(m - 0) and rng.uniform() < 0.5) else None, grit=grit, tone=tone), T(bar, st), 1.0)
        prev = f


def stabs(bar, steps=(3, 6, 11, 14), v=1.0, bright=1.0, octs=(0,), d=0.18):
    _, vo = chord(bar)
    for s in steps:
        fr = [mtof(n + 12 * o) for o in octs for n in vo]
        put('stab', S.stab(fr, 1.3 * S16, vv(v * (1.0 if s in (3, 11) else 0.8)), bright=bright), T(bar, s) + hum(2), 1.0, a=0.12, d=d)


def keys(bar, hits=((0, 6, 0.75), (10, 4, 0.6)), v=1.0, top=False, b=0.12, d=0.0):
    _, vo = chord(bar)
    for st, ln, vel in hits:
        for i, n in enumerate(vo + ([vo[-1] + 12] if top else [])):
            put('rhodes', S.rhodes(mtof(n), ln * S16, vv(vel * v, 0.06)), T(bar, st) + i * 0.006 + hum(3), 1.0, pan=(i - 1.5) * 0.18, a=0.12, b=b, d=d)


def pads(bar0, nbars, v=1.0, octs=(0, 1)):
    for bar in range(bar0, bar0 + nbars):
        _, vo = chord(bar)
        fr = [mtof(n + 12 * o) for o in octs for n in vo]
        put('pad', S.pad(fr, BAR * 1.02, v), G(bar) - 0.05, 1.0, b=0.25)


def vox(bar, step, m, ln=2.0, v=1.0, pan=0.0, d=0.3):
    put('vox', S.koo_vox(mtof(m + tr(bar)), ln * S16, v), T(bar, step) - 0.042, 1.0, pan=pan, a=0.2, b=0.12, d=d)


def wet(sig, room=0.8, damp=0.4):
    x = np.concatenate([sig, np.zeros((SR * 3, 2))]).astype(np.float32)
    return Pedalboard([Reverb(room_size=room, damping=damp, wet_level=1.0, dry_level=0.25, width=1.0)])(x.T, SR).T


def rev_swell(t_end, sig, g=1.0, dur=None, inst='fx', b=0.0):
    """Reverse a reverberated sound so it swells into t_end."""
    if sig.ndim == 1:
        sig = S.stereo(sig)
    w = wet(sig)[::-1]
    if dur:
        w = w[-int(dur * SR):]
    n = len(w)
    w = w * (np.linspace(0, 1, n) ** 2)[:, None]
    w[-int(0.01 * SR):] *= np.linspace(1, 0, int(0.01 * SR))[:, None]
    put(inst, w, t_end - n / SR, g, b=b, layer=layer_of(t_end - 0.2))


def crash_(t, v=1.0):
    put('cym', S.crash(1.0), t, 0.55 * v, a=0.1, b=0.1)


def render_phrase(which, voice, octave, trn=0, stretch=1.0, **kw):
    seq = MOTIF1 if which == 1 else MOTIF2
    out = np.zeros(int((32 * stretch * S16 + 2) * SR))
    for m, st, ln in seq:
        x = voice(mtof(m + 12 * octave + trn), ln * stretch * S16, 0.9, **kw)
        i = int(st * stretch * S16 * SR)
        out[i:i + len(x)] += x[:len(out) - i]
    return out


# ================================================================== ARRANGEMENT
# ---- bars 1-4: cold open (white page, pencil, two soft notes, rip, hole)
put('amb', S.room_tone(RIP - 0.45), 0.0, 1.0, layer='intro')
for t0, du in ((0.9, 0.42), (1.45, 0.30), (2.05, 0.55), (2.75, 0.5), (3.9, 0.35), (4.35, 0.6)):
    put('amb', S.pencil_stroke(du), t0, 1.0, pan=-0.3 + 0.12 * t0, a=0.1, layer='intro')
put('bell', S.bell(mtof(76), 1.6, 0.6), G(2, 8), 0.5, pan=-0.15, b=0.6, layer='intro')
put('rhodes', S.rhodes(mtof(64), 2.0, 0.35), G(2, 8), 0.7, b=0.5, layer='intro')
put('bell', S.bell(mtof(81), 1.6, 0.6), G(3, 8), 0.5, pan=0.15, b=0.6, layer='intro')
put('rhodes', S.rhodes(mtof(69), 2.0, 0.35), G(3, 8), 0.7, b=0.5, layer='intro')
RIP_START = RIP - 1.42
put('fx', S.paper_rip(0.9), RIP_START, 0.9, a=0.05, layer='intro')
INTRO_CHOKE = RIP - 0.50   # real hole of silence: 0.5 s

# ---- bar 5: first downbeat
k_(5, 0, 1.1, sc=0.8)
put('kperc', BUK, RIP, 0.9, a=0.2, b=0.15)
crash_(RIP, 1.0)
put('bass', S.bass(mtof(24), 1.2, 0.9, glide_from=mtof(36), tone=0.6), RIP, 0.9)

# ---- bars 5-14: discovery
for bar in range(5, 9):
    groove(bar, 'light')
    keys(bar, hits=((0, 12, 0.7),), b=0.2)
    if bar > 5:
        bassline(bar, 'long', 0.75, tone=0.6)
for bar in (5, 7):
    w = 1 if bar == 5 else 2
    motif(bar, w, S.gayageum, 'gaya', octave=-1, g=1.0, a=0.2, b=0.12, d=0.12)
    motif(bar, w, S.bell, 'bell', octave=0, g=0.35, pan=0.2, b=0.25)
k_(8, 10, 0.7, sc=0.3)
k_(8, 14, 0.8, sc=0.3)
gh_(8, 13, 0.3); gh_(8, 15, 0.45)
pads(5, 10, 0.8)
for bar in range(9, 13):
    groove(bar, '2step', fill='roll' if bar == 12 else None)
    bassline(bar, 'garage', 0.9)
    keys(bar, hits=((0, 5, 0.7), (7, 2, 0.5), (10, 4, 0.6)))
    if bar >= 11:
        stabs(bar, (3, 11), 0.6, bright=0.6)
for bar in (9, 11):
    w = 1 if bar == 9 else 2
    motif(bar, w, S.gayageum, 'gaya', octave=-1, g=0.95, a=0.2, b=0.1, d=0.12)
    motif(bar, w, S.pluck_lead, 'pluck', octave=0, g=0.55, a=0.15, b=0.1, d=0.2, bright=0.7)
vox(12, 12, 69, 2.5, 0.8, pan=-0.2)
# bars 13-14: lift into exploration
groove(13, '2step', var=1)
bassline(13, 'garage', 0.9); keys(13, top=True); stabs(13, (3, 6, 11, 14), 0.7, bright=0.8)
k_(14, 0); k_(14, 6, 0.8, sc=0.4); sn_(14, 4)
for s in range(16):
    hat_(14, s, 0.4 + 0.03 * s)
for s, kind, v_ in ((8, 'deong', 0.8), (10, 'deok', 0.6), (11, 'deok', 0.5), (12, 'kung', 0.8), (13, 'deok', 0.7), (14, 'gideok', 0.9), (15, 'deok', 0.9), (15.5, 'deok', 1.0)):
    jang(14, s, kind, v_)
bassline(14, 'garage', 0.9); keys(14, hits=((0, 7, 0.75),), top=True); stabs(14, (3, 6), 0.7, bright=0.9)
motif(13, 1, S.gayageum, 'gaya', octave=-1, g=0.95, a=0.2, b=0.1, d=0.12)
motif(13, 1, S.pluck_lead, 'pluck', octave=0, g=0.65, a=0.15, b=0.1, d=0.2)
rev_swell(G(15), S.crash(1.0, 1.4), 0.5, dur=1.6)

# ---- bars 15-18: exploration, full groove
crash_(G(15), 0.8)
for bar in range(15, 19):
    groove(bar, 'full', fill='roll' if bar == 18 else None)
    bassline(bar, 'garage', 1.0)
    stabs(bar, (3, 6, 11, 14), 0.85, bright=1.0)
    keys(bar, hits=((0, 5, 0.6), (10, 4, 0.5)))
pads(15, 4, 0.8)
for bar in (15, 17):
    w = 1 if bar == 15 else 2
    motif(bar, w, S.pluck_lead, 'pluck', octave=0, g=0.9, a=0.15, b=0.1, d=0.22)
    motif(bar, w, S.gayageum, 'gaya', octave=-1, g=0.7, a=0.15, b=0.08)
    motif(bar, w, S.bell, 'bell', octave=1, g=0.22, pan=-0.2, b=0.2)
vox(16, 12, 69, 1.5, 0.8, pan=0.25); vox(16, 14, 71, 2, 0.8, pan=-0.25)
vox(18, 13, 67, 1, 0.75, pan=0.2); vox(18, 14, 69, 1, 0.8, pan=-0.2); vox(18, 15, 71, 1, 0.85)

# ---- bars 19-22: basketball half-time. Ball = kick, squeaks = hats, clap on 3.
BOUNCES = []


def bounce(bar, step, v=1.0, pitch=1.0, sc=0.5, swing=SWING):
    t = T(bar, step, swing)
    BOUNCES.append(round(float(t), 6))
    put('world', S.ball_bounce(1.0, pitch), t, 0.95 * v, a=0.14)
    SC.append((t, sc * min(v, 1)))

SQ = [(2, 2500, True, 0.8), (5, 3100, False, 0.6), (7, 2700, True, 0.5), (11, 2900, True, 0.8), (13, 3300, False, 0.55), (14, 2600, True, 0.7)]
for bar in range(19, 23):
    last = bar == 22
    bounce(bar, 0, 1.0)
    bounce(bar, 3, 0.55, 1.06, sc=0.25)
    if not last:
        bounce(bar, 10, 0.8, 1.02, sc=0.4)
        if bar % 2 == 0:
            bounce(bar, 13, 0.5, 1.08, sc=0.2)
    put('snare', pick(CLAP), T(bar, 8), 0.75, a=0.25, b=0.1)
    put('perc', RIM, T(bar, 8), 0.7, pan=0.2, a=0.2)
    for st, f, up, v_ in SQ:
        if last and st > 7:
            continue
        if rng.uniform() < 0.85:
            put('world', S.squeak(1.0, f * rng.uniform(0.95, 1.05), rng.uniform(0.06, 0.11), up), T(bar, st) + hum(5), 0.8 * v_, pan=rng.uniform(-0.6, 0.6), a=0.25)
    bassline(bar, 'sparse', 0.95, tone=0.7)
    keys(bar, hits=((3, 3, 0.7), (11, 3, 0.6)) if not last else ((3, 3, 0.7),), top=False, b=0.2, d=0.12)
motif(19, 1, S.gayageum, 'gaya', octave=-1, g=1.0, a=0.2, b=0.15, d=0.2)
motif(21, 2, S.gayageum, 'gaya', octave=-1, g=1.0, a=0.2, b=0.15, d=0.2, notes=MOTIF2[:4])
motif(19, 1, S.bell, 'bell', octave=0, g=0.3, b=0.25)
# accelerating dribble into the train
for st, v_, p_ in ((8, 0.9, 1.0), (10.6, 0.8, 1.04), (12.4, 0.7, 1.08), (13.7, 0.62, 1.12), (14.6, 0.55, 1.16), (15.2, 0.5, 1.2), (15.65, 0.45, 1.24)):
    bounce(22, st, v_, p_, sc=0.2, swing=0)
put('world', S.net_swish(), G(22, 12.5), 0.6, pan=0.3, b=0.2)
pads(19, 4, 0.55)

# ---- bars 23-26 (first half): train. Wheel clack da-dum is the percussion.
put('fx', S.train_horn(1.25, (62, 69)), G(23) - 0.02, 1.0, pan=-0.2, b=0.35, d=0.2)
crash_(G(23), 0.5)
rum = S.lp(np.cumsum(S.noise(int(3.5 * BAR * SR))) * 0.003, 110)
rum = S.hp(rum, 35) * (0.7 + 0.3 * np.sin(2 * np.pi * (1 / BEAT) * np.arange(len(rum)) / SR))
put('fx', S.fade(rum / np.abs(rum).max(), 0.3, 0.3), G(23), 0.10)
for bar in range(23, 27):
    half = bar == 26
    for beat in range(4 if not half else 2):
        s = beat * 4
        acc = 1.0 if beat % 2 == 0 else 0.8
        put('world', S.rail_clack(1.0, 0.94), G(bar, s), 0.9 * acc, pan=-0.3, a=0.12)
        put('world', S.rail_clack(1.0, 1.07), G(bar, s + 1.05), 0.72 * acc, pan=0.3, a=0.12)
        k_(bar, s, 0.72 if beat % 2 == 0 else 0.55, sc=0.4)
        hat_(bar, s + 2, 0.7, 'o', pan=0.0)
    if half:
        continue
    shk_(bar, 0.7)
    bassline(bar, 'roll', 0.9, tone=0.9)
    keys(bar, hits=((0, 3, 0.55), (10, 3, 0.5)), d=0.1)
bassline(26, 'sparse', 0.9)
keys(26, hits=((0, 6, 0.7),), top=True)
pads(23, 3, 0.8)
motif(23, 1, S.whistle_lead, 'whistle', octave=0, g=0.8, b=0.3, d=0.25, legato=1.0)
motif(25, 2, S.whistle_lead, 'whistle', octave=0, g=0.8, b=0.3, d=0.25, legato=1.0, notes=MOTIF2[:6])
motif(23, 1, S.gayageum, 'gaya', octave=-1, g=0.9, a=0.2, b=0.1)
motif(25, 2, S.gayageum, 'gaya', octave=-1, g=0.9, a=0.2, b=0.1, notes=MOTIF2[:6])

# ---- bar 26 beats 3-4: gap for the station chime (placeholder original chime on the fx stem)
for i, m in enumerate((86, 83, 79, 86)):
    put('fx', S.bell(mtof(m), 0.5, 0.5), G(26, 8 + i * 1.75) + 0.03, 0.42, pan=(-0.2, 0.2)[i % 2], b=0.5, layer='free')

# ---- bars 27-30: subway / Seoul. Gayageum motif with nonghyeon, janggu and buk in the kit.
crash_(G(27), 0.7)
jang(27, 0, 'buk', 1.0)
for bar in range(27, 31):
    last = bar == 30
    groove(bar, '2step', var=1)
    pat = [(0, 'kung', 0.9), (3, 'deok', 0.8), (6, 'kung', 0.7), (7, 'deok', 0.45), (9, 'deok', 0.5), (11, 'gideok', 0.8), (14, 'deok', 0.7)]
    if bar % 2 == 0:
        pat += [(13, 'kung', 0.6), (15, 'deok', 0.55)]
    if last:
        pat = [p for p in pat if p[0] < 8] + [(8 + i * 0.5, 'deok' if i % 3 else 'deong', 0.35 + 0.045 * i) for i in range(16)]
        jang(bar, 8, 'buk', 0.8); jang(bar, 12, 'buk', 0.9); jang(bar, 14, 'buk', 1.0)
    for s, kd, v_ in pat:
        jang(bar, s, kd, v_)
    bassline(bar, 'garage', 1.0, grit=1.2)
    stabs(bar, (3, 11), 0.6, bright=0.8)
    keys(bar, hits=((0, 5, 0.55),))
pads(27, 4, 0.7)
for bar in (27, 29):
    w = 1 if bar == 27 else 2
    motif(bar, w, S.gayageum, 'gaya', octave=0, g=1.0, a=0.22, b=0.14, d=0.2, vib=38, vib_rate=6.0, bend=-1.0, vib_delay=0.1)
    motif(bar, w, S.gayageum, 'gaya', octave=-1, g=0.8, pan=-0.2, a=0.2, b=0.1, vib=30, bend=-1.0)
    vox(28, 12, 71, 1.5, 0.8, pan=-0.25); vox(28, 14, 69, 2, 0.8, pan=0.25)

# ---- bars 31-34: breakdown. No drums. Motif slow, filter opens, reversed motif and janggu roll rise.
jang(31, 0, 'buk', 1.0)
put('bass', S.bass(mtof(28), 2.5, 0.8, tone=0.5), G(31), 0.9)
pads(31, 4, 1.25, octs=(0, 1))
for bar in (31, 33):
    keys(bar, hits=((0, 28, 0.55),), top=True, b=0.4)
motif(31, 1, S.gayageum, 'gaya', octave=-1, g=1.1, a=0.2, b=0.35, d=0.25, stretch=2.0, vib=30, bend=-0.9)
motif(31, 1, S.bell, 'bell', octave=0, g=0.3, b=0.4, stretch=2.0)
rev_swell(T_PRE0, render_phrase(1, S.gayageum, 0), 0.75, dur=2.6 * BAR, inst='gaya')
rev_swell(T_PRE0, render_phrase(1, S.pluck_lead, 1)[:, 0] if False else render_phrase(1, S.bell, 1), 0.35, dur=2.0 * BAR, inst='bell')
# accelerating janggu roll (hwimori feel) instead of a riser
tcur, gap, i = G(33), BEAT, 0
while tcur < T_PRE0 - 0.02:
    prog = (tcur - G(33)) / (T_PRE0 - G(33))
    put('kperc', DEOK if i % 2 else KUNG, tcur, 0.25 + 0.6 * prog, pan=0.3 if i % 2 else -0.3, a=0.2, b=0.1)
    gap = max(S16 * 0.5, gap * 0.86)
    tcur += gap; i += 1
put('bass', S.bass(mtof(26), 2 * BAR - 0.5, 0.8, tone=0.5), G(33), 0.9)

# ---- bars 35-42: climax A
def climax_bar(bar, style, lead_g=1.0):
    groove(bar, style, fill='roll' if bar % 4 == 2 and bar not in (42,) else None)
    bassline(bar, 'drive' if style == '4x4' else 'garage', 1.0, grit=1.25, tone=1.15)
    stabs(bar, (3, 6, 11, 14), 0.85, bright=1.05, octs=(0, 1))
    keys(bar, hits=((0, 5, 0.6), (10, 4, 0.5)), top=True)

crash_(G(35), 1.0)
jang(35, 0, 'buk', 1.0)
for bar in range(35, 43):
    climax_bar(bar, 'full')
    for s, kd, v_ in ((3, 'deok', 0.5), (6, 'kung', 0.5), (11, 'gideok', 0.55), (14, 'deok', 0.45)):
        jang(bar, s, kd, v_)
pads(35, 8, 0.9)
crash_(G(39), 0.6)
for bar in (35, 37, 39, 41):
    w = 1 if bar in (35, 39) else 2
    motif(bar, w, S.pluck_lead, 'pluck', octave=0, g=1.0, a=0.15, b=0.1, d=0.22, bright=1.2)
    motif(bar, w, S.pluck_lead, 'pluck', octave=1, g=0.14, a=0.15, b=0.12, d=0.2, bright=0.8)
    motif(bar, w, S.gayageum, 'gaya', octave=0, g=0.8, a=0.15, b=0.08, vib=10)
    motif(bar, w, S.bell, 'bell', octave=1, g=0.15, pan=0.25, b=0.2)
vox(36, 12, 69, 1.5, 0.85, pan=0.25); vox(36, 14, 71, 2, 0.85, pan=-0.25)
vox(38, 13, 67, 1, 0.8, pan=0.2); vox(38, 14, 69, 1, 0.8, pan=-0.2); vox(38, 15, 71, 1, 0.85)
vox(40, 12, 69, 1.5, 0.85, pan=-0.25); vox(40, 14, 74, 2, 0.85, pan=0.25)
# bar 42: pentatonic run up a whole tone into the lift
for i, m in enumerate((67, 69, 71, 74, 76, 79, 81, 83)):
    put('pluck', S.pluck_lead(mtof(m + (1 if i > 5 else 0) * 0), 1.2 * S16, 0.7 + 0.04 * i), G(42, 8 + i), 0.6, pan=-0.4 + 0.1 * i, a=0.15, d=0.2)
for i in range(8):
    put('snare', pick(GHOST), G(42, 12 + i * 0.5), 0.3 + 0.06 * i, a=0.1)
rev_swell(G(43), S.crash(1.0, 1.4), 0.55, dur=1.8)

# ---- bars 43-52: climax B, key lift to A, four-on-the-floor, counter-melody
crash_(G(43), 1.0)
jang(43, 0, 'buk', 1.0)
for bar in range(43, 53):
    climax_bar(bar, '4x4')
pads(43, 10, 1.0)
crash_(G(47), 0.6); crash_(G(51), 0.8)
for bar in (43, 45, 47, 49):
    w = 1 if bar in (43, 47) else 2
    motif(bar, w, S.pluck_lead, 'pluck', octave=0, g=1.0, a=0.15, b=0.1, d=0.22, bright=1.3)
    motif(bar, w, S.pluck_lead, 'pluck', octave=1, g=0.3, a=0.15, b=0.12, d=0.2, bright=1.0)
    motif(bar, w, S.gayageum, 'gaya', octave=0, g=0.8, a=0.15, b=0.08, vib=26)
    motif(bar, w, S.bell, 'bell', octave=1, g=0.16, pan=0.25, b=0.2)
for bar in (43, 47):
    prev = None
    for m, st, ln in COUNTER:
        f = mtof(m + 2)
        put('whistle', S.whistle_lead(f, ln * S16, 0.9, glide_from=prev), T(bar, st), 0.6, pan=-0.15, b=0.3, d=0.2)
        put('vox', S.koo_vox(mtof(m + 2 - 12), ln * S16, 0.6), T(bar, st) - 0.042, 0.55, pan=0.2, b=0.3)
        prev = f
vox(44, 13, 71, 1, 0.8, pan=0.2); vox(46, 12, 69, 1.5, 0.85, pan=-0.25); vox(46, 14, 71, 2, 0.85, pan=0.25)
vox(50, 13, 67, 1, 0.8, pan=0.2); vox(50, 14, 69, 1, 0.8, pan=-0.2); vox(50, 15, 71, 1, 0.85)
# bars 51-52: run-out. Motif head twice, then a two-octave pentatonic climb to the hit.
motif(51, 1, S.pluck_lead, 'pluck', octave=0, g=1.0, a=0.15, d=0.2, bright=1.3, notes=MOTIF1[:4])
motif(51, 1, S.gayageum, 'gaya', octave=0, g=0.8, a=0.15, notes=MOTIF1[:4])
RUN = (64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88, 91, 93, 95, 98, 100)
for i, m in enumerate(RUN):
    put('pluck', S.pluck_lead(mtof(m + 2 - 12), 1.3 * S16, 0.7 + 0.02 * i, bright=1.3), G(52, i), 0.75, pan=-0.5 + i / 15.0, a=0.15, d=0.15)
    put('gaya', S.gayageum(mtof(m + 2 - 12), 0.2, 0.8), G(52, i), 0.6, pan=0.5 - i / 15.0, a=0.15)
for i in range(16):
    put('snare', pick(GHOST if i < 12 else SNR), G(52, 8 + i * 0.5), 0.25 + 0.045 * i, a=0.1)
    jang(52, 8 + i * 0.5, 'deok' if i % 2 else 'kung', 0.3 + 0.04 * i)

# ---- bar 53: final hit, then an abrupt stop
k_(53, 0, 1.15, sc=0.0)
put('kperc', BUK, HIT, 1.0, a=0.2)
put('snare', pick(CLAP), HIT, 0.7, a=0.2)
put('cym', S.crash(1.0, 0.9), HIT, 0.5)
put('bass', S.bass(mtof(TONIC[0] + 2), 0.30, 1.0, grit=1.2), HIT, 1.0)
put('stab', S.stab([mtof(n + 2 + 12 * o) for o in (0, 1) for n in TONIC[1]], 0.3, 1.0, bright=1.5), HIT, 1.2)
put('pluck', S.pluck_lead(mtof(81), 0.3, 1.0, bright=1.4), HIT, 1.0)
HIT_CHOKE = HIT + 0.30

# ---- bars 54-58: resolution. Last three motif notes alone, one final soft note, page tone for the loop.
for (bar, st), m, v_, vib in (((54, 0), 66, 0.75, 14), ((54, 8), 64, 0.7, 14), ((55, 0), 69, 0.8, 34)):
    put('gaya', S.gayageum(mtof(m), 1.6, v_, vib=vib, bend=-0.8), G(bar, st), 1.0, a=0.2, b=0.5, layer='free')
FINAL_NOTE = G(56)
put('rhodes', S.rhodes(mtof(69), 4.0, 0.4), FINAL_NOTE, 0.9, b=0.6, layer='free')
put('rhodes', S.rhodes(mtof(57), 4.0, 0.3), FINAL_NOTE, 0.6, b=0.5, layer='free')
put('bell', S.bell(mtof(81), 2.0, 0.4), FINAL_NOTE, 0.3, b=0.6, layer='free')
rt = S.room_tone(G(59) - OUTRO)
rt *= np.minimum(np.arange(len(rt)) / (2.0 * SR), 1)[:, None]
put('amb', rt, OUTRO, 1.0, layer='free')
put('amb', S.pencil_stroke(0.5), G(57, 4), 0.8, pan=-0.2, a=0.1, layer='free')

# ================================================================== MIX
tfull = np.arange(N + SR * 4) / SR


def bars_curve(points):
    """points: [(bar, value)] -> per-sample curve (linear in bars)."""
    return np.interp(tfull, [G(b) for b, _ in points], [v for _, v in points])


def sidechain_curve():
    c = np.ones(len(tfull))
    for t0, depth in SC:
        if depth <= 0:
            continue
        i0 = int(t0 * SR)
        n = int(0.45 * SR)
        tt_ = np.arange(n) / SR
        shape = 1 - depth * np.exp(-tt_ / 0.11) * np.minimum(1, tt_ / 0.004 + 0.3)
        seg = c[i0:i0 + n]
        c[i0:i0 + n] = np.minimum(seg, shape[:len(seg)])
    return c


SCC = sidechain_curve()
SC_DEPTH = {'bass': 0.75, 'pad': 1.0, 'stab': 0.55, 'rhodes': 0.5, 'pluck': 0.2, 'whistle': 0.3}

PAD_CUT = bars_curve([(1, 800), (5, 900), (9, 1500), (13, 2500), (15, 3200), (19, 1100), (23, 2200), (27, 1800), (30.9, 2400), (31, 350), (33, 900), (34.8, 9000), (35, 4200), (43, 6000), (53, 8000)])
STAB_CUT = bars_curve([(1, 1500), (11, 1500), (15, 4500), (19, 5000), (27, 2600), (31, 3000), (35, 5500), (41, 6500), (43, 6000), (51, 7500), (53, 9000)])


def inst_fx(name, x):
    if name == 'pad':
        x = S.sweep_lp(x.astype(np.float64), PAD_CUT)
        x = Pedalboard([Chorus(rate_hz=0.3, depth=0.3, centre_delay_ms=9, mix=0.4)])(x.T.astype(np.float32), SR).T
        x = S.hp(x, 260)
    elif name == 'stab':
        x = S.sweep_lp(x.astype(np.float64), STAB_CUT)
        x = S.hp(x, 220)
    elif name == 'rhodes':
        x = Pedalboard([Chorus(rate_hz=0.8, depth=0.2, centre_delay_ms=7, mix=0.3)])(x.T.astype(np.float32), SR).T
        trem = 0.12 * np.sin(2 * np.pi * (1 / (BEAT * 1.5)) * tfull)
        x = x * np.stack([1 + trem, 1 - trem], axis=1)
        x = S.hp(x, 190) * 0.62
    elif name == 'hats':
        x = S.lp(S.hp(x, 5000), 11500) * 0.62
    elif name == 'gaya':
        x = S.hp(x, 150) * 1.3
    elif name == 'pluck':
        x = S.lp(S.hp(x, 200), 8000) * 0.95
    elif name in ('bell', 'vox', 'whistle'):
        x = S.hp(x, 200)
    elif name == 'bass':
        x = x * 1.05
        m = x.mean(axis=1)
        m = np.tanh(1.2 * m) / 1.2
        x = np.stack([m, m], axis=1)
    elif name == 'kick':
        x = S.hp(x, 28)
    if name in SC_DEPTH:
        x = x * (1 - SC_DEPTH[name] * (1 - SCC))[:, None]
    return x


def ping_pong(x, time=3 * S16, fb=0.42):
    d = int(time * SR)
    src = S.bp(x.astype(np.float64), 350, 4500)
    out = np.zeros_like(src)
    cur = np.stack([src.mean(axis=1), np.zeros(len(src))], axis=1)
    for k in range(1, 7):
        cur = np.roll(cur, d, axis=0)
        cur[:d] = 0
        out += cur * fb ** (k - 1)
        cur = cur[:, ::-1].copy()
    return out * 0.8


def reverb(x, room, damp, predelay=0.018):
    y = Pedalboard([Reverb(room_size=room, damping=damp, wet_level=1.0, dry_level=0.0, width=1.0)])(x.T.astype(np.float32), SR).T
    y = np.roll(y, int(predelay * SR), axis=0)
    return S.lp(S.hp(y, 280), 8500)


def ramp_gate(t0, t1, fade_out, fade_in=0.004):
    """1 outside [t0,t1), 0 inside."""
    g = np.ones(len(tfull))
    g = np.minimum(g, np.clip((t0 + fade_out - tfull) / fade_out, 0, 1) + (tfull >= t1))
    g = np.where((tfull >= t1) & (tfull < t1 + fade_in), 1.0, g)
    return g


LAYER_ENV = {
    'intro': np.clip((INTRO_CHOKE + 0.03 - tfull) / 0.03, 0, 1),
    'main': ramp_gate(T_GAP0, T_GAP1, 0.07) * ramp_gate(T_PRE0, T_PRE1, 0.05) * np.clip((HIT_CHOKE + 0.10 - tfull) / 0.10, 0, 1) * (tfull >= RIP - 0.01),
    'free': np.ones(len(tfull)),
}
SECTION_GAIN = np.ones(len(tfull))
for b0, gv in ((5, 0.78), (9, 0.86), (15, 0.95), (19, 0.92), (23, 0.92), (27, 0.96), (31, 0.9), (35, 1.0), (43, 1.1)):
    SECTION_GAIN[tfull >= G(b0)] = gv
LAYER_ENV['main'] = LAYER_ENV['main'] * SECTION_GAIN
STEM_REV = {'drums': 0.9, 'bass': 0.0, 'harmony': 1.0, 'lead': 1.0, 'fx': 1.0}
stems = {s: np.zeros((N + SR * 4, 2)) for s in STEMS}
print('rendering mix...')
for (name, layer), x in buf.items():
    y = inst_fx(name, x.astype(np.float64))
    stems[INST[name]] += y * LAYER_ENV[layer][:, None]
    pk = np.abs(y).max()
    print(f'  {name:8s} {layer:5s} peak {20*np.log10(pk+1e-9):6.1f} dB  rms {20*np.log10(np.sqrt((y**2).mean())+1e-9):6.1f}')
for (stem, layer, k), x in send.items():
    if k == 'A':
        y = reverb(x, 0.35, 0.55) * 1.2
    elif k == 'B':
        y = reverb(x, 0.88, 0.35, 0.03) * 1.1
    else:
        y = ping_pong(x)
        y = y + reverb(y, 0.6, 0.5) * 0.25
    duck = (1 - 0.45 * (1 - SCC))[:, None]
    stems[stem] += y * duck * STEM_REV[stem] * LAYER_ENV[layer][:, None]

# shared short room on everything but the bass, so the parts sit in one space
for s_, amt in (('drums', 0.07), ('harmony', 0.12), ('lead', 0.14), ('fx', 0.10)):
    stems[s_] += reverb(stems[s_], 0.22, 0.6, 0.008) * amt
# drum bus: de-box, presence, parallel saturation and glue
d = stems['drums']
d = Pedalboard([PeakFilter(380, -3.5, 0.9), PeakFilter(3800, 2.0, 0.8)])(d.T.astype(np.float32), SR).T.astype(np.float64)
d = 0.82 * d + 0.20 * np.tanh(3.0 * d)
d = Pedalboard([Compressor(threshold_db=-14, ratio=2.5, attack_ms=12, release_ms=110)])(d.T.astype(np.float32), SR).T.astype(np.float64) * 1.25
stems['drums'] = d
STEM_GAIN = {'drums': 1.0, 'bass': 1.0, 'harmony': 0.9, 'lead': 1.3, 'fx': 1.0}
for s in STEMS:
    stems[s] = stems[s][:N] * STEM_GAIN[s]
    # loop safety: 5 ms fades at both ends
    f = int(0.005 * SR)
    stems[s][:f] *= np.linspace(0, 1, f)[:, None]
    stems[s][-f:] *= np.linspace(1, 0, f)[:, None]

# ================================================================== MASTER
mix = sum(stems.values())
mid, side = (mix[:, 0] + mix[:, 1]) / 2, (mix[:, 0] - mix[:, 1]) / 2
side = S.hp(side, 150, 2)           # mono low end
mix = np.stack([mid + side, mid - side], axis=1)
pre = Pedalboard([HighpassFilter(24), PeakFilter(340, -2.0, 0.7), HighShelfFilter(10000, 1.0, 0.7),
                  Compressor(threshold_db=-12, ratio=1.4, attack_ms=40, release_ms=250)])
mix = pre(mix.T.astype(np.float32), SR).T.astype(np.float64)
meter = pyln.Meter(SR)


def true_peak(x):
    return np.abs(sg.resample_poly(x, 4, 1, axis=0)).max()


TARGET, CEIL = -14.0, 10 ** (-1.2 / 20)
from scipy.ndimage import minimum_filter1d, uniform_filter1d


def limiter(x, ceil, look_ms=24.0):
    """Transparent look-ahead peak limiter working on 4x oversampled peaks."""
    up = sg.resample_poly(x, 4, 1, axis=0)
    pk = np.abs(up).max(axis=1)
    g = np.minimum(1.0, ceil * 0.985 / np.maximum(pk, 1e-9))
    w = int(look_ms / 1000 * SR * 4) | 1
    g = minimum_filter1d(g, w)
    g = uniform_filter1d(uniform_filter1d(g, w // 2), w // 2)
    y = sg.resample_poly(up * g[:, None], 1, 4, axis=0)
    return y, 20 * np.log10(g.min()), float((g < 0.999).mean())


def softclip(y, knee=0.7):
    return np.where(np.abs(y) > knee, np.sign(y) * (knee + (1 - knee) * np.tanh((np.abs(y) - knee) / (1 - knee))), y)


gain = 10 ** ((TARGET - meter.integrated_loudness(mix)) / 20)
for it in range(8):
    y, gr, frac = limiter(softclip(mix * gain), CEIL)
    tp = true_peak(y)
    if tp > CEIL:
        y *= CEIL / tp
    l = meter.integrated_loudness(y)
    print(f'  master pass {it}: gain {20*np.log10(gain):.2f} dB -> {l:.2f} LUFS, TP {20*np.log10(true_peak(y)):.2f} dBTP, max GR {gr:.1f} dB, limiting {100*frac:.1f}% of time')
    if abs(l - TARGET) < 0.05:
        break
    gain *= 10 ** ((TARGET - l) / 20)
master = y
sf.write(os.path.join(OUT, 'koo_premiere_B_master.wav'), master, SR, subtype='PCM_24')
for s in STEMS:
    sf.write(os.path.join(OUT, f'koo_premiere_B_stem_{s}.wav'), np.clip(stems[s] * gain, -1, 1), SR, subtype='PCM_24')

# ================================================================== BEATMAP
def sec(t):
    return round(float(t), 6)


cues = [
    ('cold_open_start', 0.0), ('soft_note_1', G(2, 8)), ('soft_note_2', G(3, 8)),
    ('paper_rip_start', RIP_START), ('silence_hole_start', INTRO_CHOKE), ('rip_downbeat', RIP),
    ('discovery_start', G(5)), ('drums_and_bass_enter', G(9)), ('build_into_exploration', G(13)),
    ('exploration_start', G(15)),
    ('basketball_start', G(19)), ('basketball_dribble_accel', G(22, 8)),
    ('train_start', G(23)), ('subway_chime_gap_start', T_GAP0), ('subway_start', G(27)), ('subway_janggu_roll', G(30, 8)),
    ('breakdown_start', G(31)), ('breakdown_rise_start', G(33)), ('pre_climax_silence', T_PRE0),
    ('climax_start', G(35)), ('climax_midpoint', G(39)), ('key_lift', G(43)), ('counter_melody_repeat', G(47)),
    ('run_out_start', G(51)), ('final_run', G(52)), ('final_hit', HIT), ('hard_stop_silence', HIT_CHOKE + 0.10),
    ('resolution_note_1', G(54)), ('resolution_note_2', G(54, 8)), ('resolution_note_3', G(55)), ('final_soft_note', FINAL_NOTE),
    ('end_loop_point', N / SR),
]
sections = [
    ('cold_open', 1, 5), ('discovery', 5, 15), ('exploration_full_groove', 15, 19), ('exploration_basketball', 19, 23),
    ('exploration_train', 23, 26.5), ('exploration_subway', 26.5, 31), ('breakdown', 31, 35), ('climax_a', 35, 43),
    ('climax_b_key_lift', 43, 53), ('resolution', 53, 59),
]
beatmap = {
    'title': 'Koo: The World Premiere, soundtrack candidate B',
    'bpm': BPM, 'time_signature': '4/4', 'key': 'G major pentatonic (bars 1-42), A major pentatonic (bars 43-58)',
    'sample_rate': SR, 'duration_s': sec(N / SR), 'duration_samples': N, 'bars_total': NBARS,
    'beat_s': BEAT, 'bar_s': BAR, 'swing_16th': 'late 16ths at 60 percent of the 8th (grid times below are straight)',
    'motif_note_names': {'phrase_1': 'E5 G5 A5 G5 | D6 B5 A5', 'phrase_2': 'E5 G5 A5 G5 | E5 D5 G5', 'after_lift': 'up a whole tone; last three notes F#4 E4 A4'},
    'sections': [{'name': n, 'start_bar': a, 'end_bar': b, 'start_s': sec(G(a)), 'end_s': sec(G(b))} for n, a, b in sections],
    'cues': [{'name': n, 't_s': sec(t), 'sample': int(round(t * SR))} for n, t in cues],
    'sidechain_kicks_s': sorted(sec(t) for t, dp in SC if dp >= 0.4),
    'ball_bounces_s': sorted(BOUNCES),
    'bars': [{'bar': b, 't_s': sec(G(b)), 'sample': int(round(G(b) * SR))} for b in range(1, NBARS + 1)],
    'beats': [{'bar': b, 'beat': k + 1, 't_s': sec(G(b, 4 * k)), 'sample': int(round(G(b, 4 * k) * SR))} for b in range(1, NBARS + 1) for k in range(4)],
}
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'beatmap.json'), 'w') as fh:
    json.dump(beatmap, fh, indent=1)
print('done', OUT, N / SR)
