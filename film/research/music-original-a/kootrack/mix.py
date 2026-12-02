"""Track processing, buses, stems and the master. The master gain stages are linear or
time-varying-gain only, so the six stems sum sample-for-sample to the master (before dither)."""
import json
import os
import subprocess
import numpy as np
import soundfile as sf
import pyloudnorm as pyln
from . import score as SC
from .score import T, N, BAR, BEAT, BPM
from .dsp import *  # noqa

STEMS = ["drums", "bass", "harmony", "lead", "fx", "world"]

#  track: (stem, gain dB, room send dB, plate send dB, delay send dB)   None = no send
TRACKS = {
    "kick":     ("drums", 0.5, None, None, None),
    "snare":    ("drums", -1.0, -11, -22, None),
    "clap":     ("drums", -12.0, -9, -18, None),
    "hats":     ("drums", -15.5, -16, None, None),
    "shaker":   ("drums", -24.0, -20, None, None),
    "tamb":     ("drums", -19.0, -18, None, None),
    "perc":     ("drums", -12.5, -8, -20, None),
    "janggu":   ("drums", -9.0, -10, -18, None),
    "crash":    ("drums", -15.0, None, -14, None),
    "bass":     ("bass", -4.5, None, None, None),
    "rhodes":   ("harmony", -8.5, None, -15, None),
    "pad":      ("harmony", -9.5, None, -18, None),
    "guitar":   ("harmony", -13.0, -14, None, None),
    "bend":     ("harmony", -12.0, None, -10, None),
    "keys":     ("lead", -5.5, None, -11, -13),
    "brass":    ("lead", -5.0, -12, -14, -18),
    "strings":  ("lead", -10.5, None, -10, None),
    "whistle":  ("lead", -2.0, None, -10, -14),
    "gaya":     ("lead", 1.0, None, -10, -15),
    "pluckl":   ("lead", 0.0, -10, None, -9),
    "reverse":  ("lead", -13.0, None, -6, None),
    "room":     ("fx", -27.0, None, None, None),
    "pencil":   ("fx", -19.0, -16, None, None),
    "rip":      ("fx", -4.0, -16, None, None),
    "crickets": ("fx", -27.0, None, -20, None),
    "steam":    ("fx", -17.0, None, -14, None),
    "door":     ("fx", -12.0, None, -14, None),
    "horn":     ("fx", -13.0, None, -8, None),
    "ball":     ("world", 1.5, -9, None, None),
    "squeak":   ("world", -11.5, -8, None, None),
    "swish":    ("world", -11.0, -10, None, None),
    "clack":    ("world", -2.5, -14, None, None),
    "chime":    ("world", -5.0, None, -7, None),
}


def tb(bar, step=0):
    return T(bar, step)


def automation(points, log=True):
    """points: [(time_s, value)] -> array of length N."""
    ts = np.array([p[0] for p in points])
    vs = np.array([p[1] for p in points], dtype=float)
    t = np.arange(N) / SR
    if log:
        return np.exp(np.interp(t, ts, np.log(vs)))
    return np.interp(t, ts, vs)


def sidechain(kicks, depth_auto):
    env = np.ones(N)
    L = int(0.32 * SR)
    t = np.arange(L) / SR
    shape = np.minimum(t / 0.004, 1.0) * np.exp(-np.maximum(t - 0.02, 0) / 0.085)
    for tk, d in kicks:
        i = int(tk * SR)
        n = min(L, N - i)
        dd = d * depth_auto[i]
        env[i:i + n] = np.minimum(env[i:i + n], 1 - dd * shape[:n])
    return env


def gate_window(t0, t1, f=0.006):
    """1 everywhere, 0 between t0 and t1 with short fades."""
    g = np.ones(N)
    a, b, k = int(t0 * SR), int(t1 * SR), int(f * SR)
    g[a:a + k] = np.linspace(1, 0, k)
    g[a + k:b] = 0
    return g


def build(S, verbose=True):
    tr = {k: v.copy() for k, v in S.tr.items()}
    for k in tr:
        assert k in TRACKS, k
    B = SC

    # ---- per-track tone
    tr["hats"] = peak_eq(butter(tr["hats"], 4500, "hp"), 6500, -3.0, 1.0)
    tr["snare"] = peak_eq(tr["snare"], 200, 3.0, 1.0)
    tr["chime"] = shelf(tr["chime"], 5000, 4.0, "high")
    tr["clack"] = shelf(tr["clack"], 3000, 3.0, "high")
    tr["kick"] = peak_eq(tr["kick"], 60, 2.0, 1.0)
    # bass: mono, cleaned, saturated
    bm = tr["bass"].mean(axis=1)
    bm = butter(bm, 30, "hp", 2)
    bm = sat(bm * 1.3, 1.3)
    bm = peak_eq(peak_eq(bm, 800, 2.5, 1.0), 220, -6.0, 0.8)
    bm = butter(bm, 5500, "lp", 2)
    tr["bass"] = np.stack([bm, bm], axis=1)
    # pad: the French-house filter. One long automation over the whole song.
    cut = automation([
        (0, 500), (tb(3), 520), (tb(7), 1100), (tb(11), 2000), (tb(12, 15), 2600),
        (tb(13), 650), (tb(16, 15), 800), (tb(17), 1700), (tb(20, 15), 2200),
        (tb(21, 8), 2800), (tb(24, 12), 3200), (tb(25), 260), (tb(26), 420), (tb(27), 900), (tb(28, 13), 7500),
        (tb(29), 4200), (tb(33), 6000), (tb(36, 8), 1500), (tb(36, 15.9), 7500), (tb(37), 6500), (tb(45), 9000), (SC.TOTAL, 9000)])
    lfo = 1 + 0.12 * np.sin(2 * np.pi * (np.arange(N) / SR) / (BAR * 2))
    tr["pad"] = svf(tr["pad"], cut * lfo, 1.7, "lp")
    tr["pad"] = chorus(butter(tr["pad"], 230, "hp"), 0.45, 0.0035, 0.014, 0.6)
    # rhodes: stereo tremolo + light chorus + a little drive
    tsec = np.arange(N) / SR
    trem = 0.22 * np.sin(2 * np.pi * (BPM / 60) * 0.75 * tsec)
    rh = tr["rhodes"]
    rh = np.stack([rh[:, 0] * (1 + trem), rh[:, 1] * (1 - trem)], axis=1)
    tr["rhodes"] = chorus(sat(butter(rh, 220, "hp") * 1.6, 1.2) / 1.6, 0.8, 0.0018, 0.009, 0.35)
    tr["keys"] = chorus(sat(tr["keys"] * 1.4, 1.2) / 1.4, 0.6, 0.0015, 0.008, 0.3)
    tr["guitar"] = butter(tr["guitar"], 350, "hp")
    tr["brass"] = butter(tr["brass"], 160, "hp")
    tr["gaya"] = butter(tr["gaya"], 150, "hp")
    tr["pluckl"] = butter(tr["pluckl"], 200, "hp")
    tr["strings"] = chorus(butter(butter(tr["strings"], 5500, "lp", 2), 250, "hp"), 0.35, 0.003, 0.016, 0.5)
    tr["reverse"] = butter(tr["reverse"], 300, "hp")

    # ---- sidechain: how hard the kick (or the basketball) pushes the music
    depth = automation([(0, .3), (tb(11), .45), (tb(13), .5), (tb(17), .4), (tb(25), .3), (tb(29), .75), (tb(45), .75), (tb(45) + .01, 0), (SC.TOTAL, 0)], log=False)
    sc = sidechain(S.kicks, depth)
    for name, amt in (("pad", 1.0), ("rhodes", .7), ("guitar", .35), ("bass", .55), ("strings", .5), ("brass", .3), ("keys", .3), ("bend", .5)):
        if name in tr:
            tr[name] *= (1 - amt * (1 - sc))[:, None]

    # ---- sends
    room = make_ir(0.42, 11, 0.006, 6500, 300)
    plate = make_ir(1.7, 12, 0.02, 5200, 350)
    gym = make_ir(1.25, 13, 0.018, 4200, 250)
    stems = {s: np.zeros((N, 2)) for s in STEMS}
    sends = {s: {"room": np.zeros((N, 2)), "plate": np.zeros((N, 2)), "delay": np.zeros((N, 2))} for s in STEMS}
    for name, buf in tr.items():
        stem, g, r_, p_, d_ = TRACKS[name]
        x = buf * db(g)
        stems[stem] += x
        if r_ is not None:
            sends[stem]["room"] += x * db(r_)
        if p_ is not None:
            sends[stem]["plate"] += x * db(p_)
        if d_ is not None:
            sends[stem]["delay"] += x * db(d_)

    # ---- drum bus: parallel compression + gentle saturation
    d = stems["drums"]
    side = butter(d.mean(axis=1), 90, "hp")
    crushed = d * comp_gain(side, -30, 8, 0.004, 0.09)[:, None] * db(9)
    d = d + 0.45 * crushed
    stems["drums"] = sat(d * 0.9, 1.15) / 0.9

    for s in STEMS:
        wet = np.zeros((N, 2))
        if np.abs(sends[s]["room"]).max() > 0:
            wet += convolve(sends[s]["room"], gym if s == "world" else room)
        if np.abs(sends[s]["plate"]).max() > 0:
            wet += convolve(sends[s]["plate"], plate)
        if np.abs(sends[s]["delay"]).max() > 0:
            dl = delay_pingpong(sends[s]["delay"], BEAT * 0.75, 0.42, 5, 3200)
            wet += dl + convolve(dl, plate) * db(-8)
        stems[s] += wet

    # ---- arrangement-level silences (applied to every stem so they stay aligned)
    hole = gate_window(S.cues["silence_start"], T(B.B_RIP) - 0.002, 0.004)          # after the rip
    gasp = gate_window(S.cues["gasp_start"] + 0.02, T(B.B_CLIMAX) - 0.002, 0.012)   # before the climax
    stop = np.ones(N)                                                                # after the final hit
    a = int(S.cues["hard_stop"] * SR)
    k = int(0.02 * SR)
    stop[a:a + k] = np.linspace(1, 0, k)
    stop[a + k:] = 0
    for s in STEMS:
        g = hole * gasp
        stems[s] *= g[:, None]
    # after the hard stop only the solo keys, the room and the pencil remain (plus a whisper of plate from the hit)
    tailkeep = {"lead", "fx"}
    for s in STEMS:
        if s not in tailkeep:
            stems[s] *= (stop + (1 - stop) * 0.0)[:, None]
    # lead/fx: kill ringing delays from the climax at the stop, but let notes after it through
    post = np.zeros(N)
    post[int((T(45, 6)) * SR):] = 1.0
    post = np.maximum(stop, butter(post, 30, "lp", 1))
    for s in tailkeep:
        stems[s] *= np.clip(post, 0, 1)[:, None]

    # ---- macro dynamics: hold the first half back so the climax is audibly bigger
    lvl = automation([(0, 1.0), (T(B.B_DISC) - 0.01, 1.0), (T(B.B_DISC), db(-1.8)), (T(B.B_BREAK), db(-1.8)),
                      (T(B.B_CLIMAX) - 0.05, db(-1.0)), (T(B.B_CLIMAX), 1.0), (T(B.B_LIFT) - 0.01, 1.0), (T(B.B_LIFT), db(0.6)), (SC.TOTAL, db(0.6))])
    for s in STEMS:
        stems[s] *= lvl[:, None]

    # ---- low end mono: remove side information under 140 Hz on every stem (linear, so stems still sum)
    for s in STEMS:
        m = stems[s].mean(axis=1)
        sd = (stems[s][:, 0] - stems[s][:, 1]) / 2
        sd = butter(sd, 140, "hp", 2)
        stems[s] = np.stack([m + sd, m - sd], axis=1)
    return stems


def master(stems, target_lufs=-14.0, ceiling=-1.3):
    # master EQ (linear, applied per stem)
    def eq(x):
        x = butter(x, 24, "hp", 2)
        x = shelf(x, 9000, 1.8, "high")
        x = peak_eq(x, 230, -2.5, 0.8)
        return x
    st = {k: eq(v) for k, v in stems.items()}
    mix = sum(st.values())
    # glue compressor: one gain curve from the mix, applied to every stem
    side = butter(mix.mean(axis=1), 100, "hp")
    ref = np.percentile(np.abs(side), 99.5)
    glue = comp_gain(side, 20 * np.log10(ref) - 9, 2.0, 0.03, 0.22, 8.0)
    mix = mix * glue[:, None]
    meter = pyln.Meter(SR)
    gain = 1.0
    lim = np.ones(len(mix))
    for _ in range(6):
        y = mix * gain
        lim = limiter_gain(y, ceiling)
        l = meter.integrated_loudness(y * lim[:, None])
        if abs(l - target_lufs) < 0.03:
            break
        gain *= db(target_lufs - l)
    total = glue * gain * lim
    out = {k: v * total[:, None] for k, v in st.items()}
    m = sum(out.values())
    info = {"limiter_max_gr_db": float(-20 * np.log10(lim.min())), "limiter_active_pct": float((lim < 0.999).mean() * 100),
            "glue_max_gr_db": float(-20 * np.log10(glue.min())), "pre_limiter_gain_db": float(20 * np.log10(gain))}
    return m, out, info


def beatmap(S):
    B = SC
    nbars = int(np.ceil(SC.TOTAL / BAR))
    bars = [{"bar": b + 1, "time": round(b * BAR, 6), "sample": int(round(b * BAR * SR))} for b in range(nbars) if b * BAR < SC.TOTAL]
    beats = []
    k = 0
    while k * BEAT < SC.TOTAL:
        beats.append({"bar": k // 4 + 1, "beat": k % 4 + 1, "time": round(k * BEAT, 6), "sample": int(round(k * BEAT * SR))})
        k += 1
    def sec(name, b0, b1, note):
        return {"name": name, "start": round(T(b0), 6), "end": round(T(b1), 6) if b1 is not None else SC.TOTAL, "start_bar": b0 + 1, "note": note}
    sections = [
        sec("cold_open", 0, 3, "room tone, pencil writes K-o-o, two soft motif notes, rip, silence"),
        sec("discovery", 3, 11, "motif stated on keys; bass at bar 6, full drums + guitar at bar 8"),
        sec("exploration_full_groove", 11, 13, "full groove tag with brass, 2 bars"),
        sec("exploration_basketball", 13, 17, "half-time; ball bounce is the kick, sneaker squeaks are the hats"),
        sec("exploration_train", 17, 21, "rail-joint da-dum is the snare; steam-whistle motif"),
        sec("exploration_subway", 21, 25, "2-beat gap with station chime, then gayageum motif"),
        sec("breakdown", 25, 29, "no drums; slow motif, filter opening, pitch-bent chord, reversed motif"),
        sec("climax_a", 29, 37, "four-on-the-floor, brass motif, D major"),
        sec("climax_b_key_lift", 37, 45, "E major, string counter-melody, tambourine"),
        sec("resolution", 45, None, "final hit, hard stop, three motif notes, last soft note, ring-out"),
    ]
    c = S.cues
    r6 = lambda v: [round(x, 6) for x in v] if isinstance(v, list) else round(v, 6)
    cues = {
        "pencil_strokes": [0.45, 0.86, 1.14, 2.42, 3.34],
        "cold_open_motif_notes": r6([T(0, 14), T(1, 14)]),
        "rip_start": r6(c["rip_start"]),
        "rip_end_silence_start": r6(c["silence_start"]),
        "rip_downbeat": r6(T(B.B_RIP)),
        "bass_enters": r6(T(5)),
        "full_drums_enter": r6(T(7)),
        "full_groove": r6(T(B.B_GROOVE)),
        "basketball_start": r6(T(B.B_BALL)),
        "ball_bounces": r6(c["ball_bounces"]),
        "sneaker_squeaks": r6(sorted(c["squeaks"])),
        "jump_squeak": r6(c["jump_squeak"]),
        "net_swish": r6(c["swish"]),
        "train_horn": r6(c["train_horn"]),
        "train_start": r6(T(B.B_TRAIN)),
        "rail_clacks": r6(sorted(c["clacks"])),
        "train_brake_hiss": r6(T(20, 13)),
        "subway_start_gap": r6(T(B.B_SUBWAY)),
        "station_chime_notes": r6(c["chime_notes"]),
        "subway_groove_in": r6(T(21, 8)),
        "subway_doors_close": r6(c["doors_close"]),
        "breakdown_start": r6(T(B.B_BREAK)),
        "breakdown_motif_notes": r6(c["breakdown_motif_notes"]),
        "pitch_bend_rise_start": r6(T(28)),
        "gasp_silence_start": r6(c["gasp_start"]),
        "climax_start": r6(T(B.B_CLIMAX)),
        "climax_fill_1": r6(T(32, 10)),
        "pre_lift_break": r6(c["pre_lift_break"]),
        "key_lift": r6(T(B.B_LIFT)),
        "climax_fill_2": r6(T(40, 10)),
        "final_stabs": r6(c["final_stabs"]),
        "final_hit": r6(c["final_hit"]),
        "hard_stop": r6(c["hard_stop"]),
        "resolution_notes": r6(c["resolution_notes"]),
        "final_soft_note": r6(c["final_soft_note"]),
        "end": SC.TOTAL,
    }
    motif_hits = {}
    for bar in list(range(3, 13)) + list(range(17, 21)) + list(range(22, 25)) + list(range(29, 45)):
        for s_, m, d in SC.MOTIF[SC.idx_of(bar)]:
            if bar in (36, 44) and s_ >= 8:
                continue
            motif_hits.setdefault("times", []).append(round(T(bar, s_), 6))
    return {
        "title": "Koo (Lane A)", "bpm": BPM, "time_signature": "4/4", "key": "D major (bars 1-36), E major from the key lift (bar 38) to the end",
        "sample_rate": SR, "duration": SC.TOTAL, "beat_seconds": BEAT, "bar_seconds": BAR,
        "swing": {"sixteenth_swing": SC.SWING, "note": "bars and beats are on the straight grid; off-beat 16ths land at 60% of each 8th note"},
        "motif": {"call": ["F#4", "A4", "B4", "D5"], "answer": ["B4", "A4", "F#4"], "high_answer": ["E5", "D5", "B4"],
                  "after_key_lift": {"call": ["G#4", "B4", "C#5", "E5"], "answer": ["C#5", "B4", "G#4"], "high_answer": ["F#5", "E5", "C#5"]},
                  "note_onsets": motif_hits["times"]},
        "sections": sections, "cues": cues, "bars": bars, "beats": beats,
    }
