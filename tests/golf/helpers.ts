import { launchFor } from "../../src/game/core/golf/shot";
import { simulate, type Field } from "../../src/game/core/golf/simulate";
import { flatField } from "../../src/game/core/golf/terrain";
import { FOOTHILLS, TERRACES } from "../../src/game/core/golf/courses/tuning";
import type { ClubId, CourseTuning, Launch, ShotType, Surface } from "../../src/game/core/golf/types";

export { FOOTHILLS, TERRACES };
export const DEG = Math.PI / 180;
export const fairway = (t: CourseTuning = FOOTHILLS) => flatField(t, "fairway");
export function launch(club: ClubId, type: ShotType = "full", o: { power?: number; contact?: number; shape?: number; aim?: number; surface?: Surface; tuning?: CourseTuning; puttScale?: number } = {}): Launch {
  return launchFor(
    { club, type, shape: o.shape ?? 0, aim: o.aim ?? 0, power: o.power ?? 1, contact: o.contact ?? 0 },
    { tuning: o.tuning ?? FOOTHILLS, lie: { surface: o.surface ?? (club === "D" ? "tee" : "fairway"), up: 0, side: 0 }, greenside: false, scatter: 0, puttScale: o.puttScale ?? 12 },
  );
}
export const fly = (l: Launch, field: Field = fairway(), wx = 0, wz = 0) => simulate(field, 0, 0, l, wx, wz);
