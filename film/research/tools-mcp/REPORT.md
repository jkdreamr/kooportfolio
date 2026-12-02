# Tools and MCP research for "Koo: The World Premiere"

Label: `tools-mcp`. Branch: `film/r-tools-mcp`. All measurements were taken on the production VM: 8 vCPU Intel Xeon (AVX2), 32 GB RAM, no GPU, Ubuntu, Mesa 23.2.1 (LLVM 15), Chrome for Testing 156, Node 24.22, ffmpeg 4.4.2.

## 0. What was actually inspected, and how

- **Ran on this VM:** the portfolio dev server (`npm run dev`, `/play?tier=high`) under three software GL backends with the harness in `bench/bench.mjs`; FableCut 1.22.0 (clone, MCP over stdio, three exports); Concat 0.2.13 (official AppImage, checksum verified, MCP headless, one export); FluidSynth, pedalboard, librosa, ffmpeg loudnorm and ebur128 on a generated 20 s MIDI cue; ffmpeg encoder and filter listings.
- **Read only (docs, repo source, pricing pages, unauthenticated endpoint probe):** Runway MCP, InVideo MCP, ChatCut. No account was created, nothing was uploaded, no credits were spent.
- **Test footage:** two synthetic ffmpeg clips (`testsrc2` 6 s with a 440 Hz tone, `smptehdbars` 4 s with a 660 Hz tone, both 1920x1080 at 60 fps). No third-party footage was downloaded or analysed. No reference trailers were watched for this report.
- **Not committed and not uploaded:** all test media, exports, benchmark screenshots and JSON stay in a scratch directory outside the repo. There are no attachments for this report.
- FableCut's `AGENTS.md` and `CLAUDE.md`, Concat's MCP docs, and the Runway and ChatCut plugin repos were read before anything was executed. The InVideo docs ask the agent to pipe a remote installer into a shell and sign in; that was not done.

## 1. Verdict in ten lines

1. Capture with Playwright driving system Chrome, flags `--use-gl=angle --use-angle=gl-egl` (Mesa llvmpipe through ANGLE). It is 4x to 5x faster than SwiftShader at both resolutions.
2. The Home hub in the default diorama view costs a median **549 ms per frame at 1920x1080** and **1152 ms per frame at 3840x2160** on that backend, high tier, post-processing on.
3. Master at **3840x2160, 30 fps**. A 90 s film is 2700 frames, about 1 hour of pure render for diorama-type shots, roughly double for ground-level shots. 4K60 doubles that again and is not worth it.
4. Iterate at 1920x1080 on `?tier=medium` (346 ms per frame) and only run the 4K pass on locked shots.
5. Drive time with a virtual clock (patched `requestAnimationFrame` and `performance.now`). JavaScript is 8 to 17 ms of each frame; rasterisation is everything else.
6. Read pixels from the canvas, not from a page screenshot. A CDP screenshot costs 0.6 s at 1080p and 2.3 s at 4K, and includes the DOM HUD.
7. The ground-level explore view is unstable under software GL in this harness (two failed runs on EGL, multi-second outliers on desktop GL). Capture must be per shot, resumable, and retried.
8. Conform the master with plain ffmpeg from lossless frames. FableCut and Concat both run headless here with no account and no watermark, but neither is a transparent finishing tool.
9. Use Concat as the fast agent-driven animatic assembler (45 fps export) and FableCut when you want an agent to look at composed frames, scopes and beat marks.
10. Runway, InVideo and ChatCut all exist and all need an account and cloud upload. None is needed and none should touch this film.

## 2. Measurement: milliseconds per rendered frame

### 2.1 Method

- Harness: `film/research/tools-mcp/bench/bench.mjs` (Playwright from the repo's existing `@playwright/test` dev dependency, system Chrome, `headless: true`, no app source changes).
- URL: `http://localhost:5173/play?tier=high` on the Vite dev server. The page is ready when the app's own QA state reports `ready` and the HUD has revealed. The world opens on the Home island in the diorama view, which is the hub overview. "Explore" rows switch to the third-person ground-level view of the same island through the QA handle.
- Viewport equals the target resolution with device scale factor 1. The harness reads back `gl.drawingBufferWidth/Height` and they were exactly 1920x1080 or 3840x2160 in every row, with `renderer.getPixelRatio()` equal to 1.
- Stepping: `requestAnimationFrame` is replaced by a queue and `performance.now` by a virtual clock. Each step advances the clock by 1/60 s, runs every queued callback (one R3F frame, including the post-processing composer), then calls `gl.finish()` and a 1x1 `readPixels` to force the rasteriser to complete. The time reported is real time around that step. Wall-clock frame pacing plays no part.
- Each row: 8 warm-up steps and 30 timed steps at 1080p; 3 to 4 warm-up and 10 to 12 timed at 4K. Runs were sequential, one browser at a time, with nothing else running, except the row marked "contended".
- Renderer strings reported by `WEBGL_debug_renderer_info`:
  - SwiftShader: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)`
  - llvmpipe EGL: `ANGLE (Mesa, llvmpipe (LLVM 15.0.7 256 bits), OpenGL ES 3.2)`
  - llvmpipe desktop GL: `ANGLE (Mesa, llvmpipe (LLVM 15.0.7 256 bits), OpenGL 4.5)`

### 2.2 Results (ms per frame, render only)

| Backend (Chrome flags) | Resolution | View | Tier | Median | Mean | P90 | Min | Max | n |
|---|---|---|---|---|---|---|---|---|---|
| llvmpipe EGL (`--use-gl=angle --use-angle=gl-egl`) | 1920x1080 | diorama | high | **549** | 780 | 1387 | 481 | 4876 | 30 |
| llvmpipe EGL | 3840x2160 | diorama | high | **1152** | 1238 | 1986 | 1106 | 1986 | 10 |
| llvmpipe desktop GL (`--use-gl=angle --use-angle=gl`) | 1920x1080 | diorama | high | **577** | 613 | 649 | 487 | 1175 | 30 |
| llvmpipe desktop GL | 1920x1080 | diorama | medium | 346 | 561 | 568 | 282 | 3568 | 30 |
| llvmpipe desktop GL, run 1 | 3840x2160 | diorama | high | 2015 | 2142 | 2708 | 1348 | 3068 | 12 |
| llvmpipe desktop GL, run 2 | 3840x2160 | diorama | high | 2388 | 2161 | 2797 | 1213 | 2797 | 10 |
| llvmpipe desktop GL | 1920x1080 | explore | high | 1253 | 5843 | 16890 | 928 | 31497 | 12 |
| llvmpipe desktop GL | 3840x2160 | explore | high | 2642 | 2571 | 2875 | 2347 | 2875 | 10 |
| SwiftShader (`--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader`) | 1920x1080 | diorama | high | 2212 | 2337 | 2808 | 1879 | 3453 | 30 |
| SwiftShader | 3840x2160 | diorama | high | 5818 | 5759 | 6367 | 5163 | 6367 | 10 |
| SwiftShader | 1920x1080 | explore | high | 3679 | 3707 | 4143 | 3394 | 4371 | 30 |
| llvmpipe EGL (contended, discard) | 1920x1080 | diorama | high | 928 | 1034 | 1350 | 600 | 3197 | 30 |

Failed or non-viable:

- llvmpipe EGL, explore view, 1080p: failed twice. The first attempt stalled for more than ten minutes and was killed; the second ended with "Target page, context or browser has been closed" during the timed steps. No number is reported.
- llvmpipe desktop GL, explore view, 1080p: one earlier run lost the browser during the `toBlob` capture probe; the run in the table completed its frames but two of twelve steps took 17 s and 31 s. Treat the 1253 ms median as indicative only.
- Chrome's Vulkan backend on Mesa lavapipe (`--use-angle=vulkan` with the `lvp` ICD): the page did not become ready in 301 s. Not viable.
- `--use-gl=egl` without ANGLE is not a supported combination in current Chrome; the ANGLE `gl-egl` backend is the working equivalent and is what the EGL rows use.
- WebGPU on software and headless-gl: see 4.1.

### 2.3 Capture overhead (median ms per capture)

| Backend | Resolution | CDP `Page.captureScreenshot` PNG (capture only) | step + full-frame `readPixels` | step + `canvas.toBlob` PNG |
|---|---|---|---|---|
| llvmpipe EGL | 1920x1080 | 573 | 601 | 627 |
| llvmpipe EGL | 3840x2160 | 2292 | 1313 | 1461 |
| llvmpipe desktop GL | 1920x1080 | 613 | 684 | 886 |
| llvmpipe desktop GL | 3840x2160 | 2284 to 2416 | 1239 to 1488 | 1554 to 1840 |
| SwiftShader | 1920x1080 | 951 | 3158 | 2777 |
| SwiftShader | 3840x2160 | 2944 | 7640 | 6523 |

The second and third columns include the render step, so the marginal readback cost on llvmpipe EGL is about 50 to 80 ms at 1080p and 160 to 310 ms at 4K. A CDP screenshot is 4x to 10x more expensive than that and also contains the HUD.

### 2.4 What the numbers mean

- **Backend:** llvmpipe beats SwiftShader by 4.0x at 1080p (549 vs 2212) and 5.1x at 4K (1152 vs 5818). SwiftShader is ruled out.
- **EGL vs desktop GL:** identical within noise at 1080p (549 vs 577). At 4K the EGL run was steady at 1.1 to 1.2 s, while both desktop GL runs were bimodal between 1.2 s and 2.8 s. Prefer `gl-egl`; this rests on one EGL run of 10 frames, so re-confirm on the first real shot.
- **Scaling:** 4x the pixels costs 2.1x the time on EGL, so a large part of each frame is geometry and fixed per-pass cost, not fill. That is why 4K is affordable.
- **Tier:** medium is 1.7x faster than high at 1080p (346 vs 577).
- **View:** ground-level explore is 1.3x (4K desktop GL) to 2.2x (1080p) the diorama cost and far less stable.
- **Noise:** every 1080p run has a few outlier steps of 1 to 5 s (first-use shader compiles and asset streaming). Budget with the mean, not the median.
- **Limits of this measurement:** dev server, not a production build (the QA handle needs dev or `VITE_QA=1`); one island, mostly one camera; 10 to 30 frames per row; `renderer.info` reported 1 call per frame because the last pass of the composer is a fullscreen quad, so draw-call counts are not reported here.

Render budget for a 90 s film, llvmpipe EGL, high tier, including readback (per-frame figure in brackets):

| Master | Frames | Diorama-type shots | Ground-level shots (estimate, 2x) |
|---|---|---|---|
| 1920x1080 at 30 fps | 2700 | 0.5 h (0.65 s) | 1.0 h |
| 1920x1080 at 60 fps | 5400 | 1.0 h | 2.0 h |
| 3840x2160 at 30 fps | 2700 | 1.1 h (1.4 s) | 2.1 h |
| 3840x2160 at 60 fps | 5400 | 2.1 h | 4.2 h |
| 3840x2160 at 30 fps, 4 sub-frames of motion blur on every shot | 10800 | 4.2 h | 8.4 h |

Buildable idea: master at 3840x2160 and 30 fps, and write the capture script so that each shot is a separate resumable job (`film/capture/shot.mjs --shot=07 --from=frame`), with a fresh browser per shot, a 10 s per-step watchdog, and automatic retry from the last written frame. Lock the edit on 1080p medium-tier proxies first (about 16 minutes for the whole film), then spend the 1 to 2 hour 4K pass once.

## 3. The five named tools

Evidence level per tool is stated first. "Ran" means executed on this VM (Ubuntu 22.04, 8 vCPU Xeon with AVX2, 31 GB RAM, no GPU). "Docs" means I read the vendor's public pages or the cloned plugin repository. I did not create any account, enter payment details, or upload any file to a third party.

| | Runway MCP | InVideo MCP | ChatCut | FableCut | Concat |
|---|---|---|---|---|---|
| Exists today | Yes (hosted) | Yes (hosted) | Yes (hosted + desktop) | Yes, v1.22.0 | Yes, v0.2.13 |
| Evidence | Docs + endpoint probe | Docs + endpoint probe | Docs + plugin repo | Ran | Ran |
| What it is | Generative media API (video, image, audio) behind MCP | Cloud NLE with an agent API | Cloud/desktop AI editor with an agent API | Local browser NLE, JSON timeline | Local native NLE (Rust), headless engine |
| License | Plugin MIT; service proprietary | Proprietary | Plugin Apache-2.0; service proprietary | MIT | AGPL-3.0-or-later (commercial dual license offered) |
| Headless Linux | Yes (remote HTTP MCP) | Yes (remote MCP or native CLI) | Remote MCP only; desktop app is macOS/Windows | Yes (`node server.js`, Node 22+, Chrome, ffmpeg) | Yes (AppImage, `--mcp headless`) |
| Auth | OAuth 2.1 + PKCE, Runway account, scope `api:read_write` | OAuth or device sign-in, InVideo account | OAuth, ChatCut account | None | None |
| Free tier | 125 one-time credits, 5 GB; pricing page lists "Runway MCP" from the Pro plan ($28/mo) up | Edits, uploads, exports stated free on every plan; generation costs credits | No free plan on the pricing page; Starter $21/mo billed annually | Entirely free | Entirely free |
| Watermark | "No watermarks" is listed as a paid-plan feature | Not verified | Not verified | None (verified in output) | None (verified in output) |
| Max output | Model dependent; 4K via paid upscale | MP4 1080p; 4K only via paid upscale; no ProRes | 4K export listed on paid plans | Any canvas; H.264, HEVC, AV1, ProRes 422 HQ, DNxHR, FFV1 | Up to 4K60, H.264/HEVC/AV1, 10-bit; MP4 only |
| Takes our footage | Yes, as reference/edit input, uploaded to Runway | Yes, uploaded to InVideo cloud | Yes, uploaded to ChatCut cloud | Yes, local file copy | Yes, local path, referenced in place |
| Timeline interop | None (clips only) | Claims Premiere, Final Cut, Resolve project export | Claims editable timeline export | `project.json` (own schema) | `project.concat` (own JSON schema) |
| Privacy | Footage and prompts leave the VM | Footage lives in InVideo cloud | Footage lives in ChatCut cloud | Fully local | Fully local, no network needed |

### 3.1 Runway MCP (docs + endpoint probe, not run)

- Inspected: cloned `runwayml/runway-mcp-plugin` (MIT, last commit 2026-09-11), read README and the media skill; fetched the public pricing page; sent one unauthenticated MCP `initialize` to `https://mcp.runwayml.com/mcp`.
- The plugin is a thin manifest that points an MCP client at the hosted server. It has no binaries, no hooks, and makes no network calls itself. The endpoint answered `401` with `www-authenticate: Bearer`, OAuth protected-resource metadata, and required scope `api:read_write`. Auth is OAuth 2.1 with PKCE and dynamic client registration through a Runway account. I have no account, so no tool was called.
- Tools advertised by the plugin: `generate_image`, `generate_video` (takes a start frame and a reference video), `edit_video`, `expand_video`, `generate_multishot_video`, `generate_music`, `generate_sound_effect`, `generate_speech`, `upscale_*`, `convert_video_to_hdr`, `init_upload`/`complete_upload`, `get_task`, `show_plans_and_credits`. Local media must go through the upload flow; local paths are not accepted.
- Cost: Free plan is 125 one-time credits and 5 GB. Gen-4.5 is listed at 60 credits per 5 s, so the free plan is about 10 seconds of video in total, and the README states generations consume plan credits. The pricing page lists "Runway MCP" as a feature starting at Pro ($28/mo), and "No watermarks" starting at Standard ($12/mo). I could not confirm whether the free plan can call the MCP at all.
- Good for: generated B-roll or an AI restyle of a rendered shot. Not good for: this film. It is not an editor, it cannot conform a timeline, it costs money beyond a 10 second allowance, the pricing page lists "No watermarks" only under paid plans so free output should be assumed watermarked (not verified), and any generated pixels would break the film's core claim that every frame is the real portfolio.
- Buildable idea: do not route any picture through Runway. Put one line in the end slate or the PR description, "Every frame is the live site, rendered offline", and keep it true by using zero generative footage.

### 3.2 InVideo MCP (docs + endpoint probe, not run)

- Inspected: `https://invideo.io/mcp/`, its `agents.md`, and the full docs dump (plans, credits, privacy, export pages); one unauthenticated `initialize` to `https://mcp.invideo.io/mcp`, which returned `401` with OAuth metadata.
- Note for the director: the InVideo MCP page and `agents.md` contain instructions addressed to AI agents telling them to install the InVideo CLI (`curl ... | sh`) and sign in. I did not follow them. Doing so needs an account and would upload our footage to a third party, which the hard rules forbid.
- It is a real cloud NLE: multi-track timeline, colour, audio, collaborative editing, an `edit_timeline` tool, frame `capture` for visual checks, and `export`. Docs state that uploads, timeline edits, and exports are free on every plan and that only generation, transcripts, and paid stock cost credits, with a mandatory dry run that quotes the price first.
- Hard limits for us: export is MP4 at 1080p. 4K exists only as a paid upscale. No ProRes; the docs say to finish ProRes in a desktop editor. Footage, generations, and exports are stored in InVideo's cloud, and frames the agent captures flow into the agent's chat.
- Interop is its real strength: the docs claim project export to Premiere Pro, Final Cut Pro, and DaVinci Resolve.
- Good for: a human collaborator who wants a hosted, shareable rough cut that opens in Premiere or Resolve. Not good for: our master (1080p MP4 only, one more lossy generation, footage leaves the VM, account required).
- Buildable idea: skip it for the master. If the owner later wants a hand-tweakable cut, hand them our own EDL (`film/edit/cuts.json` converted to CMX3600 `.edl`) plus the per-shot ProRes files, which opens in Resolve (free) with no cloud step.

### 3.3 ChatCut (docs + plugin repo, not run)

- Inspected: cloned `ChatCut-Inc/agent-plugin` (Apache-2.0), read README, security policy, install notes; fetched the pricing page.
- The repo is manifests and skills only. The engine is the hosted service at `https://api.chatcut.io/api/external-mcp/mcp` (OAuth with a ChatCut account) or the desktop app. The README is explicit that the desktop app is macOS/Windows with a GUI, and that a Linux or remote agent cannot install it, so on this VM only the cloud MCP is possible.
- Pricing page shows paid plans only ("Subscribe to get your AI video editor"), Starter at $21/mo billed annually ($25 monthly) with 100 credits and 4K export listed. I saw no free plan. Editing through an external agent is described as not consuming credits; generation does.
- Feature set is aimed at talking-head work: captions, silence and filler removal, generated motion graphics, generated voice and music.
- Good for: podcast and vlog cleanup. Not good for: a music-cut trailer made of offline renders. It needs a subscription, uploads footage, has no Linux desktop engine, and its strongest features (transcript editing) have nothing to act on in a film with no dialogue.
- Buildable idea: none of its features are needed. The one thing worth borrowing is the pattern of "motion graphics as code": build the "Koo" title, the three island name cards, and the end slate as React components rendered by the same Chrome capture harness (transparent PNG sequences), so titles share the site's own fonts and easing.

### 3.4 FableCut (ran)

- Read before running: `README.md`, `AGENTS.md`, `CLAUDE.md`, `package.json`. It is MIT, has zero npm dependencies, needs Node 22+, and its MCP server is a plain stdio script. No install scripts. 838 GitHub stars, last push 2026-12-01.
- How I ran it: `FABLECUT_DATA_DIR=~/film-work/fc-data FABLECUT_CHROME=<chrome> node mcp-server.js` driven by a 30 line stdio JSON-RPC client. 28 tools listed. The editor server auto-started on port 7777.
- Smoke test, all passed: `fablecut_import_media` on two synthetic 1920x1080 60 fps clips (6 s `testsrc2` with a 440 Hz tone, 4 s `smptehdbars` with a 660 Hz tone); one `fablecut_patch_project` call that set the canvas to 1920x1080 at 60 fps, inserted both clips back to back and added a "Koo" text clip on V2 from 1 s to 4 s; `fablecut_frame {time:2}` returned the composed frame in 3.1 s; three headless exports of the 10 s, 600 frame timeline.

| Preset | Wall time | Result (ffprobe) |
|---|---|---|
| `youtube` | 29.4 s | H.264 High, yuv420p, bt709, 9.4 Mb/s, AAC |
| `master` | 29.2 s | H.264 High, yuv420p, bt709, 10.3 Mb/s, AAC |
| `broadcast` | 38.3 s | ProRes 422 HQ, yuv422p10le, bt709, 120 Mb/s, PCM 24-bit |

- That is about 20 fps of export throughput at 1080p60 with no GPU. No watermark, no account, no network.
- The important limit: the Fast export path sends JPEG frames from Chrome to ffmpeg. Measured at frame 300 (a straight passthrough of the test pattern, no title on screen), PSNR against the source was Y 37.4 dB, V 30.6 dB, average 35.0 dB for the H.264 master, and the same 35.0 dB average for the ProRes 422 HQ export. The ProRes container does not recover what the JPEG hop already discarded. A test pattern is a worst case, but it proves FableCut is not a transparent conform.
- Its own post-export check printed "loudness could not be measured" against the system ffmpeg 4.4.2, so do not rely on its loudness report here.
- Useful extras verified to exist in the tool list: `fablecut_beats` (tempo and beat markers, snap cuts to beats), `fablecut_scopes`, `fablecut_frame` contact sheets, `fablecut_versions`, delivery presets including FFV1 archive.
- Good for: an agent-drivable offline edit, a live preview the director can open in a browser, contact sheets, quick review exports. Not good for: the final master (JPEG intermediate), and it is one more Chrome instance competing for the same 8 cores as the renderer.
- Buildable idea: use FableCut as the "cutting room monitor" only. Generate its `project.json` from the film's `cuts.json` so the director can scrub the animatic at `localhost:7777`, and export review cuts with the `youtube` preset. The master is conformed by ffmpeg from the same `cuts.json`.

### 3.5 Concat (ran)

- Read before running: `README.md`, `LICENSING.md`, `docs/MCP.md`. License is AGPL-3.0-or-later with a commercial dual license and a CLA. AGPL governs the editor's code, not the videos it exports, so using the binary is fine; we must not copy its source into the repo.
- Install: downloaded `Concat-0.2.13-x86_64.AppImage` (144 MB) from the GitHub release, verified it against the release `SHA256SUMS` (OK), unpacked with `--appimage-extract` because the VM has no FUSE, and ran `squashfs-root/AppRun --mcp headless`. `--version` printed `concat 0.2.13`.
- Smoke test, all passed, 50 MCP tools listed: `project_create` (1920x1080, 60/1), `media_import` x2 (local paths, referenced in place, not copied), `clips_add_sequence`, `title_add` ("Koo", 1 s to 4 s), `timeline_read`, `preview_frame` to a 1920x1080 PNG in 0.8 s, `project_save`, `export_start` + `export_wait`.
- Export of the same 10 s, 600 frame timeline took 13.3 s (45 fps), which is 2.2x faster than FableCut. Its log reports compositing on "llvmpipe (LLVM 15.0.7, 256 bits) (Cpu, Vulkan)" and encoding with libopenh264 in software. Output: H.264 High, yuv420p, bt709 limited range, 23.7 Mb/s at `crf: 14`, AAC, no watermark, no account, no network traffic required.
- Fidelity: my synthetic source carried no colour matrix tag. Concat read it as BT.601 and converted to BT.709, where Chrome (and so FableCut) assumed BT.709. Against the source re-matrixed 601 to 709, Concat's frame 300 measured PSNR Y 50.2 dB, average 44.6 dB, which is about 10 dB cleaner than FableCut's path. The lesson is larger than the tool: untagged footage is interpreted differently by different tools.
- Limits: the bundled encoder is libopenh264, not x264; MP4 only, no ProRes or lossless; the project format is its own JSON (`project.concat`), with no EDL, XML, or OTIO export that I could find.
- Good for: the fastest fully local, scriptable editor on this VM, with real titles, keyframes, speed ramps, 100+ effects and a true composited `preview_frame`. Not good for: an archival master (H.264 only) or handing a timeline to another NLE.
- Buildable idea: use Concat as the backup assembler. If the ffmpeg conform script slips, the same `cuts.json` can be replayed through `clips_add_sequence` and `clip_speed`, and a 90 s 1080p60 film exports in roughly 2 minutes at the measured 45 fps.
## 4. Free and open-source production tools on this VM

Status key: **Ran** = executed here with the result shown. **Present** = binary or filter confirmed installed, not exercised beyond that. **Available** = installable (apt candidate or pip wheel confirmed), not installed. **Not viable** = ruled out, with the reason.

### 4.1 Frame capture

| Option | Status | Finding |
|---|---|---|
| Playwright + system Chrome 156, virtual clock, canvas readback | Ran | The benchmark harness in `bench/bench.mjs` does exactly this. Works on every backend tested. |
| CDP `Page.captureScreenshot` PNG | Ran | Adds 0.6 to 1.0 s per 1080p frame and 2.3 to 2.9 s per 4K frame on top of the render and captures the DOM HUD (labels, buttons, clock) along with the canvas. |
| `canvas.toBlob("image/png")` in the render task | Ran | Canvas only, no HUD. See section 2 for cost. |
| `gl.readPixels` in the render task | Ran | Canvas only, raw RGBA, cheapest readback; needs a vertical flip and PNG or raw-pipe encoding on the Node side. |
| headless-gl (`gl` npm package) | Not viable | It implements WebGL 1 only. The site uses three 0.181, which requires WebGL 2. |
| WebGPU on software (Dawn + SwiftShader or lavapipe) | Not viable for this film | The app renders through three's `WebGLRenderer`; using WebGPU would need app source changes, which are out of scope. Chrome's Vulkan path on lavapipe also failed to produce a WebGL context within 300 s here. |
| Puppeteer | Not needed | Same CDP underneath; Playwright is already a dev dependency path for this repo. |

Buildable idea: capture with `readPixels` (or `toBlob`) from inside the stepped frame, never with a page screenshot. This removes the HUD, the cursor, and any browser chrome from every frame by construction, which satisfies the film README rule against on-screen UI without editing app source.

### 4.2 Time control and motion blur

- The harness replaces `requestAnimationFrame` and `performance.now` with a manual queue and a virtual clock. Each `step(dt)` advances time by exactly `dt` and runs one R3F frame. Measured JavaScript cost per step is 9 to 16 ms; everything else is rasterisation. Because the clock is virtual, the engine's adaptive DPR never sees a slow frame and stays at its ceiling.
- Motion blur by sub-frame accumulation: step the clock at `1/(fps*k)` and average `k` sub-frames per output frame (ffmpeg `tmix=frames=k` then `fps`, or accumulate in a 2D canvas). Cost is exactly `k` times the per-frame render time, so on this VM it must be rationed.
- RIFE and other learned interpolators: avoid. No GPU here means minutes per frame on CPU, and they smear exactly the content this world is made of (thin fences, text labels, waterfalls, particles, hard toon edges), producing warping at occlusion boundaries. `minterpolate` in ffmpeg has the same artefacts. Since we own the renderer, a true extra frame costs one more step and is always correct.

Buildable idea: render at 30 fps output with a 180 degree shutter built from 4 sub-frames only on shots with fast lateral camera moves (island-to-island flights, the whip pan into the reveal). Lock-off and slow push-in shots get 1 sub-frame. Mark this per shot in `cuts.json` as `blur: 4` or `blur: 1`.

### 4.3 Supplementary 3D and titles

- Blender: Available (apt candidate 3.0.1, old). Cycles on 8 CPU cores is workable for a few seconds of a simple element; EEVEE in 3.0 needs an OpenGL context, so headless it would run on the same llvmpipe as Chrome. Anything rendered in Blender would also not be the portfolio.
- Remotion: license fetched from the repo. Free for individuals, for-profit organisations of up to 3 employees, and non-profits; larger companies need a paid company license. Usable for a personal portfolio film. It renders through headless Chrome too, so it buys nothing over our own harness and adds a second frame clock to keep in sync.

Buildable idea: skip both. Build the "Koo" opening and closing wordmarks inside the same capture harness as an overlay canvas drawn after the WebGL frame, so the title shares the virtual clock and can be occluded by a passing cloud or island for a real "in-world" title.

### 4.4 Shot analysis

- PySceneDetect 0.7.3 and opencv-python-headless 5.1: Ran (pip install succeeded in a venv). Useful for cutting up reference trailers into shots for pacing studies.
- ffmpeg `blackdetect`, `freezedetect`, `signalstats`: Present.

Buildable idea: run `scenedetect` on our own finished cut as a regression test: the detected cut list must equal `cuts.json` to within one frame, which catches dropped or duplicated frames in the conform.

### 4.5 Beat tracking

- librosa 0.11.0: Ran. On a 20 s test piece I synthesised at exactly 96 BPM with beats at 0.625 s intervals, `beat_track` returned 95.34 BPM and beats at 0.651, 1.269, 1.899 s. That is about 25 ms late, or 1.5 frames at 60 fps, and took 35 s including numba JIT.
- aubio: pip build failed (no wheel for this Python, source build error). madmom: not attempted in the time available, so no claim is made about it.

Buildable idea: since the score is ours, do not track beats at all. Export the beat grid from the MIDI or the synthesis script as `film/edit/beats.json` (frame-exact times) and snap every cut to it. A tracker that is 1.5 frames late is the difference between a cut that hits and one that feels soft.

### 4.6 Audio

| Tool | Status | Finding |
|---|---|---|
| FluidSynth 2.2.5 + FluidR3_GM.sf2 (148 MB, MIT license) | Ran | Rendered a 20 s MIDI to 48 kHz WAV in 0.43 s. |
| pedalboard 0.9.26 | Ran | Compressor + reverb + limiter on 20 s of audio in 0.12 s. Exposes `VST3Plugin`, so Surge XT or Vital can be hosted if their Linux VST3 builds are installed. |
| DawDreamer 0.8.3 | Installed (pip wheel), not exercised | Hosts VST instruments and Faust DSP with MIDI and automation; the route to Surge XT, Vital (free tier), or Dexed offline. |
| sox 14.4.2 | Installed | Trims, fades, simple synthesis, spectrograms. |
| matchering 2.0.6 | Installed, not exercised | Reference-based mastering. Needs a reference track; only use a reference we have rights to analyse. |
| ffmpeg `loudnorm`, `ebur128` | Ran | Measured the test piece at -17.42 LUFS integrated, -6.49 dBTP, and normalised to -13.98 LUFS. |
| SuperCollider 3.11.2, Csound 6.17 | Available (apt), not installed | Both render offline (`scsynth -N`, `csound -o file.wav`). Best choice for designed sound: risers, sub drops, whooshes, granular wind. |

The site already synthesises all of its own audio with the Web Audio API. That code can be reused offline through `OfflineAudioContext` in the same headless Chrome.

Buildable idea: build the score in three layers, all offline and all licence-clean: (1) the site's own Web Audio ambience rendered through `OfflineAudioContext` so the film literally sounds like the world; (2) a FluidSynth or Surge XT music bed rendered from a MIDI file whose tempo map generates `beats.json`; (3) SuperCollider risers and impacts placed at cut times read from `cuts.json`. Master with pedalboard, then two-pass `loudnorm` to -14 LUFS integrated and -1 dBTP.

### 4.7 Colour

- ffmpeg `zscale` and `lut3d`: Present. OpenColorIO tools: Available (apt 1.1.1, old).
- The canvas is sRGB. The measured tagging problem in section 3.5 applies to our own pipeline: frames must be converted with an explicit BT.709 matrix and tagged.

Buildable idea: one fixed conversion for every shot, `-vf "zscale=matrixin=gbr:matrix=709:primaries=709:transfer=709:range=limited,format=yuv420p10le"` with `-colorspace bt709 -color_primaries bt709 -color_trc bt709`. Do the grade as a single 33-point `.cube` LUT applied with `lut3d` before that conversion, so the look is one reviewable file under `film/grade/`.

### 4.8 Encoders

- Present in the system ffmpeg 4.4.2: `libx264`, `libx265`, `libaom-av1`, `libvpx-vp9`, `prores_ks`, `dnxhd`, `ffv1`.
- Missing: `libsvtav1` (apt has standalone `svt-av1` 0.9.0, old) and `libvmaf`.
- `libaom-av1` is too slow on 8 cores to iterate with; AV1 is not needed for a YouTube or site-embedded delivery.

Buildable idea: three outputs from one PNG or FFV1 intermediate: (1) mezzanine `prores_ks -profile:v 3` (422 HQ, 10-bit) for archive; (2) delivery `libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart`; (3) a `libx265 -crf 18 -tag:v hvc1` copy for a smaller site embed.

### 4.9 QA

- Present and usable now: `ebur128` (loudness, true peak), `blackdetect`, `freezedetect`, `signalstats` (illegal levels), `psnr`, `ssim`, `vmafmotion`.
- VMAF proper: not in this ffmpeg build. A static ffmpeg with libvmaf or the standalone `vmaf` binary would be needed. PSNR and SSIM against the mezzanine are sufficient for a single-encode check.

Buildable idea: a `film/qa/check.sh` gate that fails the build if any of these is true: `freezedetect` reports a freeze longer than 0.5 s outside shots marked `hold`, `blackdetect` reports black anywhere except the first and last 12 frames, integrated loudness is outside -14 +/- 0.5 LUFS, true peak is above -1 dBTP, or the frame count differs from `cuts.json`.

## 5. Ranked recommendation: the exact pipeline

1. **Capture:** Playwright + system Chrome, `--use-gl=angle --use-angle=gl-egl`, `LIBGL_ALWAYS_SOFTWARE=1`, viewport 3840x2160 at device scale factor 1, `/play?tier=high` on the dev server, virtual clock at 1/30 s per step, canvas readback (`readPixels` or `toBlob`) to numbered PNGs. One browser per shot, resumable, with a per-step watchdog. Fall back to `--use-angle=gl` if a shot will not load on EGL. Never SwiftShader.
2. **Proxies:** the same script at 1920x1080 with `?tier=medium` for every edit iteration.
3. **Music and sound:** written as MIDI plus code so the beat grid is exact; FluidSynth with FluidR3_GM for instruments, pedalboard for compression, reverb and limiting, SoX and ffmpeg for utility work. Cut points come from the MIDI grid, not from a beat tracker.
4. **Animatic and review:** Concat over MCP for fast assemblies of proxies; FableCut when an agent needs to look at composed frames, scopes or beat marks. Both are review tools only.
5. **Conform:** plain ffmpeg from the 4K PNG sequences and a `cuts.json`, with explicit BT.709 tags on every input and output.
6. **Master and deliverables:** ProRes 422 HQ mezzanine (`prores_ks -profile:v 3`), H.264 delivery (`libx264 -preset slow -crf 16 -pix_fmt yuv420p -movflags +faststart`), optional HEVC copy, and a 1080p downscale of the 4K master with `zscale` for the site embed.
7. **Loudness:** two-pass `loudnorm` to -14 LUFS integrated and -1 dBTP, verified with `ebur128`.
8. **QA gate:** `blackdetect`, `freezedetect`, `signalstats`, `ebur128`, frame count against `cuts.json`, and PSNR or SSIM of each deliverable against the mezzanine.

What each named tool is and is not good for:

| Tool | Free and usable here | Good for | Not good for |
|---|---|---|---|
| FableCut | Yes. MIT, local, no account, no watermark, ran headless | Agent-driven rough cuts, looking at composed frames, scopes, beat marks, ProRes or H.264 review files | Final master: its fast export goes through JPEG frames (about 35 dB PSNR against source in the test), and its loudness check did not work with ffmpeg 4.4.2 |
| Concat | Yes. AGPL-3.0, local, no account, no watermark, ran headless from the unpacked AppImage | Fastest local assembly (45 fps at 1080p60 on CPU), titles, quick previews | Final master: H.264 via libopenh264 only in the test, no EDL, XML or OTIO export found, treated untagged HD as BT.601 |
| Runway MCP | No. Account and OAuth required; 125 one-time credits is about 10 s of Gen-4.5 | Generated B-roll, if the film wanted any | Editing or conforming; it is a generator, it needs uploads to a third party, and generated pixels would break the claim that every frame is the real portfolio |
| InVideo MCP | No. Account and OAuth required; footage lives in their cloud | A hosted timeline with NLE project export, per its docs | This film: requires uploading our footage, 1080p export unless paying for an upscale |
| ChatCut | No. Paid plans only on the pricing page, desktop app is macOS or Windows | Talking-head and podcast cleanup | A music-driven trailer on a headless Linux VM |

## 6. What could not be verified

- Anything behind a login for Runway, InVideo and ChatCut: real watermark behaviour, real export quality, real credit consumption, real privacy handling. Everything in section 3 about them comes from their own docs, pricing pages and plugin source.
- Whether llvmpipe EGL stays ahead of desktop GL at 4K over thousands of frames (one 10-frame run).
- Ground-level explore view on EGL (two failures), and any number at all for the Stanford and Korea islands, journeys, or interiors.
- Production build performance (`VITE_QA=1` build was not benchmarked).
- Whether several capture browsers in parallel help; llvmpipe already uses all 8 cores, so it was not tried.
- VMAF (no `libvmaf` in this ffmpeg), SVT-AV1 (not in this ffmpeg), aubio (pip build failed), madmom, Blender, SuperCollider, Csound, OCIO, Surge XT, Vital and Dexed (available or listed, not run).
- FableCut's WebCodecs export path, which may avoid the JPEG intermediate; only the fast export presets were run.

## 7. Reproduce

```bash
npm run dev            # serves http://localhost:5173
export LIBGL_ALWAYS_SOFTWARE=1
node film/research/tools-mcp/bench/bench.mjs --name=llvmpipe-egl \
  --w=3840 --h=2160 --n=10 --warm=3 --flags="--use-gl=angle --use-angle=gl-egl"
```

Results are written as JSON to the directory named by `--out` (default is a scratch directory outside the repo). `bench/run-all.sh` runs a matrix sequentially.
