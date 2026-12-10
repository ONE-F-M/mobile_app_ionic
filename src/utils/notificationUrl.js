// Where a notification tap goes when its url is missing, foreign or unknown.
export const NOTIFICATION_FALLBACK_PATH = "/app/notification";

// Same-origin paths the router resolves pass through; anything else opens /notification.
export function toRouterPath(router, rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    return NOTIFICATION_FALLBACK_PATH;
  }

  try {
    const parsed = new URL(rawUrl.trim(), window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return NOTIFICATION_FALLBACK_PATH;
    }

    const path = parsed.pathname + parsed.search + parsed.hash;
    const resolved = router.resolve(path);
    // The catch-all route matches every path, so it does not count as a known screen.
    const known = resolved.matched.length > 0 && !resolved.matched.some((record) => record.name === "not-found");
    return known ? resolved.fullPath : NOTIFICATION_FALLBACK_PATH;
  } catch (err) {
    return NOTIFICATION_FALLBACK_PATH;
  }
}
