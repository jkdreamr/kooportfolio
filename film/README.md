# Koo: The World Premiere (film production)

Film-only workspace. Nothing here ships with the site: `film/` is outside `src/`, is not imported by the app and is not part of `npm run build`.

Rules for every session working here
- Never push to `main`, never deploy, never change files outside `film/` unless the film harness owner says so.
- This repository is PUBLIC. Do not commit video, audio masters, third-party reference frames or downloaded media. Upload those as Devin attachments and list the URLs in your report.
- Research goes in `film/research/<label>/` on branch `film/r-<label>` (branched from `film/premiere`).
- No paid services, no new subscriptions, no credentials in files.
- Nothing in the film may show a URL, QR code, browser chrome, "coming soon" or a call to action. On-screen text is "Koo" at the start and end, plus text that already exists inside the world.

## Harness (`film/harness/`)
- `clock.js`: virtual clock injected before the app. After `__film.freeze()`, `performance.now`, `Date.now` and `requestAnimationFrame` only advance when the film steps them, so every frame is exactly 1/fps of world time however long it takes to draw.
- `runtime.js`: hides all DOM except WebGL canvases, and overrides the main camera at render time from `__film.cam`.
- `camera.mjs`: spline camera paths (centripetal Catmull-Rom, arc-length timed, monotone easing).
- `render.mjs`: `node film/harness/render.mjs film/shots/<shot>.mjs --w 3840 --h 2160 --fps 60 [--from --to]` against `npm run dev -- --port 5199`. PNG frames land in `film/out/` (ignored). Resumable; forces `?tier=high`.
- Renders on Mesa llvmpipe through ANGLE (`--use-angle=gl-egl`), about 4x faster than SwiftShader (`FILM_GL=swiftshader` to compare). Frames are read from the WebGL canvas itself, so no DOM can leak in. Measured: about 0.55 s/frame at 1920x1080 and 1.2 s/frame at 3840x2160 for island-wide shots, roughly double at ground level.
- Hardware GPU (opt-in): `FILM_GL=gpu` runs Chrome on ANGLE Vulkan (`FILM_ANGLE` to pick another backend), prints the WebGL renderer string and aborts if it is a software renderer. Needs the NVIDIA driver (`nvidia-smi`). It also caps the real-time frame rate during load to 2 fps (`FILM_LOAD_FPS`): at GPU frame rates StaticBatch's rebake valve trips while the campus mounts and the world is drawn unbaked. Measured on a Tesla T4: s13 at 3840x2160, 8 sub-frames, about 3.2 s per output frame, about 37 s load.
- Repeat runs match to about 48 dB PSNR, not bit-exact: the world runs in real time while it loads, so ambient life (clouds, villagers, the plane) starts from a slightly different state. Split renders at cuts, never inside a shot.
- `still.mjs` + `film/scout/*.mjs`: scout stills from one browser session. World helpers on `__film` (`hour`, `world`, `go`, `journey`, `run`) use the app's QA handles.
- Gotchas: a world switch or first entry to a scene costs 1.5 to 2.5 min of shader compile under SwiftShader (once per browser). Interiors and games load lazily, so they need real `wait` time as well as stepped frames. The blue "you are here" arrow and the avatar marker are in the 3D scene, not the DOM: hide them per shot via `__qa.scene`.

## Cut
- `film/timeline.mjs` is the single source of truth: music grid, sequences, every shot with its frame range at 60 fps. `node film/timeline.mjs` prints it.
- A shot module may give `frames` (count at 60 fps, from the timeline) instead of `duration`; render `frames + HANDLE`.
- Sequence work lives on `film/s-<label>` branches, shot modules in `film/shots/<shot id>.mjs`.
