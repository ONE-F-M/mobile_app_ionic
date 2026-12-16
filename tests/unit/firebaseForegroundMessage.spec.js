// @vitest-environment node
import { beforeEach, afterEach, describe, expect, test, vi } from "vitest";

let handler;

vi.mock("firebase/app", () => ({ initializeApp: vi.fn(() => ({})) }));
vi.mock("firebase/messaging", () => ({
  isSupported: vi.fn(async () => true),
  getMessaging: vi.fn(() => ({})),
  onMessage: vi.fn((_messaging, cb) => {
    handler = cb;
  }),
}));

const payload = {
  notification: { title: "Hello", body: "World" },
  data: { url: "/app/notification" },
};

async function load() {
  vi.resetModules();
  handler = undefined;
  const { getFirebaseMessaging } = await import("@/services/firebase");
  await getFirebaseMessaging();
  expect(handler).toBeTypeOf("function");
}

describe("foreground push callback", () => {
  let showNotification;
  let getRegistration;
  let NotificationCtor;

  beforeEach(() => {
    showNotification = vi.fn(async () => {});
    getRegistration = vi.fn(async () => ({ showNotification }));
    NotificationCtor = vi.fn();
    NotificationCtor.permission = "granted";
    vi.stubGlobal("Notification", NotificationCtor);
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration } });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  test("shows one system notification through the service worker registration", async () => {
    await load();
    await handler(payload);

    expect(getRegistration).toHaveBeenCalledWith("/firebase-cloud-messaging-push-scope");
    expect(showNotification).toHaveBeenCalledTimes(1);
    expect(showNotification).toHaveBeenCalledWith("Hello", {
      body: "World",
      icon: "/logo.png",
      data: { url: "/app/notification" },
    });
    // The illegal constructor must never be used.
    expect(NotificationCtor).not.toHaveBeenCalled();
  });

  test("uses the payload icon and the default title when missing", async () => {
    await load();
    await handler({ notification: { icon: "/x.png" }, data: {} });

    expect(showNotification).toHaveBeenCalledWith("Notification", {
      body: "",
      icon: "/x.png",
      data: { url: undefined },
    });
  });

  test("shows nothing and throws nothing when permission is not granted", async () => {
    NotificationCtor.permission = "denied";
    await load();
    await expect(handler(payload)).resolves.toBeUndefined();

    expect(getRegistration).not.toHaveBeenCalled();
    expect(showNotification).not.toHaveBeenCalled();
  });

  test("shows nothing and throws nothing when the worker is not registered", async () => {
    getRegistration.mockResolvedValueOnce(undefined);
    await load();
    await expect(handler(payload)).resolves.toBeUndefined();

    expect(showNotification).not.toHaveBeenCalled();
  });

  test("does not throw when showNotification rejects", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    showNotification.mockRejectedValueOnce(new Error("boom"));
    await load();
    await expect(handler(payload)).resolves.toBeUndefined();
    spy.mockRestore();
  });
});
