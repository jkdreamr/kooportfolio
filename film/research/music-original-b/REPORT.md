# music-original-b: "Koo: The World Premiere" soundtrack candidate B

Original 105.45 s track at 132 BPM, 4/4, G major pentatonic with a whole-tone lift to A at bar 43 (76.36 s). UK garage / breakbeat groove with a Korean thread: a gayageum-like plucked motif, janggu and buk style drums, Rhodes and pads, and picture-specific percussion (basketball, sneakers, rail clacks, subway chime). Every sound is synthesized in Python from oscillators and noise. No samples, soundfonts or third-party audio are used anywhere, so the director owns it outright.

## Attachments (not in git)

| File | URL |
|---|---|
| 320k MP3 | https://app.devin.ai/attachments/dff45305-5004-48ae-b6e5-4cab6a76492f/koo_premiere_B.mp3 |
| Master WAV, 48 kHz 24-bit stereo | https://app.devin.ai/attachments/51e45356-6d93-44c4-9e3a-a2892742af84/koo_premiere_B_master.wav |
| beatmap.json (also committed here) | https://app.devin.ai/attachments/9946d91c-9550-46c6-8b70-015b043238b6/beatmap.json |
| Stem: drums (kit, janggu/buk, ball, squeaks, rail clacks) | https://app.devin.ai/attachments/efbc99fe-7d24-4d8c-94ed-b18d1d8ae0aa/koo_premiere_B_stem_drums.wav |
| Stem: bass | https://app.devin.ai/attachments/e1407ade-80e6-49ef-9d42-88b3474849cb/koo_premiere_B_stem_bass.wav |
| Stem: harmony (Rhodes, stabs, pads) | https://app.devin.ai/attachments/01b209b2-a499-43b0-ab8b-be5b4f8e6bcf/koo_premiere_B_stem_harmony.wav |
| Stem: motif/lead (gayageum, pluck, bell, "Koo" vocal chop, whistle) | https://app.devin.ai/attachments/9f7225ad-5756-4e9e-86e2-ad7fefdb7524/koo_premiere_B_stem_lead.wav |
| Stem: fx (paper, pencil, room tone, chime, swells, horn) | https://app.devin.ai/attachments/1d5e7bd6-eb23-494d-8080-b20b88d4b06d/koo_premiere_B_stem_fx.wav |
| Spectrogram PNG | https://app.devin.ai/attachments/74ef9d79-058d-4615-92a2-04976ba66258/koo_premiere_B_spectrogram.png |

Stems are the same length as the master and start at sample 0. They are pre-master bus outputs (after sidechain, sends and bus processing), so their sum is the mix before the master EQ, glue compressor and limiter, not a bit-exact copy of the master.

## Reproduce

```
pip install numpy scipy soundfile pedalboard pyloudnorm   # ffmpeg also required
cd film/research/music-original-b
python3 make_track.py OUT_DIR    # master, 5 stems, rewrites beatmap.json (about 2 min)
./analyze.sh OUT_DIR             # loudness, true peak, mono check, spectrogram, MP3
```

Versions used: Python 3.10.12, numpy 2.2.6, scipy 1.15.3, soundfile 0.14.0, pedalboard 0.9.26, pyloudnorm 0.2.0, ffmpeg 4.4.2. All randomness is seeded.

- `synth.py`: the instruments (kick, snare, clap, hats, shaker, crash, janggu, buk, ball bounce, sneaker squeak, net swish, rail clack, train horn, paper rip, pencil, room tone, gayageum-like pluck with slides and nonghyeon vibrato, Rhodes, bell, pluck lead, pads, bass, synthetic "Koo" vocal chop, whistle).
- `make_track.py`: arrangement, swing and humanisation, sidechain, reverb and delay sends, bus processing, master chain (oversampled look-ahead limiter), export, beatmap.
- `analyze.sh`: measurement.

## The motif

Pentatonic, two 2-bar phrases, swung 16ths.

- Phrase 1: E5 G5 A5 G5 | D6 B5 A5
- Phrase 2: E5 G5 A5 G5 | E5 D5 G5 (resolves to the tonic)
- After the lift (bar 43) everything is up a whole tone: F#5 A5 B5 A5 | E6 C#6 B5, then F#5 A5 B5 A5 | F#5 E5 A5.
- Resolution after the final hit: F#4 E4 A4 alone, then one soft A.

Chords, one per bar: Cmaj9, D6/9, Em7, Gadd9/B (IV, V, vi, I6), so the loop never sits on the tonic until the final hit.

## Timeline (all times in beatmap.json, sample accurate)

| Time s | Bars | What happens | Picture hook |
|---|---|---|---|
| 0.00 | 1 to 4 | Room tone, pencil strokes, soft motif notes at 2.73 and 4.55 | White page, "Koo" |
| 5.85 | 4 | Paper rip (0.92 s) | Page tears |
| 6.77 | 4 | 0.5 s hole of true silence | Hold on black or white |
| 7.27 | 5 | Rip downbeat: buk hit, motif on gayageum, Rhodes | Fall into the world |
| 14.55 | 9 | Drums and bass enter in layers | Camera rises over the island |
| 21.82 | 13 | Build bars | |
| 25.45 | 15 | Full garage groove, motif on pluck plus gayageum | Exploration |
| 32.73 | 19 | Basketball half-time: ball bounce is the kick, squeaks are the hats, clap on 3 | Court |
| 39.09 | 22 | Ball dribble accelerates to a stop (bounce times in `ball_bounces_s`) | Ball settles, cut |
| 40.00 | 23 | Train: a da-dum rail-clack pair on every beat carries the rhythm over a soft kick, horn, motif on whistle and gayageum | Train |
| 46.36 | 26.5 | Two-beat gap with only a placeholder chime | Station announcement |
| 47.27 | 27 | Subway/Seoul: motif on gayageum with bends and vibrato, janggu pattern | Seoul island |
| 53.64 | 30 | Janggu roll | |
| 54.55 | 31 | Breakdown: no drums, motif at half speed | Night sky |
| 58.18 | 33 | Rise made of the reversed motif plus an accelerating janggu roll, no noise riser | Stars, push in |
| 61.59 | 34 | Quarter-beat silence | Blink cut |
| 61.82 | 35 | Climax A, everything in | One-take flight starts |
| 76.36 | 43 | Key lift to A, four-on-the-floor, whistle counter-melody | Second island or biggest reveal |
| 83.64 | 47 | Counter-melody repeat | Third island |
| 92.73 | 52 | Final run | |
| 94.55 | 53 | Final hit, then hard stop at 94.95 | Smash cut to white |
| 96.36, 97.27, 98.18 | 54 | Last three motif notes alone | Letters K, o, o |
| 100.00 | 55 | Final soft note, rings to 105.45 | "Koo" sits still |

Loop: the tail decays into the same room tone the cold open starts on, so 105.45 s cuts back to 0.00 without a jump.

## Master measurements (final render, `analyze.sh`)

| Measure | Value |
|---|---|
| Format | 48 kHz, 24-bit PCM, stereo, 105.4545 s (5,061,818 samples) |
| Integrated loudness (ffmpeg ebur128) | -14.0 LUFS |
| True peak | -1.3 dBTP |
| Sample peak | -1.48 dBFS, flat factor 0 (no clipping) |
| Loudness range | 7.8 LU |
| L/R correlation below 120 Hz | 0.9985 (sub is mono) |
| L/R correlation full band | 0.676 |
| Mono fold-down | -14.83 LUFS (0.83 LU loss) |
| Limiter | at most 1.0 dB gain reduction, active 0.1 percent of the time |
| 3 s RMS | about -20 dBFS in discovery, -17 in exploration, -15 in the climax |

## License table

| Source | Origin | License |
|---|---|---|
| All drums, Korean percussion, ball, squeaks, rail clacks, horn, paper, pencil, room tone | Synthesized in `synth.py` | Original work, owned by the repo owner |
| Gayageum-like pluck, Rhodes, bell, pluck lead, pads, bass, whistle, "Koo" vocal chop (formant synthesis, not a recording) | Synthesized in `synth.py` | Original work |
| Subway chime | Original 4-note figure written for this track. It does not reproduce any real Seoul Metro jingle | Original work |
| Third-party samples, soundfonts, loops, presets | None used | n/a |

Libraries (numpy, scipy, soundfile, pedalboard, pyloudnorm, ffmpeg) are open source tools and add no content.

## How it was reviewed, honestly

- Listening was done only with the `describe_audio` tool (an automated audio model) on the full MP3 and on isolated gayageum and vocal renders. I cannot hear audio myself, and no human has listened to this. The tool is a weak critic: it kept calling the gayageum voice "retro synth" or "music box", which I take as evidence that the timbre still reads as synthetic.
- Measurement: ffmpeg ebur128 and astats, band energy, correlation, 3 s RMS, and visual inspection of the spectrogram.
- Commercial references: I did NOT listen to or analyze any commercial reference recordings. The lane references in the brief (Hi-Fi RUSH, Bomb Rush Cyberfunk, Spider-Verse) informed the style only from general knowledge. A/B against real references is still to do.

### Passes

| Pass | What the review said was wrong | What I changed |
|---|---|---|
| 1 | Demo-like. Thin drums, muddy low end, harsh top, dry, motif buried, robotic vocal chop | New gayageum model (pick noise, slides, vibrato), softer vocal formants, rebuilt kick and hats, more reverb, master EQ |
| 2 | Still boxy, muddy, harsh, repetitive | Stronger kick and snare transients, bass mid layer, darker lead and bells, quieter counter lines, gayageum takes the train passage, custom oversampled limiter instead of a brickwall plugin |
| 3 | Rated 4/10. Motif buried, piercing 6 to 8 kHz, flat energy curve, possible clashes at 21 to 35 s | Em9 changed to Em7 (the F# rubbed against the motif's G), bass approach notes made diatonic in both keys, lead stem +2.3 dB, hats low-passed and lowered, drum bus cut at 380 Hz and lifted at 3.8 kHz, shared short room on all non-bass stems, per-section gain so the track rises from discovery to the lift |
| 4 | Rated 5/10. Motif now clear, build and lift confirmed, clean stop. Harsh highs and clashing layers at 66 to 75 s | Climax stabs darker and quieter, octave pluck double lowered, wide vibrato removed from the doubled gayageum, hats lowered again |
| 5 (final) | Rated 6.5/10. Good arrangement and solid low end. Remaining: thin, boxy snare and clap; upper-mid crowding at 76 to 95 s; stereo image judged narrow | Not addressed, see below |

## Self-critique: what a human producer would still fix

1. Drums. The synthesized snare and clap are the weakest sounds and are the main reason this is not yet "a record". Layering two or three CC0 one-shots (license recorded per sample) or a proper 909/breakbeat resynthesis would fix most of it. Use the drum stem as a guide and replace.
2. Climax B (76 to 95 s) is crowded between 2 and 5 kHz: pluck, gayageum, whistle counter-melody and stabs overlap. Needs arrangement thinning or dynamic EQ on the lead bus.
3. The gayageum voice is a physical-model-style pluck with bends. It suggests the instrument but would not fool a Korean listener. A real gayageum player or a licensed sample library would lift the Seoul passage a lot.
4. The "Koo" vocal chop is formant synthesis. One real recording of the owner saying "Koo", pitched and chopped, would be better and more personal.
5. Width: sub and kick are mono by design, but mid elements are only moderately panned. A human would widen pads and stabs in the climax.
6. No A/B against commercial references was done, and no human ear has checked tuning, groove feel or translation on phones and laptop speakers.
7. The subway chime is a placeholder for a real announcement recording that the picture team must source legally.

Overall: the structure, timing and sync data are solid and usable now. Sound quality is a strong sketch, not a finished commercial master.

## Picture-sync ideas this track enables

1. Cut the paper rip to `paper_rip_start` 5.85 s and hold a blank frame for the 0.5 s silence hole at 6.77 s, so the world appears exactly on the 7.27 s buk hit.
2. Animate the basketball from `ball_bounces_s`: 19 bounce times from 32.73 s, ending in an accelerating dribble that settles at 39.96 s, then cut to the train on the 40.00 s downbeat.
3. Train passage: show a rail joint passing on each da-dum pair (one pair per beat, every 0.4545 s from 40.00 s), with the camera travelling at a speed that matches 132 BPM.
4. Put the real station announcement or door chime in the 46.36 to 47.27 s gap, and reveal the Seoul island on 47.27 s when the gayageum enters.
5. Breakdown 54.55 to 61.82 s: one slow move across the night sky, speed ramping with the accelerating janggu roll from 58.18 s, one black frame flash at 61.59 s, then the flight.
6. One-take flight: change island on 61.82 s (Home), 76.36 s key lift (Stanford or the widest vista), 83.64 s (Korea). Use `sidechain_kicks_s` for subtle camera or bloom pulses.
7. Smash cut to white on the 94.55 s final hit, then type K, o, o on 96.36, 97.27 and 98.18 s, with the final soft note at 100.00 s as the cursor or logo settles.
8. Loop the film for the site: the 105.45 s end matches the 0.00 s room tone, so the hero video can loop without an audible seam.
