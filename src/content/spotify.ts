import type { SpotifyItem } from "./kappaMusic";

/** Spotify's official embed and its page, or null while there is no id. */
export const spotifyLinks = ({ kind, id }: SpotifyItem) =>
  /^[A-Za-z0-9]{22}$/.test(id)
    ? { embed: `https://open.spotify.com/embed/${kind}/${id}`, page: `https://open.spotify.com/${kind}/${id}` }
    : null;
