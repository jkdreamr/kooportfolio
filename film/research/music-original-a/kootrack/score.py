"""The composition: 'Koo (Lane A)'. 112 BPM, D major lifting to E major, 16th-note swing 57%.
Writes notes into named tracks; mix.py turns tracks into stems."""
import numpy as np
from . import inst as I
from .dsp import SR, stereo, db, rng, butter, svf, fade, sat, mtof

BPM = 112.0
BEAT = 60.0 / BPM
BAR = 4 * BEAT
SWING = 0.60
TOTAL = 105.6
N = int(TOTAL * SR)

# bar numbers (0-based) where things start
B_RIP = 3          # first downbeat after the paper rip
B_DISC = 3
B_GROOVE = 11
B_BALL = 13
B_TRAIN = 17
B_SUBWAY = 21
B_BREAK = 25
B_CLIMAX = 29
B_LIFT = 37
B_HIT = 45
RIP_START = (2, 8)   # bar 2, beat 3
FINAL_NOTE = (47, 8)


def T(bar, step=0.0, swing=True):
    """Time in seconds of a (possibly fractional) 16th step inside a bar, with swing."""
    s = int(np.floor(step))
    fr = step - s
    bar += s // 16
    s %= 16
    sw = SWING if swing else 0.5
    base = bar * BAR + (s // 2) * BEAT / 2
    if s % 2:
        return base + sw * BEAT / 2 + fr * (1 - sw) * BEAT / 2
    return base + fr * sw * BEAT / 2


def step_len(step, swing=True):
    sw = SWING if swing else 0.5
    return (1 - sw if int(step) % 2 else sw) * BEAT / 2


def dur16(bar, step, n16):
    return T(bar, step + n16) - T(bar, step)


# ------------------------------------------------------------------ harmony
#            bass root, voicing (first half), voicing (second half), colour interval for bass
PROG = [
    (31, [55, 59, 62, 66, 69], None, 9),                 # Gmaj9
    (30, [54, 57, 61, 64, 69], None, 10),                # F#m7(11)
    (28, [52, 55, 59, 62, 66], None, 10),                # Em9
    (33, [55, 59, 62, 66], [55, 59, 61, 66], 10),        # A13sus -> A13
]
MOTIF = {
    0: [(0, 66, 5), (6, 69, 3.5), (10, 71, 2), (12, 74, 4)],     # F#4 A4 B4 D5   (the call)
    1: [(3, 71, 2.5), (6, 69, 3.5), (10, 66, 6)],                # B4 A4 F#4      (the answer)
    2: [(0, 66, 5), (6, 69, 3.5), (10, 71, 2), (12, 74, 4)],
    3: [(3, 76, 2.5), (6, 74, 3.5), (10, 71, 6)],                # E5 D5 B4       (the high answer)
}


def idx_of(bar):
    if bar < 11:
        return (bar - 3) % 4
    if bar < 13:
        return bar - 11 + 2
    if bar < 25:
        return (bar - 13) % 4
    if bar < 29:
        return bar - 25
    return (bar - 29) % 4


def lift_of(bar):
    return 2 if bar >= B_LIFT else 0


def chord(bar, step=0):
    root, v1, v2, col = PROG[idx_of(bar)]
    L = lift_of(bar)
    v = v2 if (v2 is not None and step >= 8) else v1
    return root + L, [m + L for m in v], col


class Song:
    def __init__(self):
        self.tr = {}
        self.kicks = []        # (time, depth) for sidechain
        self.cues = {}
        self.r = rng(2026)
        self.seed = 0

    def s(self):
        self.seed += 1
        return self.seed

    def add(self, name, sig, t, gain=0.0, pan=0.0):
        buf = self.tr.setdefault(name, np.zeros((N, 2)))
        i = int(round(t * SR))
        if i >= N or i < 0:
            return
        sg = stereo(sig, pan) * db(gain)
        n = min(len(sg), N - i)
        buf[i:i + n] += sg[:n]

    def jit(self, ms=3.0):
        return self.r.uniform(-ms, ms) / 1000.0

    def hv(self, v, amt=0.1):
        return float(np.clip(v * (1 + self.r.uniform(-amt, amt)), 0.02, 1.2))

    # ------------------------------------------------------------ drums
    def kick(self, bar, step, vel=1.0, kind="funk", depth=None):
        t = T(bar, step)
        self.add("kick", I.kick(vel, kind, self.s()), t)
        self.kicks.append((t, (0.8 if depth is None else depth) * min(vel, 1.0)))

    def snare(self, bar, step, vel=1.0, clap=0.0):
        t = T(bar, step) + (self.jit(3) if vel < 0.5 else 0.007)
        self.add("snare", I.snare(self.hv(vel, 0.06), self.s()), t)
        if clap:
            self.add("clap", I.clap(clap, self.s()), t - 0.004)

    def hat(self, bar, step, vel, open_=False, dur=None):
        self.add("hats", I.hat(self.hv(vel, 0.28), open_, self.s(), dur), T(bar, step) + self.jit(4) - 0.003, pan=0.18)

    def shaker(self, bar, vel=1.0):
        for s_, v in enumerate([.5, .3, .85, .38] * 4):
            self.add("shaker", I.shaker(self.hv(v * vel, 0.15), self.s()), T(bar, s_) + self.jit(3) - 0.012, pan=-0.35)

    def boombap(self, bar, kick=True, snare=True, hats=1.0, shaker=0.0, rim=False, clap=0.0, skip_from=16, kind="funk"):
        odd = (bar % 2) == 1
        if kick:
            pat = [(0, 1.0), (7, .7), (10, .92)] if odd else [(0, 1.0), (3, .6), (10, .92), (13, .55)]
            for s_, v in pat:
                if s_ < skip_from:
                    self.kick(bar, s_, v, kind)
        if snare:
            for s_, v in [(4, 1.0), (12, 1.0), (9, .22), (15, .26)] + ([] if odd else [(6, .18)]):
                if s_ < skip_from:
                    self.snare(bar, s_, v, clap if v > .5 else 0.0)
        if rim:
            for s_ in (4, 12):
                if s_ < skip_from:
                    self.add("perc", I.rim(.8, self.s()), T(bar, s_), pan=0.25)
        if hats:
            for s_ in range(16):
                if s_ >= skip_from:
                    break
                if s_ % 2 == 0:
                    if s_ == 14 and not odd:
                        self.hat(bar, s_, .55 * hats, True)
                    else:
                        self.hat(bar, s_, (.8 if s_ % 4 == 0 else .55) * hats)
                else:
                    self.hat(bar, s_, (.42 if s_ in (3, 11, 15) else .22) * hats)
        if shaker:
            self.shaker(bar, shaker)

    def disco(self, bar, lift=False, skip_from=16, kick_skip=()):
        for s_ in range(0, 16, 4):
            if s_ < skip_from and s_ not in kick_skip:
                self.kick(bar, s_, 1.0, "disco", 1.0)
        if bar % 4 == 3 and 15 < skip_from:
            self.kick(bar, 15, .55, "disco", .4)
        for s_ in (4, 12):
            if s_ < skip_from:
                self.snare(bar, s_, 1.0, clap=.9)
        for s_, v in ((7, .18), (9, .2), (15, .22)):
            if s_ < skip_from:
                self.snare(bar, s_, v)
        for s_ in range(16):
            if s_ >= skip_from:
                break
            if s_ % 4 == 2:
                self.hat(bar, s_, .8, True, dur=0.2)
            elif s_ % 2 == 0:
                self.hat(bar, s_, .5)
            else:
                self.hat(bar, s_, .32)
        self.shaker(bar, 1.0)
        for s_, f, v, sl in ((3, 330, .6, False), (6, 247, .8, True), (7, 330, .5, False), (11, 330, .6, False), (14, 247, .8, True), (15, 220, .6, False)):
            if s_ < skip_from:
                self.add("perc", I.conga(f, self.hv(v), sl, self.s()), T(bar, s_) + self.jit(3), pan=0.4)
        if lift:
            for s_ in range(16):
                if s_ < skip_from:
                    v = .9 if s_ % 4 == 2 else (.55 if s_ % 2 == 0 else .35)
                    self.add("tamb", I.tamb(self.hv(v), self.s()), T(bar, s_) + self.jit(2), pan=-0.3)

    def fill(self, bar, kind=0):
        if kind == 0:      # boom-bap tom tumble
            for s_, v in ((12, 1.0), (13, .45), (14, .8), (15, .95)):
                self.snare(bar, s_, v)
            for s_, f, p in ((13, 165, -.4), (14.5, 130, 0), (15, 98, .4)):
                self.add("perc", I.tom(f, .85, self.s()), T(bar, s_), pan=p)
        elif kind == 1:    # disco 16th snare run with toms
            for i, s_ in enumerate((10, 11, 12, 13, 14, 15)):
                self.snare(bar, s_, .35 + .13 * i)
            for s_, f, p in ((14, 147, -.3), (15, 110, .3)):
                self.add("perc", I.tom(f, .9, self.s()), T(bar, s_), pan=p)
        elif kind == 2:    # crescendo roll over two beats (used instead of a riser)
            for i in range(16):
                st = 8 + i * 0.5
                self.snare(bar, st, .15 + .055 * i)
            for s_, f, p in ((13, 196, -.5), (14, 147, 0), (15, 110, .5), (15.5, 98, .5)):
                self.add("perc", I.tom(f, 1.0, self.s()), T(bar, s_), pan=p)
        self.add("hats", I.hat(.7, True, self.s()), T(bar, 14), pan=0.18)

    def crash(self, bar, step=0, gain=0.0, dur=2.2):
        self.add("crash", I.cymbal(dur, self.s()), T(bar, step), gain, pan=-0.1)

    # ------------------------------------------------------------ bass
    def bass_bar(self, bar, pat, skip_from=16, root_override=None):
        root, _, col = chord(bar)
        if root_override is not None:
            root = root_override
        nroot = chord(bar + 1)[0] if bar + 1 < B_HIT else 28
        appr = nroot + (1 if nroot < root else -1)
        for ev in pat:
            s_, iv, d, v = ev[:4]
            kind = ev[4] if len(ev) > 4 else "n"
            if s_ >= skip_from:
                continue
            t = T(bar, s_) + self.jit(1.5)
            if kind == "g":
                self.add("bass", I.bass_ghost(v, self.s()), t)
                continue
            m = appr if iv == "a" else root + (col if iv == "c" else iv)
            if iv == "c":
                m = root + col
            sl = m - 2 if kind == "s" else None
            self.add("bass", I.bass(m, dur16(bar, s_, d), self.hv(v, 0.06), sl, kind == "p", self.s()), t)

    BASS_F1 = [(0, 0, 2.6, 1.0), (3, 0, 0, .5, "g"), (6, 12, .9, .72, "p"), (7, 0, 1.0, .65), (10, 0, 2.2, .95), (13, 7, .9, .6), (14, "c", .9, .72), (15, "a", .9, .7)]
    BASS_F2 = [(0, 0, 3.0, 1.0), (4, 0, 0, .45, "g"), (6, 7, .9, .65), (7, 12, .9, .78, "p"), (10, 0, 1.8, .92, "s"), (12, 0, 0, .45, "g"), (14, "c", .9, .7), (15, "a", .9, .72)]
    BASS_D1 = [(0, 0, 1.7, 1.0), (2, 12, .9, .8, "p"), (4, 0, 1.7, .95), (6, 12, .9, .8, "p"), (7, 12, .6, .5, "p"), (8, 0, 1.7, 1.0), (10, 12, .9, .8, "p"), (12, 0, 1.0, .95), (13, 7, .9, .62), (14, 12, .9, .82, "p"), (15, "a", .9, .75)]
    BASS_D2 = [(0, 0, 1.7, 1.0), (2, 12, .9, .8, "p"), (3, 0, 0, .5, "g"), (4, 0, 1.7, .95), (6, 12, .9, .82, "p"), (8, 0, .9, .95), (9, 7, .9, .6), (10, 12, .9, .82, "p"), (12, "c", 1.6, .88, "s"), (14, 12, .9, .8, "p"), (15, "a", .9, .75)]
    BASS_BALL = [(0, 0, 6.5, 1.0), (10, 0, 2.5, .85, "s"), (14, 7, 1.6, .6)]
    BASS_TRAIN = [(0, 0, 1.6, 1.0), (2, 0, 1.5, .7), (4, 12, 1.4, .8, "p"), (6, 0, 1.5, .72), (8, 0, 1.6, .95), (10, 0, 1.5, .7), (12, 7, 1.5, .8), (14, "c", 1.0, .75), (15, "a", .9, .72)]

    # ------------------------------------------------------------ harmony
    def pad_bar(self, bar, pat, gain=0.0):
        for s_, d in pat:
            _, v, _ = chord(bar, s_)
            sig = I.supersaw(v + [v[0] - 12], dur16(bar, s_, d), seed=self.s())
            self.add("pad", fade(sig, 0.004, 0.03), T(bar, s_), gain)

    PAD_A = [(0, 2.6), (3, 1.0), (6, 1.7), (10, 1.7), (13, 1.0)]
    PAD_C = [(0, 1.8), (3, 1.0), (6, 1.7), (8, .9), (10, 1.7), (13, 1.0), (14, 1.4)]
    PAD_SPARSE = [(0, 1.4), (10, 1.2)]
    PAD_SKANK = [(2, 1.5), (6, 1.5), (10, 1.5), (14, 1.5)]
    PAD_LONG = [(0, 15.9)]

    def rh_bar(self, bar, pat, gain=0.0, oct_=0):
        for s_, d, v in pat:
            _, vc, _ = chord(bar, s_)
            t0 = T(bar, s_) + self.jit(2)
            for i, m in enumerate(vc):
                self.add("rhodes", I.rhodes(m + oct_, dur16(bar, s_, d), self.hv(v, 0.08), self.s()),
                         t0 + i * 0.004, gain, pan=-0.5 + i / max(1, len(vc) - 1))

    RH_A = [(0, 3, .75), (6, 1.0, .5), (7, 2.2, .7), (13, .9, .5), (14, 1.6, .62)]
    RH_SPARSE = [(0, 6, .7), (10, 3, .5)]
    RH_CITY = [(0, 1.6, .8), (3, 1.0, .6), (6, 2.0, .75), (10, 1.2, .65), (12, 1.0, .5), (14, 1.6, .7)]

    def gtr_bar(self, bar, pat=None, gain=0.0, skip_from=16):
        pat = pat or {2: .9, 3: .5, 6: .85, 7: .6, 10: .9, 11: .5, 13: .5, 14: .85, 15: .5}
        for s_, v in pat.items():
            if s_ >= skip_from:
                continue
            _, vc, _ = chord(bar, s_)
            notes = [m + 12 for m in vc[-3:]]
            wah = 1500 + 650 * np.sin(2 * np.pi * (s_ / 16.0 + bar / 4.0))
            sig = I.guitar_chank(notes, 0.05 if v < .7 else 0.085, self.hv(v), s_ % 2 == 1, self.s(), wah)
            self.add("guitar", sig, T(bar, s_) + self.jit(3), gain, pan=-0.45)

    # ------------------------------------------------------------ motif
    def motif_bar(self, bar, voice, gain=0.0, oct_=0, vel=.85, only=None):
        L = lift_of(bar)
        for k, (s_, m, d) in enumerate(MOTIF[idx_of(bar)]):
            if only is not None and k not in only:
                continue
            acc = (1.0, .82, .9, 1.08)[k % 4] if len(MOTIF[idx_of(bar)]) == 4 else (.95, .85, 1.0)[k]
            self.note(voice, bar, s_, m + L + oct_, d, vel * acc, gain)

    def note(self, voice, bar, s_, m, d, vel=.85, gain=0.0, pan=0.0):
        t = T(bar, s_) + self.jit(1.5)
        du = dur16(bar, s_, d)
        if voice == "keys":
            self.add("keys", I.rhodes(m, du, vel, self.s()), t, gain, pan)
            self.add("keys", I.rhodes(m + 12, du, vel * .7, self.s()), t + 0.005, gain - 6, pan)
            self.add("keys", I.bell(m + 12, min(1.0, du + .4), vel * .4, .6), t, gain - 15, pan)
        elif voice == "brass":
            self.add("brass", I.brass(m, du * .92, vel, self.s()), t, gain, -0.25)
            self.add("brass", I.brass(m + 12, du * .92, vel * .9, self.s()), t + 0.004, gain - 3, 0.3)
            self.add("brass", I.brass(m - 12, du * .92, vel, self.s()), t + 0.002, gain - 5, 0.0)
        elif voice == "pluck":
            self.add("pluckl", I.pluck(m, min(du, .35) + .1, t60=.45, bright=3500, damp=.5, seed=self.s(), vel=vel), t, gain, pan)
        elif voice == "whistle":
            self.add("whistle", I.whistle(m + 12, du * .9, vel, self.s()), t, gain, pan)
        elif voice == "gaya":
            self.add("gaya", I.gayageum(m + 12, du + .5, vel, seed=self.s()), t, gain, pan)
            self.add("gaya", I.gayageum(m, du + .4, vel * .7, seed=self.s()), t + 0.006, gain - 6, -pan)
        elif voice == "strings":
            self.add("strings", I.strings(m, du, vel, self.s()), t, gain)


def compose():
    S = Song()
    c = S.cues

    # ============ COLD OPEN (bars 0-2): room tone, pencil writes K-o-o, two motif notes, rip, silence
    rt = I.room_tone(T(2, 8) + 0.62)
    S.add("room", fade(rt, 0.4, 0.004), 0.0)
    for t0, d, p, sd in ((0.45, .26, 1.0, 1), (0.86, .2, 1.1, 2), (1.14, .24, .95, 3), (2.42, .52, 1.0, 4), (3.34, .5, 1.03, 5)):
        S.add("pencil", I.pencil_stroke(d, sd, p), t0, pan=-0.3 + 0.2 * sd / 5)
    S.add("pencil", I.pencil_stroke(.05, 9, 1.4), 4.72, -3, 0.1)      # the pencil is put down: a dot
    S.add("keys", I.rhodes(66, 1.6, .32, 1), T(0, 14), -3)
    S.add("keys", I.rhodes(69, 1.3, .36, 2), T(1, 14), -3)
    r = rng(77)
    for k in range(7):   # paper fibres tensing
        tk = T(2, 5) + k * 0.05 + r.uniform(0, .02)
        S.add("rip", I.squeak(1500 + 250 * k, 0.012, .5, 30 + k), tk, -22 + k * 1.2, -0.6)
    S.add("rip", I.paper_rip(0.6, 5), T(2, 8))
    c["rip_start"] = T(2, 8)
    c["silence_start"] = T(2, 8) + 0.6

    # ============ DISCOVERY (bars 3-10)
    S.crash(3, gain=-2)
    for bar in range(3, 11):
        i = idx_of(bar)
        S.motif_bar(bar, "keys")
        S.pad_bar(bar, S.PAD_A)
        S.rh_bar(bar, S.RH_SPARSE if bar < 7 else S.RH_A)
        if bar < 5:
            if bar == 3:
                S.kick(3, 0, 1.0)
            S.kick(bar, 10, .7)
            S.add("bass", I.bass(chord(bar)[0], dur16(bar, 0, 12), .9, None, False, S.s()), T(bar, 0))
            for s_ in range(0, 16, 2):
                if not (bar == 3 and s_ < 4):
                    S.hat(bar, s_, .5 if s_ % 4 == 0 else .35)
            if bar == 4:
                S.snare(4, 14, .3); S.snare(4, 15, .5)
        elif bar < 7:
            S.boombap(bar, snare=False, rim=True, shaker=.6)
            S.bass_bar(bar, S.BASS_F1 if bar % 2 else S.BASS_F2)
            if bar == 6:
                S.fill(6, 0)
        else:
            S.boombap(bar, shaker=.8, skip_from=12 if bar == 10 else 16)
            S.bass_bar(bar, S.BASS_F1 if bar % 2 else S.BASS_F2)
            S.gtr_bar(bar)
            if bar == 10:
                S.fill(10, 0)
    S.crash(7, gain=-6)

    # ============ EXPLORATION: full groove tag (bars 11-12)
    S.crash(11, gain=-4)
    for bar in (11, 12):
        S.boombap(bar, shaker=1.0, clap=.5, skip_from=14 if bar == 12 else 16)
        S.bass_bar(bar, S.BASS_F1 if bar % 2 else S.BASS_F2, skip_from=14 if bar == 12 else 16)
        S.pad_bar(bar, S.PAD_A if bar == 11 else [(0, 2.6), (3, 1.0), (6, 1.7), (10, 1.7)])
        S.rh_bar(bar, S.RH_A if bar == 11 else S.RH_A[:3])
        S.gtr_bar(bar, skip_from=14 if bar == 12 else 16)
        S.motif_bar(bar, "keys", -2)
        S.motif_bar(bar, "brass", -1)
        for s_, f, v, sl in ((3, 330, .6, False), (6, 247, .8, True), (11, 330, .6, False), (14, 247, .7, True)):
            if not (bar == 12 and s_ >= 12):
                S.add("perc", I.conga(f, v, sl, S.s()), T(bar, s_), pan=0.4)
    for s_, v in ((12, 1.0), (13, .6)):
        S.snare(12, s_, v)

    # ============ (i) BASKETBALL, half-time (bars 13-16)
    sq_f = [2700, 3300, 2950, 3600, 3100, 2500]
    for bar in range(13, 17):
        last = bar == 16
        balls = [(0, 1.0), (6, .55), (10, .85)] if not last else [(0, 1.0), (4, .6), (6, .85)]
        for s_, v in balls:
            t = T(bar, s_)
            S.add("ball", I.ball_bounce(v, S.s()), t)
            S.kicks.append((t, .7 * v))
            c.setdefault("ball_bounces", []).append(t)
        if not last:
            S.snare(bar, 8, .9, clap=.9)
            S.add("perc", I.tom(98, .7, S.s()), T(bar, 8), -3)
            sqs = [(3, .7), (12, .9), (14, .6)] + ([(7, .5)] if bar % 2 else [(5, .45)])
        else:
            sqs = [(2, .7), (7, 1.0)]
        for k, (s_, v) in enumerate(sqs):
            f = sq_f[(bar + k * 2 + s_) % 6]
            t = T(bar, s_) + S.jit(4)
            S.add("squeak", I.squeak(f, 0.07 + 0.05 * v, v, S.s()), t, pan=(-0.5, 0.45, -0.2, 0.6)[k % 4])
            c.setdefault("squeaks", []).append(t)
        S.bass_bar(bar, S.BASS_BALL if not last else [(0, 0, 7, 1.0)])
        S.pad_bar(bar, S.PAD_SPARSE if not last else [(0, 1.4)])
        S.rh_bar(bar, [(0, 5, .6)] if not last else [(0, 7, .65)], -1)
        if bar in (13, 14, 15):
            S.motif_bar(bar, "pluck", 0, 0, .9)
            S.motif_bar(bar, "pluck", -8, 12, .7)
    S.add("swish", I.swish(3), T(16, 12))
    c["swish"] = T(16, 12)
    c["jump_squeak"] = T(16, 7)
    # train horn pickup: two-note chord, announces the next world
    hd_ = dur16(16, 14, 1.9)
    for m, g in ((69, 0), (74, -2), (78, -5)):
        S.add("horn", I.whistle(m, hd_, 1.0, S.s()), T(16, 14), g - 2, pan=(m - 74) / 10)
        S.add("horn", I.brass(m - 12, hd_, .5, S.s()), T(16, 14), g - 10, pan=(m - 74) / 10)
    c["train_horn"] = T(16, 14)

    # ============ (ii) TRAIN (bars 17-20)
    S.crash(17, gain=-8)
    for bar in range(17, 21):
        last = bar == 20
        end = 14 if last else 16
        for s_, v, hv in ((3, .7, False), (4, 1.0, True), (7, .45, False), (8, .6, True), (11, .7, False), (12, 1.0, True), (15, .45, False), (16, .6, True)):
            if s_ < end and not (last and s_ >= 14):
                t = T(bar, s_)
                S.add("clack", I.clack(v, hv, S.s()), t, pan=-0.25 if not hv else 0.2)
                c.setdefault("clacks", []).append(t)
        for s_, v in ((0, 1.0), (8, .9), (10, .7)):
            S.kick(bar, s_, v)
        S.shaker(bar, 1.0)
        for s_ in range(0, end, 2):
            S.hat(bar, s_, .4)
        S.bass_bar(bar, S.BASS_TRAIN, skip_from=end)
        S.pad_bar(bar, S.PAD_SKANK if not last else S.PAD_SKANK[:3])
        S.gtr_bar(bar, {0: .5, 1: .45, 2: .85, 3: .5, 4: .5, 5: .45, 6: .85, 7: .5, 8: .5, 9: .45, 10: .85, 11: .5, 12: .5, 13: .45, 14: .85, 15: .5}, -2, skip_from=end)
        S.motif_bar(bar, "whistle")
        S.motif_bar(bar, "keys", -8)
    S.add("steam", I.steam(.5, 1), T(18, 14), pan=.5)
    S.add("steam", I.steam(.9, 2), T(20, 13), 2, pan=-.3)       # brakes: the train stops, 2-beat gap follows

    # ============ (iii) SUBWAY / SEOUL (bars 21-24)
    for k, m in enumerate((78, 81, 86, 83)):                     # station chime in the gap (original 4 notes)
        S.add("chime", I.bell(m, 1.5, .8, 1.2), T(21, k * 2, swing=False), pan=-0.2 + .13 * k)
    c["chime_notes"] = [T(21, k * 2, swing=False) for k in range(4)]
    for bar in range(21, 25):
        first, last = bar == 21, bar == 24
        if first:
            S.kick(21, 8, 1.0); S.kick(21, 10, .9); S.snare(21, 12, 1.0, clap=.8); S.snare(21, 15, .3)
            for s_ in range(8, 16):
                S.hat(21, s_, .6 if s_ % 2 == 0 else .35)
            S.bass_bar(21, [(8, 0, 1.6, 1.0), (10, 12, .9, .8, "p"), (12, 0, 1.2, .9), (14, 7, .9, .7), (15, "a", .9, .72)])
            S.pad_bar(21, [(8, 1.6), (10, 1.7), (13, 1.0)])
            S.rh_bar(21, [(8, 1.6, .8), (10, 1.2, .65), (14, 1.6, .7)], oct_=12)
            for s_, m, d in ((8, 66, 2), (10, 69, 2), (12, 71, 2), (14, 74, 2.5)):
                S.note("gaya", 21, s_, m, d, .95, pan=.15)
        else:
            end = 12 if last else 16
            S.boombap(bar, hats=0, clap=.8, skip_from=end)
            for s_ in range(end):
                S.hat(bar, s_, (.65 if s_ % 4 == 0 else .5) if s_ % 2 == 0 else .36)
            S.shaker(bar, .8)
            S.bass_bar(bar, S.BASS_D2 if bar % 2 else S.BASS_F1, skip_from=end)
            S.pad_bar(bar, S.PAD_A if not last else S.PAD_A[:3])
            S.rh_bar(bar, S.RH_CITY if not last else S.RH_CITY[:3], oct_=12)
            S.gtr_bar(bar, gain=-3, skip_from=end)
            S.motif_bar(bar, "gaya", only=None if bar != 23 else None)
        for s_, kd, v in ((0, "kung", .8), (3, "deok", .5), (6, "deok", .7), (10, "kung", .6), (13, "deok", .45), (14, "deok", .7)):
            if (first and s_ < 8) or (last and s_ >= 12):
                continue
            S.add("janggu", I.janggu(kd, v, S.s()), T(bar, s_) + S.jit(2), pan=-.3 if kd == "kung" else .35)
    # gayageum flourish and doors closing
    for k, m in enumerate((83, 81, 78, 76, 74)):
        S.add("gaya", I.gayageum(m, .5, .6 + .05 * k, seed=90 + k), T(24, 12 + k * .75), -3, pan=.3 - .15 * k)
    S.add("door", I.door_hiss(.75, 4), T(25, 0) - 0.63, pan=0.0)      # the thunk lands on the breakdown downbeat
    c["doors_close"] = T(25, 0)

    # ============ BREAKDOWN (bars 25-28): no drums, night
    cr = I.crickets(4 * BAR - 0.4, 8)
    S.add("crickets", fade(cr, 1.2, 1.5), T(25, 0))
    for bar in range(25, 29):
        S.pad_bar(bar, S.PAD_LONG if bar < 28 else [(0, 13.9)])
    slow = [(25, 0, 66, 10), (25, 12, 69, 7), (26, 4, 71, 4), (26, 8, 74, 12), (27, 6, 71, 6), (27, 12, 69, 7), (28, 4, 66, 9)]
    for bar, s_, m, d in slow:
        S.add("keys", I.rhodes(m, dur16(bar, s_, d), .6, S.s()), T(bar, s_), -1)
        S.add("keys", I.rhodes(m + 12, dur16(bar, s_, d), .4, S.s()), T(bar, s_) + .01, -7)
    c["breakdown_motif_notes"] = [T(b, s_) for b, s_, _, _ in slow]
    # pitch-bent chord: the A13sus stack glides up a fourth into pitch across bar 28 (not a noise riser)
    from .dsp import warp
    n_b = int(dur16(28, 0, 14) * SR)
    stack = I.supersaw([67, 71, 74, 78, 81], n_b / SR * 1.5, seed=5)
    u = np.linspace(0, 1, n_b)
    ratio = 2 ** ((-5 * (1 - u) ** 1.6) / 12)
    bent = np.stack([warp(stack[:, ch], ratio)[:n_b] for ch in range(2)], axis=1)
    bent = butter(bent, 500, "hp") * (u ** 2.2)[:, None]
    S.add("bend", fade(bent, 0.01, 0.006), T(28, 0))
    # the motif call played backwards, landing just before the gasp
    call = np.zeros(int(1.9 * SR))
    for s_, m, d in MOTIF[0]:
        sg = I.brass(m + 12, dur16(0, s_, d), .9, 40 + s_) + 0
        k = int((T(0, s_)) * SR)
        call[k:k + len(sg)] += sg[: len(call) - k]
    rev = fade(call[::-1].copy(), 0.3, 0.004)
    S.add("reverse", rev, T(28, 14) - len(rev) / SR, pan=0.0)
    c["gasp_start"] = T(28, 14)

    # ============ CLIMAX A (bars 29-36), D major, four on the floor
    S.crash(29, gain=0)
    for bar in range(29, 37):
        brk = bar == 36
        end = 8 if brk else 16
        S.disco(bar, skip_from=end)
        S.bass_bar(bar, S.BASS_D1 if bar % 2 else S.BASS_D2, skip_from=end)
        S.pad_bar(bar, S.PAD_C if not brk else S.PAD_C[:3])
        S.rh_bar(bar, S.RH_A if not brk else S.RH_A[:1])
        S.gtr_bar(bar, {s_: (.9 if s_ % 4 == 2 else .5) for s_ in range(16) if s_ % 4 != 0}, skip_from=end)
        S.motif_bar(bar, "brass", only=None if not brk else (0, 1))
        S.motif_bar(bar, "keys", -3, only=None if not brk else (0, 1))
        if bar == 32:
            S.fill(32, 1)
        if bar == 33:
            S.crash(33, gain=-5)
    # bar 36 second half: A/B (V of E), snare roll crescendo, bass climbs to B
    ab = [57, 61, 64, 69, 73]
    S.add("pad", fade(I.supersaw(ab + [47], dur16(36, 8, 7.6), seed=61), 0.004, 0.02), T(36, 8))
    for i, m in enumerate(ab):
        S.add("rhodes", I.rhodes(m, dur16(36, 8, 7), .8, S.s()), T(36, 8) + i * .004, pan=-.5 + i / 4)
    S.add("bass", I.bass(35, dur16(36, 8, 7.4), 1.0, 33, False, S.s()), T(36, 8))
    for i, m in enumerate((71, 73, 76, 78)):
        S.note("brass", 36, 8 + i * 2, m, 1.8, .7 + .08 * i, -2)
    S.fill(36, 2)
    c["pre_lift_break"] = T(36, 8)

    # ============ CLIMAX B (bars 37-44), E major: key lift + string counter-melody
    S.crash(37, gain=1)
    counter = {37: [(0, 80, 15)], 38: [(0, 78, 15)], 39: [(0, 76, 15)], 40: [(0, 75, 10), (10, 75, 2), (12, 76, 2), (14, 78, 2)],
               41: [(0, 85, 15)], 42: [(0, 83, 15)], 43: [(0, 81, 15)], 44: [(0, 80, 6)]}
    for bar in range(37, 45):
        last = bar == 44
        end = 8 if last else 16
        S.disco(bar, lift=True, skip_from=end)
        S.bass_bar(bar, S.BASS_D1 if bar % 2 else S.BASS_D2, skip_from=end)
        S.pad_bar(bar, S.PAD_C if not last else S.PAD_C[:3])
        S.rh_bar(bar, S.RH_A if not last else S.RH_A[:1])
        S.gtr_bar(bar, {s_: (.9 if s_ % 4 == 2 else .5) for s_ in range(16) if s_ % 4 != 0}, skip_from=end)
        S.motif_bar(bar, "brass", 0.5, only=None if not last else (0, 1))
        S.motif_bar(bar, "keys", -2, 12, only=None if not last else (0, 1))
        for s_, m, d in counter[bar]:
            S.note("strings", bar, s_, m, d, .85)
        if bar == 40:
            S.fill(40, 1)
        if bar == 41:
            S.crash(41, gain=-3)
    # bar 44 second half: three unison stabs (B13) that set up the final hit
    b13 = [57, 61, 63, 68, 73]
    stabs = (8, 11, 14)
    for k, s_ in enumerate(stabs):
        S.kick(44, s_, 1.0, "disco", 1.0)
        S.snare(44, s_, .8 + .1 * k, clap=.8)
        S.add("pad", fade(I.supersaw(b13 + [47], dur16(44, s_, 1.6), seed=70 + k), 0.003, 0.02), T(44, s_), 1)
        S.add("bass", I.bass(35, dur16(44, s_, 1.5), 1.0, None, True, S.s()), T(44, s_))
        for i, m in enumerate(b13):
            S.add("rhodes", I.rhodes(m, dur16(44, s_, 1.5), .9, S.s()), T(44, s_), pan=-.5 + i / 4)
        for m in (71, 75, 80):
            S.note("brass", 44, s_, m + k * 0, 1.5, .95, -3)
        S.add("hats", I.hat(.8, True, S.s(), .15), T(44, s_), pan=.18)
    for i, m in enumerate((80, 81, 83, 85, 87, 88)):       # string run up into the hit
        S.note("strings", 44, 10 + i, m, 1.0, .7 + .05 * i, -1)
    c["final_stabs"] = [T(44, s_) for s_ in stabs]

    # ============ RESOLUTION (bar 45 on): the hit, a hard stop, three motif notes, one last soft note
    hit = [56, 59, 61, 66, 71]     # E6/9
    hd = 0.30
    S.kick(45, 0, 1.0, "disco", 0.0)
    S.snare(45, 0, 1.0, clap=1.0)
    S.add("crash", fade(I.cymbal(1.0, 99)[: int(hd * SR)], 0.001, 0.03), T(45, 0), -3)
    S.add("bass", I.bass(28, hd, 1.0, None, True, S.s()), T(45, 0))
    S.add("pad", fade(I.supersaw(hit + [40, 76], hd, seed=80), 0.002, 0.02), T(45, 0), 2)
    for i, m in enumerate(hit):
        S.add("rhodes", I.rhodes(m, hd, .95, S.s()), T(45, 0), pan=-.5 + i / 4)
    for m in (64, 68, 71, 76):
        S.add("brass", I.brass(m, hd, 1.0, S.s()), T(45, 0), -3, pan=(m - 70) / 12)
    c["final_hit"] = T(45, 0)
    c["hard_stop"] = T(45, 0) + hd
    tail = [(45, 8, 73, 7, .5), (46, 0, 71, 7, .45), (46, 8, 68, 14, .42)]      # C#5 B4 G#4
    for bar, s_, m, d, v in tail:
        S.add("keys", I.rhodes(m, dur16(bar, s_, d), v, S.s()), T(bar, s_, swing=False), -2)
    S.add("keys", I.rhodes(64, 3.2, .3, S.s()), T(*FINAL_NOTE), -2)             # E4: the last soft note
    S.add("keys", I.rhodes(52, 3.2, .22, S.s()), T(*FINAL_NOTE) + .012, -6)
    c["resolution_notes"] = [T(b, s_, swing=False) for b, s_, _, _, _ in tail]
    c["final_soft_note"] = T(*FINAL_NOTE)
    rt2 = I.room_tone(TOTAL - T(45, 6), 3)
    S.add("room", fade(rt2, 2.0, 2.5), T(45, 6))
    S.add("pencil", I.pencil_stroke(.4, 12, .9), T(48, 4), -6, -.2)      # the pencil comes back: loops into the cold open
    return S
