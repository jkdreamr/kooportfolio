# paper_close, 4K master (3840x2160, 30 fps, 279 frames)

Approved low-res cut: `paper_close.mp4`, 960x540, 279 frames, code at 04574be. The master repeats the same steps with every
source re-rendered large; nothing is scaled up. Status when this was written: island plate rendering (not finished), rip keys
and page rasters rendered, end card composited, rip join / encode / full compare not yet run.

## Frame ranges
| frames | what | source | blur |
|---|---|---|---|
| 0-65 | reverse flight over the three islands, lights out on 14, 28, 42, 56 | `film/shots/local/cls.mjs` (plate frames 0-65) | `--subframes 8 --shutter 0.5` |
| 66-110 | the real rip reversed at site speed over plate frames 66-110 | `film/shots/rip.mjs` key takes + `film/comp/rip.py` | 16 samples over half a frame, taken from a 1/32-speed take (`ripblur.py`) |
| 111-278 | end card on the real landing page (healed on 111) | `film/comp/card2.py` | `SUB=16`, shutter 0.5 |

Sync frames (unchanged): lights out 14/28/42/56, paper corner 66, flap 79-87, healed 111, plane shadow 112-122, pop-ups
125/139/153, train 167-237, plane in 237, dart swap 251, dart flat ~270, ball in 265, settles 278.

## Setup
- App: `npm ci`, then `npx vite --host 0.0.0.0 --port 5199` in this checkout (the harness opens http://localhost:5199).
- Plate and sprite shots need `film/shots/_home.mjs`, `_open.mjs` and `film/harness/popup.mjs` from `film/s-home` (6539428).
  As run: a worktree of film/s-home at 6539428 with this branch's `film/harness/render.mjs`, `runtime.js`,
  `film/shots/spr.mjs`, and `film/shots/local/{cls.mjs,_site_table.json}` copied into its `film/harness` / `film/shots`.
- node 24, playwright chromium (CHROME env or /opt/.devin/chrome), python3 with numpy, opencv, Pillow; ffmpeg.
- Media lives outside git. As run: `RIP=~/film-prod/rip` (low-res takes), `RIP4=~/film-prod/4k` (4K).

## Commands in order
Scripts in `film/master4k/` are the ones that ran, verbatim (paths are this machine's; edit the directories).

1. Low-res inputs the master still reads (all can be re-rendered, none is scaled up):
   - `$RIP/k0n`: 1x rip take, nav hidden, 960x540, 50 frames. Only the timing map is read from it.
     `FILM_CARD=hide FILM_KEY=0 FILM_N=50 node film/harness/render-paper.mjs film/shots/rip.mjs --w 960 --h 540 --fps 30 --out $RIP/k0n`
   - `$RIP/k0c`: 1/32-speed take at 960x540 (timing map only):
     `FILM_CARD=hide FILM_KEY=0 FILM_RATE=0.03125 FILM_N=3200 node film/harness/render-paper.mjs film/shots/rip.mjs --w 960 --h 540 --fps 30 --out $RIP/k0c`
   - Sprites `sprF/` (30 PNGs, 1920x1080 black/white key pairs of the real models; every one is scaled DOWN in the 4K card):
     in the s-home worktree `FILM_GL=swiftshader node film/harness/render.mjs film/shots/spr.mjs --w 1920 --h 1080 --fps 3000 --from 0 --to 30 --out spr2/f`;
     frames 6,7 (Hoover) are replaced by frames 0,1 of the same command with
     `SPR='[{"id":"hooverN","w":"stanford","box":[-2.5,-0.5,49,13.5,17,65],"az":180,"el":10}, ...]'` (full list: hooverN/S/W/E az 180/0/270/90), `--to 8`.
   - Ball `spr4/f` (2 PNGs): `SPR='[{"id":"ball","ball":1,"pad":[0.03,0.03,0.03,0.03,0.03,0.03],"az":0,"el":25,"fit":3}]'`, same command, `--from 0 --to 2`.
2. `film/master4k/keys.sh`: rip key takes at 3840x2160 (`k0c`, `k1c`: black / white world, 1/32 speed, 1601 frames each) and
   the page rasters at 5760x3240 (`cardA` nav+full stop hidden, `cardB` with tagline and domain, `cardD` with the full stop; + `meta.json`).
   The card's push-in reaches 1.34x, so 5760 wide keeps the page above output resolution.
3. `film/master4k/plate.sh` (via `wd4k.sh`, which restarts from the next missing frame after a stall): the island plate,
   `LSIZE=32 NOSH=1 FILM_GL=swiftshader WCLOCK0=21.40 WCLOCK=26.60 node film/harness/render.mjs film/shots/cls.mjs --w 3840 --h 2160 --fps 30 --subframes 8 --shutter 0.5 --from 0 --to 112 --out $RIP4/plate/f`
   - `LSIZE=32`: the light glows are a fixed pixel size (8 px at 960 wide), so 4x at 3840.
   - `NOSH=1`: cast shadows off, as in the approved cut.
   - `WCLOCK0=21.40 WCLOCK=26.60`: see mismatches below.
   - Low-res was rendered in two runs (0-55 and 56-111); the 4K plate is one run.
4. `film/master4k/card.sh`: end card frames 111-278 at 3840x2160 into `$RIP4/out` (3 parallel slices of `card2.py` with `OUTW=3840`).
5. `film/comp/paper4k.sh $RIP4/plate/f $RIP4/out $RIP4/send/paper_close_4k.mp4`: builds the blurred keys `k0mc/k1mc`
   (`ripblur.py` with `SRC=$RIP4 NOUT=46`, run in `$RIP` so the timing map is the approved cut's), lays them reversed over
   the plate for frames 0-110 (`rip.py ... 111 --reverse --start -1`; frames 0-65 come out as the plain plate), runs the card
   step again if wanted (same frames as step 4), and encodes: libx264 high, crf 12, preset slow, yuv420p, bt709 tags, no audio.
6. `python3 film/qa/master_diff.py paper_close_4k.mp4 paper_close.mp4 4`: per-frame mean abs difference against the approved
   cut after an area downscale, neighbour differences (duplicates) and luma.

Post steps: only the two composites above (rip over plate on 66-110, card on 111-278). No grade, patch or join beyond them.

Optional, for the opening: `film/master4k/rip_site_keys.sh` renders the 1x site-speed rip keys at 3840x2160 (`s0`, `s1`, 132
frames); `film/comp/rip_layer.py` turns them into the RGBA layer; frames after the take are empty; encoded as ProRes 4444,
223 frames. Alpha of frames 0-35 downscaled is within 1.4/255 (frame mean) of the 960x540 file.

## 4K-only mismatches found so far
- **Fly-over plane and ambient clock (fixed).** The game's ambient clock (`wildlifeClock.seconds`: birds, the propeller
  plane's crossing every 110 s, village loops) advances per drawn frame during load, so a slower load starts the film at a
  different ambient time. The first 4K plate had the red propeller plane over Home's plaza on frames 0-41; the approved cut
  has none. `WCLOCK=probe` on the 960 render reports 26.85-26.90 at the point the shot's setup runs (two runs); the 4K run
  is pinned with `WCLOCK=26.88` and frame 0 no longer shows the plane. On a GPU the load is much faster or slower: pin it.
  The approved run's own value was not recorded, and a 960 re-render does not reproduce the approved frame 0 exactly
  (mean diff 0.23/255, small animated details), so other frame-counted state (waterfalls, small props) is not pinned.
- **Light glow size (fixed).** `PointsMaterial` with `sizeAttenuation: false` is in pixels; `LSIZE=32` at 3840.
- **Compositor size (fixed).** `card2.py` had 960x540 hard-coded: `OUTW=3840`. `ripblur.py`: `SRC`, `NOUT`.
- **Measured so far** (4K downscaled to 960x540 by area, against the approved frames): plate frames 0-64 sampled every 4th:
  1.6-2.3/255, on edges and fine detail; end card 111-278 every frame: max 1.04/255. Frames 65-110 not yet compared.
- Load under the software renderer at 3840x2160 takes about 20 minutes before frame 0; then about 65-72 s per frame.
- **Plane frozen over Stanford in the far-island copy (4K only; fix pushed, not yet verified at 4K).** The far islands are
  snapshots taken during setup. In the first pinned 4K plate (`WCLOCK=26.88` only) the snapshot was taken while the
  fly-over plane was visible, so a plane hangs over Stanford's fountain on the plate frames. Fix: `WCLOCK0=<s>` sets the
  clock (and steps the world 2 ms so the plane mesh takes the new state) BEFORE the far islands are copied. A 960 probe run
  reports 21.40 at that point and 26.60 when the film clock starts, so the plate now runs with
  `WCLOCK0=21.40 WCLOCK=26.60`. The plane is visible when `(seconds + 14) % 110 <= 32`, i.e. 0-18 s and 96-128 s; the
  plate covers 26.6-30.4 s. The state line of render.mjs prints `wclock0` / `wclock`: the values the run had before each pin.
- **Plane pop-in on frame 56 of the approved low-res (director's decision: absent throughout).** The approved 960 cut is a
  splice: frames 0-55 from the light-fix re-render (no plane), 56-111 from an older run whose ambient clock was inside the
  plane's crossing, so the plane appears over Home's airstrip from frame 56. The 4K plate is ONE run, 0-111, with the pins
  above: no plane on any frame, and nothing else changes at 56 because of two runs. Frames 56-111 therefore differ from the
  approved cut by that plane (accepted).

## As delivered

The delivered `paper_close_4k.mp4` uses the GPU plate (branch `film/gpu`, rendered from 8f37473 with
`WCLOCK0=21.40 WCLOCK=26.60 LSIZE=32 NOSH=1`, 8 sub-frames, shutter 0.5, received as an H.264 4:4:4 CRF 4 mp4 and
unpacked to PNG with `scale=in_color_matrix=bt709:in_range=tv:out_range=pc`), not the CPU plate. The GPU run additionally
hides the plane meshes before each far-island copy and the far-island copies' horizon cloud rings; that code is on
`film/gpu`, not on this branch. The CPU plate with the pins above (stopped at 71 of 112 frames) had no plane over
Stanford, but still showed a faint cloud band and a small white shape at Korea, lower right.

Assembly from the GPU plate: `rip.py $RIP4/k0mc $RIP4/k1mc <gpu plate PNGs> <out> 111 --reverse --start -1`, end-card
frames 111-278 from `card2.py` as above, then the ffmpeg line in `film/comp/paper4k.sh`. Check:
`python3 film/qa/master_diff.py paper_close_4k.mp4 paper_close.mp4 4` reports no frame over 4/255 (max 3.68, frame 91).
