import { describe, expect, it } from "vitest";
import { botInput, botMemory, createGame, DT, MAX_RANGE, newInput, QB, step } from "../../src/game/core/football";
import { CAM_MAX, CAM_MIN, camFor, follow, LOS_AT, LW, PX_PER_YD, screenX, VIS_YD } from "../../src/game/scenes/football/camera";

/** The app's camera rule (FootballApp `camera`). */
function target(s: ReturnType<typeof createGame>) {
  if (s.phase === "air") return camFor(s.y[QB] + (s.ball[6] - s.y[QB]) * 0.6, 0.45);
  if ((s.phase === "run" || s.phase === "dead") && s.carrier >= 0) return camFor(s.y[s.carrier] + 6, 0.5);
  return camFor(s.los, LOS_AT);
}

describe("camera", () => {
  it("pre-snap line of scrimmage at 22% ± 1 px", () => {
    for (const los of [20, 35, 50]) expect(Math.abs(screenX(los, camFor(los, LOS_AT)) - LOW)).toBeLessThanOrEqual(1);
  });
  it("clamps at both ends", () => {
    expect(camFor(-30, 0.5)).toBe(CAM_MIN);
    expect(camFor(200, 0.5)).toBe(CAM_MAX);
    expect(CAM_MAX + VIS_YD).toBe(111);
  });
  it("yards visible ahead of the line at the snap: 46–52", () => {
    const ahead = VIS_YD * (1 - LOS_AT);
    expect(ahead).toBeGreaterThanOrEqual(46);
    expect(ahead).toBeLessThanOrEqual(52);
  });
  it("moves ≤ 2 px per frame through scripted plays, and a 46 yd throw lands on screen", () => {
    const s = createGame({ seed: 11, rival: 0 });
    const mem = botMemory(11),
      inp = newInput();
    let cam = target(s);
    const vel = { v: 0 };
    let maxStep = 0,
      sawAir = false;
    for (let n = 0; n < 60 * 90 && s.phase !== "over"; n++) {
      if (s.phase === "kick" || s.phase === "rival") {
        // New series: the camera may cut.
        s.phase = s.phase === "kick" ? "presnap" : s.phase;
        cam = target(s);
        vel.v = 0;
        if (s.phase !== "presnap") break;
        continue;
      }
      const prev = s.phase;
      step(s, botInput("openMan", s, mem, inp));
      if (prev === "dead" && s.phase === "presnap") {
        cam = target(s);
        vel.v = 0;
        continue;
      }
      const next = Math.round(follow(cam, vel, target(s), DT) * PX_PER_YD) / PX_PER_YD;
      maxStep = Math.max(maxStep, Math.abs(next - cam) * PX_PER_YD);
      cam = next;
      if (prev === "live" && s.phase === "air") {
        sawAir = true;
        const land = screenX(s.ball[6], cam);
        expect(land).toBeGreaterThanOrEqual(0);
        expect(land).toBeLessThan(LW);
      }
    }
    expect(sawAir).toBe(true);
    expect(maxStep).toBeLessThanOrEqual(2 + 1e-9);
  });
  it("a 46 yd throw from a 7 yd drop is in frame at release (pre-snap framing)", () => {
    const los = 30;
    const cam = camFor(los, LOS_AT);
    expect(screenX(los - 7 + MAX_RANGE, cam)).toBeLessThan(LW);
    expect(screenX(los - 7, cam)).toBeGreaterThan(0);
  });
});
const LOW = Math.round(LW * LOS_AT);
