# Sports section, 4K master

447 frames, 3840x2160, 30 fps. Section-local frame numbers throughout. Approved low-res cut: 960x540, commit `de211ef`.

Status when this was written: five of eight takes rendered at 4K on the CPU box (llvmpipe); the 4K assembly, the post
steps at 4K, the encode and `master_check.py` have **not** been run yet. Items marked "not yet run" below are untested.

## Commands, clean checkout to mp4

```bash
npm ci && npx playwright install chromium        # as for the low-res film
npm run dev -- --port 5199 &                     # the harness loads http://localhost:5199 (--url to change)
film/qa/sports_4k.sh                             # eight takes -> film/out/takes4k/<take>/f%06d.png, logs in film/out/logs
TK=takes4k V=v3_4k PRESET=slow film/qa/sports_v3.sh   # post + assembly -> film/out/v3_4k/fr (447 png) and film/out/v3_4k/sports.mp4
python3 film/qa/master_check.py film/out/v3_4k/fr film/out/v3/fr   # against the approved 960x540 frames + scan
```

`sports_4k.sh` is the same harness command per take as the wrapper the CPU render is running (`take4k.sh`, outside the
repo); the committed script itself has not been run end to end. `sports_4k.sh s9M s5M` renders only those takes.
Run takes one at a time on one machine (see "Setup drift").
Python: Pillow 12.3, numpy 2.2. ffmpeg with libx264.

Encode (inside `sports_v3.sh`): `libx264 -profile:v high -preset slow -crf 12 -pix_fmt yuv420p`, bt709 matrix/primaries/trc, tv range, no audio, 30 fps.

## Takes

Shutter 0.5 (harness default) on all. `FILM_FRAMES` is in 60ths; "-" = the shot's default.

| Section frames | Take | Shot file | FILM_FRAMES | Take frames used | Sub-frames |
|---|---|---|---|---|---|
| 0-82 rowing | s3M | film/shots/s3n.mjs | 166 | 0-82 | 8 |
| 83-138 skate | s5M | film/shots/s5.mjs | - | 0-55 | 8 |
| 139-194 badminton | s6M | film/shots/s6.mjs | 112 | 0-55 | 8 |
| 195-250 football | s9M | film/shots/s9.mjs | - | 0-55 | 16 |
| 251-306 gym | w8M | film/shots/w8.mjs | - | 0-55 | 16 |
| 307-362 golf drive | s7M | film/shots/s7.mjs | 136 | 12-67 | 16 |
| 363-390 golf hole | g8L | film/shots/g8.mjs + `FILM_G8_REPLAY` | - | 0-27 | 16 |
| 391-446 basketball | r7M | film/shots/r7.mjs | 116 | 2-57 | 16 |

The low-res render was split per take and nowhere else. Clocks, hours and seeds are set inside each shot file; there
are no extra pins outside them except the hole's pin (below).

## Post steps (film/qa/sports_v3.sh)

All drawn at output resolution from the 4K takes; nothing is upscaled. Both scripts work in 960x540 units scaled by width/960.

1. `water_in.py <takes>/s3M <out> 83`: waterline IN composited over rowing. Touches frames 0-82 (the waterline and tint on the first frames; check the script for the exact fall-off).
2. Straight copies of the take frames per the table.
3. `cover.py <out> 83 139 195 251 307 363 391`: the joins, made from the two renders either side.
   - 83: spray thrown from 76, full cover 80-82, clears by 85, lens drops to about 100.
   - 139: wheel to cork pass-through, about 135-142.
   - 195: shuttle to football pass-through, about 191-198.
   - 251: football to plate, 248-253.
   - 307: plate to golf ball, 299-310 (ball settle to 314).
   - 363: drive to green.
   - 391: cup to hoop, 385-390 and the first basketball frames.
   The exact frame windows are the constants in `cover.py`; the ranges above are from the low-res delivery notes.
4. ffmpeg encode.

Not yet run at 4K: steps 1 and 3. They were made resolution-aware (noise/texture grids and blur radii scale by 4) and at
960x540 still reproduce the approved frames, but random-noise textures are generated at 4x the grid, so spray clumps
and lens drops may not land identically; that is the first thing to compare.

## Non-code inputs

- `film/shots/g8_approved.json` (committed): the approved hole take's camera on each of its 448 sub-frames, read from that take's render log. Needed for the hole take.
- Approved 960x540 frames for the comparison (`film/out/v3/fr`, 447 png): not in the repo. Either extract from the approved `sports.mp4` (crf 12, so allow ~1/255 codec error) or ask for the png set.
- No plates, alpha files or low-res frames go into the picture.

## 4K-only mismatches found so far

**Setup drift (all takes with bots).** A shot's `pageSetup` plays the game in real time (`setTimeout` ticks, React
state) before the film clock takes over. At 3840x2160 on a slow renderer, or with other renders running, it lands
elsewhere: the gym take started with the bar still on the rack; the golf drive got a different apex and camera
(6 frames over 4/255). Fix: `--setupw 960 --setuph 540` in `film/harness/render.mjs` runs load and setup in a 960x540
viewport, then resizes and steps the film with dt = 0 until the canvas has the output size; and one take at a time.
On a fast GPU the same drift can appear in the other direction (setup running faster than on the box that made the
approved takes): compare the first frames of each take with the approved ones before rendering the rest.
With `FILM_GL=gpu` the load-time 2 fps cap noted on `film/gpu` applies; this branch does not have that switch.

**Golf hole (363-390).** `g8.mjs` films whichever putt the bot holes first, on a pin picked from `Date.now()`; five
reruns gave five different putts on three pins. Fix: `FILM_G8_REPLAY=film/shots/g8_approved.json` starts the round on
pin 1 (`[5,1,-304]`) and, after a real holed putt on that pin, drives the camera and the film ball from the approved
take's logged per-sub-frame camera instead of from the new putt. `--expect "pin [5,1,-304]"` makes the harness exit 3
before rendering if setup did not reach that pin; `sports_4k.sh` retries. At 960x540 the replay is within 0.9/255 of
the approved take on all 28 frames; the visible difference is the ball's dimple rotation phase while it rolls.
The last sub-frame's camera was not in the log and is extrapolated from the two before it.

**Measured, 4K take scaled to 960x540 against the approved take (mean abs /255), before post:**
football max 2.81 (frames 2-13 over 1.5), skate max 1.97, badminton max 2.41 (take frame 52).
**Rowing and basketball (fixed in set-up, shot files changed after de211ef):** the games step at 60 Hz off a time
remainder that differed run to run, so oar catches and the basketball landed a sub-frame off (rowing up to 16/255 on
take frames 81, 53, 38; basketball up to 16/255 on 53, 9, 52). Rowing also started its race a variable number of real
milliseconds after "start". `film/shots/s3.mjs` and `film/shots/r7.mjs` now pin the race start and the step remainder in
set-up (comments there). At 960x540 both takes are pixel-identical to the approved takes (0.0 on all frames; catches on
35, 43, 46, 55). At 3840x2160: rowing take frames 0-50 are within 1.22/255 of the approved take; frames 51-82 and the
whole basketball take were still rendering when this was written and are not compared yet.

**Hole replay crash (fixed):** during the page resize the replay camera could be set without a position and `gl.render`
threw. `film/harness/runtime.js` ignores a camera without `pos`, and `render.mjs` clears it for the zero-time resize
steps. Not yet confirmed by a finished 4K hole take.

**Seen at 4K, not fixed:** the basketball net cords are 1-pixel lines, so they draw thinner and fainter at 3840x2160 than
in the approved cut (seen on the earlier, mistimed 4K basketball take).

Takes compared at 4K (downscaled to 960x540, against the approved takes, before post), maximum per-frame mean abs
difference of 255: skate 1.97, badminton 2.41, football 2.81, gym 1.93, golf drive 3.60.
Hole and basketball: no finished 4K take yet.

**Not looked at yet:** walkers, ambient life, lights and particles frame by frame at 4K; line/point primitives that
are 1 px wide at any resolution (thinner relative to the frame at 4K).

## Code changed after de211ef

- `film/harness/render.mjs`: `--setupw/--setuph`, `--expect`.
- `film/shots/g8.mjs`: replay mode, off unless `FILM_G8_REPLAY` is set.
- `film/qa/cover.py`, `film/qa/water_in.py`: size from the input frames instead of fixed 960x540.
- `film/qa/sports_v3.sh`: `TK`, `V`, `PRESET`.
- New: `film/qa/sports_4k.sh`, `film/qa/master_check.py`, `film/shots/g8_approved.json`.

The other seven shot files are unchanged.
