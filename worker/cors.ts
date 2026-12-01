// Cross-origin access for the API when the frontend is hosted statically
// (e.g. Vercel) and calls the Worker on another origin. ALLOWED_ORIGINS is a
// comma-separated list of exact origins ("https://kooportfolio.vercel.app")
// and host-suffix entries (anything not starting with a scheme, e.g.
// "-jkdreamrs-projects.vercel.app" for that team's preview URLs).
export type CorsEnv = { ALLOWED_ORIGINS?: string };

export function isAllowedOrigin(
  origin: string | null,
  requestUrl: string,
  env: CorsEnv,
): boolean {
  if (!origin) return true;
  if (origin === new URL(requestUrl).origin) return true;
  let parsed: URL;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  return (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .some((entry) =>
      /^https?:\/\//.test(entry)
        ? origin === entry
        : parsed.protocol === "https:" && parsed.hostname.endsWith(entry),
    );
}

export function corsHeaders(
  request: Request,
  env: CorsEnv,
): Record<string, string> {
  const origin = request.headers.get("Origin");
  if (!origin || !isAllowedOrigin(origin, request.url, env)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}
