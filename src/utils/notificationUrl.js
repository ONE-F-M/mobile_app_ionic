// Where a notification tap goes when its url is missing, foreign or unknown.
export const NOTIFICATION_FALLBACK_PATH = "/app/notification";

// Same-origin paths the router resolves pass through; anything else opens the fallback.
export function toRouterPath(router, rawUrl, fallback = NOTIFICATION_FALLBACK_PATH) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return fallback;
  }

  try {
    const parsed = new URL(rawUrl.trim(), window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return fallback;
    }

    const path = parsed.pathname + parsed.search + parsed.hash;
    const resolved = router.resolve(path);
    // The catch-all route matches every path, so it does not count as a known screen.
    const known = resolved.matched.length > 0 && !resolved.matched.some((record) => record.name === "not-found");
    return known ? resolved.fullPath : fallback;
  } catch (err) {
    return fallback;
  }
}

// An app link arrives as https://mobile.one-fm.com/...; only its path matters inside the app.
export function appLinkPath(router, url) {
  const { pathname, search, hash } = new URL(url);
  return toRouterPath(router, pathname + search + hash, "/app");
}
