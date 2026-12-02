# World coverage report

Label `world-coverage`, branch `film/r-world-coverage`. The full matrix is in `COVERAGE.md`. This report ranks the material, gives a reproducible capture recipe, and lists what is fragile.

## 1. What was inspected and how

- Source read: `src/game/core`, `src/game/world`, `src/game/scenes`, `src/game/ui`, `src/stage`, `src/site`, `src/content`, `src/shared`, `docs/`.
- Local run: `npm run dev` (Vite on port 5199, Node 24.22.2), driven by Playwright in headless Chromium with SwiftShader software WebGL at 1280x720. All three worlds, 36 scene and game-mode stills, one full train journey (home to stanford), the page tear, and three times of day per world were captured as 183 PNG stills. No video was recorded. Frame rate under software rendering was roughly 1 to 3 fps, so nothing here is evidence about motion smoothness.
- Module data: exported constants were read by importing source modules through the running dev server (destinations, landmarks, NPC lines, passport stamps, transit timings).
- Live site: `https://kooportfolio.vercel.app/` and `/play` were loaded once each in the same headless browser for 45 s. Verified: same page text, same HUD and welcome modal, `window.__qa` is undefined in production. The live site was not explored beyond that; everything else is from the local dev build of `film/premiere`.
- Not done: the jet journey to Korea was not captured (time), the full physical peephole path (pluck, curl, 4.6 s camera dive) did not run headless (the flat tear ran instead), in-game audio was read from source and not listened to, no external reference media was analysed.

## 2. Findings that change the film plan

1. The three islands never share a frame. Each world is a separate scene in the same coordinates, swapped at journey progress 0.50 behind a sky veil. Idea: render three locked-camera plates (one per world, same sun hour, same FOV) and composite the three-island establishing shot in post with parallax offsets.
2. There is no cloud deck. The sky is a gradient plus 18 billboard clouds on the horizon. Idea: add a cloud sea in post under every wide shot, and use it as the wipe between islands instead of the flat peach veil.
3. The page tear already cuts through the word "Koo". The flat tear runs a jagged diagonal seam through the heading and opens a band of sky. Idea: open the film on the paper page with only "Koo" visible, tear it, and fly through. End by reversing a capture of the same tear so the page closes over the world and "Koo" is whole again.
4. In-app music is disabled (`MUSIC_ENABLED = false`). The film needs its own score. The synthesised palette (`tear`, `flight`, `land`, `whistle`, `wheels`, `jet`, `swish`, `stone`, `oar`, `fountain`) and CC0 beds (`birds`, `crickets`, `rain`, `water`) are the diegetic layer.
5. Night is the strongest look and it is fully deterministic. Lamps, shop windows and underside lanterns light, stars and a crescent moon appear. Idea: structure the film as one day, dawn on Home, golden hour on Stanford, night in Korea.
6. Interiors are cutaway rooms on a dark navy void seen from a fixed high angle. They read as dioramas, not as spaces. Idea: use interiors only as 0.5 to 1 s inserts or as a grid montage, and spend screen time on exteriors, journeys and outdoor sports.
7. The HUD carries the brand "joshuakoo.xyz", which the film rules forbid. It must be hidden in every plate (section 5).

## 3. The 15 most cinematic moments

Timings are proposed film timecodes for a 90 s cut. "Recipe" uses the shorthand from `COVERAGE.md`.

| # | Timecode | Moment | Recipe | Image |
| --- | --- | --- | --- | --- |
| 1 | 0:00 to 0:05 | Paper page, the word "Koo", the loose "o" trembles and the page tears on a diagonal through the word, sky in the gap | Route `/`, `window.__qa.peephole.rip()`. Crop to the heading. Capture on a real GPU after hovering the "o" to get the full pluck and curl | `img/01-page-rest.jpg`, `img/02-rip-seam.jpg`, `img/03-rip-open.jpg` |
| 2 | 0:05 to 0:10 | Dive through the tear to the Home island at dawn, three waterfalls falling off the rim | Peephole flight (4.6 s) with `TOD("dawn", 5.5)` set before the press | `img/04-rip-fade-up.jpg`, `img/05-home-diorama.jpg` |
| 3 | 0:10 to 0:14 | Rise from under the Home island past a fall and the water wheel, crest the rim | `CAM` path from `[144, -35, 172]` to `[40, 14, 30]` looking at `[-6, 0, -18]` via `cameraRig.path` | `img/06-home-underside.jpg` |
| 4 | 0:14 to 0:17 | Village roofs and the Town Hall tower, then a timber cottage at street height with lit windows | `CAM([5, 2.2, -16], [-4, 6, -32], 48)` | `img/07-home-townhall.jpg`, `img/15-home-street.jpg` |
| 5 | 0:17 to 0:21 | Steam train leaves the Home station, chase camera over the red carriage roofs along the trestle | Train journey, `journey.seek` 0.03 to 0.30 | `img/35-train-chase.jpg`, `img/09-home-station.jpg` |
| 6 | 0:21 to 0:24 | Cloud wipe, then Hoover Tower and the redwood appear ahead of the train | `journey.seek` 0.56 to 0.75. Replace the flat veil with a cloud pass in post | `img/36-train-veil.jpg`, `img/37-train-arrival.jpg` |
| 7 | 0:24 to 0:28 | Stanford from low in the west at sunset: banded sandstone, viaduct piers, falls, tower on the rim | `G.travel("stanford","train")`, `TOD("sunset", 18.6)`, `CAM([164, -35, 226], [14, -12, 36], 32)` | `img/17-stanford-low-west.jpg`, `img/18-stanford-underside.jpg` |
| 8 | 0:28 to 0:31 | Push over the Oval's red S to the Quad arcades and Memorial Church | `CAM([48, 20, 68], [18, 8, 24], 34)` dolly in | `img/19-stanford-night-skyline.jpg`, `img/20-stanford-campus.jpg` |
| 9 | 0:31 to 0:37 | Sports burst, 1 s each: four eights on the river, a swish on the orange court, a rail grind, a field goal in the red stadium, the retro football snap, a Banner Rush tower falling | `G.go("rowing")`, `G.go("basketball")`, `G.go("skate")`, home `G.go("stadium")`, `G.go("townhall")` plus launchers | `img/21-stanford-rowing.jpg`, `img/22-stanford-basketball.jpg`, `img/10-home-stadium.jpg`, `img/11-home-football.jpg`, `img/12-home-banner-rush.jpg` |
| 10 | 0:37 to 0:40 | Hoover Tower door opens on a vault of gold coins | stanford, `G.go("secret")` | `img/24-stanford-vault.jpg` |
| 11 | 0:40 to 0:45 | Jet takes off from the airport spit, island drops away, cloud wipe | Plane journey to korea, `journey.seek` 0.00 to 0.30 | `img/08-home-airport.jpg` |
| 12 | 0:45 to 0:50 | Korea revealed at dusk: white peaks, N Seoul Tower, palace roofs, river basins | `TOD("sunset", 18.6)`, `CAM([10, 18, 36], [-20, 6, -8], 34)` | `img/26-korea-sunset.jpg`, `img/32-korea-tower.jpg`, `img/30-korea-palace.jpg` |
| 13 | 0:50 to 0:56 | Night in the plaza: lamps come on around King Sejong, pigeons burst, Hangul food signs, Line 5 doors open | `TOD("night", 23)`, `CAM([-11, 2.2, 8], [-20, 6, -8], 48)`, `G.go("subway")` | `img/27-korea-night-skyline.jpg`, `img/28-korea-night-street.jpg`, `img/33-korea-subway.jpg` |
| 14 | 0:56 to 1:02 | Han River cruise at night, lanterns on the water, the Silver River running off the island edge | Game mode `ferry` at `[10, 34]`, night | `img/31-korea-river.jpg`, `img/29-korea-underside.jpg` |
| 15 | 1:02 to 1:10 | The reveal: the Cognition sign, the Beat Lab pads, the writing desk, each with one true line from `room-stories.ts`, then pull back until the island is small, the paper closes, "Koo" | `G.go("cognition")`, `G.go("music")`, `G.go("writing")`, then moment 1 reversed | `img/34-korea-cognition.jpg`, `img/13-home-beatlab.jpg` |

## 4. Deterministic capture recipe

1. Start: `npm run dev`, open `/play` (direct entry) or `/` then `window.__qa.peephole.rip()`.
2. Dismiss the welcome modal ("Let's go") or seed the save so it does not open.
3. Hide the HUD with an injected style, not a source edit: `.game-shell > :not(.stage-canvas) { visibility: hidden !important; }`. This does not remove overlays drawn inside the canvas container (see fragile item 3).
4. World: `G.travel("stanford", "train")` or `G.travel("korea", "plane")`. Only valid from the hub.
5. Time: `useTimeOfDay.getState().setMode("night")` and also `daylightClock.hour = 23`. Hours that worked: dawn 5.5, sunset 18.6, night 23.
6. Camera: `cameraRig.pose({position, target, fov}, 0)` for locked plates, `cameraRig.path({points, duration, ease})` for moves, `cameraRig.live(0)` to hand back. NPC portraits: `qaCam.npc = id`.
7. Journeys: `game.setState({travelRequest: {destination, mode}})`, wait for `journey.phase === "ride"`, then step `journey.seek` from 0 to 1 and capture one frame per step. This gives frame-exact offline renders at any resolution regardless of real-time frame rate.
8. Avatar: `runtime.x`, `runtime.z` to teleport, `walkTo(x, z)` to walk.

## 5. Fragile or broken

| # | Finding | Evidence | Workaround |
| --- | --- | --- | --- |
| 1 | Setting the time-of-day mode alone does not change the look within a capture window. The clock glides by frame time, so slow frames barely move it | First capture pass: "day", "sunset", "night", "dawn" stills of every world were identical | Also write `daylightClock.hour` |
| 2 | The full peephole path needs the stage to be drawing at the press. Headless, `rip()` fell back to the flat tear and then a dissolve (`tearT` stayed 0, phase went `rest` to `game`) | `img/02` to `img/04` | Capture on a GPU machine, hover the "o" first, confirm `peephole.phase === "peek"` before tearing |
| 3 | The HUD-hide style leaves some overlays: "Cancel journey" and the "Home > Stanford" label during journeys, place label chips, launcher cards and the station panel | `img/35` to `img/37`, `img/21`, `img/22` | Add selectors for those overlays, or crop the lower 15% |
| 4 | After `G.travel("stanford","train")` the avatar stands at the station, so the "Station / Train to Home / Island loop" panel stays on screen in every interior entered by `G.go` | Stanford scene stills | Set `runtime.x`, `runtime.z` away from `[-17.5, 22]` before `G.go` |
| 5 | Boarding is slow and real-time. The avatar walks to the station or airport, then boards. It took 76 s of wall time before `ride` under software rendering | Journey log | Teleport next to the station first. Budget the wait on a GPU machine too |
| 6 | No cloud deck, and the journey veil is a flat gradient with two faint clouds | `img/36-train-veil.jpg` | Composite clouds |
| 7 | The islands cannot be shown together in-engine | Source: world swap at 0.50 | Composite |
| 8 | Interiors float on a flat navy void and the cinema screen is blank until a programme loads (YouTube embed, third-party content) | Scene stills | Do not show the embed. Put the film's own card on the screen in post |
| 9 | The welcome modal opens on every fresh profile and blocks the frame | `img/04`, live site | Dismiss or seed the save |
| 10 | Go, football and Banner Rush are flat 2D or UI-heavy modes with HUD text that cannot be hidden without hiding the game | Scene stills | Use as quick inserts with the HUD, or skip Go |
| 11 | `window.__qa` does not exist on the live site, so production cannot be driven for capture | Live check | Capture from a local dev build or a build with `VITE_QA=1` |
| 12 | Background music is disabled and ambience is muted until a user gesture | `music.ts`, `docs/AMBIENT_WORLD.md` | Record or synthesise sound separately |

## 6. Screenshots

Committed stills are in `img/` (1280x720 JPG, own content, from the local dev build). Attachment copies are listed in the session output.

| File | Content |
| --- | --- |
| `01-page-rest.jpg` | Portfolio page at rest |
| `02-rip-seam.jpg`, `03-rip-open.jpg`, `04-rip-fade-up.jpg` | Flat tear: seam, sky band, world fading up |
| `05-home-diorama.jpg`, `06-home-underside.jpg` | Home whole island and underside |
| `07` to `09` | Town Hall, airport, station |
| `10` to `13` | Stadium, football, Banner Rush, Beat Lab |
| `14-home-night.jpg`, `15-home-street.jpg` | Home at night and at street height |
| `16` to `20` | Stanford: sunset diorama, low west, underside, night skyline, campus |
| `21` to `25` | Rowing, basketball, skate park, Hoover vault, golf |
| `26` to `29` | Korea: sunset diorama, night skyline, night street, dawn underside |
| `30` to `34` | Palace, river, tower, subway, Cognition |
| `35` to `37` | Train journey: chase, veil, arrival |

## 7. Attachment URLs

Stills 01 to 37 are the same files as in `img/`. The remaining files are contact sheets of our own captures (not committed).

- https://app.devin.ai/attachments/74577d0c-4b79-4742-8620-29c0958b59cb/01-page-rest.jpg
- https://app.devin.ai/attachments/55a4845b-2548-4406-8867-6ff90c5c3c5e/02-rip-seam.jpg
- https://app.devin.ai/attachments/9a3e621f-cc03-4ff7-8a42-0f290342a1a1/03-rip-open.jpg
- https://app.devin.ai/attachments/11c1bb3d-81e9-44d5-a4f5-2f6ab575e2cc/04-rip-fade-up.jpg
- https://app.devin.ai/attachments/710566e7-8065-4ed2-b6eb-c4a3faf49163/05-home-diorama.jpg
- https://app.devin.ai/attachments/271ac46f-16fa-4035-9fa3-e71704cd9b37/06-home-underside.jpg
- https://app.devin.ai/attachments/3d193338-fe5c-494e-969d-15824afcd235/07-home-townhall.jpg
- https://app.devin.ai/attachments/3fc7d776-9148-493b-a3aa-1b820f51402c/08-home-airport.jpg
- https://app.devin.ai/attachments/3948a896-b851-43f7-bc2d-0df80e27e5ab/09-home-station.jpg
- https://app.devin.ai/attachments/0f2e24e5-7167-4dd6-99c5-fc9db2e6afad/10-home-stadium.jpg
- https://app.devin.ai/attachments/048b5f40-3a27-4b97-9108-301eb896c989/11-home-football.jpg
- https://app.devin.ai/attachments/1de63121-e706-413f-af32-5ce3e474b09a/12-home-banner-rush.jpg
- https://app.devin.ai/attachments/33d4d619-1511-4a46-b849-af6ebdc3cdaa/13-home-beatlab.jpg
- https://app.devin.ai/attachments/862c5bde-08af-41be-9019-e17334de73e1/14-home-night.jpg
- https://app.devin.ai/attachments/9b39b501-07fc-4fb5-8a7a-54e6ec30fb9f/15-home-street.jpg
- https://app.devin.ai/attachments/8d5ac328-12e9-4685-873f-e094b4203165/16-stanford-sunset.jpg
- https://app.devin.ai/attachments/7ac6973a-cca9-4ff4-bb7a-abae91bf01d6/17-stanford-low-west.jpg
- https://app.devin.ai/attachments/5b255ac7-279f-42f1-9044-05a4a1f4b2cc/18-stanford-underside.jpg
- https://app.devin.ai/attachments/14f47c43-42bf-4120-bfe5-68ac6f9b0c5f/19-stanford-night-skyline.jpg
- https://app.devin.ai/attachments/5c9c37e3-37ef-4bdd-8085-7f266b2ef805/20-stanford-campus.jpg
- https://app.devin.ai/attachments/54bebaed-9b46-4295-a747-1b7012f8ab06/21-stanford-rowing.jpg
- https://app.devin.ai/attachments/27235775-6a11-4793-9564-1a1d8e106695/22-stanford-basketball.jpg
- https://app.devin.ai/attachments/4451076e-9ae4-4206-809b-f4f98cad84f9/23-stanford-skate.jpg
- https://app.devin.ai/attachments/4c71a978-ed0f-406a-a8fb-8c7ad0b75eb7/24-stanford-vault.jpg
- https://app.devin.ai/attachments/8d6dae9a-ac55-4307-8d6a-0caa38f88449/25-stanford-golf.jpg
- https://app.devin.ai/attachments/86a384f2-1a6f-454a-a7dd-34bd152a6909/26-korea-sunset.jpg
- https://app.devin.ai/attachments/3bc152c0-f33f-4ddb-a3b2-07b7e0330a18/27-korea-night-skyline.jpg
- https://app.devin.ai/attachments/2fb0cec1-2367-4222-8684-35d3cd20fa0f/28-korea-night-street.jpg
- https://app.devin.ai/attachments/8e2d73f9-aa73-4eea-89cc-1e7d37fcb5b6/29-korea-underside.jpg
- https://app.devin.ai/attachments/58d9f2e3-e912-4f4e-8721-d5e1fad7a4ba/30-korea-palace.jpg
- https://app.devin.ai/attachments/874d3d62-6f44-49fd-a02e-c24b36324d06/31-korea-river.jpg
- https://app.devin.ai/attachments/e1f754af-d230-465f-93df-b3b5dcba9675/32-korea-tower.jpg
- https://app.devin.ai/attachments/3b17eb19-4017-4a30-96f0-827ab0e219a4/33-korea-subway.jpg
- https://app.devin.ai/attachments/ada8ace3-318d-4be8-8770-c3a426724e79/34-korea-cognition.jpg
- https://app.devin.ai/attachments/807da9b8-dc57-4841-b9e9-e9b35a5a6b2e/35-train-chase.jpg
- https://app.devin.ai/attachments/f6559a88-77d3-4cc5-883e-28653de2f260/36-train-veil.jpg
- https://app.devin.ai/attachments/a73a08a6-6c20-48c4-a5e1-36d877405b2c/37-train-arrival.jpg
- https://app.devin.ai/attachments/48da2cdc-db1c-43c3-96d7-308b6d277bd6/final.jpg
- https://app.devin.ai/attachments/e23f69f3-98fd-4b02-ba9d-29c589a1a748/home-t.jpg
- https://app.devin.ai/attachments/95a8a47c-0364-40a0-8a8d-513b64b074b9/home.jpg
- https://app.devin.ai/attachments/b053070a-a68a-403a-8f90-e82f779ee61f/journey.jpg
- https://app.devin.ai/attachments/2ccee60d-0d99-45d1-8691-06a664757191/korea-t.jpg
- https://app.devin.ai/attachments/e7b0809a-8936-4e18-81c2-b03af24968f8/korea.jpg
- https://app.devin.ai/attachments/dcd8d6e7-e09c-45a0-ae7f-64078b0791d7/rip.jpg
- https://app.devin.ai/attachments/c72e84f6-9d3e-4799-83b7-605677b7fcae/scenes.jpg
- https://app.devin.ai/attachments/ceb06429-e504-4d7c-a299-6faff2a0d4c2/stanford-t.jpg
- https://app.devin.ai/attachments/a5114e79-9442-411c-8dad-991e7d04f7d0/stanford.jpg
