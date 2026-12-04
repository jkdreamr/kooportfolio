# Home section, 4K master

Section: Home, film frames 0-669 (670 frames, 30 fps). One shot file, one camera table: `film/shots/ja.mjs`.
Code commit of the approved 960x540 cut: `334183f` on `film/s-home`. The 4K scripts below were added after it and change no shot code.

## Commands, clean checkout to mp4

```bash
git checkout film/s-home
npm ci
npm run dev -- --port 5199 &          # renderer loads http://localhost:5199/play
film/home4k.sh                         # six chunks in parallel -> film/out/4k/{b0,e1,e2,e3,h2,b16e}/fNNNNNN.png
# wait until every film/out/4k/*.log ends with "done"
python3 film/home4k.py                 # assemble, encode, compare with approved cut, scan
```

`W=2560 H=1440 OUT=qhd film/home4k.sh` then `python3 film/home4k.py qhd` gives the 1440p variant.
`home4k.py` needs Python 3 with numpy and Pillow, and ffmpeg/ffprobe with libx264.

Outputs (all under `film/out/`, git-ignored): `4k/deliver/home_4k.mp4`, `4k/deliver/scan_4k.json`, `4k/deliver/diff_vs_approved.json`.

## Frame ranges

Each chunk is `node film/harness/render.mjs film/shots/ja.mjs --w 3840 --h 2160 --fps 30 --from A --to B --subframes S --shutter 0.5 --out film/out/4k/<name>` (`--to` exclusive). The harness steps the shot from frame 0 without drawing up to A, so every chunk has the full run-up.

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

## 4K against the approved cut, as known at the time of this commit

- Frames 0 and 5, 4K downscaled to 960x540: mean abs difference 1.75 and 1.70 of 255. No other frame had been compared when this file was written; the full per-frame list is produced by `home4k.py` in `diff_vs_approved.json`.
- Known source difference, not yet looked at in 4K: in the approved cut, 0-287 and 656-669 were rendered at `126a488`, before the lawn-tuft hold (`334183f`) existed; only 288-655 was re-rendered with it. The 4K run renders everything at `334183f`, so 656-669 has the tuft hold in 4K and did not in the approved cut. Any lawn visible in 656-660 may therefore show tufts where the approved frames do not.
- No 4K-only fix has been made.

## Sync frames (unchanged)

Rip end 46; scrap enters 47; fold complete 65; dart to jet 77-99; labels HOME 98, STANFORD 112, SEOUL 126; labels fold 258-262; touchdown 287-288; dust 291-299; pergola 308-316; villager passes 336, 355, 370, 386, 406, 437; dog 372-384; pass followed villager 460-466; wall 492-503; HOME letters 534-539; engine enters 537; board flip 588-597; engine crosses 620-635; coach closes 660-665; full cover 668-669.
