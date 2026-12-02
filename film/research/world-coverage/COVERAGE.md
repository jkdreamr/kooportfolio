# World coverage matrix

Scope: branch `film/premiere` of `jkdreamr/kooportfolio`, read from source and driven in the local dev build (`npm run dev`, Node 24, headless Chromium with SwiftShader software WebGL, 1280x720). Coordinates are world units `[x, z]` on the ground plane (y is up). Every world reuses the same coordinate space: only one island is mounted at a time.

Shorthand used in the "Access" columns (dev build only, `window.__qa` is stripped from production unless `VITE_QA=1`):

| Shorthand | Meaning |
| --- | --- |
| `G` | `window.__qa.game.getState()` |
| `G.travel(w, mode)` | Instant world switch from the hub. `mode` is `"train"` for home and stanford, `"plane"` for any trip touching korea |
| `G.go(scene)` | Enter a scene or interior of the current world (rejected if the scene belongs to another world) |
| `RT` | `window.__qa.runtime` (mutable `x`, `z` of the avatar; set both to teleport) |
| `walkTo(x, z)` | `window.__qa.walkTo(x, z)` pathfinds the avatar there |
| `TOD(mode, hour)` | `window.__qa.useTimeOfDay.getState().setMode(mode); window.__qa.daylightClock.hour = hour` |
| `CAM(pos, target, fov)` | `window.__qa.cameraRig.pose({position, target, fov}, 0)`; release with `window.__qa.cameraRig.live(0)` |
| `LAUNCH(scene)` | `window.__qa.launchers.launchersFor(scene)` returns the launcher buttons; call the entry's action or press Enter |

Score is cinematic value, 1 (skip) to 5 (must be in the film).

## 1. Islands

| World id | Display name | Footprint | Look (verified in screenshots) | Source | Access | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `home` | Joshua's home | Lobed ellipse centred `[-6, -18]`, radii 42 x 32. Named coast features: garden point, pergola point, telescope bluff, airport spit, coves | Green village, terracotta and dark green roofs, vegetable plots, pergola, round stone Town Hall with a green cone roof, small red stadium, hangar and runway, wooden trestle rail around the whole rim, golf islet on a rope bridge, 3 satellite islets, 3 waterfalls off the south rim, brown layered rock underside | `src/game/core/homeIsland.ts`, `src/game/world/HomeWorldEnvironment.tsx`, `VillageBuildings.tsx`, `HomeCoastArt.tsx`, `HomeGardens.tsx` | Default world on first load | 5 | Whole island at sunset from the south, three waterfalls falling into haze, steam train on the trestle |
| `stanford` | Stanford | Shared bounds x -83..83, z -55..100, ellipse radii 84.5 x 79.5 centred z 22 | Sandstone mesa, Stanford-red tile roofs, Main Quad arcades, Memorial Church, Hoover Tower, the Oval with a red S flowerbed, palms, one very large redwood, skate bowl, fountain, viaduct on stone piers, banded sandstone underside with several falls | `src/shared/world-bounds.ts`, `src/game/world/Campus.tsx`, `CampusDistrict.tsx`, `StanfordGround.tsx`, `src/game/core/campusDistrict.ts` | `G.travel("stanford", "train")` | 5 | Low angle from the west at sunset: strata, viaduct piers and falls below, Hoover Tower silhouette above the rim |
| `korea` | Korea | Same shared bounds | Dense plaza city: grey paving, dark tile hanok roofs, white jagged peaks along the north rim with N Seoul Tower, glass apartment towers, autumn maples, two large blue Han River basins with a bridge, taegukgi flags, pale grey stalactite underside with one tall fall | `src/game/world/KoreaWorldEnvironment.tsx`, `src/game/world/korea/*`, `KoreaHistoricLandmarks.tsx`, `NamsanTower.tsx`, `src/game/core/koreaSights.ts`, `koreaLandmarks.ts` | `G.travel("korea", "plane")` | 5 | Night, street level at the King Sejong statue: lamps and shop windows lit, tower silhouette, stars and crescent moon |

## 2. Geography and sky

| Element | Facts | Source | How to drive | Score | Signature moment |
| --- | --- | --- | --- | --- | --- |
| Relative island positions | There is no shared map. Each island is its own scene in the same coordinates and the engine swaps worlds at journey progress 0.50 behind a full-screen sky veil. Two main islands are never in one frame in the app | `src/game/core/journey.ts`, `src/game/world/IslandJourney.tsx` | n/a | 2 | Any three-island establishing shot must be composited from three separate renders |
| Island undersides | Faceted strata rock, hanging islets, merged waterfall ribbons with scrolling streaks and a mist puff at the foot, glass lanterns (honey on Home and Stanford, red, green and blue on Korea) lit at night, a turning low-poly wooden water wheel. Art only, no colliders | `src/game/world/IslandUnderside.tsx`, `IslandUndersideDetail.ts`, `src/game/core/islandUnderside.ts` | `CAM([cx+150, -35, cz+190], [cx, -12, cz], 32)` with `cx, cz` the island centre | 5 | Camera rises from below the rock past a waterfall and crests the rim into the village |
| Cloud deck | Not present as geometry. The sky has 18 soft billboard clouds on two camera-following horizon rings (12 near at radius 260, 6 far at 1.6x), drifting 0.4 degrees per minute, tinted by haze and sun. Below the islands is only a vertical gradient | `src/game/world/env/Clouds.tsx`, `env/atmosphere.ts` | n/a | 2 | Composite a volumetric cloud sea under the islands in post |
| Home rail | Trestle loop following the lobed coast, station `[-36.3, -18]` on the west side, steam locomotive with red-roofed carriages | `src/game/core/islandRail.ts`, `homeIsland.ts`, `src/game/world/IslandTrain.tsx`, `TravelVehicles.tsx` | Station launcher "Island loop", or start a journey (section 4) | 4 | Train crossing the trestle above a waterfall, seen from below |
| Default rail (Korea) | Ellipse centre `[0, 22]`, radii 86.5 x 82, height 1, 130 s lap | `src/game/core/islandRail.ts` | Same | 3 | n/a |
| Stanford viaduct | Station `[-20.5, 22]`, gate `[-17.5, 22]`, explicit spline route on stone piers, 90 s lap | `src/shared/stanford-transport.ts` | "Train to Home", "Island loop" at the station | 4 | Train on the piers with the sandstone strata directly below |
| Flight path | Jet boards at the airport, takes off, veil at 0.30 to 0.70, lands on the destination runway. 18 s total | `src/game/core/journeyPath.ts`, `flight.ts`, `src/game/world/JetFlight.tsx` | Section 4. State in `window.__qa.jet` and `window.__qa.journey` | 4 | Chase camera 14 behind and 5 above the jet as the island drops away |
| Subway Line 5 | Purple `#8a5cb8`. Stations 광장 Plaza `[-9.5, 9.9]`, 한강나루 Hangang Pier `[16.5, 46.6]`, 공항 Airport `[55.5, 61]`. 50 s cycle: approach 5, doors 0.8, open 9, close 0.8, depart 5 | `src/game/core/subway.ts`, `subwayTotems.ts`, `src/game/scenes/subway/SubwayStation.tsx`, `src/game/world/korea/subwayEntry.ts` | `G.go("subway")` in korea | 4 | Train arriving at the white-tiled platform with bilingual announcement |
| Han River | Two basins, bridge, ferry terminal. Ferry cycle 86 s, cruise 92 s with beats gate, edge, city, lanterns, bridge, home. The Silver River route carries on past the island edge on an aqueduct (arch at 0.81, lantern span 0.535 to 0.725) | `src/game/core/hanRiver.ts`, `silverRiver.ts`, `cruiseFilm.ts`, `src/game/world/korea/HanRiverLife.tsx`, `SilverRiver.tsx`, `HanRiverBridge.tsx` | Game mode `ferry` at destination `bridge` `[10, 34]` | 5 | Night cruise, lanterns on the water, river running off the edge of the island into the sky |
| Time of day | Modes `auto`, `dawn` 5.5, `sunrise` 6.5, `day` 12, `sunset` 18, `night` 23. In `auto` the clock follows the visitor's time zone | `src/game/core/timeOfDay.ts`, `daylight.ts`, `src/game/world/TimeOfDayLighting.tsx` | `TOD("night", 23)`. Setting the mode alone only glides the clock by frame time, so also set the hour | 5 | Sunset to night time-lapse on one locked camera, lamps coming on |
| Weather | Dawn mist, clear noon, late afternoon showers, light snow at night, periodic plane flyovers | `src/game/core/weather.ts`, `src/game/world/Weather.tsx`, `docs/AMBIENT_WORLD.md` | Follows the clock | 3 | Light snow over the lit Korea plaza |

## 3. Peephole (page to world)

| Item | Facts |
| --- | --- |
| Page at rest | Route `/`. Paper-white page, serif heading "Joshua Koo." centred, nav "About · Work · Contact", footer "© 2026 Joshua Koo · See old site". The first "o" of "Koo" is a loose letter and a button |
| Source | `src/stage/peephole/controller.ts`, `flight.ts`, `tear.ts`, `paperShader.ts`, `PaperLayer.ts`, `policy.ts`, `src/site/Portfolio.tsx`, `src/site/paperFeel.ts` |
| Phases | `rest`, `peek`, `tearing`, `flying`, `game` |
| Full physical path | When the world is warm and drawing: the "o" is plucked, a small hole shows the world (`peek`, entry zoom 4.5), auto tear after 0.24 s, the sheet curls away (curl starts 0.18 s, lasts 0.9 s), camera flight starts at 0.25 s and lasts 4.6 s (2.2 s for a returning visitor, 0 with reduced motion), smootherstep, lifted over tall props, then blends to the live camera |
| Flat tear path (what ran headless) | If the press arrives before the stage is up, the page is torn as a flat picture: a jagged diagonal seam from upper left to lower right through "Koo", the halves part to a band of sky, hold until the world is warm, then the page fades and the island fades up out of peach haze |
| Trigger | `window.__qa.peephole.rip()` from `rest`. Speed up with `.skip()` (6x). Reduced motion or direct `/play` uses `dissolveToGame()` |
| Slow motion | The tear clock is `tearT += min(dt, 1/24) * timeScale`, so slow frames slow the tear instead of skipping. Poll and set `window.__qa.peephole.timeScale` and `window.__qa.cameraRig.setTimeScale(s)` below 1 after the press for frame-by-frame capture |
| Sounds | Cues `tear`, then `flight`, then `land` (synthesised, `src/game/core/audio/palette.ts`) |
| Text | Screen reader announcements "The page tears open.", "Opening… the world is loading.", "You are in the village. Use the arrow keys or W A S D to walk, E to interact." After landing a modal "Welcome to Joshua's world" opens |
| Score | 5. Signature moment: the seam cutting through the word "Koo" and sky showing through the tear |

## 4. Transport

| Transport | World and place | Source | Access | Animation | Sound | Text | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Island train journey (home to stanford and back) | Stations home `[-36.3, -18]`, stanford `[-17.5, 22]` | `src/game/world/IslandJourney.tsx`, `IslandTrain.tsx`, `src/game/core/journey.ts`, `journeyPath.ts` | `window.__qa.game.setState({travelRequest: {destination: "stanford", mode: "train"}})`. Teleport `RT.x=-33; RT.z=-18` first or the avatar walks there. Phases `approach`, `board`, `ride`, `leave`, `idle` in `window.__qa.journey.phase`. During `ride` set `window.__qa.journey.seek = p` (0 to 1) | 14 s ride. Chase camera behind the carriages, sky veil 0.30 to 0.70, world swap at 0.50, arrival past a satellite islet and Hoover Tower | `travel-depart`, `wheels`, `whistle`, `travel-arrive` | "ISLAND RAIL", "Train to Home", "Island loop", "Cancel journey", "Home > Stanford" | 5 | p 0.62 to 0.72: veil clears and Hoover Tower and the redwood appear ahead of the red carriage roofs |
| Island loop ride | Any station | `IslandTrain.tsx`, `islandRail.ts` | Station launcher "Island loop" | Full lap, 130 s (home and korea) or 90 s (stanford) | `wheels`, `whistle` | "Island loop" | 4 | Rim lap with the village sliding past |
| Jet journey (to and from korea) | Airports home `[27, -12]`, stanford `[58, 61]`, korea `[58, 61]` | `src/game/world/JetFlight.tsx`, `WorldTravel.tsx`, `src/game/core/flight.ts` | `window.__qa.game.setState({travelRequest: {destination: "korea", mode: "plane"}})`, then `journey.seek` | 18 s. Boarding walk, takeoff roll, climb, veil, descent, touchdown | `jet`, `travel-depart`, `land`, `travel-arrive` | Departures panel "Fly to Home", "Fly to Stanford", "Fly to Korea" | 5 | Takeoff off the airport spit with the island edge falling away under the wing |
| Subway | korea, scene `subway` | `src/game/scenes/subway/SubwayStation.tsx`, `src/game/core/subway.ts` | `G.go("subway")` | Train arrives, doors open 9 s, departs. Fare gates | Assets in `public/audio/subway`, `door`, `chime` | Title "Subway · 지하철 5". "5호선 Line 5 · 광장 Plaza — 한강나루 Hangang Pier — 공항 Airport. The blue band is the Han River.", "1,250원 · 환승 0", "Tap card · 카드를 대 주세요", "열차가 들어오고 있습니다 · A train is arriving. Please stand back from the doors.", "이번 역은 {ko} · This stop is {en}. Doors on your right." | 4 | Doors opening on the purple-striped platform |
| Han River ferry and cruise | korea, hub, `[10, 34]` | `src/game/world/korea/HanRiverLife.tsx`, `src/game/core/hanRiver.ts`, `cruiseFilm.ts` | Game mode `ferry` | 92 s cruise with six beats | `water` bed, `splash`, `oar` | "한강 유람선 · Silver River cruise: lanterns on the water after dark." | 5 | Lantern beat at night |
| Bikes | Racks in all worlds, moving cyclists along the Han River | `src/game/world/bike/Bikes.tsx`, `src/game/core/bikeRacks.ts` | Not rideable | Cyclists loop the river path | none | none | 2 | Cyclists crossing frame in a river wide shot |
| Golf cart | stanford golf islet | `src/game/world/GolfPavilion.tsx` | Prop | none | none | none | 1 | n/a |

## 5. Home island places

| Place (scene id) | Door `[x, z]` | Source | Access | What animates | Sound | On-screen text | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cinema (`theater`) | `[-24, -19.8]` | `src/game/scenes/Interior.tsx`, `src/game/core/theaterProgram.ts`, `theaterScreen.ts` | `G.go("theater")`, launcher "Take a seat" | Avatar sits, screen plays the programme (YouTube embed) | `room-tone`, `door` | "Cinema", "Take a seat", "Leave seat", "Program" | 3 | Empty red seats facing a glowing screen: use as a frame for the film's own title |
| Go (`go`) | `[-24, -6.8]` | `src/game/scenes/lazyModes.ts`, `src/game/core/go.ts`, `goBot.ts`, `src/game/world/GoShell.tsx` | `G.go("go")`, launcher "Play Go" | Stones placed on a 2D board | `stone`, `capture` | "Go", "Black to play", room story on Go and languages | 3 | A single black stone clicking onto the board |
| Writing (`writing`) | `[0, -21.5]` | `src/game/world/WritingShell.tsx`, `src/game/core/writingDraft.ts`, `docs/WRITING_ROOM.md` | `G.go("writing")` | Desk, "Read / Write" prompt | `paper`, `tap` | "Read / Write", room story on writing and Verses | 3 | Page and pen close-up that echoes the paper page of the opening |
| 49ers Stadium (`stadium`) | `[4, -6.5]` | `src/game/scenes/lazyModes.ts`, `src/game/core/stadiumChallenge.ts`, `stadiumLayout.ts`, `fieldGoal.ts` | `G.go("stadium")`, launchers "Play football", "Field goals", "Daily kicks" | Field goal kicks, retro top-down football | `kick`, `whistle`, `cheer`, `groan`, `crowd` | End zones "SAN FRANCISCO". Football HUD "SF 0 PRACTICE 0 SEA", "1ST & 10 · SF 25", "Snap the ball." | 4 | Kick sailing through the uprights in the red stadium floating in blue |
| Study (`office`) | `[11.5, -20.5]` | `src/game/core/paperToss.ts`, `Interior.tsx` | `G.go("office")`, launcher "Play Paper Toss" | Paper ball arc into a bin | `paper`, `score`, `miss` | "Study", "Play Paper Toss", "About Josh" | 3 | Paper ball into the bin: a second paper motif |
| Kitchen (`kitchen`) | `[-11, -6.6]` | `src/game/scenes/lazyModes.ts`, `src/game/core/gameMode.ts` | `G.go("kitchen")`, launcher "Play Kitchen" | Burger build on a grill | `sizzle`, `chip`, `score` | "Tap the grill to start the patty", "Start patty", "Practice" | 3 | Patty hitting the grill |
| Beat Lab (`music`) | `[-11, -20.5]` | `src/game/core/labGames.ts`, `labBeats.ts`, `src/game/world/LabBuildings.tsx` | `G.go("music")`, launcher "Play" | Four drum pads, lyric word prompts | `strum`, `tap`, `perfect`, `miss` | "Beat Lab", "Beat Lab · Open Mic", prompt word such as "gold", room story on the single "Fairytale" | 4 | Pads lighting on the beat of the film's music |
| Town Hall (`townhall`) | `[-4, -32.5]`, the tallest Home building | `src/game/world/TownHall.tsx`, `townHallArt.ts`, `src/game/scenes/BannerRush.tsx`, `src/game/core/townHall.ts` | `G.go("townhall")`, launcher "Play Banner Rush" or `window.__qa.bannerRushLaunch()` | Lane battler with towers and a card hand | `card`, `win`, `lose` | "Play Banner Rush", "Training yard", room story on Clash of Clans (Town Hall 18, top 6 in the US) | 4 | Exterior: round stone tower with a green cone roof at dusk |
| Airport | `[27, -12]` | `src/game/world/WorldTravel.tsx`, `TravelVehicles.tsx` | `walkTo(27, -12)` | Parked jet, hangar, boarding | `jet` | "Departures", "Fly to Stanford", "Fly to Korea" | 4 | Jet on the spit with the drop behind it |
| Telescope | `[-19, -30]` | `src/game/world/StargazingHill.tsx`, `src/game/core/stargazing.ts`, `src/game/ui/telescopeSky.ts` | `walkTo(-19, -30)` then interact (E) | Telescope view of the night sky | `chime` | Sky object labels, stamp "Stargazer" | 4 | Night, avatar at the telescope on the bluff under stars |
| Bulletin | `[0, -4.6]` | `src/game/world/Bulletin.tsx`, `src/game/core/daily.ts` | `walkTo(0, -4.6)` then interact | Board panel | `ui-open` | "Daily Three", leaderboard and daily goals | 2 | n/a |
| Train station | `[-36.3, -18]` | `IslandTrain.tsx` | `walkTo(-36.3, -18)` | Steam train waits | `whistle` | "Station", "Train to Stanford", "Island loop" | 4 | Train pulling out |
| Gardens and pergola | South half, harvest plots at `[-14.5, 0]`, `[-11.5, 7]`, produce crate `[23.4, -7.3]`, postbox `[16, -4.6]` | `HomeGardens.tsx`, `VillageGardens.tsx`, `src/game/core/regionalActivities.ts`, `carry.ts` | `walkTo` then interact | Harvest, carry a basket, deliver parcels | `rustle`, `chime` | "Produce basket", "Parcel", quests "Market day", "Post round". Parcel shakes: "Sounds like stones. For the Go room, surely.", "Paper, lots of it. Someone is writing a lot.", "Something rattles in a tin. Drum sticks?", "Smells faintly of garlic." | 3 | Avatar carrying a basket through the pergola at golden hour |
| Home golf | Golf islet off the south-west rim, rope bridge | `src/game/core/golfSites.ts`, `src/game/world/GolfPavilion.tsx`, `golfHole.ts` | `G.go("golf")` | Swing, ball flight | `shot`, `swish` | Course card | 3 | Rope bridge to the tiny green islet |

## 6. Stanford island places

| Place (scene id) | Door `[x, z]` | Source | Access | What animates | Sound | On-screen text | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Skate park (`skate`) | `[-25, 47.2]` | `src/game/core/skate.ts`, `src/game/scenes/lazyModes.ts` | `G.go("skate")`, launchers "Free skate", "60s run", "Daily run" | Skater, grinds, tricks | `wheels`, `whoosh`, `score` | "Free skate", "60s run", "Daily run", stamp "J-O-S-H" | 4 | Grind along a rail with the bowl behind |
| Badminton (`badminton`) | `[41, 19.7]` | `src/game/core/badminton.ts`, `src/game/versus/*` | `G.go("badminton")`, launchers "Play a match", "2 players · same keyboard" | Rally, shuttle arc | `shuttle`, `swish`, `score` | "Play a match", "2 players · same keyboard" | 3 | Smash on the teal court |
| Boathouse (`boathouse`) and Regatta (`rowing`) | `[-8, 46.5]` | `src/game/core/rowing.ts`, `rowCourse.ts`, `rowRival.ts` | `G.go("boathouse")` then `G.go("rowing")` | Four eights racing on a teal river, oars, birds | `oar`, `splash`, `cheer` | "Boathouse", "Go to Regatta", "AD steer · Space Power Ten · S hold water (tight turns)", "Power ten", "Grand Prix, Novice Cup. 3 laps. Ready." | 5 | Four shells abreast, oars in unison, from a low side angle |
| Basketball (`basketball`) | `[-8, 32.2]`, outdoor court | `src/game/core/basketball.ts`, `hoops.ts`, `hoopsRival.ts` | `G.go("basketball")`, launcher "Play" | Shot arc, rival | `bounce`, `swish`, `rim` | "WASD to move. Aim at the hoop.", medals "Beat the Classmate", "Beat the Hooper", "Beat The Legend" | 4 | Swish on the orange court against a dusk sky |
| Kappa Sigma (`kappa`) | `[17, 19.8]` | `src/game/core/blackjack.ts`, `pong.ts`, `src/content/kappaMusic.ts` | `G.go("kappa")`, launchers "Play Blackjack", "Play Pong" | Cards, chips, cups | `card`, `chip` | "Kappa Sigma", "Blackjack", "Beat the dealer, don't bust 21 · grow your chips", "Dealer stands on 17." | 3 | Chips sliding on green felt |
| Gym (`gym`) | `[5, 19.5]` | `src/game/scenes/gym/GymFloor.tsx`, `src/game/core/gymStations.ts`, `reps.ts` | `G.go("gym")`, walk to a station | Lifts, erg | `tap`, `score` | "Gym", stamps "Bench", "Circuit" | 2 | n/a |
| Math Lab (`math`) | `[28.5, 19]` | `src/game/core/labGames.ts`, `LabBuildings.tsx` | `G.go("math")`, launcher "Play" | 3x3 lights puzzle | `tap`, `chime` | "Math Lab", "Light all nine." | 2 | Nine tiles lighting in sequence |
| Stanford campus district | `[20, 20]` and south. Stops: Entry, Oval, Main Quad, Memorial Church, Hoover Tower, Library, Cafe, Sculpture Court | `src/game/core/campusDistrict.ts`, `src/game/world/CampusDistrict.tsx`, `CampusOvalArt.ts`, `LandmarkHistory.tsx`, `src/content/landmarkHistoryText.ts` | `walkTo` each stop | Fountain, flags, students | `fountain`, `fountain-bed`, `crowd` | History cards "Main Quad", "Memorial Church", "Hoover Tower", "The Oval", "Sculpture Court" | 5 | Push in over the Oval's red S flowerbed to the Quad arcades and church |
| Hoover Tower door and vault (`secret`) | Key `[5.65, 54.2]`, door `[4.82, 53.8]` | `src/game/world/HooverTowerDoor.tsx`, `src/game/scenes/SecretRoom.tsx`, `src/game/core/hoover.ts` | Pick up the key, interact with the door, or `G.go("secret")` | 128 gold coins and a large chest | `chime`, `win` | "Hoover key found.", "Hoover vault", "You found the stash." | 4 | Door opens to a room of gold: the Easter egg beat |
| Golf, The Foothills (`golf`) | `[14, 68.2]` | `src/game/core/golfSites.ts`, `golfHole.ts`, `golfHoleArt.ts` | `G.go("golf")` | Swing, ball flight over rolling hills | `shot` | Course card, stamp "The Foothills" | 4 | Ball flight over green hills, the only horizon-style landscape in the app |
| Airport | `[58, 61]` | `WorldTravel.tsx` | `walkTo(58, 61)` | Jet | `jet` | "Departures" | 3 | n/a |
| Telescope | `[-12, 14]` | `StargazingHill.tsx` | `walkTo(-12, 14)` | Sky view | `chime` | Sky labels | 3 | n/a |
| Bulletin | `[6, 5]` | `Bulletin.tsx` | `walkTo(6, 5)` | Panel | `ui-open` | "Daily Three" | 1 | n/a |
| Train station | `[-17.5, 22]` | `IslandTrain.tsx`, `stanford-transport.ts` | `walkTo(-17.5, 22)` | Train | `whistle` | "Station", "Train to Home", "Island loop" | 3 | n/a |
| Library books | Books at `[17, 29]`, `[3, 32]`, `[44, 42]` | `regionalActivities.ts`, `carry.ts` | `walkTo` then interact | Carry and reshelve | `paper` | "Library book", quest "Overdue" | 2 | n/a |
| Squirrel | Campus lawns | `Wildlife.tsx`, `passport.ts` | Approach | Scurries | `rustle` | Stamp "Acorn" | 2 | n/a |

## 7. Korea island places

| Place (scene or destination id) | `[x, z]` | Source | Access | What animates | Sound | On-screen text | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Cognition office (`cognition`) | `[4.5, -14.4]` | `Interior.tsx`, `src/game/world/cognitionLogo.ts`, `src/content/room-stories.ts`, `work.ts` | `G.go("cognition")` | Office staff, hiring board | `room-tone` | Sign "Cognition". Story "Josh leads Cognition's Korea efforts as Chief of Staff, APAC. Cognition makes Devin, the AI software engineer." Stamp "Hiring Board" | 5 | Storefront sign at night, then the navy logo wall inside: the "this is a real person" reveal |
| Seoul Cinema (`theater`) | `[-8, -14.4]` | `theaterProgram.ts` | `G.go("theater")` | As Home cinema | `room-tone` | "Cinema", "서울 시네마 · Seoul Cinema has a late show tonight, just off the plaza." Stamp "Late Show" | 3 | n/a |
| N Seoul Tower (`namsan`) | `[-35, -27.1]`, top about 26.6 | `NamsanTower.tsx`, `koreaSights.ts` | `walkTo`, history card | Beacon at night | none | History card "N Seoul Tower" | 5 | Tilt up the tower from the peaks at dusk |
| Gyeongbokgung and Gwanghwamun (`gwanghwamun`) | `[-22, -14.4]` | `KoreaHistoricLandmarks.tsx`, `korea/KoreaHeritage.tsx`, `korea/Roofs.tsx` | `walkTo` | Guards, visitors | `crowd` | History card "Gwanghwamun and Gyeongbokgung". Guide: "Welcome to Gyeongbokgung. It was built in 1395, three years after the Joseon dynasty began." | 5 | Low frontal on the gate with dancheong eaves and maples |
| Bukchon Hanok Village (`bukchon`) | `[-32.7, -14.4]` | `KoreaHeritage.tsx` | `walkTo` | Residents | none | "I grew up in a house just like these. A hanok stays cool in summer and warm in winter." | 4 | Roofline slide across dark tiles |
| King Sejong statue (`sejong`) | `[-18.8, 1.1]` | `korea/sejongStatue.ts`, `KoreaPlaza.tsx` | `walkTo` | Pigeons scatter, flags | `flutter` | History card "King Sejong the Great", "비둘기! Off they go." | 5 | Pigeons burst up past the statue |
| Other heritage | Geunjeongjeon `[-24.5, 24]`, Cheomseongdae `[-30, 30]`, Seokgatap pagoda `[-18.6, 21.6]`, Hyangwonjeong `[-26, 42]`, Sungnyemun `[-38, 12]`, Jangseung `[-47.3, -14]` | `koreaLandmarks.ts`, `KoreaHistoricLandmarks.tsx`, `src/game/core/koreaLines.ts` | `walkTo` | Docent NPCs | none | History cards with the same names. "This is Cheomseongdae. It was built in the 7th century, during Queen Seondeok's reign in Silla." Stamp "Four Sights" | 4 | Pavilion on the pond at dawn mist |
| Modern Seoul | Lotte tower `[33.4, -33.2]` height about 21, Dongdaemun Design Plaza `[14, -6.5]`, apartment towers | `korea/KoreaModernSeoul.tsx` | `walkTo` | Window lights at night | none | History card "Dongdaemun Design Plaza" | 4 | Old roofs in the foreground, glass towers behind |
| Street food | Convenience store `[13.5, 5.9]`, pojangmacha `[18.4, 5.8]`, vendors `[20.15, -18.55]`, `[32.85, -18.55]`, `[42.15, -18.55]`, cart `[46.2, -3.2]` | `src/game/world/korea/food/*`, `src/game/core/foodMarket.ts`, `korea/signs.ts` | `walkTo`, interact, `window.__qa.foodCard` | Steam, food card | `sizzle` | 김밥, 떡볶이, 라면, 붕어빵, 호떡, 김치찌개, 비빔밥, 팥빙수. Stamps "Street Foodie", "Lunch by the River" | 4 | Orange tent glowing at night with Hangul signs |
| Photo booth (`photo`) | `[12, -15.3]` | `PhotoBooth.tsx`, `PhotoBoothView.tsx`, `src/game/core/photoStrip.ts`, `photoBoothLayout.ts` | Game mode `photo-booth` | Four-frame strip with flash | `tap`, `chime` | Stamp "Photo Strip" | 4 | Flash, then the printed strip: a natural freeze-frame cut |
| Han River and Banpo Bridge (`bridge`) | `[10, 34]` | `HanRiverBridge.tsx`, `HanRiverLife.tsx`, `KoreaRiverGround.tsx` | `walkTo(10, 34)` | Ferry, cyclists, ducks, bridge fountain at night, fishing | `water`, `splash`, `quack` | History card "Banpo Bridge". Stamps "Night Bridge", "Catch of the Day", "River Cruise", "Silver River" | 5 | Bridge at night with lit water |
| Workout yard | Rect `[-43, 3]` size 18 x 11 | `korea/WorkoutYard.tsx`, `src/game/core/workoutStations.ts`, `exercises.ts` | Game mode `workout`, `window.__qa.workout` | Exercise reps | `tap` | Stamp "Yard Workout" | 2 | n/a |
| Subway entrances | Three stations, section 2 | `subwayEntry.ts`, `subwayTotems.ts` | `G.go("subway")` | Totem signs | `door` | "지하철 5" | 4 | Descending past the purple totem |
| Golf, Pine Terraces (`golf`) | `[-31, -37]` | `golfSites.ts` | `G.go("golf")` | Swing | `shot` | "Pine Terraces", "6 holes · par 23", "1. First Terrace par 4", "2. Lantern par 3", "3. Switchback par 4", "4. Dragon's Back par 5", "5. Pagoda par 3", "6. Night Lights par 4", "Daily hole today: Night Lights", "Golden hour" | 3 | n/a |
| Airport | `[58, 61]` | `WorldTravel.tsx` | `walkTo(58, 61)` | Jet | `jet` | "Departures", "Fly to Home", "Fly to Stanford" | 3 | Landing from the veil |
| Telescope, Bulletin | `[-19, -30]`, `[0, -4.6]` | as Home | `walkTo` | as Home | as Home | as Home | 2 | n/a |
| Magpies | Plaza trees | `Wildlife.tsx` | Approach | Birds | `chirp` | Stamp "Magpies" | 2 | n/a |

## 8. Playable activities

| Game mode id | World and scene | Launcher label (verified) | Look | Score |
| --- | --- | --- | --- | --- |
| `paper-toss` | home `office` | "Play Paper Toss" | First-person desk and bin | 3 |
| `kitchen` | home `kitchen` | "Play Kitchen" | Grill and burger close-up | 3 |
| `go` | home `go` | "Play Go" | Flat 2D board UI | 2 |
| `stadium` | home `stadium` | "Field goals", "Daily kicks" | 3D red stadium | 4 |
| `football` | home `stadium` | "Play football" | Retro 2D top-down field with scoreboard | 4 |
| `music` | home `music` | "Play" | Drum pads and lyric word | 4 |
| `banner-rush` | home `townhall` | "Play Banner Rush" | Green arena, towers, card hand | 4 |
| Cinema seat | home and korea `theater` | "Take a seat" | Dark room and screen | 3 |
| `basketball` | stanford `basketball` | "Play" | Outdoor orange court | 4 |
| `badminton` | stanford `badminton` | "Play a match", "2 players · same keyboard" | Teal indoor court | 3 |
| Rowing | stanford `rowing` | Walk-up "Regatta ▶ Play" | Four eights on a river | 5 |
| `skate` | stanford `skate` | "Free skate", "60s run", "Daily run" | Concrete park | 4 |
| `blackjack`, `pong` | stanford `kappa` | "Play Blackjack", "Play Pong" | Card table close-up | 3 |
| `math` | stanford `math` | "Play" | 3x3 light tiles | 2 |
| `gym` | stanford `gym` | Walk-up stations | Gym floor | 2 |
| Golf | all three, scene `golf` | Course card | Rolling fairways | 4 |
| `photo-booth` | korea hub | Booth | Photo strip | 4 |
| `ferry` | korea hub | Ferry terminal | River cruise | 5 |
| `workout` | korea hub | Yard stations | Outdoor gym | 2 |
| Carry quests | home, stanford, korea hubs | Pick up prompts | Avatar carrying items | 3 |
| Fishing | korea, spots `[0, 21]`, `[40, 21]` | Prompt | Rod and bite window 2.5 s | 3 |

## 9. Visitor interactions and systems

| Interaction | Where | Source | Access | Text | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- |
| NPC conversations | 65 villagers across the worlds | `src/game/core/npcs.ts`, `npcConversation.ts`, `npcTopics.ts`, `npcRoutines.ts`, `koreaLines.ts`, `src/game/world/VillageNpcs.tsx` | `window.__qa.talkToNpc(id)`, list with `window.__qa.npcCrowd(world)`. Portrait camera `window.__qa.qaCam.npc = id` | "Heading to the water?", "Boathouse is over there. Come get a race in.", "You play?", "It's cooler by the water.", "Straight down there for the river. Or take the long way around." | 4 | Three fast portrait cuts of villagers turning to camera |
| Room stories (portfolio content) | Every interior, button "About Josh" | `src/content/room-stories.ts`, `profile.ts`, `work.ts`, `about.ts` | Click "About Josh" in any interior | "Josh picked up skateboarding as a freshman at Stanford and still rides for fun.", "Josh speaks Korean, English and Chinese.", "Josh debuted with the digital single "Fairytale" under Korean hip hop label Dejavu Group...", "Josh leads Cognition's Korea efforts as Chief of Staff, APAC. Cognition makes Devin, the AI software engineer.", "Josh played Clash of Clans at a very high level: maxed out at Town Hall 18, and at one point top 6 in the US. He hasn't played in a while." | 5 | The reveal: each building maps to one true line about the person |
| Passport | Key P, panel "You" | `src/game/core/passport.ts`, `medals.ts` | Open the panel | 51 stamps. Home: Paper Toss, Line Cook, First Stone, Forty Yards, Open Mic, Matinee, Reader, Banner Rush, Keep Taker, Palace Court, Touchdown, League Champions, Market Day, Post Round, Cat Friend, Explorer. Stanford: Buckets, Shuttler, Coxswain, Line Run, J-O-S-H, Lights Out, Bench, Circuit, House Games, Overdue, Megaphone, Hoover Key, Acorn, The Foothills. Korea: Photo Strip, Lunch by the River, Street Foodie, Catch of the Day, Four Sights, Night Bridge, Hiring Board, Magpies, Late Show, Yard Workout, River Cruise, Silver River, Line 5, Airport Express, Pine Terraces. Village: All Aboard, Flyer, Stargazer, Daily Three, Week Streak, Five Golds. Heading "여권 도장 모으기" | 4 | Stamps thudding onto a page in rhythm: paper again |
| Telescope | All three worlds | `StargazingHill.tsx`, `telescopeSky.ts` | Interact at the mound, `window.__qa.scopeSky` | Sky labels | 4 | Eye to the telescope, cut to stars |
| Bulletin and Daily Three | All three worlds | `Bulletin.tsx`, `daily.ts` | Interact | "Daily ○○○", "Daily Three" | 2 | n/a |
| Landmark history cards | Stanford and Korea landmarks | `LandmarkHistory.tsx`, `landmarkHistoryText.ts`, `landmarkReading.ts` | Interact at a plaque | 17 cards, listed in sections 6 and 7 | 3 | n/a |
| Seats and benches | Hubs and rooms | `src/game/core/seats.ts`, `seatPlaces.ts`, `OutdoorLife.tsx` | `window.__qa.outdoor.use` | none | 3 | Avatar sits on a bench facing the sunset rim |
| Welcome modal | First load | `src/game/ui/Hud.tsx` | Appears on entry | "Welcome to Joshua's world", "Walk with WASD, or click the ground", "Three worlds, Home, Stanford and Korea: fly, take the train, or open Travel", "Games: Banner Rush at the Town Hall, basketball, rowing, skate, field goals, Beat Lab, badminton and more", "Houses to explore, with things to use and find", "Passport stamps P and the Daily Three", "Pick things up and deliver them" | 1 | Must be dismissed before capture |
| HUD | Always | `Hud.tsx` | Hide for film (REPORT section 5) | Brand "joshuakoo.xyz", "Joshua's home", dock "Travel", "Places", "You", "Josh", "Settings", "Portfolio", "Saved locally", "WASD / K", "Sound is on · press M to mute" | 1 | Never show: it contains a URL |

## 10. Ambient life

| Element | Facts | Source | Drive | Sound | Score | Signature moment |
| --- | --- | --- | --- | --- | --- | --- |
| Wildlife | Dogs, cats, rabbits, ducks, birds (representative set: 2 cats, 1 dog, 3 rabbits, 3 ducks, 7 birds), squirrel at Stanford, magpies and pigeons in Korea. Birds roost at night | `src/game/core/wildlife.ts`, `src/game/world/Wildlife.tsx` | `window.__qa.life.flock` | `purr`, `quack`, `chirp`, `flutter`, recorded `birds.mp3`, `crickets.mp3` | 4 | Flock crossing the frame in front of the island |
| NPC routines | Villagers walk routes, sit, gather, by time of day | `npcRoutines.ts`, `npcPopulation.ts`, `VillageFill.tsx` | Follows the clock | `crowd`, `step` | 3 | Crowd in the Korea plaza at dusk |
| Fountain show | After dusk, every 120 s for 40 s | `src/game/core/fountainShow.ts`, `fountain.ts`, `src/game/world/Fountain.tsx`, `fountainWater.ts` | `TOD("night", 21)` and wait for the cycle | `fountain`, `fountain-bed` | 4 | Jets rising in sync with a music hit |
| Waterfalls and water wheel | Under every island | `IslandUnderside.tsx` | Underside camera | recorded `water.mp3` | 5 | Fall dissolving into mist below the rock |
| Weather | Mist, showers, snow | `Weather.tsx` | Clock | recorded `rain.mp3` | 3 | Snow at night |
| Sun, moon, stars | Sun disc and crescent moon are both visible at dawn and sunset. Stars at night | `TimeOfDayLighting.tsx`, `daylight.ts` | `TOD` | none | 4 | Moon over the tower |
| Lanterns and lamps | Street lamps, shop windows and underside lanterns light at night | `IslandUnderside.tsx`, `KoreaPlaza.tsx` | `TOD("night", 23)` | none | 5 | Lamps switching on across the plaza |
| Plane flyovers | Periodic | `docs/AMBIENT_WORLD.md`, `WorldAmbience.tsx` | Wait | `jet` | 3 | n/a |
| Music | Disabled: `MUSIC_ENABLED = false`, no tracks | `src/game/core/audio/music.ts` | n/a | n/a | 1 | The film needs its own score |

## 11. Hidden details

| Detail | Where | Source | Trigger | Score |
| --- | --- | --- | --- | --- |
| Hoover key and vault | stanford, key `[5.65, 54.2]`, door `[4.82, 53.8]`, scene `secret` | `hoover.ts`, `SecretRoom.tsx` | Pick up key, open door | 4 |
| Silver River off the map | korea ferry route | `silverRiver.ts`, `SilverRiver.tsx` | Stay on the cruise past the edge | 5 |
| Pigeons | korea plaza | `KoreaPlaza.tsx` | Walk into them: "비둘기! Off they go." | 4 |
| Parcel shake lines | home | `carry.ts` | Carry a parcel | 2 |
| Cat Friend | home | `passport.ts`, `Wildlife.tsx` | Pet the cat | 3 |
| Megaphone (cox box) | stanford boathouse | `passport.ts` | Interact in the boathouse | 2 |
| J-O-S-H letters | stanford skate | `skate.ts` | Collect in a run | 3 |
| Underside lanterns and water wheel | below every island | `IslandUnderside.tsx` | Camera below the rim | 4 |
| "See old site" link | page footer | `Portfolio.tsx` | n/a (never show) | 1 |
