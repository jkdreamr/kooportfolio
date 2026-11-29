import { lazy } from "react";

/**
 * Whole game modes that load in their own chunks on first entry, so the
 * engine chunk stays under budget. Their GPU programs are still warmed by
 * engine/prewarm.ts (which stays in the engine), so entering links nothing new.
 * Game.tsx's incoming-scene hold awaits `sceneChunk` before compiling, so a
 * mode never presents empty.
 */
let basketball: Promise<typeof import("./basketballMode")> | null = null;
let rowing: Promise<typeof import("./rowingMode")> | null = null;
export const loadBasketball = () => (basketball ??= import("./basketballMode"));
let labs: Promise<typeof import("./LabRooms")> | null = null;
let skate: Promise<typeof import("./SkatePark")> | null = null;
export const loadLabs = () => (labs ??= import("./LabRooms"));
export const loadSkate = () => (skate ??= import("./SkatePark"));
let stadium: Promise<typeof import("./Stadium")> | null = null;
export const loadStadium = () => (stadium ??= import("./Stadium"));
let goRoom: Promise<typeof import("./GoInterior")> | null = null;
export const loadGo = () => (goRoom ??= import("./GoInterior"));
let secret: Promise<typeof import("./SecretRoom")> | null = null;
export const loadSecret = () => (secret ??= import("./SecretRoom"));
let subway: Promise<typeof import("./subway/SubwayStation")> | null = null;
export const loadSubway = () => (subway ??= import("./subway/SubwayStation"));
export const loadRowing = () => (rowing ??= import("./rowingMode"));
let gym: Promise<typeof import("./gym/GymFloor")> | null = null;
export const loadGym = () => (gym ??= import("./gym/GymFloor"));
let golf: Promise<typeof import("./golfMode")> | null = null;
export const loadGolf = () => (golf ??= import("./golfMode"));
// Football is not in sceneChunk: entering the stadium never waits for it.
// The stadium preloads it when idle, so the first "Play football" is instant.
let football: Promise<typeof import("./football/FootballApp")> | null = null;
export const loadFootball = () => (football ??= import("./football/FootballApp"));

/** The chunk a scene needs before it can mount, if any. */
export function sceneChunk(scene: string): Promise<unknown> | null {
  if (scene === "basketball") return loadBasketball();
  if (scene === "rowing") return loadRowing();
  if (scene === "golf") return loadGolf();
  if (scene === "music" || scene === "math") return loadLabs();
  if (scene === "skate") return loadSkate();
  if (scene === "stadium") return loadStadium();
  if (scene === "go") return loadGo();
  if (scene === "secret") return loadSecret();
  if (scene === "subway") return loadSubway();
  if (scene === "gym") return loadGym();
  return null;
}

export const Basketball = lazy(() =>
  loadBasketball().then((m) => ({ default: m.Basketball })),
);
export const BasketballHud = lazy(() =>
  loadBasketball().then((m) => ({ default: m.BasketballHud })),
);
export const Rowing = lazy(() =>
  loadRowing().then((m) => ({ default: m.Rowing })),
);
export const RowingHud = lazy(() =>
  loadRowing().then((m) => ({ default: m.RowingHud })),
);
export const Golf = lazy(() => loadGolf().then((m) => ({ default: m.Golf })));
export const GolfHud = lazy(() => loadGolf().then((m) => ({ default: m.GolfHud })));
export const BoathouseRaceSelect = lazy(() =>
  loadRowing().then((m) => ({ default: m.BoathouseRaceSelect })),
);
export const GymFloor = lazy(() => loadGym().then((m) => ({ default: m.GymFloor })));
export const BeatLabInterior = lazy(() =>
  loadLabs().then((m) => ({ default: m.BeatLabInterior })),
);
export const MathLabInterior = lazy(() =>
  loadLabs().then((m) => ({ default: m.MathLabInterior })),
);
export const SkateParkInterior = lazy(() =>
  loadSkate().then((m) => ({ default: m.SkateParkInterior })),
);
export const StadiumInterior = lazy(() =>
  loadStadium().then((m) => ({ default: m.StadiumInterior })),
);
export const FootballGame = lazy(() => loadFootball());
export const GoInterior = lazy(() =>
  loadGo().then((m) => ({ default: m.GoInterior })),
);
export const SecretRoomInterior = lazy(() =>
  loadSecret().then((m) => ({ default: m.SecretRoomInterior })),
);
export const SubwayStation = lazy(() =>
  loadSubway().then((m) => ({ default: m.SubwayStation })),
);
