import type { Course, CourseId } from "../types";
import { THE_FOOTHILLS } from "./stanford";
import { PINE_TERRACES } from "./korea";

export const COURSES: Record<CourseId, Course> = {
  stanford: THE_FOOTHILLS,
  korea: PINE_TERRACES,
};
export const courseOf = (id: CourseId) => COURSES[id];
