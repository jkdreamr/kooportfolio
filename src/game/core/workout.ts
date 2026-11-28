/**
 * Korea workout yard: four stations (pull-ups, dips, push-ups, sit-ups),
 * each a short rhythm set. A metronome ticks at the exercise's tempo; tap
 * (Space / E / the button) on the beat to do a rep. Perfect and Good taps
 * count and build a combo, an early, late, doubled or skipped beat breaks
 * it. Pure maths and data (tests/workout.test.ts); the view lives in
 * world/WorkoutYard.tsx.
 */
import { exercise, type ExerciseId } from "./workoutStations";
export * from "./workoutStations";

export const SET_SECONDS = 20;
/** Lead-in before the first beat counts (the first beat is beat 1). */
export const PERFECT_MS = 95;
export const GOOD_MS = 200;
export const STAMP_REPS = 10;

export type Judgment = "Perfect" | "Good" | "Miss" | "";
export type WorkoutSet = {
  id: ExerciseId;
  beatMs: number;
  startedAt: number;
  reps: number;
  score: number;
  combo: number;
  bestCombo: number;
  misses: number;
  /** The last beat index already used (tapped or let pass). */
  lastBeat: number;
  judgment: Judgment;
  /** When the last rep started (ms), for the animation; -Infinity before. */
  repAt: number;
  /** When the last miss happened (ms), for the struggle animation. */
  missAt: number;
};

export function startSet(id: ExerciseId, now: number): WorkoutSet {
  return {
    id,
    beatMs: exercise(id).beatMs,
    startedAt: now,
    reps: 0,
    score: 0,
    combo: 0,
    bestCombo: 0,
    misses: 0,
    lastBeat: 0,
    judgment: "",
    repAt: -Infinity,
    missAt: -Infinity,
  };
}

export const setElapsed = (s: WorkoutSet, now: number) => now - s.startedAt;
export const setOver = (s: WorkoutSet, now: number) =>
  setElapsed(s, now) >= SET_SECONDS * 1000;
export const secondsLeft = (s: WorkoutSet, now: number) =>
  Math.max(0, Math.ceil(SET_SECONDS - setElapsed(s, now) / 1000));

/** 0 on a beat, rising to 1 just before the next (drives the pulse ring). */
export function beatPhase(s: WorkoutSet, now: number) {
  const t = setElapsed(s, now) / s.beatMs;
  return t - Math.floor(t);
}

export function judgeOffset(offsetMs: number): Judgment {
  const d = Math.abs(offsetMs);
  return d <= PERFECT_MS ? "Perfect" : d <= GOOD_MS ? "Good" : "Miss";
}

/** Points for a counted rep: the combo adds up to +50%. */
export const repPoints = (judgment: Judgment, combo: number) =>
  Math.round(
    (judgment === "Perfect" ? 100 : judgment === "Good" ? 60 : 0) *
      (1 + Math.min(combo, 10) * 0.05),
  );

/** A tap at `now`. Returns a new set (never mutates). */
export function tapSet(s: WorkoutSet, now: number): WorkoutSet {
  if (setOver(s, now)) return s;
  const elapsed = setElapsed(s, now);
  const beat = Math.round(elapsed / s.beatMs);
  const judgment =
    beat < 1 || beat <= s.lastBeat
      ? "Miss"
      : judgeOffset(elapsed - beat * s.beatMs);
  if (judgment === "Miss")
    return {
      ...s,
      combo: 0,
      misses: s.misses + 1,
      judgment,
      missAt: now,
      lastBeat: Math.max(s.lastBeat, beat),
    };
  const combo = s.combo + 1;
  return {
    ...s,
    reps: s.reps + 1,
    combo,
    bestCombo: Math.max(s.bestCombo, combo),
    score: s.score + repPoints(judgment, combo - 1),
    judgment,
    repAt: now,
    lastBeat: beat,
  };
}

/** Lets beats whose window has closed pass: a skipped beat breaks the
 * combo. Returns the same object when nothing lapsed. */
export function tickSet(s: WorkoutSet, now: number): WorkoutSet {
  const lapsed = Math.floor(
    (Math.min(setElapsed(s, now), SET_SECONDS * 1000) - GOOD_MS) / s.beatMs,
  );
  if (lapsed <= s.lastBeat || lapsed < 1) return s;
  return { ...s, lastBeat: lapsed, combo: 0, misses: s.misses + 1 };
}

/** Best-score key per exercise (save bests). */
export const workoutBestKey = (id: ExerciseId) => `workout.${id}.score`;

/**
 * The rep's motion, 0 (rest) → 1 (top) → 0, over one beat after a counted
 * tap; a miss gives a small, failed effort.
 */
export function repLift(s: WorkoutSet, now: number) {
  const rep = (now - s.repAt) / (s.beatMs * 0.9);
  if (rep >= 0 && rep < 1) return Math.sin(rep * Math.PI) ** 0.8;
  const miss = (now - s.missAt) / 500;
  if (miss >= 0 && miss < 1) return Math.sin(miss * Math.PI) * 0.22;
  return 0;
}
