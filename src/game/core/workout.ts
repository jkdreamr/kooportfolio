/**
 * Korea workout yard: four stations (pull-ups, dips, push-ups, sit-ups),
 * freestyle. Each press of Space (or a tap) is one rep, as many as you
 * like; core/reps.ts has the shared rep logic, world/korea/WorkoutYard.tsx
 * the view and poses.
 */
import { exercise, type ExerciseId } from "./workoutStations";
import { startReps, type RepSet } from "./reps";
export * from "./workoutStations";
export { doRep, repLift } from "./reps";

/** Reps in one go that earn the Yard Workout stamp. */
export const STAMP_REPS = 10;

export type WorkoutSet = RepSet<ExerciseId>;
export const startSet = (id: ExerciseId): WorkoutSet => startReps(id, exercise(id).repMs);
