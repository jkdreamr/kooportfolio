# ksig section: 4K master

One continuous shot, `film/shots/ksig.mjs` (+ `film/shots/lib/ksig.mjs`), 223 frames at 30 fps, 3840x2160.
Code commit of the approved 960x540 cut: `428682e` on `film/s-ksig`. The 4K render runs that commit unchanged;
this commit only adds the driver, the compare script and this file.

## Commands, clean checkout to final mp4

1. Check out `film/s-ksig`, install as for the site, start the dev server the harness expects (default `--url` of
   `film/harness/render.mjs`, http://localhost:5199).
2. `sh film/shots/lib/ksig-4k.sh render` (frames to `film/out/ksig_2160/f%06d.png`; finished frames are skipped).
3. `sh film/shots/lib/ksig-4k.sh encode` (writes `film/out/v3/ksig_4k.mp4`: h264 high, crf 12, preset slow, yuv420p,
   bt709 tags, 30 fps, no audio).
4. `python3 film/qa/ksig-compare.py film/out/ksig_2160 <approved 960x540 frames>` (downscale to 960x540, per-frame
   mean abs difference against the approved cut, frames over 4/255, luma/duplicate/flat scan).

`FILM_GL=swiftshader` is the default in the driver (llvmpipe hangs on frames with a dancer close to the lens).
Node v24.22.2 was used.

## Frames, sub-frames, shutter

Shutter 0.5 everywhere. One shot, no cuts, frames 0-222. Chunks (exactly the chunks of the approved cut):

| frames | sub-frames |
|---|---|
| 0-182 | 8 |
| 183-189 | 16 |
| 190-193 | 32 |
| 194-197 | 32 |
| 198-200 | 32 |
| 201-205 | 16 |
| 206-211 | 16 |
| 212-216 | 16 |
| 217-222 | 16 |

Each chunk is its own `render.mjs` process; the harness pre-rolls 30 frames before a chunk's first frame.
On the CPU box chunk 0-182 ran alone in one process while the other chunks ran one after another in a second.

Sync frames (unchanged from the approved cut): ball passes the lens 6-7, rim leaves frame 12-14, light swap on beat 2
at 28, last title letter lands 112, arch crosses the lens 177-180, jet nose enters 190, sky step 196 (beat 14),
belly clears 201, last frame 222 = korea-day frame 0.

## Post steps

None. Every delivered frame is the render as it came out: no grade, no composite, no patch, no join. The mp4 is the
PNG sequence encoded once. Nothing is upscaled.

## Non-code inputs

None. No plates, low-res frames or alpha files. All film-only geometry (room closure, ceiling timbers, title letters,
cup, ball, jet copy, clouds, wingtip lights) is built in code at setup. Korea-day's frame-0 camera, jet pose and sky
colours are constants inside `film/shots/ksig.mjs` (taken from `origin/film/s-korea-day` at `0e6ea0f`).

## Clock and seeds

The shot drives everything from the frame index: crowd poses, ball, jet and camera from sub-frame time, light and
sky steps from the whole frame. The daylight clock is held by `__film.hour` (22 at setup, 15 from frame 196). Canvas
textures use a fixed-seed generator. No wall-clock input is known; this is not proven beyond the comparison below.

## Provenance of the approved low-res frames

- Frames 0-182 of the approved cut were rendered once, at the code of commit `6af4963`. Later commits changed only
  the jet, sky and end of the shot, and the jet is hidden before table frame 368 (film frame 184), so current code is
  expected to give the same frames 0-182. This is an expectation, checked only by the comparison in step 4.
- Frames 183-189 were rendered at `0cd37c1`-era code and re-checked byte-identical at `d848b93`.
- Frames 190-201 are from `d848b93`, 202-222 from `428682e`.

## 4K-only mismatches found so far

None. `film/qa/ksig-compare.py` on the finished CPU render: no frame is over 4/255 against the approved cut; the largest
is 2.43 (frame 52). Frames 47-76, 121-162 and 173-182 are between 1.5 and 2.5; frame 53 was checked side by side and
differs only in finer floor-tile and ceiling-timber lines (same people, places, poses). So current code does reproduce
the approved frames 0-182. mpdecimate keeps 223 of 223 and no scene-change score is over 0.25 in the 4K file.

## Stills

Three poster stills are separate renders of single frames with one sub-frame (no motion blur), same code:
`node film/harness/render.mjs film/shots/ksig.mjs --w 3840 --h 2160 --fps 30 --from F --to F+1 --out film/out/ksig_stills`
for F = 124, 170, 208.
