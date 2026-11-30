/**
 * Where a full, pure shot with the chosen club lands in today's wind: the
 * windless hint's flight flown again on a flat field with the wind turned
 * into the aim's frame. Cached per club/type/shape/lie and rounded wind, so
 * aiming costs nothing (the carry ring moves with the aim, the drift stays).
 */
import { launchFor } from "../../core/golf/shot";
import { simulate } from "../../core/golf/simulate";
import { flatField } from "../../core/golf/terrain";
import type { ClubId, CourseTuning, Lie, ShotType } from "../../core/golf/types";

const cache = new Map<string, { fwd: number; side: number }>();
const fields = new Map<CourseTuning, ReturnType<typeof flatField>>();

/** Landing offset in the aim frame: metres forward and to the right. */
export function windCarry(tuning: CourseTuning, club: ClubId, type: ShotType, shape: number, lie: Lie, greenside: boolean, windX: number, windZ: number, aim: number) {
  // Wind relative to the aim (aim 0 plays toward -z, right is +x).
  const c = Math.cos(aim),
    s = Math.sin(aim);
  const wr = windX * c + windZ * s, // to the right of the aim
    wb = -windX * s + windZ * c; // toward the player (+z in the aim frame)
  const key = `${tuning.units}|${club}|${type}|${shape}|${lie.surface}|${greenside}|${wr.toFixed(1)}|${wb.toFixed(1)}`;
  let hit = cache.get(key);
  if (!hit) {
    let field = fields.get(tuning);
    if (!field) fields.set(tuning, (field = flatField(tuning)));
    const l = launchFor({ club, type, shape, aim: 0, power: 1, contact: 0 }, { tuning, lie: { ...lie, up: 0, side: 0 }, greenside, scatter: 0, puttScale: 0 });
    const r = simulate(field, 0, 0, l, wr, wb);
    hit = { fwd: -r.land.z, side: r.land.x };
    if (cache.size > 400) cache.clear();
    cache.set(key, hit);
  }
  return hit;
}
