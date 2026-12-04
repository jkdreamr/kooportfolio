# Home section, 4K master

Section: Home, film frames 0-669 (670 frames, 30 fps). One shot file, one camera table: `film/shots/ja.mjs`.
Code commit of the approved 960x540 cut: `334183f` on `film/s-home`. The 4K scripts below were added after it and change no shot code.

## Commands, clean checkout to mp4

```bash
git checkout film/s-home
npm ci
npm run dev -- --port 5199 &          # renderer loads http://localhost:5199/play
film/home4k.sh                         # six chunks in parallel -> film/out/4ks/{b0,e1,e2,e3,h2,b16e}/fNNNNNN.png
# wait until every film/out/4ks/*.log ends with "done"
python3 film/home4k.py 4ks                # assemble, encode, compare with approved cut, scan
```

`K=2 OUT=hd film/home4k.sh` then `python3 film/home4k.py hd` gives 1920x1080. 2560x1440 is not available this way (K must be a whole number).
`home4k.py` needs Python 3 with numpy and Pillow, and ffmpeg/ffprobe with libx264.

Outputs (all under `film/out/`, git-ignored): `4ks/deliver/home_4k.mp4`, `4ks/deliver/scan_4k.json`, `4ks/deliver/diff_vs_approved.json`.

## Frame ranges

Each chunk is `node film/harness/render.mjs film/shots/ja.mjs --w 960 --h 540 --scale 4 --fps 30 --from A --to B --subframes S --shutter 0.5 --out film/out/4ks/<name>` (`--to` exclusive). The harness steps the shot from frame 0 without drawing up to A, so every chunk has the full run-up.

| Chunk | Frames (inclusive) | Sub-frames | Shutter |
|---|---|---|---|
| b0 | 0-47 | 8 | 0.5 |
| e1 | 48-128 | 8 | 0.5 |
| e2 | 129-208 | 8 | 0.5 |
| e3 | 209-287 | 8 | 0.5 |
| h2 | 288-655 | 8 | 0.5 |
| b16e | 656-669 | 16 | 0.5 |

These are the split points of the approved cut (`CH` in `film/homefinal.py`). No environment variables are set for the render; `ja.mjs` defaults apply (`GZ` 312 = first frame of the lawn-tuft hold; `TK`, `TB`, `RDLOG`, `DIAG` unset).

## Post steps

None beyond concatenation. The approved cut is the six chunks placed end to end: no patch, composite, grade or retime, and motion blur is done in the harness (sub-frames averaged in linear light). The paper rip in 0-46 is rendered by the shot itself. Nothing in this section exists only as an upscale.

Encode (in `home4k.py`): libx264, High, preset slow, CRF 12, yuv420p, BT.709 primaries/transfer/matrix tags, limited range, no audio. The RGB to YUV conversion is done with the BT.709 matrix so the tags match the pixels.

## Non-code inputs

- None for rendering.
- For the comparison only: the approved 960x540 frames as `NNNNN.png` (default `film/out/v7/final/`, pass another directory as the second argument). They are not in the repo; they are the frames of the delivered low-res `home.mp4` and can be extracted from it with `ffmpeg -i home.mp4 -start_number 0 %05d.png`. Without them `home4k.py` still assembles, encodes and scans.

## Determinism: what does and does not repeat between runs

There are no clock or seed pins in this section beyond what the harness already does (it drives the app clock per frame). Two renders of the same range at 960x540 gave the same camera, timing, paths and props, but not identical pixels:

- villager stride phase and bird positions differed slightly between runs;
- which lawn tufts the site picks differed between runs with different run-ups.

So a 4K run should be expected to differ from the approved cut in those elements.

## 4K-only mismatch found, and the fix: render with `--w 960 --h 540 --scale 4`, never `--w 3840 --h 2160`

First 4K run used `--w 3840 --h 2160`. Downscaled to 960x540 against the approved frames: 154 of 670 frames over 4/255 (300-438, 478, 498-500, 523-536; worst 11.7 at 420); 0-299 and 537-669 under it. Seen on those frames: a warm haze over the whole picture from about 300 that ends in one frame at 333/334, the garden dog missing at 333-334, no birds at 300, different tufts.

Cause: the site derives its own camera zoom from the canvas layout size in CSS pixels (`src/game/world/Hub.tsx`: `islandZoom(size.width, size.height, ...)`, `size.width / 23`, ...). The film overrides the camera at draw time, but the site still computes haze distance, tuft selection and other camera-driven state from its own camera, so a 3840x2160 page is a different world state from a 960x540 page.

Fix (harness only, `film/harness/render.mjs --scale K`): the page stays 960x540 in layout, loads and runs its setup exactly as the approved render did, and the drawing buffer is set to K times that size just before the frame loop (re-asserted before every frame, because the site's `<Canvas>` restores its own pixel ratio when it re-renders). Test on frames 300-335:

| Render | Mean abs difference vs approved, of 255 |
|---|---|
| `--w 3840 --h 2160` | 3.9 to 9.2 |
| `--w 960 --h 540 --scale 4` | 1.9 to 2.2 |
| plain 960x540 rerun (rerun-to-rerun floor) | 0.6 to 2.7 |

Checked and ruled out as the cause: the ambient wildlife clock (44.25 s after setup in a 3840 run against 44.46 and 44.48 s in two 960 runs) and the page time at the freeze (15-26 s across 960 runs that all match the approved frames).

On a GPU machine use the same flags; any load-time frame-rate cap applies unchanged since the page loads at 960x540.

Other known source difference: in the approved cut, 0-287 and 656-669 were rendered at `126a488`, before the lawn-tuft hold (`334183f`); only 288-655 was re-rendered with it. A render of everything at `334183f` has the hold in 656-669 too.

## Sync frames (unchanged)

Rip end 46; scrap enters 47; fold complete 65; dart to jet 77-99; labels HOME 98, STANFORD 112, SEOUL 126; labels fold 258-262; touchdown 287-288; dust 291-299; pergola 308-316; villager passes 336, 355, 370, 386, 406, 437; dog 372-384; pass followed villager 460-466; wall 492-503; HOME letters 534-539; engine enters 537; board flip 588-597; engine crosses 620-635; coach closes 660-665; full cover 668-669.
