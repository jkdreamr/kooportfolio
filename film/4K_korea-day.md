# korea-day 4K master

Section `korea-day`, branch `film/s-korea-day`. Picture code is commit `0e6ea0f` (locked); later commits add only
the 4K assembly and compare scripts and this file. Status at the time of writing: frames 0-55 rendered, frames
56-278 still rendering on CPU (SwiftShader), nothing encoded or scanned yet.

## Numbers

| | |
|---|---|
| Output | 3840x2160, 30 fps, 279 frames, H.264 high, crf 12, preset slow, yuv420p, bt709 tags, no audio |
| Shot `j1` | film frames 0-55 (56 frames), `--to 56` |
| Shot `j2` | film frames 56-278 (223 frames, local 0-222), `--to 223` |
| Split | one straight cut at 55/56, the same split as the low-res render; no other chunks |
| Motion blur | `--subframes 8 --shutter 0.5` on both shots |
| Camera | tables in `film/lib/korea-day-paths.mjs`, unchanged |

## Commands, clean checkout to mp4

```
npm ci
npm run dev -- --port 5199 &                      # the harness renders the live site
cd film && mkdir -p out/k4
# 1. the two shots (run in parallel; FILM_GL=swiftshader is what the CPU render uses)
FILM_GL=swiftshader node harness/render.mjs shots/j1.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5 --to 56  --out out/k4/f_j1
FILM_GL=swiftshader node harness/render.mjs shots/j2.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5 --to 223 --out out/k4/f_j2
# 2. retakes of the wing wipe (j2 frames 0-5), see "Mismatches"
qa/korea-day-4k-retakes.sh 12
# 3. assemble + encode: writes out/k4/seq, out/k4/takes.txt, out/k4/korea-day-4k.mp4
cd out && python3 ../lib/korea-day-4k.py v18/seq
# 4. compare with the approved cut: writes out/k4/compare.txt
python3 ../qa/korea-day-4k-compare.py k4/seq v18/seq
# 5. duplicate / spike / luma scan (reads <dir>/korea-day.mp4 and <dir>/seq)
ln -sf korea-day-4k.mp4 k4/korea-day.mp4 && python3 ../qa/korea-day-scan.py k4 > k4/scan.txt
```

Do not resume `j2` part-way with `--from`: the harness pre-rolls only 30 frames, and the walkers, pigeons and
lanterns are stepped from frame 0. Render it straight through.

## Post steps

The low-res delivery had no patches, composites or grades: `film/lib/korea-day-ring.py` copies j1 0-55 then j2 0-222
into one sequence and encodes it. The 4K assembly (`film/lib/korea-day-4k.py`) does the same, with
`-profile:v high -preset slow` added, plus one step:

- **Frames 56-60:** each is taken from whichever 4K take (main render or a retake) is closest to the approved frame.
  The choice is written to `out/k4/takes.txt`. Every frame is a native 4K render; nothing is upscaled.

## Non-code input

- **Approved 960x540 frames** in `film/out/v18/seq/f000000.png` .. `f000278.png` (not in the repo). They are used by
  the take selection for frames 56-60 and by the compare. They are the PNGs the approved `korea-day.mp4` was encoded
  from; `ffmpeg -i korea-day.mp4 film/out/v18/seq/f%06d.png` from the approved file gives them back to within the
  crf 12 loss.
- No plates, alpha files or low-res frames go into the picture.

## Mismatches against the approved cut found so far

Measured as mean abs difference of the 4K frame box-downscaled to 960x540.

- **Frames 0-55:** 0.2 to 0.7/255 on every frame. Nothing to fix.
- **Frames 60-71 of the main take:** 1.9 to 2.1/255. Frames 72 onward are not compared yet.
- **Frames 56-59 (wing wipe):** main take is 18.8, 10.1, 3.7, 10.4/255 off. Cause: not resolution. Two 960x540
  re-renders of the same commit differ from the approved frames by the same amounts, and v17 and v18 differed there too.
  The jet's strobe and beacon lights and its wing vapour puffs (`src/game/world/JetFlight.tsx`: `clock.t`,
  `puffs.carry`, its own `rand`) advance in real time during page load, before the harness freezes time, so their phase
  at frame 56 depends on how long the load took. Sky, sun, fog and light values logged per frame are identical between
  runs; from frame 61 takes agree except about 0.6% of pixels along the tree line and at the small aircraft.
- **Fix used:** retakes. Out of 9 finished 4K takes the first six frames fall into repeating groups:

  | Take group | 56 | 57 | 58 | 59 | 60 | 61 |
  |---|---|---|---|---|---|---|
  | rr_3, 6, 7, 8 | 0.1 | 1.8 | 6.3 | 1.9-2.0 | 1.9 (4.4 in rr_3) | 2.0 |
  | rr_2, 4, 5 | 9.8 | 4.4 | 2.0 | 1.9 | 1.9 | 2.0 |
  | rr_1 | 25.8 | 16.6 | 2.0 | 1.9 | 1.9 | 2.0 |
  | main | 18.8 | 10.1 | 3.7 | 10.4 | 1.9 | 1.9 |

  No single take is under 4/255 on all of 56-60 yet, so the assembly takes 56-57 from the first group and 58-59 from
  the second. That is a splice of two takes inside the wing wipe; it has not been reviewed by eye yet.
- **Not fixed at the source:** there is no seed or clock pin for the jet lights and vapour in the harness. A GPU render
  will hit the same thing with a different load time and needs the same retake step (or a pin added to the harness,
  which would also change the approved low-res frames unless it reproduces their phase).
- Approved mean luma (0-255, 960x540) for checking a take quickly: frame 56 156.6, 57 151.0, 58 118.4, 59 130.5,
  60 131.0.

## Sound-sync frames (unchanged from the approved cut)

0 jet in frame; 19 first cloud; 43-55 wing arrives (fills lens 52-55); 56 cut on the wing; 56-59 wing leaves;
102-103 through the SEOUL letters; 108-109 gate wall reaches the lens; 109 first lantern string lights, sky steps;
111-112 centre of the tunnel; 114-115 out of the gate; 116, 130, 140, 151, 165, 186 lantern strings light;
121, 129, 148-149, 162-163, 182-183, 202-203, 222-223 strings pass over the lens; 148 first paving cross band;
206 crest begins; 266-272 top of the crest; 278 last frame.

## Update after the first full assembly

- Paving strips partly missing at 4K (seen at film frames 190 and 230): the strips' `polygonOffsetFactor` is a per-pixel slope bias, 4x weaker at 2160 lines. Fixed in `shots/j2.mjs` by scaling it with canvas height / 540 (factor unchanged at 540 lines). j2 is re-rendered from local frame 50 into `out/k4/f_j2b` and replaces `out/k4/f_j2` from the first frame where both runs agree.
- Wing wipe: `lib/korea-day-4k.py` keeps the previous frame's take when it is within 0.1/255 of the best, so frames 56-57 come from one retake and 58-60 from another.
- `qa/korea-day-scan.py` reads frame 0 scaled to 960x540 so the jet bbox check works at any size.
- First assembly (before the strip fix): no frame over 4/255 against the approved cut, max 3.16 at frame 109.
