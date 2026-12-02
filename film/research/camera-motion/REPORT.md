# How the reference cameras move

Earlier research measured shot lengths. This measures the camera itself, frame by frame, in the eight reference sequences, and turns it into rules for our rig. It answers the owner's note on the previews: "camera movements are not clean at all, why does it go side to side so much gives me a headache".

Short answer: in the references the camera goes **forward**, not sideways. In 59 moving shots under 6 s, 49 (83%) never reverse their sideways heading at all, the median sideways drift is 3% of frame width per second, and the picture grows (forward motion) at a median 12% per second. The 46 s Evil Genius 2 one-take changes sideways heading once every 5 s on average, and two of those changes are hidden behind an object that fills the lens.

## Method

- Capture: official YouTube upload played in Chrome at 720p, screen recorded with FFmpeg `x11grab` at 30 fps. A 24-bit barcode drawn under the player from `requestVideoFrameCallback` `mediaTime` stamps every captured frame with its source time, so duplicated screen frames are dropped and all timecodes below are source timecodes. 28.6 to 29.4 unique source frames per second were captured for seven films and 25.4 for GTA VI. Captures, frames and strips stay outside this repo.
- Measurement: `film/qa/sway.py` (extended in this branch). It decodes to 320x180 grey, measures per-block phase-correlation shifts between consecutive frames and robustly fits a 4-parameter picture motion: shift x, shift y, scale, rotation.
- Cuts: FFmpeg `select=gt(scene,...)` candidates, confirmed by a quadrant-histogram spike test, then checked by eye on 0.5 s time sheets and on 9-frame rows at every doubtful point. Corrections made by eye: 2 false cuts removed in Evil Genius 2, 1 in Zelda, 4 in Ratchet; 1 missed cut added in Forza (0:41.9); the hidden wipes and same-take segments in Evil Genius 2, Zelda and Ratchet were placed by eye and are accurate to about 0.2 s.

### Columns

| column | meaning |
|--|--|
| pan med / p95 | sideways picture speed, % of frame width per second. + = camera heading right. Median over the shot, and 95th percentile of the absolute value |
| tilt med / p95 | vertical picture speed, % of frame height per second. + = picture slides down (camera pitching or rising up) |
| zoom | picture growth about the centre, % per second. + = moving forward or zooming in |
| reversals | number of times the heading flips after holding one way for at least 0.25 s above 8 %/s |
| roll | "level" if the horizon turns less than 3 degrees over the shot, else 95th percentile rate in deg/s and total range in degrees |
| speed profile | speed in the first and last 15% of the shot against the middle half: constant, ease-in, ease-out, starts fast, ends fast |
| near | speed of the fastest tenth of the picture, % of width per second. A proxy for how hard the nearest scenery streams past, not a distance |
| cut into shot | what covers the cut that starts the shot, read off stills |
| move, dir | read off stills where a description is given, otherwise the label `sway.py` derives from the dominant term |

To convert to our rig: yaw rate in deg/s = pan %w/s x 1.15 x tan(hfov/2). At the `steady.mjs` default (vertical fov 55, 16:9) 1 %w/s is 1.06 deg/s; at vertical fov 35 it is 0.64 deg/s. The rules below are stated in % of frame because that is what the viewer's eye receives; the reference lenses are unknown.

### Validation by eye

GTA VI 0:05.0-0:06.5 (camera slides along a razor-wire fence). On two stills 1.000 s apart (5.300 and 6.300) with a 5% grid, the nearest fence post moves from 39% to 22% of frame width: 17 %w/s, picture moving left. `sway.py` reports pan median +16.6 %w/s, heading right, 0 reversals, constant. The tool also recovers known shifts, scales and rotations applied to synthetic frames. Mario 0:20.0-0:20.3 was flagged by histogram as a possible cut; frame-by-frame stills show a continuous whip tilt, which matches the measured 114 %h/s tilt peak with one reversal.

## What could not be measured

- **Distance to the nearest object.** One lens, unknown focal length: no metric distance. The `near` column is image speed only. Where a description says an object "fills the frame", that is read off stills.
- **Absolute horizon angle.** Roll is relative: how far the picture turns during the shot. A shot held at a constant bank reads "level".
- **Orbit vs lateral track, follow-behind vs push.** These look the same to a global motion fit. They are labelled only where I read them off stills (Evil Genius 2, Zelda fall, Ratchet, a few others); elsewhere the label is the dominant measured term.
- **"locked" means the background does not move in the picture.** It includes title cards, logos and shots where a subject fills the frame. Flight Simulator 0:12-0:40 are very slow aerial drifts, below about 1 %/s, which is the floor of this method at 320 px; they are reported as locked.
- **Zoom on sideways shots with strong parallax** is unreliable (the fit sees near objects outrun far ones and can read it as a pull). Zoom is trustworthy on forward shots.
- **Zelda fall 0:27.9-0:38.0 and the Ratchet rifts**: the picture is dominated by a tumbling subject or by a flash effect. Pan and zoom there have low meaning; roll range and "no sideways reversal" are solid.
- **Camera yaw in degrees** for the references (unknown lenses), and true camera acceleration.
- GTA VI capture dropped about 15% of source frames; its speeds are computed across the real time gaps, but 1-frame events can be missed.
- Our own previews were not measured here (no render in this branch). Run `python3 film/qa/sway.py out.mp4 --profile 1` on a preview to compare against the rules.

## Per-film shot tables

### Evil Genius 2 cinematic (7X7lTaYU1g8), 0:00-0:50

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:00.3 | 0.3 | black / card, not measured | | | | | | | | | | |
| 2 | 0:00.3-0:08.5 | 8.2 | crane down + push, skims the beach | right+down+in | +20 / 45 | -13 / 26 | +32 | 0 / 0 | 4, 13 | ease-in+ends fast | 97 (palm fronds fill the frame at the end) | fade from black | 100% |
| 3 | 0:08.5-0:11.5 | 3.0 | push past the yacht | left+in | -4 / 15 | -3 / 59 | +11 | 1 / 1 | 21, 8 | ends fast | 143 (hull passes within arm's length) | object wipe (leaf fills frame) | 100% |
| 4 | 0:11.5-0:19.1 | 7.6 | crane down + push into the resort, ends follow-behind | left+down+in | -3 / 49 | -8 / 37 | +49 | 1 / 2 | 16, 13 | ends fast | 110 (palms, parasols at frame edge) | object wipe (white hull fills frame) | 100% |
| 5 | 0:19.1-0:33.0 | 13.9 | follow-behind / orbit round walking man, casino | out | -0 / 47 | -0 / 3 | -8 | 2 / 0 | 3, 14 | starts fast+ends fast | 90 (lamps, shoulders cross the lens) | object wipe (champagne glass fills frame) | 100% |
| 6 | 0:33.0-0:47.2 | 14.2 | follow-behind down corridor, orbit to face, through doors | in | -0 / 45 | +0 / 20 | +11 | 3 / 2 | 15, 45 | starts fast+ease-out | 105 (shoulder fills a third of frame) | none (same take, split for measurement) | 100% |
| 7 | 0:47.2-0:50.0 | 2.8 | crane down, locked heading (front view) | down+out | -0 / 2 | -10 / 14 | -6 | 0 / 0 | level | ends fast | 39 | hard cut | 100% |

### Zelda TotK trailer 3 (uHGShqcAHlQ), 0:00-0:55

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:01.7 | 1.7 | locked | - | +0 / 0 | -0 / 7 | +0 | 0 / 0 | level | still | 15 | - | 100% |
| 2 | 0:01.7-0:03.2 | 1.5 | black / card, not measured | | | | | | | | | | |
| 3 | 0:03.2-0:12.3 | 9.1 | push down through cloud | up+in | +0 / 2 | +11 / 18 | +22 | 0 / 0 | 3, 5 | ease-in | 32 (cloud wipes the lens) | fade from black | 89% |
| 4 | 0:12.3-0:17.4 | 5.1 | near-locked drift (wide) | - | +0 / 0 | +2 / 2 | +0 | 0 / 0 | level | still | 22 | none (same take) | 100% |
| 5 | 0:17.4-0:23.0 | 5.6 | locked | - | -0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 6 | 0:23.0-0:27.9 | 4.9 | locked | - | +0 / 1 | +0 / 1 | +0 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 7 | 0:27.9-0:33.4 | 5.5 | follow-behind falling, rolling | left+down+out | -16 / 66 | -4 / 32 | -39 | 0 / 1 | 50, 59 | ease-in+ends fast | 121 (sky island passes close) | hard cut | 100% |
| 8 | 0:33.4-0:38.0 | 4.6 | follow-behind falling, rolling, tilt to horizon | left+up+in | -28 / 54 | +47 / 120 | +14 | 0 / 2 | 98, 106 | ease-out | 169 (cloud) | none (same take) | 100% |
| 9 | 0:38.0-0:45.6 | 7.6 | follow-behind falling, steady (logo over) | - | -1 / 2 | +0 / 2 | -0 | 0 / 0 | 3, 5 | still | 18 | none (same take) | 100% |
| 10 | 0:45.6-0:50.8 | 5.2 | follow-behind glider, slow tilt up | up | -1 / 5 | +11 / 20 | -2 | 0 / 0 | 8, 27 | ease-out | 28 | none (same take) | 100% |
| 11 | 0:50.8-0:54.3 | 3.4 | crane up | left+up | -3 / 5 | +17 / 23 | +1 | 0 / 0 | level | ease-out | 25 | hard cut | 100% |
| 12 | 0:54.3-0:55.0 | 0.8 | locked | - | -0 / 0 | -0 / 0 | +1 | 0 / 0 | level | still | 1 | hard cut | 100% |

### Forza Horizon 5 announce (FYH9n37B7Yw), 0:00-0:45

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:00.3 | 0.3 | black / card, not measured | | | | | | | | | | |
| 2 | 0:00.3-0:01.0 | 0.7 | straight push | in | +0 / 12 | -0 / 13 | +24 | 0 / 0 | level | ease-in+ends fast | 188 | fade / black | 100% |
| 3 | 0:01.0-0:05.7 | 4.8 | locked | - | -0 / 0 | -1 / 1 | +1 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 4 | 0:05.7-0:07.7 | 2.0 | locked | - | -1 / 1 | +0 / 0 | +1 | 0 / 0 | level | still | 4 | hard cut | 100% |
| 5 | 0:07.7-0:09.9 | 2.2 | lateral track left (mixed) | left+in | -4 / 4 | +1 / 2 | +7 | 0 / 0 | 3, 5 | constant | 16 | hard cut | 100% |
| 6 | 0:09.9-0:13.0 | 3.1 | locked | - | +0 / 0 | +2 / 2 | +1 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 7 | 0:13.0-0:15.6 | 2.6 | locked | - | +1 / 2 | +0 / 0 | +0 | 0 / 0 | level | still | 5 | hard cut | 100% |
| 8 | 0:15.6-0:18.4 | 2.7 | lateral track left (mixed) | left+in | -4 / 6 | +1 / 1 | +7 | 0 / 0 | level | constant | 9 | hard cut | 100% |
| 9 | 0:18.4-0:22.1 | 3.7 | locked | - | -0 / 0 | +1 / 3 | +2 | 0 / 0 | level | still | 5 | hard cut | 100% |
| 10 | 0:22.1-0:24.8 | 2.8 | locked | - | -0 / 1 | -0 / 0 | +2 | 0 / 0 | level | still | 3 | hard cut | 100% |
| 11 | 0:24.8-0:27.7 | 2.9 | locked | - | -0 / 0 | +1 / 1 | +1 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 12 | 0:27.7-0:29.1 | 1.4 | locked | - | +2 / 3 | -0 / 17 | -0 | 0 / 0 | level | still | 19 | hard cut | 100% |
| 13 | 0:29.1-0:30.5 | 1.4 | locked | - | -0 / 0 | +1 / 16 | +1 | 0 / 0 | level | still | 31 | hard cut | 100% |
| 14 | 0:30.5-0:31.5 | 1.0 | lateral track right | right+out | +14 / 62 | -0 / 5 | -12 | 0 / 0 | level | ease-in+ease-out | 115 | hard cut | 100% |
| 15 | 0:31.5-0:32.6 | 1.1 | lateral track right | right+out | +15 / 91 | -3 / 5 | -16 | 0 / 0 | 19, 9 | ease-in+ends fast | 110 | hard cut | 100% |
| 16 | 0:32.6-0:36.8 | 4.1 | whip pan with passing truck; contains a wheel-wipe cut at 0:34.85 that the detector did not split, so numbers span both sides | left+up+in | -4 / 173 | +6 / 56 | +18 | 1 / 1 | 36, 40 | ease-in+ease-out | 296 (wheel fills frame at the end) | hard cut | 100% |
| 17 | 0:36.8-0:39.4 | 2.6 | pull (mixed) | right+up+out | +7 / 121 | +3 / 15 | -21 | 0 / 0 | 32, 19 | starts fast | 211 | hard cut | 100% |
| 18 | 0:39.4-0:40.6 | 1.3 | lateral track left | left+in | -30 / 47 | -2 / 13 | +25 | 0 / 0 | level | ease-out | 123 | hard cut | 100% |
| 19 | 0:40.6-0:41.4 | 0.8 | lateral track left | left | -11 / 34 | -2 / 35 | -3 | 1 / 0 | level | constant | 112 | hard cut | 100% |
| 20 | 0:41.4-0:41.9 | 0.4 | straight push (mixed) | left+up+in | -21 / 30 | +13 / 25 | +51 | 0 / 0 | level | constant | 120 | hard cut | 100% |
| 21 | 0:41.9-0:42.5 | 0.6 | track with truck, red car enters foreground | right+down+out | +35 / 51 | -11 / 13 | -44 | 0 / 0 | 56, 16 | ease-in+ease-out | 333 (car door fills a third of frame) | hard cut | 100% |
| 22 | 0:42.5-0:44.6 | 2.1 | push, car comes at lens | up+in | +0 / 124 | +6 / 26 | +42 | 1 / 2 | 32, 11 | starts fast | 235 (car bonnet fills frame at the end) | hard cut | 100% |
| 23 | 0:44.6-0:45.0 | 0.4 | straight push (mixed) | right+in | +11 / 13 | +2 / 4 | +35 | 0 / 0 | level | constant | 61 | hard cut | 100% |

### Super Mario Odyssey (5kcdRBHM7kM), 0:00-0:40

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:01.6 | 1.6 | locked | - | -0 / 0 | -0 / 4 | +0 | 0 / 0 | level | still | 21 | - | 100% |
| 2 | 0:01.6-0:15.8 | 14.1 | roll cw | - | +0 / 12 | -0 / 17 | -0 | 0 / 0 | 3, 15 | starts fast+ease-out | 17 | hard cut | 100% |
| 3 | 0:15.8-0:26.6 | 10.8 | locked, then whip tilt up with the jump and whip tilt down to landing | - | +0 / 1 | +0 / 114 | -0 | 0 / 1 | 5, 5 | still | 76 (Mario fills frame at the end) | hard cut | 100% |
| 4 | 0:26.6-0:29.7 | 3.1 | straight push | in | +0 / 1 | -0 / 1 | +15 | 0 / 0 | level | constant | 49 | hard cut | 100% |
| 5 | 0:29.7-0:31.9 | 2.2 | lateral track with Mario running | right+in | +38 / 91 | +0 / 6 | +19 | 1 / 0 | level | ease-in+ease-out | 154 (pedestrian crosses lens) | hard cut | 100% |
| 6 | 0:31.9-0:36.3 | 4.4 | straight push | up+in | +2 / 3 | +3 / 49 | +21 | 0 / 3 | 16, 9 | constant | 54 | hard cut | 100% |
| 7 | 0:36.3-0:38.9 | 2.5 | crane up the wall with Mario | left+up | -10 / 30 | +56 / 93 | -0 | 3 / 0 | 46, 28 | ease-in+ease-out | 168 (wall on both sides) | hard cut | 100% |
| 8 | 0:38.9-0:40.0 | 1.2 | roll cw (mixed) | left+up+in | -10 / 12 | +19 / 22 | +24 | 0 / 0 | 20, 17 | constant | 47 | hard cut | 100% |

### Flight Simulator 2019 (ReDDgFfWlS4), 0:00-0:45

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:00.9 | 0.9 | slow drift | - | +0 / 1 | -0 / 19 | +4 | 0 / 0 | level | still | 49 | - | 100% |
| 2 | 0:00.9-0:12.0 | 11.1 | locked | - | -0 / 0 | +0 / 0 | -0 | 0 / 0 | level | still | 0 | hard cut | 82% |
| 3 | 0:12.0-0:12.2 | 0.2 | black / card, not measured | | | | | | | | | | |
| 4 | 0:12.2-0:16.6 | 4.5 | locked | - | +0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 3 | hard cut | 100% |
| 5 | 0:16.6-0:20.4 | 3.8 | locked | - | -0 / 0 | +0 / 1 | +1 | 0 / 0 | level | still | 5 | hard cut | 100% |
| 6 | 0:20.4-0:24.0 | 3.6 | locked | - | +0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 0 | hard cut | 100% |
| 7 | 0:24.0-0:27.8 | 3.7 | locked | - | +0 / 0 | +0 / 0 | +1 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 8 | 0:27.8-0:31.4 | 3.7 | locked | - | +0 / 0 | -0 / 0 | +1 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 9 | 0:31.4-0:35.1 | 3.6 | locked | - | +0 / 0 | -0 / 0 | +0 | 0 / 0 | level | still | 137 | hard cut | 100% |
| 10 | 0:35.1-0:38.8 | 3.7 | locked | - | -0 / 0 | -1 / 1 | -0 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 11 | 0:38.8-0:40.6 | 1.8 | locked | - | -0 / 0 | -0 / 0 | -0 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 12 | 0:40.6-0:42.5 | 1.9 | top-down, runway slides up (aircraft overflies) | down | +0 / 0 | -18 / 25 | -1 | 0 / 0 | level | ease-in | 23 | hard cut | 100% |
| 13 | 0:42.5-0:44.3 | 1.8 | crane up | up | -1 / 15 | +4 / 49 | -0 | 0 / 0 | level | ease-out | 170 | hard cut | 100% |
| 14 | 0:44.3-0:45.0 | 0.7 | straight push | in | +1 / 1 | -1 / 1 | +6 | 0 / 0 | level | still | 8 | hard cut | 100% |

### Ratchet & Clank Rift Apart (ai3o0XtrnM8), 0:55-1:36

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:55.0-0:55.2 | 0.2 | black / card, not measured | | | | | | | | | | |
| 2 | 0:55.2-1:02.9 | 7.7 | follow-behind run, forest | up+in | +1 / 24 | +5 / 17 | +76 | 0 / 1 | 7, 8 | constant | 147 | hard cut | 100% |
| 3 | 1:02.9-1:05.2 | 2.3 | through the rift (fractured space) | in | +0 / 15 | -1 / 17 | +16 | 0 / 0 | level | starts fast | 122 | flash wipe (portal grows to fill frame) | 100% |
| 4 | 1:05.2-1:10.3 | 5.1 | follow-behind rail grind | up+in | -1 / 34 | +4 / 81 | +80 | 1 / 3 | 16, 14 | ends fast | 127 | flash wipe (portal) | 100% |
| 5 | 1:10.3-1:12.9 | 2.6 | through the rift | down+in | +0 / 14 | -35 / 53 | +21 | 0 / 0 | level | starts fast | 94 | flash wipe (portal) | 100% |
| 6 | 1:12.9-1:17.6 | 4.7 | follow-behind, water world | up+in | +0 / 12 | +4 / 80 | +16 | 1 / 2 | 8, 8 | starts fast | 61 | flash wipe (portal) | 100% |
| 7 | 1:17.6-1:20.0 | 2.4 | through the rift | in | -1 / 3 | +0 / 8 | +7 | 0 / 0 | level | starts fast+ends fast | 70 | flash wipe (portal) | 100% |
| 8 | 1:20.0-1:25.9 | 6.0 | follow-behind falling, canyon, then dragon ride | up+in | +1 / 25 | +4 / 94 | +29 | 1 / 3 | 27, 23 | starts fast | 143 | flash wipe (portal) | 100% |
| 9 | 1:25.9-1:27.7 | 1.8 | through the rift | in | +0 / 1 | +1 / 4 | +10 | 0 / 0 | level | still | 98 | flash wipe (portal) | 100% |
| 10 | 1:27.7-1:32.4 | 4.7 | follow-behind flight, city | up+in | -0 / 8 | +8 / 22 | +97 | 0 / 1 | level | constant | 117 | flash wipe (portal) | 100% |
| 11 | 1:32.4-1:34.5 | 2.1 | through the rift | up+in | +0 / 3 | +18 / 25 | +12 | 0 / 0 | level | starts fast | 126 | flash wipe (portal) | 100% |
| 12 | 1:34.5-1:36.0 | 1.6 | follow-behind, arena | - | -1 / 7 | -2 / 21 | +4 | 0 / 0 | level | constant | 55 | flash wipe (portal) | 100% |

### GTA VI trailer 1 (QdBZY2fkU-0), 0:00-0:45

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:02.7 | 2.7 | locked | - | -0 / 0 | +0 / 0 | -0 | 0 / 0 | level | still | 0 | - | 93% |
| 2 | 0:02.7-0:05.0 | 2.3 | locked | - | +0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 5 | fade / black | 100% |
| 3 | 0:05.0-0:06.5 | 1.5 | lateral track right | right+out | +17 / 20 | -1 / 2 | -15 | 0 / 0 | 7, 7 | constant | 39 | hard cut | 100% |
| 4 | 0:06.5-0:08.5 | 2.0 | locked | - | +0 / 4 | -1 / 6 | -1 | 0 / 0 | level | still | 26 | hard cut | 100% |
| 5 | 0:08.5-0:09.6 | 1.1 | crane up | - | +1 / 16 | +2 / 80 | +1 | 0 / 0 | level | still | 14 | hard cut | 100% |
| 6 | 0:09.6-0:10.9 | 1.3 | locked | - | -0 / 0 | +0 / 1 | +0 | 0 / 0 | level | still | 2 | hard cut | 100% |
| 7 | 0:10.9-0:17.3 | 6.3 | crane up | up+in | -0 / 6 | +25 / 110 | +14 | 0 / 0 | level | starts fast+ease-out | 63 | hard cut | 100% |
| 8 | 0:17.3-0:18.4 | 1.1 | locked | - | +0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 0 | fade / black | 100% |
| 9 | 0:18.4-0:19.2 | 0.8 | roll ccw | down | -1 / 92 | -4 / 47 | +3 | 0 / 0 | 12, 5 | ends fast | 84 | fade / black | 100% |
| 10 | 0:19.2-0:20.7 | 1.6 | lateral track right | right+down+out | +34 / 39 | -6 / 9 | -14 | 0 / 0 | 7, 7 | constant | 84 | hard cut | 100% |
| 11 | 0:20.7-0:21.7 | 1.0 | lateral track right (mixed) | right | +5 / 6 | +0 / 0 | -1 | 0 / 0 | 6, 4 | constant | 56 | hard cut | 100% |
| 12 | 0:21.7-0:23.3 | 1.5 | locked | - | +0 / 0 | +0 / 0 | +1 | 0 / 0 | level | still | 5 | hard cut | 100% |
| 13 | 0:23.3-0:24.8 | 1.6 | lateral track right (mixed) | right+out | +5 / 6 | -3 / 5 | -9 | 0 / 0 | 7, 3 | constant | 34 | hard cut | 100% |
| 14 | 0:24.8-0:27.4 | 2.6 | straight push | down+in | -2 / 13 | -3 / 36 | +11 | 0 / 1 | level | constant | 38 | hard cut | 100% |
| 15 | 0:27.4-0:29.0 | 1.5 | straight push | right+in | +3 / 8 | -1 / 2 | +60 | 0 / 0 | 5, 5 | constant | 69 | hard cut | 100% |
| 16 | 0:29.0-0:30.0 | 1.0 | slow drift | - | +0 / 1 | +1 / 3 | +3 | 0 / 0 | level | still | 9 | hard cut | 100% |
| 17 | 0:30.0-0:31.1 | 1.1 | lateral track right | right+down+out | +13 / 73 | -10 / 58 | -8 | 1 / 0 | 13, 5 | ends fast | 134 | hard cut | 100% |
| 18 | 0:31.1-0:32.6 | 1.5 | locked | - | +0 / 0 | +0 / 0 | +1 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 19 | 0:32.6-0:34.1 | 1.6 | locked | - | +1 / 1 | +0 / 0 | +2 | 0 / 0 | level | still | 7 | hard cut | 100% |
| 20 | 0:34.1-0:35.7 | 1.5 | locked | - | -0 / 1 | -1 / 1 | +1 | 0 / 0 | level | still | 36 | hard cut | 100% |
| 21 | 0:35.7-0:37.4 | 1.8 | locked | - | +0 / 0 | +1 / 1 | +0 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 22 | 0:37.4-0:39.8 | 2.4 | lateral track right | right | +3 / 9 | -0 / 4 | -0 | 0 / 0 | level | ease-in+ease-out | 26 | hard cut | 100% |
| 23 | 0:39.8-0:41.3 | 1.5 | locked | - | +0 / 0 | -0 / 0 | -0 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 24 | 0:41.3-0:42.4 | 1.1 | lateral track left | left+out | -5 / 16 | -2 / 4 | -5 | 0 / 0 | level | ease-in | 51 | hard cut | 100% |
| 25 | 0:42.4-0:43.9 | 1.5 | lateral track left | left | -8 / 13 | -0 / 12 | -1 | 0 / 0 | level | constant | 18 | hard cut | 100% |
| 26 | 0:43.9-0:45.0 | 1.1 | straight push (mixed) | left+down+in | -11 / 15 | -5 / 24 | +32 | 0 / 0 | level | constant | 31 | hard cut | 100% |

### Riders Republic Cinematic Premiere (B1TRRiLOw0Q), 0:00-0:45

| # | in-out | s | move | dir | pan med / p95 %w/s | tilt med / p95 %h/s | zoom %/s | reversals pan/tilt | roll p95 deg/s, range deg | speed profile | near %w/s | cut into shot | valid |
|--|--|--|--|--|--|--|--|--|--|--|--|--|--|
| 1 | 0:00.0-0:02.3 | 2.3 | locked | - | +0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 0 | - | 100% |
| 2 | 0:02.3-0:03.9 | 1.6 | locked | - | +0 / 1 | -0 / 1 | +1 | 0 / 0 | level | still | 21 | hard cut | 100% |
| 3 | 0:03.9-0:05.1 | 1.1 | straight push | in | -0 / 1 | -1 / 11 | +5 | 0 / 0 | level | ease-in | 117 | hard cut | 100% |
| 4 | 0:05.1-0:06.3 | 1.3 | lateral track right | right+down+out | +22 / 103 | -21 / 70 | -15 | 0 / 0 | 41, 15 | ease-in+ease-out | 185 | hard cut | 100% |
| 5 | 0:06.3-0:07.6 | 1.3 | roll ccw | down+out | -2 / 13 | -4 / 32 | -15 | 0 / 0 | 56, 21 | ends fast | 175 | hard cut | 100% |
| 6 | 0:07.6-0:08.7 | 1.1 | locked | - | -0 / 0 | +0 / 0 | +0 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 7 | 0:08.7-0:10.8 | 2.1 | lateral track right (mixed) | right+in | +4 / 53 | +0 / 50 | +6 | 0 / 0 | 27, 7 | still | 164 | hard cut | 100% |
| 8 | 0:10.8-0:11.3 | 0.5 | whip pan off the jump | in | +0 / 27 | +2 / 11 | +7 | 0 / 0 | level | starts fast+ease-out | 33 | whip pan | 100% |
| 9 | 0:11.3-0:13.3 | 2.0 | straight push | in | +0 / 47 | +2 / 6 | +14 | 0 / 0 | level | starts fast | 142 | hard cut | 100% |
| 10 | 0:13.3-0:16.0 | 2.7 | follow bikes down the stairs, banking | left+down+in | -44 / 73 | -39 / 81 | +14 | 0 / 0 | 39, 45 | ease-out | 147 (riders close to the lens) | hard cut | 100% |
| 11 | 0:16.0-0:18.0 | 2.0 | locked | - | -0 / 1 | +0 / 0 | -0 | 0 / 0 | level | still | 121 | object wipe (rider body crosses lens) | 100% |
| 12 | 0:18.0-0:19.3 | 1.3 | straight push | - | -0 / 11 | +0 / 9 | +0 | 0 / 0 | 30, 5 | still | 126 | hard cut | 100% |
| 13 | 0:19.3-0:22.1 | 2.9 | locked | - | +0 / 0 | -0 / 8 | -0 | 0 / 0 | 11, 3 | still | 40 | hard cut | 100% |
| 14 | 0:22.1-0:23.4 | 1.3 | pull | left+down+out | -8 / 11 | -10 / 16 | -42 | 0 / 0 | level | constant | 165 | hard cut | 100% |
| 15 | 0:23.4-0:26.2 | 2.8 | straight push | up+in | -0 / 18 | +6 / 129 | +30 | 0 / 3 | 56, 18 | starts fast+ease-out | 164 | hard cut | 100% |
| 16 | 0:26.2-0:28.0 | 1.8 | lateral track left | left+in | -14 / 15 | +2 / 2 | +11 | 0 / 0 | level | constant | 18 | hard cut | 100% |
| 17 | 0:28.0-0:30.2 | 2.2 | locked | - | -0 / 0 | +0 / 0 | +1 | 0 / 0 | level | still | 119 | hard cut | 100% |
| 18 | 0:30.2-0:31.4 | 1.1 | straight push (mixed) | left+in | -4 / 5 | +0 / 0 | +12 | 0 / 0 | level | ease-out | 19 | hard cut | 100% |
| 19 | 0:31.4-0:33.8 | 2.4 | locked | - | -0 / 1 | -1 / 3 | -2 | 0 / 0 | level | still | 5 | hard cut | 100% |
| 20 | 0:33.8-0:35.1 | 1.3 | locked | - | +0 / 7 | +0 / 4 | -0 | 0 / 0 | level | still | 53 | hard cut | 100% |
| 21 | 0:35.1-0:37.7 | 2.6 | locked | - | -0 / 0 | +0 / 0 | +1 | 0 / 0 | level | still | 1 | hard cut | 100% |
| 22 | 0:37.7-0:42.4 | 4.7 | locked | - | +0 / 0 | +0 / 3 | +0 | 0 / 0 | level | still | 9 | hard cut | 100% |
| 23 | 0:42.4-0:45.0 | 2.6 | push over the crowd | up+in | -0 / 1 | +6 / 16 | +8 | 0 / 0 | level | ease-in+ends fast | 20 | whip/zoom blur | 100% |

## Camera grammar: numeric rules for our rig

Population: 123 detected segments (120 measurable), 67 with a moving camera; 59 of those are under 6 s. Percentiles are over those 59 unless stated.

| # | rule | limit | evidence |
|--|--|--|--|
| 1 | One sideways heading per shot | Shots under 6 s: **0 pan reversals**. Never 2 | 49 of 59 have 0, 9 have 1, 1 has more |
| 2 | One vertical heading per shot | Shots under 6 s: 0 tilt reversals, except a thrown-object arc (exactly 1, at the apex) | 47 of 59 have 0 |
| 3 | Reversals in a one-take | At most **1 per 5 s**, at least 0.7 s apart, each heading held 1 to 7 s. Put the reversal behind an object that fills the lens, or on a subject turning | Evil Genius 2: 9 in 46 s, shortest gap 0.7 s, runs 0.6 to 6.8 s; reversals at 0:08.6 and 0:11.4 sit on the leaf and hull wipes. Zelda fall: 0 in 23 s. Ratchet: at most 1 per world |
| 4 | Forward is the main axis | Picture growth **+10 to +50 %/s** for flights, **+70 to +100 %/s** for the run. Forward beats backward 33 shots to 14 | median 12, p75 21, p90 40; Ratchet worlds +76, +80, +97; Evil Genius 2 descent +32 and +49 |
| 5 | Sideways drift on a forward shot | Median **under 5 %w/s**, 95th percentile under 50 | median of per-shot medians 3, p75 10; Evil Genius 2 take: p50 14, p90 35, p99 52 |
| 6 | Sideways speed on a tracking shot | **15 to 35 %w/s, constant**, one direction. Hard ceiling 45 sustained | GTA +17 and +34, Forza +14, +15, -30, Mario +38, Riders -14 and -44 (the maximum) |
| 7 | Whips | 90 to 210 %w/s, for under 0.3 s, only into or out of a cut or wipe. At most one per 10 s | Forza 0:32.6 (173), 0:36.8 (121), Riders 0:05.1 (103), GTA 0:18.4 (92) |
| 8 | Sideways acceleration | Under **60 %w/s per second**; never above 180 | Evil Genius 2 take: p90 59, p99 183; Zelda fall p90 38; Mario opening p90 6 |
| 9 | Roll | Default **level** (under 3 degrees total). Banked turns: up to 15 degrees total, under 20 deg/s. Only a fall may roll further: 60 to 105 degrees at 50 to 100 deg/s | range median 3, p75 10, p90 23; Evil Genius 2 segments 8 to 14 (45 in the last); Zelda fall 59 and 106 |
| 10 | Speed shape | **No ease-in and no ease-out inside the film.** Enter a shot at 50% or more of its cruise speed and leave at 50% or more. Constant is the commonest single shape | 35 of 59 are already moving on frame 1 and 35 of 59 are still moving on the last frame; constant 17, starts/ends fast 15, any easing 22 |
| 11 | Ease only at the two ends of the film | Ease-in over 1 s on the first shot, ease-out on the last | Zelda 0:03.2 and Evil Genius 2 0:00.3 ease in from black; Evil Genius 2 0:33.0-0:47.2 eases out to a stop |
| 12 | Something close | In half of all moving shots the fastest tenth of the picture moves at **110 %w/s or more**; aim for 100 to 180. That is 5 to 10 times the whole-frame pan | near median 110, p75 145, p90 177 |
| 13 | Cuts | Hard cut by default (88 of 110 cuts). A wipe is one object covering 90% or more of the frame for 2 to 5 frames at 30 fps while the camera keeps the same heading and speed | Evil Genius 2 leaf 0:08.5, hull 0:11.5, glass 0:19.05; Forza wheel 0:34.85; Riders body 0:16.0; 10 Ratchet portal flashes |
| 14 | Tilt | Sustained under 25 %h/s; a crane move 25 to 56 %h/s one way; a fall or jump may peak at 110 to 130 | GTA 0:10.9 (+25), Mario 0:36.3 (+56), Flight Simulator 0:40.6 (-18) |

### Typical move by shot length

| length | n | typical move | median pan | median p95 pan | median zoom | roll range |
|--|--|--|--|--|--|--|
| 0.5 to 1.5 s | 20 | one constant lateral track or one push; no forward build | 7 %w/s | 15 | 0 %/s | 3 deg |
| 1.5 to 3 s | 27 | push with slight drift, or one track | 3 | 14 | +7 | 2 |
| 3 to 6 s | 12 | push or crane, forward dominant | 2 | 13 | +15 | 12 |
| over 6 s | 8 | follow-behind or descent; heading may change once per 5 s | 0 | 34 | +18 | 13 |

Reading for our film: most of our shots are 1 or 2 bars (1.86 or 3.72 s). At those lengths the reference camera picks one axis, holds it at constant speed, stays level, and is already moving when the shot starts. Our previews did the opposite of rules 1, 5 and 10.

## Which reference shot each of our shots copies

One reference per shot in `film/timeline.mjs`. Numbers are from the tables above (pan and tilt as median / p95).

| ours | reference shot | its measured numbers | copy this |
|--|--|--|--|
| o1 | Mario 0:26.6-0:29.7 | push +15 %/s constant, pan 0 / 1, level, 0 reversals | dead-straight constant push, no drift |
| o2 | Ratchet 1:02.9-1:05.2 | through the rift: zoom +16, pan 0 / 15, level, starts fast, portal fills frame | go through the tear on axis, no sideways move |
| h1 | Zelda 0:03.2-0:12.3 | zoom +22, tilt +11 / 18, pan 0 / 2, roll 5 deg, 0 reversals, cloud wipes lens | forward through haze, pitch one way only |
| h2 | Evil Genius 2 0:00.3-0:08.5 | pan +20 / 45, tilt -13 / 26, zoom +32, roll 13 deg, 0 reversals, ends fast, near 97, ends on fronds filling frame | one diagonal descent, accelerating into the wipe |
| h3 | Evil Genius 2 0:11.5-0:19.1 | zoom +49, pan -3 / 49, tilt -8 / 37, 1 pan reversal, roll 13 deg, ends fast, near 110, glass wipe out | descend to head height behind the walker; one heading change at most |
| h4 | Evil Genius 2 0:33.0-0:47.2 | zoom +11, pan 0 / 45, 3 reversals in 14 s, roll 15 deg/s, ease-out to stop, near 105 | follow-behind through the doors; the only shot allowed to ease out (it ends on the screen) |
| h5 | Ratchet 1:05.2-1:10.3 | rail grind: zoom +80, pan -1 / 34, roll 14 deg, near 127, ends fast into portal | ride the rail on axis; rail stays centred |
| h6 | Forza 0:32.6-0:36.8 | pan peak 173 for the pass, zoom +18, 1 reversal, roll 40 deg, near 296, wheel fills frame at 0:34.9 | the carriage body does the wipe, camera does not swing back |
| s1 | Zelda 0:27.9-0:33.4 | pan -16 / 66, 0 pan reversals, roll 59 deg at 50 deg/s, near 121, ends fast | fall with continuous roll one way, subject held in frame |
| s2 | Zelda 0:33.4-0:38.0 | tilt +47 / 120, pan -28 / 54, 0 pan reversals, roll 106 deg, ease-out of the roll | the flare: one pitch-up, roll finishes level |
| s3 | GTA VI 0:19.2-0:20.7 | track right +34 / 39 constant, tilt -6, roll 7 deg, 0 reversals, near 84 | constant lateral track, level |
| s4 | Forza 0:42.5-0:44.6 | zoom +42, pan 0 / 124 (peak at the start only), near 235, subject fills frame at the end | straight push ending with the object filling the lens |
| s5 | Riders Republic 0:13.3-0:16.0 | pan -44 / 73, tilt -39 / 81, zoom +14, roll 45 deg, 0 reversals, ease-out, body wipe out at 0:16.0 | the fastest chase in the set: one diagonal, banked, no reversal |
| s6 | GTA VI 0:05.0-0:06.5 | track right +17 / 20 constant, roll 7 deg, 0 reversals, near 39 | slide along the net exactly like the fence |
| s7 | Mario 0:18.6-0:20.3 (inside shot 0:15.8-0:26.6) | tilt p95 114 %h/s, exactly 1 tilt reversal at the apex, pan 0 / 1, roll 5 deg | up then down, zero sideways |
| s8 | Forza 0:41.9-0:42.5 | pan +35 / 51, near 333, a car body covers a third of the frame | cross at speed, foreground body does the wipe |
| s9 | GTA VI 0:27.4-0:29.0 | zoom +60 constant, pan +3 / 8, roll 5 deg, 0 reversals, near 69 | straight constant push through the uprights |
| s10 | Mario 0:36.3-0:38.9 | crane up +56 / 93 %h/s, pan -10 / 30, roll 28 deg, near 168 (walls both sides) | one vertical sweep; do not copy its 3 small pan reversals |
| s11 | Ratchet 0:55.2-1:02.9 | zoom +76 constant, pan +1 / 24, 0 pan reversals, roll 8 deg, near 147 | head-height run, constant speed |
| k1 | Ratchet 1:27.7-1:32.4 | zoom +97 constant, pan 0 / 8, level, 0 reversals, near 117, ends in the portal | fastest straight run in the set, into the door |
| k2 | Evil Genius 2 0:19.1-0:33.0 | pan 0 / 47, 2 reversals in 14 s, roll 14 deg total at 3 deg/s, near 90 | one pass through a crowded room; one turn only (on the kick) |
| j1 | Flight Simulator 0:40.6-0:42.5 | tilt -18 / 25 %h/s, pan 0 / 0, level, ease-in, 0 reversals | ground streams one way under a locked heading |
| j2 | GTA VI 0:10.9-0:17.3 | tilt +25 / 110 (starts fast), zoom +14, pan 0 / 6, level, 0 reversals | over water, pitch up once to reveal the land |
| j3 | Riders Republic 0:26.2-0:28.0 | track left -14 / 15 constant, zoom +11, level, 0 reversals | skim with constant drift one way |
| j4 | Ratchet 1:12.9-1:17.6 | zoom +16, pan 0 / 12, tilt peak 80, 1 pan reversal, roll 8 deg, starts fast | slam in at speed out of the flash, straight |
| j5 | Forza 0:31.5-0:32.6 | track right +15 / 91, ends fast, roll 9 deg, near 110 | alongside the vehicle, accelerate out |
| j6 | Riders Republic 0:23.4-0:26.2 | zoom +30, tilt +6 / 129, pan 0 / 18, starts fast, near 164 | low skim then one climb |
| x1 | Ratchet 1:20.0-1:25.9 | zoom +29, pan +1 / 25, 1 reversal in 6 s, near 143 | same heading and speed into the tear |
| x2 | Ratchet 1:25.9-1:27.7 | through the rift: zoom +10, pan 0 / 1, tilt 1 / 4, level | the tear crossing is the calmest frame: no pan, no roll |
| x3 | Ratchet 1:17.6-1:20.0 | through the rift: zoom +7, pan -1 / 3, level | as x2 |
| x4 | Ratchet 1:32.4-1:34.5 | through the rift: zoom +12, tilt +18, pan 0 / 3, level | as x2, pitching up into the doorway |
| r1 | GTA VI 0:43.9-0:45.0 | zoom +32, pan -11 / 15, tilt -5, level, constant | push with one constant diagonal |
| r2 | Mario 0:31.9-0:36.3 | zoom +21 constant, pan +2 / 3, roll 9 deg | straight constant push |
| r3 | Forza 0:39.4-0:40.6 | track left -30 / 47, zoom +25, level, near 123 | fast diagonal across the pads, one direction |
| r4 | Evil Genius 2 0:08.5-0:11.5 | zoom +11, pan -4 / 15, ends fast, near 143, ends with the hull filling the frame | accelerate into an object that fills the lens (the doorknob) |
| r5 | Riders Republic 0:22.1-0:23.4 | pull -42 %/s constant, pan -8, tilt -10, level, near 165 | constant-rate pull; ours is stepped, each step level and on axis |
| c1 | Evil Genius 2 0:47.2-0:50.0 | pan 0 / 2, tilt -10 / 14, zoom -6, level, 0 reversals | locked heading while the frame closes |
| c2 | Forza 0:07.7-0:09.9 | zoom +7 constant, pan -4 / 4, roll 5 deg, 0 reversals | slow constant push, then hold (rule 11: ease out) |

## Files

- `film/qa/sway.py`: the measuring tool (pan, tilt, zoom, roll, reversals, ease, near; `--times` for captured screens, `--profile` for long takes).
- Captures, time sheets, cut-check rows and the 12 dense strips (every 2nd frame) are private and not in the repo.
