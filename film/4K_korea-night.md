# korea-night, 4K master

The locked 503-frame section (approved 960x540 cut: commit f9f4b6a, assembled by `film/shots/_korea_night_v4.sh`)
at 3840x2160, 30 fps. Three shots, no grade, no composite, no patch; the only post step is the join.

## Commands, clean checkout to mp4

    npm ci && npm run dev -- --port 5199 & # the harness renders against the dev server (film/README.md)
    film/shots/_korea_night_4k_render.sh   # 11 render runs, JOBS=3 at a time, into film/out/m4k/{x2,j5,j6}
    film/shots/_korea_night_4k.sh          # joins 503 frames, encodes film/out/m4k/korea-night-4k.mp4, prints ffprobe
    python3 film/shots/_korea_night_4k_cmp.py -v   # needs the approved frames, see "Inputs"

A single run is `film/shots/_korea_night_4k_render.sh j6 42 84` (shot, from, to; `to` is exclusive).
The renders that made the delivered file were started by hand with the same command line per run
(`node film/harness/render.mjs film/shots/<shot>.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --from A --to B`,
`J6_GAP` in the environment for j6); `_korea_night_4k_render.sh` is that list written down, and has not itself been
run end to end.

## Frames

| Film frames | Shot | Shot frames | Render runs (from-to, to exclusive) |
|---|---|---|---|
| 0-126 | x2 street, booth, stair top | 0-126 | 0-20, 20-42, 42-66, 66-90, 90-110, 110-128 |
| 127-336 | j5 stairwell, station, train | 10-219 | one run 10-220 |
| 337-502 | j6 Han, tower, moon | 0-165 | 0-42, 42-84, 84-125, 125-166 |

503 frames. All shots: 8 sub-frames, shutter 0.5 (harness default), 30 fps. x2 and j5 replay the shot from frame 0
before each run (`preroll` 1000); x2 replays its flash frames with blur (`shot.fullPre`). j6 has `preroll` 2.

## Post steps

- Join only: x2 0-126, then j5 10-219, then j6 0-165 (`JOIN=127`). No grade, no patch, no composite.
- In the approved cut film frames 127-148 came from a second j5 run (`j5b`, same code as the final j5, rendered after the
  stair rails were sleeved) and 149-336 from the first. At 4K one j5 run gives both; 127-148 differ from the approved
  frames by at most 2.26/255.
- Encode: `scale=in_range=full:out_range=tv:out_color_matrix=bt709`, libx264 high, crf 12, preset slow, yuv420p,
  bt709 primaries/transfer/matrix, tv range, no audio.

## Inputs that are not code

None for the render. The comparison needs the approved 960x540 frames as `film/out/v4/seq/s0000.png` .. `s0502.png`
(the output of `_korea_night_v4.sh`; they exist only on the machine that rendered them, or extract them from the
approved mp4, which adds h264 loss of about 0.2/255).

## 4K-only mismatches found, and what was done

1. **Han fountain / ferry / water clock (j6).** j6 sets the site's R3F clock (`elapsedTime`) from film time but did not
   reset the clock's last reading, so the first stepped frame added the real seconds since the page's last own frame.
   That is an unrecorded, per-run amount: about half a second at 960x540, several seconds at 4K. The fountain arcs came
   out in another phase (film frames 379-380 differed by 18-22/255).
   Fix, in `film/shots/j6.mjs` only: `rs.clock.oldTime = performance.now()` when the clock is set, and `J6_GAP` (seconds)
   added to it. The values reproduce what each approved run had, found by rendering a few 960x540 frames per run at
   several values and taking the closest to the approved frames:

   | j6 run | J6_GAP | film frames | worst diff after |
   |---|---|---|---|
   | 0-42 | 0.45 | 337-378 | 3.33 (frame 344) |
   | 42-84 | 0.857 | 379-420 | 1.80 |
   | 84-125 | 0.6 | 421-461 | 1.34 |
   | 125-166 | 0 | 462-502 | 0.92 |

   The values are fits, not recovered logs. The approved cut has a fountain phase step at 378/379 (run boundary); it is
   reproduced, not removed. The values above are the ones written down when the runs were started; the run logs do not
   record the environment.
   On a faster machine the same pin should hold, because `oldTime` is reset; that was not tested on a GPU.
2. **Lamp reflections on the river, film frames 337-378.** The orange patches sit up to about 30 px (at 960 wide) from
   where they are in the approved frames; same patches, same count. This is the residue of the 0.45 fit. Not fixed.
3. **Frame 23** (street lamps switch on): mean luma 2.1 higher than approved; diff 2.25/255. Not fixed.
4. **Frame 421**: the rabbit at the bottom-left edge is a few pixels off. Not fixed.
5. Two renders of the same frame are not byte-identical even at 960x540 (walker edges, as reported for the low-res cut).

## Result on the CPU render

All 503 frames compared (4K box-downscaled to 960x540 vs approved PNG, RGB mean abs diff): none over 4/255, max 3.33 at
frame 344, mean 1.47. Sync frames unchanged (flash rises +4.0/+3.7/+3.5/+3.4 at 63/66/70/73).
