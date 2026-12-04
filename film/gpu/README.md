# GPU (T4) 4K runs: paper plate and Home 288-655

As-run code for two sections whose shot code lives on other branches. Paths are this machine's.
All renders use `FILM_GL=gpu` (ANGLE Vulkan), 3840x2160, 30 fps, 8 sub-frames, shutter 0.5.

## paper/ (plate frames 0-111)
- Base: film/s-home 6539428 plus `cls.mjs`, `spr.mjs`, `_site_table.json` from film/s-paper 8f37473.
- `harness_on_6539428.patch`: harness changes (GPU switch, load-time frame cap, empty-readback guard).
- `cls.mjs`: plane meshes hidden before the far-island copies and on every frame; copied far-island cloud rings hidden.
- Run: `LSIZE=32 NOSH=1 FILM_GL=gpu WCLOCK0=21.40 WCLOCK=26.60 node film/harness/render.mjs film/shots/cls.mjs --w 3840 --h 2160 --fps 30 --from 0 --to 112 --subframes 8 --shutter 0.5`
- `cmp.py`: downscale and compare against the approved frames.

## home/ (frames 288-655)
- Base: film/s-home 6dcb793; apply `gpu_on_6dcb793.patch` (harness + `HCLOCK0`/`HCLOCK` pins in `ja.mjs`).
- Ambient clock: `HCLOCK0=45.10` sets `wildlifeClock.seconds` at film frame 0 (birds at 300, dog at 333-334, mist).
- Villager positions advance during page load and are not covered by the clock; `run_nat.sh` reloads until the
  unpinned frame-0 clock is within 0.012 of 45.05, which is the load state that matches the approved run.
- The HOME letters need the Georgia font installed (fontconfig `Georgia:bold` must resolve to Georgia).
- Run: `./run_nat.sh 45.050 <out> 3840 2160 288 656`, then `qa.py` (diff, duplicate and spike scan).

## sports/ (basketball take r7M)
- Base: film/s-sports 752f3c5; apply `gpu_on_752f3c5.patch` (GPU switch, load-time frame cap, empty-readback guard merged with `--setupw/--setuph`).
- Run: `FILM_GL=gpu FILM_FRAMES=116 node film/harness/render.mjs film/shots/r7.mjs --w 3840 --h 2160 --setupw 960 --setuph 540 --fps 30 --subframes 16`
- Same command with `--w 960 --h 540` gives the reference take; the per-sub-frame ball log is identical between the two.
