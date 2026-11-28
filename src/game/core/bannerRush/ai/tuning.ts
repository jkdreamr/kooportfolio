/**
 * AI tier parameters (§4.4), weakest first, in the order of AI_TIERS. Ticks
 * are 50 ms. Each step adds judgement, not only speed: Sapling reads card
 * tags; Villager also spells on clumps; Ranger uses the full counter table and
 * pulls building-targeters to the middle; Captain punishes and times double
 * Glow; Warden adds Foresight (plays its best defence ideas forward and keeps
 * the best, or waits), counts the opponent's Glow, keeps its answers in hand
 * and guards a hurt Lookout; Maxed reacts faster and reads the opponent's
 * card cycle; Legend looks further ahead, split-pushes in double Glow and
 * rarely slips. Stat nudges live on the ladder (meta.ts), only at its ends.
 * Win-rate proofs: tests/bannerRush/ladder*.test.ts.
 */
export type TierParams = {
  name: string;
  thinkEvery: number;
  reaction: readonly [number, number];
  minGap: number;
  mistake: number;
  /** What a mistake is: 0 a random card on a random tile, 1 half the time the mirrored lane, 2 the second-best action. */
  mistakeKind: 0 | 1 | 2;
  jitter: number;
  /** 0 none, 1 tags only, 2 full table. */
  counters: 0 | 1 | 2;
  /** Spells on troops: −1 never, 0 if ≥ 2 troops hit, else the value threshold per cost. */
  spellValue: number;
  pushAt: number;
  leakTolerance: number;
  punish: boolean;
  saveForDouble: boolean;
  centrePull: boolean;
  respectsKeep: boolean;
  /** Net threat above which it defends. */
  defendAt: number;
  /** Opening: Glow it waits for before the first push. */
  openAt: number;
  /** Pushes while the opponent's estimated Glow is low. */
  readGlow: boolean;
  /** Keeps the only answer in hand to an air or swarm card the opponent has shown. */
  saveAnswers: boolean;
  /** Defends a Lookout below 40% at a lower threat. */
  guardTowers: boolean;
  /** Pushes its win condition right after the opponent cycles its answer to it. */
  rotation: boolean;
  /** In double Glow, opens the other lane while its push is being defended. */
  split: boolean;
  /** Foresight horizon in ticks for defence choices (0 off): plays each idea forward and keeps the best, or waits. */
  foresight: number;
  /** How many of its best defence ideas Foresight plays forward. */
  foreseeIdeas: number;
};

const BASE = { readGlow: false, saveAnswers: false, guardTowers: false, rotation: false, split: false, foresight: 0, foreseeIdeas: 0 } as const;

export const TIERS: readonly TierParams[] = [
  { ...BASE, name: "Sprout", thinkEvery: 40, reaction: [40, 80], minGap: 200, mistake: 0.5, mistakeKind: 0, jitter: 3.0, counters: 0, spellValue: -1, pushAt: 4, leakTolerance: 120, punish: false, saveForDouble: false, centrePull: false, respectsKeep: false, defendAt: 3.5, openAt: 4 },
  { ...BASE, name: "Sapling", thinkEvery: 24, reaction: [34, 64], minGap: 110, mistake: 0.34, mistakeKind: 1, jitter: 2.0, counters: 1, spellValue: -1, pushAt: 7, leakTolerance: 90, punish: false, saveForDouble: false, centrePull: false, respectsKeep: true, defendAt: 2.4, openAt: 8 },
  { ...BASE, name: "Villager", thinkEvery: 16, reaction: [28, 54], minGap: 70, mistake: 0.22, mistakeKind: 1, jitter: 1.2, counters: 1, spellValue: 0, pushAt: 8, leakTolerance: 60, punish: false, saveForDouble: false, centrePull: false, respectsKeep: true, defendAt: 1.7, openAt: 10 },
  { ...BASE, name: "Ranger", thinkEvery: 16, reaction: [28, 54], minGap: 70, mistake: 0.22, mistakeKind: 2, jitter: 0.9, counters: 2, spellValue: 1.2, pushAt: 8.5, leakTolerance: 40, punish: false, saveForDouble: false, centrePull: true, respectsKeep: true, defendAt: 1.7, openAt: 10 },
  { ...BASE, name: "Captain", thinkEvery: 15, reaction: [26, 50], minGap: 58, mistake: 0.21, mistakeKind: 2, jitter: 0.6, counters: 2, spellValue: 1.0, pushAt: 9, leakTolerance: 20, punish: true, saveForDouble: true, centrePull: true, respectsKeep: true, defendAt: 1.7, openAt: 10 },
  { ...BASE, name: "Warden", thinkEvery: 14, reaction: [22, 42], minGap: 58, mistake: 0.2, mistakeKind: 2, jitter: 0.5, counters: 2, spellValue: 0.9, pushAt: 9, leakTolerance: 20, punish: true, saveForDouble: true, centrePull: true, respectsKeep: true, defendAt: 1.5, openAt: 10, readGlow: true, saveAnswers: true, guardTowers: true, foresight: 70, foreseeIdeas: 3 },
  { ...BASE, name: "Maxed", thinkEvery: 12, reaction: [16, 30], minGap: 58, mistake: 0.27, mistakeKind: 2, jitter: 0.3, counters: 2, spellValue: 0.8, pushAt: 9, leakTolerance: 20, punish: true, saveForDouble: true, centrePull: true, respectsKeep: true, defendAt: 1.2, openAt: 10, readGlow: true, saveAnswers: true, guardTowers: true, rotation: true, foresight: 70, foreseeIdeas: 3 },
  { ...BASE, name: "Legend", thinkEvery: 10, reaction: [12, 24], minGap: 50, mistake: 0.1, mistakeKind: 2, jitter: 0.2, counters: 2, spellValue: 0.8, pushAt: 9, leakTolerance: 10, punish: true, saveForDouble: true, centrePull: true, respectsKeep: true, defendAt: 1.1, openAt: 10, readGlow: true, saveAnswers: true, guardTowers: true, rotation: true, split: true, foresight: 100, foreseeIdeas: 3 },
];
