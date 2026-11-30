/**
 * The /work page. Two lists, edited here and nowhere else.
 *
 * EXPERIENCE is the owner's LinkedIn history as he supplied it (2026-11-29),
 * newest first, in his wording. One entry per organisation; several roles at
 * the same place sit under it, as on LinkedIn. `kind` and `note` are
 * optional and print on one quiet line under the role.
 *
 * PROJECTS is empty on purpose: the owner fills it in later. Add entries and
 * they appear under the "Projects" heading; `href` is optional.
 */
export type Role = { title: string; dates: string; kind?: string; note?: string };
export type Experience = { org: string; roles: readonly Role[] };
export type Project = { name: string; note?: string; href?: string };

export const EXPERIENCE: readonly Experience[] = [
  {
    org: "Cognition",
    roles: [
      { title: "Chief of Staff, APAC", kind: "Part-time", dates: "Sep 2026 – Present" },
      { title: "GTM Engineer", kind: "Internship", note: "APAC", dates: "Jul 2026 – Sep 2026" },
    ],
  },
  { org: "CRV", roles: [{ title: "Investment Intern", kind: "Part-time", dates: "Jun 2026 – Present" }] },
  {
    org: "Stanford Athletics",
    roles: [{ title: "DI Student Athlete, Varsity Men’s Rowing", note: "Walk-on Coxswain", dates: "Oct 2025 – Present" }],
  },
  {
    org: "NEAR Protocol",
    roles: [{ title: "Ecosystem Engineer", kind: "Internship", note: "GTM eng and partnerships", dates: "Jun 2025 – Sep 2025" }],
  },
  {
    org: "Stanford Blockchain Club",
    roles: [
      { title: "Head of Growth", dates: "Dec 2024 – Sep 2025" },
      { title: "Operations Lead", dates: "Sep 2024 – Dec 2024" },
    ],
  },
  {
    org: "Pantera Capital",
    roles: [{ title: "Research", kind: "Internship", note: "Startups and writing", dates: "Feb 2025 – May 2025" }],
  },
  {
    org: "TreeHacks",
    roles: [{ title: "Organizer", note: "Largest collegiate hackathon in North America", dates: "Oct 2024 – Feb 2025" }],
  },
  { org: "Alphag3n", roles: [{ title: "Founder and CEO", dates: "Sep 2022 – Sep 2024" }] },
  {
    org: "Branch and Bound (CodeTree)",
    roles: [{ title: "Intern", kind: "Internship", note: "Seoul, South Korea · On-site", dates: "Jul 2022 – Sep 2023" }],
  },
];

export const PROJECTS: readonly Project[] = [];
