# Skills and HyperFrames integration report

Branch `film/r-skills-hyperframes`, written 2026-12-01. Companion files: `HYPERFRAMES.md` (setup recipe and all measurements), `RULEBOOK.md` (crew checklist), `demo/` (working HyperFrames project), `engine-probe/step.mjs` (capture probe for the real engine).

No media is committed and nothing was uploaded, so there are no attachment URLs. No reference footage was watched for this report; every claim about look or timing comes from the text of the skills named or from frames I rendered myself.

## 1. HyperFrames: what was proven

Details and commands are in `HYPERFRAMES.md`. Summary of what ran on this VM (no GPU, software WebGL):

| Fact | Evidence |
|---|---|
| hyperframes 0.10.6 renders a GSAP title over a Three.js scene to H.264 MP4 | `h264,1920,1080,yuv420p,30/1,180` from ffprobe |
| 1080p costs 75 to 86 ms per frame with 6 workers, 178 ms with 1 | 6 s clip, 180 frames |
| 4K costs 192 ms per frame with 6 workers, 429 ms with 1 | same clip, `--resolution 4k` |
| fps: integers 1 to 240 and rationals | CLI help; 24, 30, 60 rendered |
| Captured pixels are deterministic and independent of worker count | identical SHA-256 over a 30-frame PNG sequence at 1 and 6 workers; byte-identical snapshot after seeking away and back |
| MP4 bytes depend on worker count | `framemd5` differs between 1 and 6 workers |
| Alpha output works as ProRes 4444, VP9 WebM and RGBA PNG | `yuva444p12le`, `alpha_mode=1`, `rgba` |
| Alpha title composites cleanly over a real engine frame | ffmpeg overlay, frame at 4.6 s viewed |

Buildable idea: render the two "Koo" titles as a separate HyperFrames overlay project at 30 fps, export ProRes 4444, and keep the worker count fixed at 6 in the render script so a re-render of an unchanged title is bit-identical.

Finding: `hyperframes check` measured 1.39:1 contrast where the demo's dark title crossed the island, and passed it only as a warning.
Buildable idea: for the opening title, park the camera so the upper 45 percent of the frame is empty sky from 0:02 to 0:05, and put "Koo" there. Make "contrast at least 3:1 on every title frame" a gate, checked by placing the engine plate under the title inside the HyperFrames project and running `check`.

Finding: lint rejected a `letterSpacing` tween because layout properties snap under frame seeking.
Buildable idea: do the title's tracking-in as per-glyph `x` transforms, as in `demo/index.html`, with K leading and the second o settling last.

## 2. Driving the real engine: recommendation

Recommendation: a separate frame-stepper captures the real world to PNG sequences, and HyperFrames composites titles on top. Do not put the engine inside a HyperFrames composition.

### Evidence

| Observation | Source |
|---|---|
| The app has 188 `useFrame` call sites, 28 `Math.random` calls, and 118 source files that touch `Date.now`, `performance.now`, timers or the Three clock | grep over `src/` on `origin/film/premiere` |
| The canvas uses `frameloop={idle ? "demand" : "always"}` | `src/game/Game.tsx:821` |
| `/play` runs at 1 frame per second at 1920x1080 on this VM | `requestAnimationFrame` count over 4 s in Playwright Chromium with SwiftShader, after a 15 s boot |
| Playwright `page.screenshot` timed out at 20 s and at 30 s on `/play` | probe runs 3 and 4 |
| Playwright fake clock (`page.clock.install` plus `runFor`) hung: 3 frames did not finish in 100 s | probe run 1 |
| CDP virtual time (`Emulation.setVirtualTimePolicy` with 33.3 ms budgets) plus `Page.captureScreenshot`: all 12 captures timed out at 8 s | probe run 2 |
| In-page `canvas.toDataURL("image/png")` inside a `requestAnimationFrame` callback returned valid 1920x1080 RGBA frames in 1.70 to 1.97 s each, after a 34 s first readback | `engine-probe/step.mjs`; frame viewed: Home island, sun, waterfalls, no HUD |

Why not inside HyperFrames:

1. HyperFrames renders frames out of order across workers and requires every frame to be a function of `t`. The engine advances by per-frame deltas in 188 places. Each worker would also boot its own copy of the world.
2. An iframe hides the engine from the `hf-seek` contract unless the app adds its own listener, which is an app-source change this project forbids on research branches and the director would have to own.
3. At 1 to 2 s per frame, HyperFrames' per-seek timeouts and its 6 parallel Chromes on 8 cores are the wrong fit. A stepper can shard by shot and resume.

What the probe did not prove: frame accuracy. `step.mjs` reads frames while the app runs on its own clock. I did not build the deterministic stepper, because it needs a film-only entry point outside `src/`.

### Buildable design

1. `film/capture/main.tsx`: a film-only Vite entry (outside `src/`, importing the world components) that mounts the R3F `<Canvas frameloop="never">`, hides the DOM HUD, and exposes `window.__film.renderFrame(n)`.
2. `renderFrame(n)` sets a virtual clock to `n / 30`, calls R3F `advance(n / 30)`, then returns `canvas.toDataURL("image/png")` from the same task. The virtual clock replaces `performance.now`, `Date.now`, `requestAnimationFrame` and timers, and `Math.random` is swapped for a seeded generator before the app modules load.
3. `film/capture/step.mjs`: Playwright loops `page.evaluate(n => __film.renderFrame(n))`, writes `frame_%06d.png` atomically, skips frames that exist, and takes `--shot`, `--from`, `--to`.
4. Because the engine integrates deltas, each shot is stepped sequentially from its own start frame. Shots are the unit of parallelism, one page per shot.
5. Determinism gate: capture frames 0 to 30 of one shot twice and require identical hashes before any full capture.
6. Budget: 90 s at 30 fps is 2700 frames, about 90 minutes on one page at 2 s per frame. Four pages on 8 cores should bring it near 30 minutes if software GL scales, which I did not measure. Capture the animatic at 960x540 first.
7. Composite: engine PNG sequence as track 0 of the HyperFrames overlay project, or the ffmpeg overlay command in `HYPERFRAMES.md`.

## 3. Skills vetted

"Read" below means the files listed. I did not read every file of the three large repositories, and I say which.

| Skill | Exists | Licence | What I read | Safety | Use for this film |
|---|---|---|---|---|---|
| heygen-com/hyperframes skills | yes, 9 skills | Apache-2.0 | `hyperframes` and `hyperframes-cli` SKILL files; `format`, `runtimes`, `motion`, `story`, `sound`, `review`, `types/3d`, `types/launch`, `types/music`, `path-tracing`. Not read in full: `hyperframes-registry`, `media-use`, `figma`, `slideshow`, `remotion-to-hyperframes` | telemetry on by default (disabled); `reverse-any-video` and `style-sampling` are Pro features; `media-use` routes generation to HeyGen | high |
| ferndesk/no-slop-motion | yes | MIT | SKILL plus references 04, 07, 08, 09 and part of 06 | scripts call ffmpeg only; `tts-cartesia.ts` needs a paid key, skipped | high |
| Pedroshakoor/Motion-God-Mode | yes, v1.0.0 | MIT | SKILL, directing, critique and audio sections | Python scripts, no network | high |
| rsmed31/video-director-skill | yes | MIT | SKILL, `taste`, `animation`, `engagement-playbook`, `hyperframes-routing`, `bin/install.js` | installer only copies files; paid fal routes are gated, skipped | medium (aimed at talking-head shorts) |
| windyinwind/hyper-videocraft | yes, 914 files, skill is named `video-shotcraft` | Apache-2.0 | SKILL, `aesthetic-rules`, `music-beat-sync`, `sound-design`, `pipeline`, `lib/hyperframes.tsx`, audio `ATTRIBUTION.md`, several shot cards. Not all 157 cards | its own attribution file says 6 SFX cannot be traced and BGM names reference commercial artists: do not use its audio | high for rules, zero for assets |
| VisualxIntelligence/motion-tools-and-skills | yes, 6362 files, 39 skills | MIT wrapper, sub-skills keep their own | README, skill frontmatters, `docs/techniques.md`, `motionmaxxing/SKILL.md`, `threejs-vfx-kit` notes and VFX SKILL. Most of the repo not read | several skills call fal, Higgsfield, Seedance or ElevenLabs: skipped; nothing installed or run | high for `techniques.md` and `motionmaxxing` |
| blader/humanizer | yes | MIT | `SKILL.md` headings and structure, validate script grep | no network | low: film has one word of copy. Use on the description and docs |
| emilkowalski/skill | yes, 20 skills | MIT | `review-animations/STANDARDS.md`, `choreograph`, `animation-vocabulary`. Others listed, not read | markdown only | medium: title choreography |
| Leonxlnx/taste-skill | yes, 1665 files, v2.5.1 | MIT | first 60 lines of `SKILL.md`, `install.sh` grep, script list | SKILL frontmatter registers a Stop hook that runs `gate.mjs` for up to 600 s; `install.sh` removes an existing copy at the target; scripts fetch photos and icons. Do not install it into the crew's agents | low: website skill |
| uizze.com | yes | commercial | homepage HTML only | has "Log in" and "Get Full Access": not used | none: a UI reference library for coding agents |
| Vercel design guidelines | yes | see repo | `vercel-labs/web-interface-guidelines` README, animation and layout sections | text only | low: four rules carried into the rulebook |

### Stronger skills found

`threejs-aaa-vfx-builder` and `threejs-aaa-graphics-builder` from majidmanzarpour/threejs-game-skills (MIT, read as vendored in motion-tools-and-skills at upstream commit 8cbda8b). They are the only Three.js-specific craft source in this set: effects must read with bloom off, an impact has five beats (anticipation, telegraph, 50 to 110 ms hold, 1 to 3 frame impact with shockwave, 0.4 to 1.2 s aftermath), effects are deterministic with `evaluateAt(t)`, and shader math is NaN-guarded. I did not search further for cinematography or sound skills beyond what these repositories contain.

Buildable idea: the title slam at 0:55 is built as a `evaluateAt(t)` effect in the film capture entry using that five-beat timing, with bloom threshold at or above 1.05 so only the sun and lit windows bloom.

## 4. Findings turned into ideas

Each item names its source and ends with what to build.

1. Frame 0 is the thumbnail (HF story, MGM). Build: frame 0 is the three islands in one wide frame at golden hour with the train mid-bridge, not black and not the wordmark.
2. One carrier the eye follows (HF story). Build: the train is the carrier. It is on screen in the first shot, it is the transition between islands (camera enters a tunnel or cloud bank with it and exits on the next island), and it stops under the final "Koo".
3. Enter each world through an object on screen, and worlds never crossfade (HF story, HF motion). Build: Home to Stanford cuts through the train window; Stanford to Seoul pushes into the cinema screen and comes out on a Seoul sign. Three transition kinds in total.
4. Cut on motion, scenes start already moving (MMX). Build: every engine shot is captured with 12 frames of pre-roll and post-roll so the editor can cut at the fastest frame of each camera move.
5. The opening hero arc needs 3 s or more and first cuts run fast (VSC R3). Build: the first shot runs 0:00 to 0:05 without a cut.
6. Full-frame beat hits are limited to 3, at least 16 beats apart (VSC R4). Build: the three hits are the first title landing, the drop into the montage, and the final title. Mark them in the cue file as `hit: camera`; every other beat is `hit: element`.
7. Each technique stars once (VSC). Build: one whip pan, one dive through an object, one crane-up. List them in the shot plan and reject a second use.
8. Crescendo needs stillness before and 1 s of air after (NSM). Build: at 0:53 the music thins and the camera holds on the dark cinema screen for 0.6 s before the reveal; after the final title lands, 1 s with only wind and cloud drift.
9. Silence is a cue (MGM). Build: a 0.35 s full drop in the music bus ending on the frame the reveal cut happens.
10. One cue file drives picture, score, SFX and the check (MTS). Build: `film/cues.json` with integer frames at 30 fps for every cut, hit and SFX; the capture stepper, the overlay timeline and a sync-check script all read it. No raw second values in shot files.
11. Beat frames from index, not accumulation (HF motion, VSC). Build: `beatFrame(n) = Math.round(offset + n * 30 * 60 / bpm)`, with beat times taken from analysis of the actual licensed track.
12. Ending is a family photo at peak energy (VSC Q8). Build: the last shot cranes up and back until all three islands are in frame, with the train, the plane and the Seoul street lights each crossing once, and "Koo" forms in the sky between them.
13. End hold is 0.6 to 1.4 s and the final shot is at most 25 percent of the film (MMX). Build: at 90 s the final shot may run up to 22 s, and the still hold on the wordmark is 1.2 s.
14. Lead, support, decoration (EK). Build: in the title, K is the lead (moves first, travels 46 px, 1.1 s), the two o glyphs are support (shorter travel, non-uniform delays of 100 ms and 180 ms), clouds are decoration and only drift.
15. Hide page chrome (MMX). Build: the capture entry does not mount the HUD. The probe confirmed canvas readback excludes DOM overlays, while the page text still contains "Cinema, Go, Writing, Kitchen, Airport, Bulletin".
16. Review by frames, by someone else (VD, MGM, MTS). Build: after each render, generate a contact sheet every 0.2 s and 0.1 s strips around each cut from `cues.json`, and hand them to a reviewer session that has not seen the plan.
17. Unlicensed audio (VSC attribution file). Build: an `AUDIO_LEDGER.md` with file, source URL and licence for every sound; the mix script refuses files that are not listed.

## 5. Timecoded proposal (90 s, 30 fps, 2700 frames)

Times are a starting grid to be snapped to the track's bars once the music is chosen.

| Time | Frames | Picture | Layer | Sound |
|---|---|---|---|---|
| 0:00 to 0:05 | 0 to 150 | Wide: three islands at golden hour, train on the bridge, slow push in. No cut | engine | wind, distant train; music enters on bar 1 |
| 0:02 to 0:05 | 60 to 150 | "Koo" lands in the upper sky, per-letter, then dead still for 1 s | HyperFrames alpha | camera hit 1 on the landing, one tuned sound |
| 0:05 to 0:20 | 150 to 600 | Home village: follow the player through 3 shots (street level, rooftop reveal, waterfall fly-under). Leave by boarding the train | engine | cuts on motion; element-level beats only |
| 0:20 to 0:22 | 600 to 660 | Transition 1: camera goes through the train window, exits on the Stanford bridge | engine | train pass-by, no whoosh |
| 0:22 to 0:38 | 660 to 1140 | Stanford: boathouse and row, quad arcade flythrough at head height, crane-up over the tower (the one crane) | engine | energy rises; one whip pan at about 0:30 |
| 0:38 to 0:40 | 1140 to 1200 | Transition 2: dive into the cinema screen (the one dive) | engine | riser ends on the cut frame |
| 0:40 to 0:53 | 1200 to 1590 | Seoul at night: montage, cuts 0.3 to 0.8 s, signs framed level | engine | camera hit 2 at 0:40 on the drop |
| 0:53 to 0:55 | 1590 to 1650 | Stillness: hold on one quiet object. Music thins, then 0.35 s of silence | engine | silence cue |
| 0:55 to 1:08 | 1650 to 2040 | The reveal: the world's own objects resolve into portfolio content already present in the world (cinema screen, bulletin, writing desk). No added captions | engine | music returns at full, chorus |
| 1:08 to 1:24 | 2040 to 2520 | Family photo: pull back and up until all three islands are in frame; train, plane and Seoul lights each cross once | engine | peak energy |
| 1:24 to 1:28.8 | 2520 to 2664 | "Koo" forms in the sky between the islands, lockup 15 to 30 percent of frame width | HyperFrames alpha | camera hit 3, then air |
| 1:28.8 to 1:30 | 2664 to 2700 | Hold 1.2 s, clouds drift, train stops under the mark | both | end on the bar line |

## 6. Top ideas

1. Capture the real world with a film-only R3F entry (`frameloop="never"`, `advance(t)`, in-page canvas readback) stepped by Playwright, one page per shot.
2. Render both "Koo" titles in HyperFrames as ProRes 4444 at fixed 6 workers and composite over the engine PNG sequence.
3. Make the train the carrier and the transition device between all three islands.
4. One `film/cues.json` in integer frames drives capture, titles, SFX and the sync check.
5. Exactly three camera-level hits: first title, the drop into Seoul, final title.
6. A 0.6 s hold and 0.35 s of silence before the reveal at 0:55.
7. End on a crane-back family photo of all three islands with "Koo" formed in the sky and a 1.2 s still hold.
8. Reserve empty sky for the title and gate on 3:1 contrast with `hyperframes check` over the engine plate.
9. Capture every shot with 12 frames of handles so every cut lands on motion.
10. Run a determinism gate (same 30 frames twice, identical hashes) before any full capture.

## 7. Not done

- The deterministic engine stepper is designed, not built.
- Parallel scaling of engine capture was not measured.
- `--docker --strict` was not run.
- Not every file of hyper-videocraft, motion-tools-and-skills, taste-skill, humanizer and emilkowalski/skill was read; section 3 lists what was.
- No search for further cinematography or sound skills outside the listed repositories.
