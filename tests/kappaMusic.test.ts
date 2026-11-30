import { describe, expect, it } from "vitest";
import { KAPPA_MUSIC } from "../src/content/kappaMusic";
import { spotifyLinks } from "../src/content/spotify";

describe("Kappa Sigma party music", () => {
  it("embeds the owner's Spotify playlist in Spotify's own player, without share-link tracking", () => {
    expect(KAPPA_MUSIC).toEqual({ kind: "playlist", id: "4P5LmLv0M07ec1kMXn4RZN" });
    expect(spotifyLinks(KAPPA_MUSIC)).toEqual({
      embed: "https://open.spotify.com/embed/playlist/4P5LmLv0M07ec1kMXn4RZN",
      page: "https://open.spotify.com/playlist/4P5LmLv0M07ec1kMXn4RZN",
    });
  });
  it("takes a single track the same way, and shows nothing to play until an id is set", () => {
    expect(spotifyLinks({ kind: "track", id: "6TWbY1dq8eYtFiMiGdBlOa" })?.embed).toBe(
      "https://open.spotify.com/embed/track/6TWbY1dq8eYtFiMiGdBlOa",
    );
    expect(spotifyLinks({ kind: "playlist", id: "" })).toBeNull();
    expect(spotifyLinks({ kind: "track", id: "6TWbY1dq8eYtFiMiGdBlOa?si=x" })).toBeNull();
  });
});
