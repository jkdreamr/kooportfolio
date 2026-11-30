import type { Villager } from "./npcs";
import { PALACE_TOUR } from "./koreaPlaza";

/**
 * Visitors who explain the Korea landmarks. Fictional people; the facts are
 * the widely documented ones (dates from the Cultural Heritage
 * Administration / standard references), kept short and non-controversial.
 * Each wanders a small loop by "their" landmark so the existing talk system
 * (E / click, Next, "Walk to …") works unchanged.
 */
export const KOREA_VISITORS: Villager[] = [
  {
    id: "palace-guide",
    name: "Tour guide",
    color: "#3f6e8c",
    skin: "#d9a77f",
    hat: true,
    place: "gwanghwamun",
    // Leads a school trip from the palace gate to the statue (core/koreaPlaza).
    ...PALACE_TOUR,
  },
  {
    id: "hall-docent",
    name: "Docent",
    color: "#7a5a86",
    skin: "#c99572",
    hat: false,
    place: "gwanghwamun",
    route: [
      [-27, 28.4],
      [-20.5, 28.4],
      [-20.5, 31.8],
      [-27, 32],
    ],
  },
  {
    id: "hanok-grandmother",
    name: "Grandmother",
    color: "#b4646e",
    skin: "#d6a986",
    hat: false,
    place: "bukchon",
    route: [
      [-48, -14.4],
      [-33.6, -14.4],
      [-33.6, -9.6],
      [-38, -14.8],
    ],
  },
  {
    id: "astronomy-student",
    name: "Astronomy student",
    color: "#4d7a63",
    skin: "#e0b48f",
    hat: false,
    place: "sejong",
    route: [
      [-27.6, 28.2],
      [-27.6, 32.6],
      [-31.6, 32.8],
      [-29.8, 27.4],
    ],
  },
  {
    id: "city-wall-walker",
    name: "Hiker",
    color: "#8a6a3c",
    skin: "#b98463",
    hat: true,
    place: "sejong",
    route: [
      [-43, 12],
      [-33, 12],
      [-33, 15.4],
      [-42, 15.2],
    ],
  },
  {
    id: "temple-visitor",
    name: "Temple visitor",
    color: "#a8774a",
    skin: "#cf9f7c",
    hat: false,
    place: "bridge",
    route: [
      [-16.2, 21.4],
      [-13.4, 21.4],
      [-13.4, 24.5],
      [-17.6, 26.8],
    ],
  },
  {
    id: "tower-fan",
    name: "K-pop fan",
    color: "#d07aa0",
    skin: "#e3b998",
    hat: false,
    place: "namsan",
    route: [
      [-38.5, -27],
      [-31, -27.1],
      [-27.5, -24.5],
      [-36, -24],
    ],
  },
  {
    id: "architecture-student",
    name: "Architecture student",
    color: "#5b6f9e",
    skin: "#a8775a",
    hat: false,
    place: "photo",
    route: [
      [8.8, -10.6],
      [19.3, -10.4],
      [19.3, -2.6],
      [8.8, -2.6],
    ],
  },
];
