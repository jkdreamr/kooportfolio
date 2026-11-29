import type { ComponentType } from "react";
import { create } from "zustand";
import type { LocalGame, PadButton } from "../core/keymap";
import type { GameModeId } from "../core/gameMode";

/** A setup-card row: what it does and the buttons that do it. */
export type Row = { label: string; buttons: readonly (PadButton | "move")[]; picks?: number };
/** A legend entry: key text (from `api.key`) and what it does now. */
export type Item = readonly [keys: string, label: string];
export type Corner = "bl" | "br" | "tl" | "tr";

export type Start = {
  game: LocalGame;
  title: string;
  /** One line of rules for the card. */
  rules: string;
  rows: readonly Row[];
  /** Extra lines under the rules (e.g. "Open hands: you can both see everything."). */
  note?: string;
  /** Per-player extra card content (Banner Rush deck pickers). */
  extra?: ComponentType<{ player: 0 | 1 }>;
  /** The game mode the match runs in: when it ends (pause "Leave game", a
   * scene change), versus ends too. */
  mode?: GameModeId;
  /** Escape pauses the room while this mode is live (games without their own pause). */
  escape?: boolean;
  /** Where each player's legend sits. */
  corners?: readonly [Corner, Corner];
  /** Hide the shared score bar (the game draws its own). */
  ownScore?: boolean;
  /** The countdown ended: start (or restart) the match. */
  onGo: () => void;
  /** The players left (card Back, result Back). */
  onBack: () => void;
};

export type ResultInfo = { winner: 0 | 1 | null; score: string; detail?: string };

export type Phase = "idle" | "card" | "count" | "play" | "result";
export type VsState = {
  phase: Phase;
  start: Start | null;
  colours: [string, string];
  /** Card: hold-to-ready progress 0..1 and latched readiness. */
  hold: [number, number];
  ready: [boolean, boolean];
  count: number;
  /** The countdown runs on the setup card (first match), not over the court (rematch). */
  cardCount: boolean;
  /** Bumped on every key change (the card's live key test). */
  keys: number;
  score: [number, number];
  line: string;
  legends: [readonly Item[], readonly Item[]];
  /** Room paused, or the resume "Ready" hold. */
  blocked: boolean;
  readyHold: boolean;
  result: ResultInfo | null;
  locked: boolean;
  tally: Partial<Record<LocalGame, [number, number]>>;
};

export const useVs = create<VsState>(() => ({
  phase: "idle",
  start: null,
  colours: ["#2f8f83", "#c8892c"],
  hold: [0, 0],
  ready: [false, false],
  count: 0,
  cardCount: true,
  keys: 0,
  score: [0, 0],
  line: "",
  legends: [[], []],
  blocked: false,
  readyHold: false,
  result: null,
  locked: false,
  tally: {},
}));
