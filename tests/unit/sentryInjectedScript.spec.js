import { beforeEach, describe, expect, test, vi } from "vitest";

const init = vi.fn();
vi.mock("@sentry/capacitor", () => ({ init: (...a) => init(...a), setTag: vi.fn() }));
vi.mock("@sentry/vue", () => ({ init: "vue-init" }));

import { isFromInjectedScript } from "@/plugins/sentry.js";

// Sentry lists frames oldest first, so the top frame is the last one.
const jsEvent = (...frames) => ({
  platform: "javascript",
  exception: { values: [{ type: "Error", value: "x", stacktrace: { frames } }] },
});
const frame = (filename, fn) => ({ filename, function: fn });

const ownFrame = frame("https://hr.example.com/assets/index-abc123.js", "loadCheckins");

const injected = {
  "Google app visual search: isImage": jsEvent(
    ownFrame,
    frame("app:///visual-search.js", "findTopmostVisibleElement"),
    frame("app:///visual-search.js", "isImage"),
  ),
  "Google app visual search: Maximum call stack size exceeded": jsEvent(
    frame("https://hr.example.com/checkin", "findTopmostVisibleElement"),
    frame("https://hr.example.com/checkin", "isImage"),
  ),
  "Android browser autofill: xbrowser is not defined": jsEvent(frame("https://hr.example.com/checkin", "execute_auto_fill")),
  "Android browser autofill: swbrowser is not defined": jsEvent(frame("https://hr.example.com/checkin", "needInjectCss")),
  "Google crawler: wrsParams": jsEvent(frame("https://hr.example.com/", "wrsParams")),
};

describe("isFromInjectedScript", () => {
  test.each(Object.entries(injected))("true for %s", (_name, event) => {
    expect(isFromInjectedScript(event)).toBe(true);
  });

  test("false for an error thrown in our /assets/ code, such as the check-in list", () => {
    const event = jsEvent(frame("https://hr.example.com/assets/vendor-1.js", "fetch"), ownFrame);
    expect(isFromInjectedScript(event)).toBe(false);
  });

  test("only the top frame counts: an injected frame lower in the stack is ignored", () => {
    expect(isFromInjectedScript(jsEvent(frame("app:///injected.js", "run"), ownFrame))).toBe(false);
  });

  test("false for an event with no stack trace, such as a failed module import", () => {
    expect(isFromInjectedScript({ platform: "javascript", exception: { values: [{ type: "TypeError", value: "Failed to fetch dynamically imported module" }] } })).toBe(false);
    expect(isFromInjectedScript({ platform: "javascript", exception: { values: [{ stacktrace: { frames: [] } }] } })).toBe(false);
    expect(isFromInjectedScript({ platform: "javascript", message: "probe" })).toBe(false);
  });

  test("false for a native crash, whose platform is not javascript", () => {
    for (const platform of ["cocoa", "java", "native"]) {
      const event = { platform, exception: { values: [{ stacktrace: { frames: [frame("UIKitCore", "-[UIApplication run]")] } }] } };
      expect(isFromInjectedScript(event)).toBe(false);
    }
  });
});

describe("beforeSend", () => {
  beforeEach(() => {
    vi.resetModules();
    init.mockClear();
    vi.unstubAllEnvs();
    vi.stubEnv("VITE_SENTRY_DSN", "https://key@o1.ingest.de.sentry.io/2");
    // vitest runs with DEV true; initSentry returns early under it.
    vi.stubEnv("DEV", "");
  });

  const getBeforeSend = async () => {
    (await import("@/plugins/sentry.js")).initSentry({});
    return init.mock.calls[0][0].beforeSend;
  };

  test("drops an injected-script error (AC1)", async () => {
    const beforeSend = await getBeforeSend();
    expect(beforeSend(injected["Google crawler: wrsParams"])).toBeNull();
  });

  test("still sends an error from our code (AC2)", async () => {
    const beforeSend = await getBeforeSend();
    expect(beforeSend(jsEvent(ownFrame))).not.toBeNull();
  });

  test("keeps the employee id on an event it sends", async () => {
    const beforeSend = await getBeforeSend();
    const sent = beforeSend({ ...jsEvent(ownFrame), user: { id: "HR-EMP-02930" } });
    expect(sent.user).toEqual({ id: "HR-EMP-02930" });
  });

  test("still sends an error with no stack trace (AC3)", async () => {
    const beforeSend = await getBeforeSend();
    expect(beforeSend({ platform: "javascript", exception: { values: [{ type: "TypeError" }] } })).not.toBeNull();
  });

  test("still sends a native crash (AC4)", async () => {
    const beforeSend = await getBeforeSend();
    expect(beforeSend({ platform: "cocoa", exception: { values: [{ stacktrace: { frames: [frame("UIKitCore", "main")] } }] } })).not.toBeNull();
  });
});
