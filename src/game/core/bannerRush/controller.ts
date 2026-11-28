/**
 * Who drives each side of a match. A side is either an AI brain, which runs
 * inside `step` (deterministic, seeded, replay-safe), or outside inputs: a
 * person on this device, a second person on the same device, or a scripted
 * bot from bots.ts. Swapping a side's controller is only a config change:
 * a same-device 1v1 is `controllers({ kind: "inputs" }, { kind: "inputs" })`.
 */
import type { AiTier, MatchConfig } from "./types";

export type SideController = { kind: "ai"; tier: AiTier } | { kind: "inputs" };

export const controllers = (side0: SideController, side1: SideController): MatchConfig["ai"] => [
  side0.kind === "ai" ? side0.tier : null,
  side1.kind === "ai" ? side1.tier : null,
];
