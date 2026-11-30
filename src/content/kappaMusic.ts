/**
 * The Kappa Sigma house's party music: a Spotify track or playlist, played
 * in Spotify's own embedded player (never downloaded or shipped with the
 * site). Paste the id from a share link
 * (open.spotify.com/<kind>/<id>?si=…: the si/utm query is not needed).
 * An empty id shows "Playlist coming soon" instead of a player. The
 * cabinet reads "Party playlist" (rooms/kappa): say "music" there for a
 * single track.
 */
export type SpotifyItem = { kind: "track" | "playlist" | "album"; id: string };

export const KAPPA_MUSIC: SpotifyItem = { kind: "playlist", id: "4P5LmLv0M07ec1kMXn4RZN" };
