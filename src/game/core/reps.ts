/**
 * Freestyle reps, shared by any exercise station (the Korea workout yard
 * today, a gym later): every press is one rep, as many as you like, with
 * no timer, score or judgement. Pure maths (tests/workout.test.ts); a view
 * reads `repLift` to drive its pose.
 */
export type RepSet<Id extends string = string> = {
  id: Id;
  /** How long one rep's motion takes (ms). */
  repMs: number;
  reps: number;
  /** When the current rep's motion began (ms); -Infinity before the first. */
  repAt: number;
  /** When the last counted press happened (ms). */
  pressAt: number;
};

/** Presses closer together than this are one press (key bounce). */
export const REP_DEBOUNCE_MS = 90;
/** Exponent that holds the top of the motion a little longer. */
const SHAPE = 0.8;

export const startReps = <Id extends string>(id: Id, repMs: number): RepSet<Id> => ({
  id,
  repMs,
  reps: 0,
  repAt: -Infinity,
  pressAt: -Infinity,
});

const phaseAt = (s: RepSet, now: number) => (now - s.repAt) / s.repMs;

/** The motion, 0 (rest) → 1 (top) → 0, over one rep after a press. */
export function repLift(s: RepSet, now: number) {
  const t = phaseAt(s, now);
  return t >= 0 && t < 1 ? Math.sin(t * Math.PI) ** SHAPE : 0;
}

/**
 * One press = one rep. A press mid-motion starts the next rep from the
 * current height (on the way up), so fast tapping never snaps the pose.
 * Returns a new set, or the same one for a bounced press.
 */
export function doRep<S extends RepSet>(s: S, now: number): S {
  if (now - s.pressAt < REP_DEBOUNCE_MS) return s;
  const lift = repLift(s, now);
  const resume = lift > 0 ? Math.asin(lift ** (1 / SHAPE)) / Math.PI : 0;
  return { ...s, reps: s.reps + 1, repAt: now - resume * s.repMs, pressAt: now };
}
