# HyperFrames setup recipe (verified on the research VM, 2026-12-01)

Everything below was run on this machine unless a line says "from docs".

## Versions

| Item | Value |
|---|---|
| hyperframes (npm) | 0.10.6 (pinned in `demo/package.json`; upstream `main` at d1b98a9 is 0.10.7, not tested) |
| Node | 24.22.2 |
| Browser | chrome-headless-shell 158.0.8127.88 (`npx @puppeteer/browsers install chrome-headless-shell@158.0.8127.88`) |
| GPU | none. WebGL runs on software: `ANGLE (Mesa, llvmpipe (LLVM 15.0.7 256 bits), OpenGL ES 3.2)` |
| ffmpeg | 4.4.2 (Ubuntu 22.04) |
| three / gsap in the demo | 0.181.0 (same as the app) / 3.15.0, both copied from `node_modules` to `demo/vendor/` by `postinstall` |
| Machine | 8 cores, 31 GB RAM |

## Install and run the demo

```bash
cd film/research/skills-hyperframes/demo
npm install                      # installs hyperframes 0.10.6, three, gsap; postinstall fills vendor/
export HYPERFRAMES_NO_TELEMETRY=1
npx hyperframes telemetry disable
npx @puppeteer/browsers install chrome-headless-shell@158.0.8127.88 --path ~/hf-browsers
export HYPERFRAMES_BROWSER_PATH=~/hf-browsers/chrome-headless-shell/linux-158.0.8127.88/chrome-headless-shell-linux64/chrome-headless-shell

npx hyperframes lint             # static rules. Result: 0 errors, 0 warnings
npx hyperframes check            # browser gate: runtime, layout, motion, contrast, craft, audio. Result: passed, 3 warnings
npx hyperframes snapshot --at 0.5,3.5,4.6 --no-end -o /tmp/snap   # stills + contact-sheet.jpg
npx hyperframes render --quality looks -o out/demo-1080.mp4
npx hyperframes render --resolution 4k --quality looks -o out/demo-4k.mp4
npx hyperframes render --variables '{"alpha":true}' --format mov -o out/demo-alpha.mov
npx hyperframes render --variables '{"alpha":true}' --format webm -o out/demo-alpha.webm
npx hyperframes render --variables '{"alpha":true}' --format png-sequence --start 3 --end 4 -o out/alpha-png
ffprobe -v error -select_streams v -show_entries stream=codec_name,width,height,pix_fmt,r_frame_rate,nb_frames -of csv=p=0 out/demo-1080.mp4
ffmpeg -v error -i out/demo-1080.mp4 -f framemd5 - | md5sum     # decoded-frame fingerprint
```

Without `HYPERFRAMES_BROWSER_PATH` the CLI uses system Chrome, prints that `HeadlessExperimental.beginFrame` is unavailable, and falls back to screenshot capture.

`ffprobe` of the MP4: `h264,1920,1080,yuv420p,30/1,180`.

## The demo

`demo/index.html`: 6 s, 30 fps, 1920x1080. A Three.js scene (three low-poly floating islands, clouds, a camera push) under a GSAP per-letter "Koo" title.

The three things that make it renderable:

1. One paused GSAP timeline registered on `window.__timelines["main"]`. HyperFrames seeks it; nothing plays.
2. The Three.js scene draws only inside `window.addEventListener("hf-seek", (e) => renderAt(e.detail.time))`. `renderAt(t)` is closed-form: camera, island bob and cloud drift are functions of `t`, random values come from a seeded Mulberry32.
3. `window.__hf.buildReady["world"] = renderer.compileAsync(scene, camera).then(...)`. The first seek waits for every promise in `buildReady`, so shaders are compiled before frame 0 is captured.

## Render speed (6 s clip, 180 frames at 30 fps unless noted)

| Output | Workers | Capture path | Total | Per frame |
|---|---|---|---|---|
| 1920x1080 MP4 | 6 (auto) | beginframe | 15.5 s | 75 to 86 ms |
| 1920x1080 MP4 | 1 | beginframe | 32.0 s | 178 ms |
| 1920x1080 MP4, 60 fps (360 frames) | 6 | beginframe | 31.8 s | 84 to 88 ms |
| 1920x1080 MP4, 24 fps (144 frames) | 6 | beginframe | 13.1 s | 78 to 91 ms |
| 3840x2160 MP4 | 6 | screenshot | 34.6 s | 192 ms |
| 3840x2160 MP4 | 1 | screenshot | 77.2 s | 429 ms |
| 1920x1080 ProRes 4444 MOV, alpha | 6 | screenshot | 11.3 to 13.0 s | about 65 ms |
| 1920x1080 VP9 WebM, alpha | 6 | screenshot | 21.2 s | 118 ms |
| 1920x1080 RGBA PNG sequence, 30 frames | 6 / 1 | screenshot | 3.2 s / 5.6 s capture | 107 / 187 ms |

The per-frame range in the first rows is capture time versus wall time. A later 1080p run with a Vite dev server and a second Chrome on the same machine took 20.8 s of capture, so these numbers assume an otherwise idle box. The demo scene is small (a few hundred triangles, no post-processing); a heavier WebGL scene will be slower in proportion to its software-GL cost.

## Supported fps

`--fps` takes any integer from 1 to 240, or an ffmpeg-style rational such as `30000/1001` or `24000/1001`. Default is the root's `data-fps`, else 30. Rendered and verified here: 24, 30, 60.

## How seeking and determinism work

- The page never plays. For frame `n` the engine sets time `n / fps`, seeks registered timelines, dispatches `hf-seek` with `detail.time`, then captures.
- During render `Date.now()` and `performance.now()` return the seek time, and `requestAnimationFrame` callbacks wait for the next seek.
- Workers render frame ranges in parallel, so frames are produced out of order. State that accumulates across frames (physics steps, `+= dt`) breaks. Every value must be computed from `t`.
- Fonts: the compiler fetches named Google fonts once, caches them under `~/.cache/hyperframes/fonts`, and injects fixed `@font-face` rules.

Measured:

| Test | Result |
|---|---|
| `snapshot --at 0.5,3.4,4.5,0.5` (same time twice, with seeks in between) | the two 0.5 s PNGs are byte-identical |
| Two MP4 renders, same settings | identical decoded `framemd5` |
| PNG sequence with 1 worker versus 6 workers | identical SHA-256 over all 30 files |
| MP4 with 1 worker versus 6 workers | decoded `framemd5` differs |

The last two rows together mean captured pixels do not depend on worker count, and the MP4 difference comes from the encode stage. For bit-identical MP4s keep the worker count fixed. `--docker --strict` is the documented route for cross-machine reproducibility (from docs, not run here).

## Alpha compositing over external footage

A composition with no opaque background renders with alpha in three formats:

| Format | Command flag | ffprobe | Size for 6 s |
|---|---|---|---|
| ProRes 4444 | `--format mov` | `prores,1920,1080,yuva444p12le` | 20.5 MB |
| VP9 | `--format webm` | `vp9,1920,1080,yuv420p`, `alpha_mode=1` | 353 KB |
| PNG sequence | `--format png-sequence` | `rgba`, files `frame_000001.png` onward | 30 files per second |

Verified composite: the demo's `alpha` variable hides the sky and the Three.js canvas and leaves only the title. That MOV was overlaid on a plate made from one real engine frame (see `engine-probe/`):

```bash
ffmpeg -loop 1 -framerate 30 -t 6 -i plate.png -i out/demo-alpha.mov \
  -filter_complex "[0:v][1:v]overlay=format=auto:shortest=1,format=yuv420p" \
  -c:v libx264 -crf 16 out/composite.mp4
```

Result: `h264,1920,1080`, 180 frames. I looked at the frame at 4.6 s: the title sits over the Home island with clean edges and no dark fringe.

For the film, with engine frames as a PNG sequence:

```bash
ffmpeg -framerate 30 -i engine/frame_%06d.png -i overlay.mov \
  -filter_complex "[0:v][1:v]overlay=format=auto,format=yuv420p" \
  -c:v libx264 -crf 16 -preset slow -movflags +faststart film.mp4
```

The other direction also works: put the engine PNG sequence or an MP4 of it inside the HyperFrames project as a `<video class="clip">` on track 0 and render one MP4 with the title on top. That gives `check` and `snapshot --review` sight of the whole picture, which the ffmpeg overlay does not.

Use ProRes 4444 or PNG for the master. VP9 alpha is 4:2:0 and softens thin glyph edges.

## Inspection and validation commands

| Command | What it does |
|---|---|
| `hyperframes lint` | static rules, for example `gsap_non_transform_motion` (it rejected a `letterSpacing` tween here) |
| `hyperframes check [--json]` | headless run with sections Lint, Runtime, Layout, Motion, Contrast, Craft, Audio; saves a JSON report under `.hyperframes/artifacts/checks/` |
| `hyperframes snapshot --at t1,t2` | exact-time PNGs plus `contact-sheet.jpg` |
| `hyperframes snapshot --review` | beat frames, a 5-frame strip around every cut, and a phone-width sheet |
| `hyperframes snapshot --zoom <selector>` | high-density crop of one element |
| `hyperframes snapshot --against ref.mp4` | side-by-side pairs against a reference video |
| `hyperframes keyframes`, `audio`, `beats`, `normalize-audio` | timeline and audio inspection (from CLI help and skill docs; not exercised on the demo, which has no audio) |
| `hyperframes doctor` | environment report |

What `check` caught on the demo: a contrast failure of 2.63:1 on one glyph of a cream title over the sky (fixed by switching to dark ink), then a 1.39:1 warning where the dark title crosses the island, a `canvas_content_at_edge` warning, and a Three.js console warning about `KHR_parallel_shader_compile`.

## Limits

- No GPU here. Every WebGL pixel is software-rendered. The demo is cheap; the real world is not (see REPORT.md section 2: about 1 fps).
- 4K and all alpha formats used the slower screenshot capture path even with chrome-headless-shell.
- Frames render out of order. Anything driven by `useFrame` deltas, timers or unseeded random will not survive.
- Layout-property tweens (`letterSpacing`, `width`, `top`) are rejected by lint. Animate transforms and opacity.
- MP4 bytes depend on worker count.
- The contrast and edge checks see the DOM. They cannot judge text baked into a WebGL canvas.
- `reverse-any-video` and `style-sampling` are described by upstream as HyperFrames Pro features. Not used.
- `media-use` routes to HeyGen for generation. Only its free local tools are within this project's rules.
- Whisper and Kokoro were reported missing by `doctor`. Both are optional and unused.
