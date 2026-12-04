# Stanford section: 4K master

Locked section, 279 frames, 30 fps, 3840x2160. Branch `film/s-stanford`. Nothing is upscaled; no plates, low-res frames
or alpha files go into the pipeline. The only outside reference is the approved low-res cut, used for the comparison only.

## Commands, clean checkout to mp4

```
npm ci
npm run dev -- --port 5199 &                      # the site, left running
export FILM_GL=swiftshader                        # what my render uses; FILM_GL=gpu is on branch film/gpu, not tried here
bash film/shots/master_render_stanford.sh 3840 2160 /data/st4k/pass    # five jobs in parallel, exactly as I ran them
bash film/shots/master_stanford.sh 3840 2160 /data/st4k/out /data/st4k/pass
#   -> /data/st4k/out/frames/0000.png .. 0278.png and /data/st4k/out/stanford_3840x2160.mp4
python3 film/scout/scan_diff.py /data/st4k/out/stanford_3840x2160.mp4 3.5 -v      # duplicate / spike / luma scan
python3 film/scout/compare_master.py /data/st4k/out/frames <approved 960x540 frames dir>   # MAD per frame after area downscale
```

Serial alternative, same frames: `bash film/shots/render_stanford.sh 3840 2160 30` (writes `film/out/<pass>_3840x2160_30_mb`),
then `bash film/shots/master_stanford.sh 3840 2160 /data/st4k/out` (no pass dir argument).

Needs node (I use v24), playwright-core's Chromium, python3 with numpy and Pillow, ffmpeg with libx264.

## Passes (all `--fps 30 --shutter 0.5`, 180-degree shutter, linear-light average)

| Pass | Shot file | Pass frames | Sub-frames | Notes |
|---|---|---|---|---|
| s12 | `film/shots/s12.mjs` | 0-6 | 32 | coach crossing the lens |
| s12 | `film/shots/s12.mjs` | 7-55 | 8 | job steps 0-6 first without recording |
| s12 | `film/shots/s12.mjs` | 56-111 | 8 | own job, `--from 56`, 30 frames of pre-roll (26-55) |
| s13 | `film/shots/s13.mjs` | 0-105 | 8 | |
| s11n | `film/shots/s11n.mjs` | 0-100 | 8 | |
| s11u | `film/shots/s11u.mjs` | 92-100 | 32 | `--from 92`, 30 frames of pre-roll |

Lighting and other one-frame steps are tied to the whole frame `f`, motion to the sub-frame time `t`.

## Post (film/shots/comp_stanford.py, `FILM_W`/`FILM_H`; every pixel measure scales by width / 960)

| Output frames | Source | Step |
|---|---|---|
| 0-75 | s12 frame = output frame | none |
| 76-111 | s12 over s13 (s13 frame = output - 76) | key-green counter of the title's O replaced by the Quad pass, in linear light |
| 112-181 | s13 (output - 76) | none |
| 182-274 | s11n (output - 178) | none |
| 275-278 | s11n above, s11u below (same pass frame, output - 178) | surface line averaged over 64 shutter samples; 278 is all s11u |

No grade. No patches at 4K: the low-res delivery patched the ambient plane out of frames 15-74 with pixels from a
plane-free render; here the plane is hidden in the shot code (`_stanford_steady.mjs`, `wildlife-plane`), so the 4K
passes never contain it. `FILM_ONLY=a,b,c` composites just those output frames.

Encode: `libx264 -profile:v high -preset slow -crf 12 -pix_fmt yuv420p`, BT.709 matrix/primaries/transfer, tv range, no audio.

## Sync frames (unchanged)

0-4 coach, clear by 5. 56, 60, 63, 67, 70, 74, 77, 81 lamp and letter. 110 O past the lens. 181 church door fills the
lens. 182 night run starts. 275-277 waterline. 278 fully under water.

## Ambient clock / seed

Not pinned. The site's ambient life (drifting flecks in the sky, leaf cut-outs, walkers) is not placed identically from
one render run to the next; render.mjs only advances the world clock by the sub-frame interval from page load.

## 4K against the approved low-res, found so far (pass frames, before the composite)

Mean abs difference after area downscale to 960x540: s13 0-3 1.75-1.79, s11n 0-3 1.48-1.68, s11u 92-100 0.51-0.65,
s12 7-55 1.41-3.38 (highest in 7-28, the tree close to the lens). All under 4/255.

- Drifting flecks in the sky sit in slightly different places (run-to-run, see above). Not fixed; not fixable by re-rendering.
- Thin streaks and fixed stars are finer at 4K and so dimmer after downscale. Positions match. Not changed.
- Leaf cut-out edges and stone joints carry finer detail; with 8 sub-frames the tree at frames 7-28 shows a fine comb
  along its blurred edge at full 4K size. Same sub-frame count as approved, so left as is.
- Compositor: the O key's mask growth was a Pillow max filter (too slow at 4K kernels); it is now two 1-D passes with the
  same result. At 960x540 the compositor still reproduces approved frames 76, 80, 92, 95, 101, 104, 108, 111, 150 and
  275-278 byte for byte.

## Composite against the approved cut (all 279 frames)

No frame over 4/255. Mean 2.02, highest 3.38 at frame 10, lowest 0.23 at frame 181. Scan of the mp4: no frame over 3.5x
the local median (highest 2.3x at 182, the door cut), no duplicate frames.

Local differences (48x48-block search, then looked at): the pond ducks in 256-272 are the same ducks but sit and face
slightly differently (up to about 30 px at 960 wide); pale drifting flecks are in different places in 211, 245, 257,
265 and 256-272. Run-to-run, not fixed. Coach, lamps, letters, O, door, walkers at 182-195 and waterline match on 24
frames looked at side by side.

## Stills (sharp, one sample at shutter open, not frames lifted from the mp4)

```
node film/harness/render.mjs film/shots/s13.mjs  --w 3840 --h 2160 --fps 30 --subframes 1 --from 38 --to 39 --out <dir>   # output frame 114
node film/harness/render.mjs film/shots/s13.mjs  --w 3840 --h 2160 --fps 30 --subframes 1 --from 84 --to 85 --out <dir>   # output frame 160
node film/harness/render.mjs film/shots/s11n.mjs --w 3840 --h 2160 --fps 30 --subframes 1 --from 72 --to 73 --out <dir>   # output frame 250
```
