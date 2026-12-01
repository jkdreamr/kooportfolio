import { describe, expect, it } from "vitest";
import { KAPPA_YOUTUBE_PLAYLIST } from "../src/content/kappaMusic";

describe("Kappa Sigma party music", () => {
  it("names a YouTube playlist id", () => {
    expect(KAPPA_YOUTUBE_PLAYLIST).toMatch(/^PL[A-Za-z0-9_-]{16,}$/);
  });
});
