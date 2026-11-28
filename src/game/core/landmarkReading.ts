import { create } from "zustand";

/** The history card the HUD shows (panel "history"); core/landmarkHistory.ts
 * has the cards, loaded with the world's reading prompts. */
export const useLandmarkReading = create<{ id: string | null }>(() => ({
  id: null,
}));
