# Koo (Lane A): original soundtrack candidate

Label `music-original-a`. Branch `film/r-music-original-a`. Lane: swaggering, sun-soaked, groove-first (disco-funk / French house / boom-bap soul).

## What was made

A 105.6 s original cue at 112 BPM, 4/4, D major with a whole-tone lift to E major at bar 38 (79.29 s). Every sound is synthesized from code in this folder (numpy/scipy DSP). No samples, no soundfonts, no plugins, no third-party audio of any kind.

Reproduce:

```
pip install numpy scipy soundfile pyloudnorm      # ffmpeg also required
cd film/research/music-original-a
python3 render.py      # writes out/ (ignored by git) and beatmap.json, about 45 s
python3 analyze.py     # loudness, peak, stem null, mono checks
```

Versions used: numpy 2.2.6, scipy 1.15.3, soundfile 0.14.0, pyloudnorm 0.2.0. Seeds are fixed, so the render is deterministic.

Files: `kootrack/dsp.py` (filters, saturation, reverb IRs, compressor, limiter), `kootrack/inst.py` (all instruments and world sounds), `kootrack/score.py` (the composition), `kootrack/mix.py` (routing, sidechain, automation, master, beatmap), `render.py`, `analyze.py`, `beatmap.json`.

## Attachments (final render, pass 3)

| File | URL |
|---|---|
| Master MP3 320k | https://app.devin.ai/attachments/132787c4-9fe4-4168-8366-814f576dff6a/koo_lane_a_master.mp3 |
| Master WAV 48 kHz 24-bit | https://app.devin.ai/attachments/8bd6b6e1-44ef-4158-8b2f-410c6612cb4d/koo_lane_a_master.wav |
| beatmap.json | https://app.devin.ai/attachments/e55242e6-af56-499f-ba94-2a53d9f8ff5b/beatmap.json |
| Stem drums | https://app.devin.ai/attachments/ea069902-793d-4609-b3e9-11971b1b3493/koo_lane_a_stem_drums.wav |
| Stem bass | https://app.devin.ai/attachments/6179d50f-452a-4dbb-89e1-02aef400ee59/koo_lane_a_stem_bass.wav |
| Stem harmony | https://app.devin.ai/attachments/6dc16c22-8e62-4706-989e-3b930adcb3e4/koo_lane_a_stem_harmony.wav |
| Stem motif/lead | https://app.devin.ai/attachments/b7891061-7494-423a-8f74-10ec1b7950c0/koo_lane_a_stem_lead.wav |
| Stem fx (room, pencil, rip, steam, doors, horn) | https://app.devin.ai/attachments/562e370f-43fd-41c6-a7f2-3a6c3987f3bb/koo_lane_a_stem_fx.wav |
| Stem world (ball, squeaks, swish, rail clacks, station chime) | https://app.devin.ai/attachments/968c287b-5229-4cdc-92c7-169e58824112/koo_lane_a_stem_world.wav |
| Spectrogram | https://app.devin.ai/attachments/acb7779b-f733-49f6-94a9-42536992311b/koo_lane_a_spectrogram.png |

The six stems sum to the master sample for sample (null residual -122.9 dBFS). The brief asked for five stems; "world" is a sixth so the director can replace the diegetic sounds with real game audio without touching the music.

## Motif

Call: F#4 A4 B4 D5. Answer: B4 A4 F#4. High answer: E5 D5 B4.
After the key lift: G#4 B4 C#5 E5, answer C#5 B4 G#4, high answer F#5 E5 C#5.
Every onset of the motif is listed in `beatmap.json` under `motif.note_onsets`.

## Structure (seconds, from beatmap.json)

| Time | Bar | Section | What happens |
|---|---|---|---|
| 0.00 | 1 | Cold open | Room tone, five pencil strokes (0.45, 0.86, 1.14, 2.42, 3.34), two soft motif notes at 1.88 and 4.02 |
| 5.36 | | Rip | Paper rip 5.36 to 5.96, then digital silence to 6.43 |
| 6.43 | 4 | Discovery | Rip downbeat. Motif on keys. Bass enters 10.71, full drums and guitar 15.00 |
| 23.57 | 12 | Full groove | Two-bar tag with brass |
| 27.86 | 14 | Basketball | Half-time. 12 ball bounces are the kick, 14 sneaker squeaks are the hats, jump squeak 35.25, net swish 35.89 |
| 36.16 | | Train horn | Three-note steam horn pickup |
| 36.43 | 18 | Train | 27 rail-joint clacks (da-dum) replace the snare; brake hiss 44.63 |
| 45.00 | 22 | Subway / Seoul | Two-beat gap with a four-note station chime (45.00, 45.27, 45.54, 45.80), groove back in at 46.07 with a gayageum-style plucked motif and janggu |
| 53.57 | 26 | Breakdown | Doors close, drums out. Slow motif, pad filter opening, pitch-bent chord from 60.00, reversed motif. Gasp of silence at 61.88 |
| 62.14 | 30 | Climax A | Four on the floor, brass motif. Fill at 69.91. Break at 78.21 |
| 79.29 | 38 | Climax B | Key lift to E, string counter-melody, tambourine. Fill at 87.05 |
| 96.43 | 46 | Resolution | Final hit, hard stop at 96.73, three motif notes alone, final soft note at 101.79, ring-out to 105.60 |

The loop point works because the cue ends in room tone and pencil texture, which is what the cold open starts with.

## Measurements of the final master

Measured with `analyze.py` (pyloudnorm, ffmpeg ebur128, ffmpeg astats).

| Metric | Value |
|---|---|
| Duration / format | 105.600 s, 48 kHz, 24-bit stereo |
| Integrated loudness | -14.0 LUFS |
| True peak (ffmpeg ebur128) | -1.3 dBTP |
| Sample peak (astats) | -1.32 dBFS, no clipping |
| Limiter | 0.6 dB max gain reduction, active 2.0 % of the time |
| Below 150 Hz | side is 30.4 dB under mid, L/R correlation 0.998 |
| Full band | L/R correlation 0.93, mono fold-down loss 0.15 dB |
| Section loudness | discovery -14.9, groove -13.7, basketball -18.0, train -15.6, subway -14.9, breakdown -22.0, climax A -12.3, climax B -11.9 LUFS |
| Climax octave bands vs 1 kHz | 31-63 Hz +8.1, 63-125 +4.8, 125-250 +1.6, 250-500 +1.3, 2-4 kHz -3.8, 4-8 kHz -4.8, 8-16 kHz -8.3 dB |

## Passes and what was wrong

Listening was done with the `describe_audio` tool (an AI listener). I cannot hear audio directly. That tool is not reliable: on pass 3 it described the cold open as a "pulsating synth intro with a rising noise effect", which is not what the code renders (room tone, pencil, two notes, a rip). Treat its judgments below as weak evidence. The numbers are reliable.

**Pass 1.** First full render. -14.0 LUFS, -1.2 dBTP, low end mono. Listener verdict on master, drum stem and lead stem: cheap MIDI demo. Named faults: synthetic whistle and brass, weak snare and clap, harsh hats, rigid timing, muddy bass low-mids, thin strings, basic fills.

**Pass 2.** Rebuilt kick (separate body and beater), snare (shell plus wires), clap (several separately filtered hand hits), hats, toms, congas, Rhodes, brass and whistle. Swing raised from 0.57 to 0.60, snare laid back, more hat timing and velocity variation, bass cut at 240 Hz. First attempt at this pass crashed (`_HATF` constant deleted by mistake, restored). Then raised the quiet lead layers (gayageum +8 dB, lead pluck +7 dB, whistle +3 dB) and the top shelf. Listener verdict: still a demo. Stiff drums, mud at 150 to 250 Hz, motif buried, the three world passages not distinct enough, climax no bigger than what came before, weak ending. Measurement agreed on one point: climax (-12.7 LUFS) was only 0.3 dB louder than the first full groove (-13.0).

**Pass 3 (final).** Bass cut deepened to -6 dB at 220 Hz, master cut -2.5 dB at 230 Hz, Rhodes high-passed at 220 Hz. Strings lowered 3 dB and low-passed at 5.5 kHz. Hats -1.5 dB with a 6.5 kHz dip, shaker -2 dB. Snare +1.5 dB with body at 200 Hz. World sounds raised: ball +3, squeaks +5.5, clacks +5, chime +4 dB, with brighter clacks and chime. Macro level automation: everything before the breakdown held 1.8 dB down, key lift pushed 0.6 dB up. Result: climax B is now 1.8 dB louder than the first full groove and 3.0 dB louder than discovery. Listener (neutral prompt) rated it 7/10 against commercial releases, but also said the drums do not swing and misdescribed several sections, so I do not trust the score.

## Reference comparison: not done

The brief asked for a comparison against 2 to 3 commercial references. I did not do it. I had no licensed or permitted way to obtain commercial audio for measurement on this VM, and I did not play any reference track. No reference was inspected in any form, so there are no reference numbers in this report. The spectral balance figures above are therefore uncompared. The director should A/B the MP3 by ear against tracks in the lane before choosing it.

## License table

| Source | Origin | License |
|---|---|---|
| All drums, bass, keys, brass, strings, plucks, world sounds, fx, reverb impulse responses | Synthesized by the code in `kootrack/` | Original work in this repo, no third-party rights |
| Third-party samples, loops, soundfonts, presets | None used | n/a |

The composition and motif were written for this film and do not quote any existing piece that I know of. That is a statement of intent, not a clearance check.

## Honest self-critique

- This is the main risk: it probably still sounds synthesized rather than played. Two of three AI listening passes called it a demo. Pure numpy synthesis of brass, strings and Rhodes does not reach sampled or recorded quality in the time available.
- The swing is in the code (16th off-beats at 60 %, humanized hats, late snare) but the listener twice reported straight, stiff drums. Either the swing is masked by straight 8th-note parts or it is too subtle.
- The top octave is 8 dB under 1 kHz in the climax. Without a reference I cannot say if that is warm or dull.
- Whether the basketball, train and subway passages read clearly as those things is unverified. The listener did not identify them unprompted on pass 3.
- I never heard any of it. Every sound-quality claim here rests on measurements and an unreliable listener.

## What a human producer would still fix

1. Replace or layer the drums with real CC0 one-shots and replay the hats by hand.
2. Replay the bass on a real instrument or a good sampled bass; keep the written line.
3. Replace synthesized brass and strings with real players or good libraries, or cut them and let keys and guitar carry the motif.
4. Swap the world stem for the actual game audio (ball, train, subway chime) at the cue times in `beatmap.json`.
5. A/B against references and set the top end and low-mid by ear.
6. Record a real pencil and a real paper rip for the cold open.

## Picture-sync ideas this track enables

1. Cut the paper rip to 5.36 s, hold white for the silence at 5.96 to 6.43, land the first world frame on the downbeat at 6.43.
2. Draw the letters K, o, o on the five pencil strokes (0.45 to 3.34 s) so the handwriting is the percussion.
3. Basketball, 27.86 to 36.43: every ball-floor contact on a `ball_bounces` time, release the shot on the jump squeak at 35.25, ball through the net on the swish at 35.89.
4. Train, 36.43 to 45.00: one rail sleeper or window pillar passing per `rail_clacks` pair; horn at 36.16 as the smash cut into the carriage.
5. Subway, 45.00: hold a static platform shot for the two-beat chime gap, doors open on 46.07 when the groove returns, doors close on 53.57 into the night-sky breakdown.
6. Breakdown: slow push-in on the night sky, start a camera tilt-up at 60.00 with the pitch bend, cut to black for the gasp at 61.88, launch the one-take flight at 62.14.
7. Key lift at 79.29: break through the cloud layer or cross to the next island exactly there; the bar of break at 78.21 is the wind-up.
8. Final hit at 96.43 with a cut to white at the hard stop 96.73; the word "Koo" settles on the final soft note at 101.79 and holds through the ring-out, which loops into the cold open.
