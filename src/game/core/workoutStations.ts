/**
 * Where the Korea workout yard's stations stand (the scenery builds them;
 * core/workout.ts has the game). Small and always loaded.
 */
import { KOREA_EXERCISE_YARD } from "./regionalActivities";

export type ExerciseId = "pullup" | "dip" | "pushup" | "situp";
export type Exercise = {
  id: ExerciseId;
  name: string;
  /** Milliseconds between beats: bigger moves get a slower tempo. */
  beatMs: number;
  /** Where the avatar does the exercise (world x, z) and which way it faces. */
  spot: readonly [number, number];
  heading: number;
  /** Where the prompt is offered: just in front of the station. */
  prompt: readonly [number, number];
};

const [yardX, yardZ] = KOREA_EXERCISE_YARD;
/** Station centres along the yard's open middle row (z = yard centre). */
export const WORKOUT_ROW_Z = yardZ + 0.4;
const station = (
  id: ExerciseId,
  name: string,
  beatMs: number,
  dx: number,
): Exercise => ({
  id,
  name,
  beatMs,
  spot: [yardX + dx, WORKOUT_ROW_Z],
  // Everyone faces +z, toward the path and the camera.
  heading: 0,
  prompt: [yardX + dx, WORKOUT_ROW_Z + 1.3],
});

export const EXERCISES: readonly Exercise[] = [
  station("pullup", "Pull-ups", 1250, -5.4),
  station("dip", "Dips", 1050, -1.8),
  station("pushup", "Push-ups", 900, 1.8),
  station("situp", "Sit-ups", 1000, 5.4),
];
export const exercise = (id: ExerciseId) =>
  EXERCISES.find((e) => e.id === id)!;

/** Which station's prompt is in reach of (x, z). */
export function workoutStationAt(x: number, z: number, reach = 1.4) {
  let best: Exercise | undefined,
    bestD = reach;
  for (const e of EXERCISES) {
    const d = Math.hypot(e.prompt[0] - x, e.prompt[1] - z);
    if (d <= bestD) {
      best = e;
      bestD = d;
    }
  }
  return best;
}


const [pull, dip] = [EXERCISES[0].spot, EXERCISES[1].spot];
/** Collision: the pull-up posts and the dip station (mats stay walkable). */
export const WORKOUT_SOLIDS: readonly (readonly [number, number, number, number])[] = [
  [pull[0] - 0.6, pull[1], 0.1, 0.1],
  [pull[0] + 0.6, pull[1], 0.1, 0.1],
  [dip[0], dip[1], 0.3, 0.45],
];
