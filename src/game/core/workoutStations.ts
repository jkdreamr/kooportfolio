/**
 * Where the Korea workout yard's stations stand (the scenery builds them;
 * core/workout.ts has the rep logic). Small and always loaded.
 */
import { KOREA_EXERCISE_YARD } from "./regionalActivities";

export type ExerciseId = "pullup" | "dip" | "pushup" | "situp" | "twist" | "walker";
export type Exercise = {
  id: ExerciseId;
  name: string;
  /** How long one rep's motion takes: bigger moves are slower. */
  repMs: number;
  /** Where the avatar does the exercise (world x, z) and which way it faces. */
  spot: readonly [number, number];
  heading: number;
  /** Where the prompt is offered: just in front of the station. */
  prompt: readonly [number, number];
};

const [yardX, yardZ] = KOREA_EXERCISE_YARD;
/** Station centres along the yard's open middle row (z = yard centre). */
export const WORKOUT_ROW_Z = yardZ + 0.4;
/** The park machines' row along the yard's north side. */
export const MACHINE_ROW_Z = yardZ - 2.7;
const station = (
  id: ExerciseId,
  name: string,
  repMs: number,
  dx: number,
  z = WORKOUT_ROW_Z,
): Exercise => ({
  id,
  name,
  repMs,
  spot: [yardX + dx, z],
  // Everyone faces +z, toward the path and the camera.
  heading: 0,
  prompt: [yardX + dx, z + 1.3],
});

export const EXERCISES: readonly Exercise[] = [
  station("pullup", "Pull-ups", 1250, -5.4),
  station("dip", "Dips", 1050, -1.8),
  station("pushup", "Push-ups", 900, 1.8),
  station("situp", "Sit-ups", 1000, 5.4),
  // Two of the park's machines take reps too.
  station("twist", "Waist twister", 900, -5.2, MACHINE_ROW_Z),
  station("walker", "Air walker", 1100, -1.7, MACHINE_ROW_Z),
];
/** The rest of the park machines, scenery only (world/korea/WorkoutYard):
 * [x, z, heading]. */
export const PARK_MACHINES = {
  shoulder: [yardX + 1.8, MACHINE_ROW_Z, 0],
  legPress: [yardX + 5.3, MACHINE_ROW_Z, 0],
  backStretch: [yardX - 7.9, yardZ + 2.6, Math.PI / 2],
  hula: [yardX + 7.9, yardZ + 2.6, -Math.PI / 2],
} as const;
/** The yard's shade tree, its bench and the rules board. */
export const YARD_TREE = [yardX - 7.7, yardZ + 4.6] as const;
export const YARD_BENCH = [yardX - 5, yardZ + 4.9] as const;
export const YARD_SIGN = [yardX + 4.6, yardZ + 5] as const;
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
const [twist, walker] = [exercise("twist").spot, exercise("walker").spot];
const M = PARK_MACHINES;
/** Collision: the pull-up posts and the dip station (mats stay walkable),
 * the machines' posts and frames, the tree, the bench and the board. */
export const WORKOUT_SOLIDS: readonly (readonly [number, number, number, number])[] = [
  [pull[0] - 0.6, pull[1], 0.1, 0.1],
  [pull[0] + 0.6, pull[1], 0.1, 0.1],
  [dip[0], dip[1], 0.3, 0.45],
  // The twister's turntable (you step up onto it to train, as onto the dip
  // station) and its handle post just in front.
  [twist[0], twist[1] + 0.1, 0.33, 0.45],
  // The air walker's A-frame legs either side of the swings.
  [walker[0] - 0.62, walker[1], 0.1, 0.35],
  [walker[0] + 0.62, walker[1], 0.1, 0.35],
  [M.shoulder[0], M.shoulder[1], 0.15, 0.15],
  [M.legPress[0], M.legPress[1], 0.4, 0.55],
  [M.backStretch[0], M.backStretch[1], 0.45, 0.75],
  [M.hula[0], M.hula[1], 0.1, 0.1],
  [...YARD_TREE, 0.3, 0.3],
  [YARD_BENCH[0], YARD_BENCH[1], 0.85, 0.3],
  [YARD_SIGN[0], YARD_SIGN[1], 0.75, 0.12],
];
