import type { Course, CourseId } from "../types";
import { THE_FOOTHILLS } from "./stanford";

export const COURSES: Record<CourseId, Course> = {
  stanford: THE_FOOTHILLS,
  korea: THE_FOOTHILLS,
};
export const courseOf = (id: CourseId) => COURSES[id];
