import { describe, expect, test } from "vitest";
import { NOTIFICATION_FALLBACK_PATH, appLinkPath, toRouterPath } from "@/utils/notificationUrl";

const KNOWN = ["/app/leave-application/HR-LAP-1", "/app/employee-resignation", "/app/employee-checkin", "/app/notification"];
const router = {
  resolve: (path) => {
    const bare = path.split(/[?#]/)[0];
    // Like the real router: an unregistered path matches the catch-all "not-found" route.
    return { matched: KNOWN.includes(bare) ? [{}] : [{ name: "not-found" }], fullPath: path };
  },
};

describe("toRouterPath", () => {
  test("keeps the screen addresses the backend sends", () => {
    for (const path of KNOWN) expect(toRouterPath(router, path)).toBe(path);
  });

  test("keeps a query string on a known route", () => {
    expect(toRouterPath(router, "/app/employee-checkin?from=push")).toBe("/app/employee-checkin?from=push");
  });

  test("turns a same-origin absolute url into a path", () => {
    expect(toRouterPath(router, `${window.location.origin}/app/employee-resignation`)).toBe("/app/employee-resignation");
  });

  test("sends a route the app does not have to the notification list", () => {
    expect(toRouterPath(router, "/payslip")).toBe(NOTIFICATION_FALLBACK_PATH);
  });

  test("sends an old removed path and an unknown /app path to the notification list", () => {
    expect(toRouterPath(router, "/leaves/HR-LAP-2026-02034")).toBe(NOTIFICATION_FALLBACK_PATH);
    expect(toRouterPath(router, "/app/does-not-exist")).toBe(NOTIFICATION_FALLBACK_PATH);
  });

  test("refuses a url on another site", () => {
    expect(toRouterPath(router, "https://example.com/app/employee-checkin")).toBe(NOTIFICATION_FALLBACK_PATH);
  });

  test("falls back for a missing or empty url", () => {
    expect(toRouterPath(router, undefined)).toBe(NOTIFICATION_FALLBACK_PATH);
    expect(toRouterPath(router, "  ")).toBe(NOTIFICATION_FALLBACK_PATH);
  });
});

describe("appLinkPath", () => {
  test("opens a mobile.one-fm.com link on its screen", () => {
    expect(appLinkPath(router, "https://mobile.one-fm.com/app/leave-application/HR-LAP-1")).toBe(
      "/app/leave-application/HR-LAP-1"
    );
  });

  test("keeps the link's query string", () => {
    expect(appLinkPath(router, "https://mobile.one-fm.com/app/employee-checkin?from=email")).toBe(
      "/app/employee-checkin?from=email"
    );
  });

  test("opens Home for a path the app does not have", () => {
    expect(appLinkPath(router, "https://mobile.one-fm.com/leaves/HR-LAP-1")).toBe("/app");
  });
});
