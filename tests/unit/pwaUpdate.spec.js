import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { readFileSync } from "fs";
import path from "path";
import { registerPwaWorker } from "@/services/pwaUpdate";

const root = path.resolve(__dirname, "../..");

function fakeContainer({ controller = null, register } = {}) {
  const listeners = {};
  return {
    controller,
    register: register || vi.fn().mockResolvedValue({}),
    addEventListener: vi.fn((name, fn) => {
      listeners[name] = fn;
    }),
    fire: (name) => listeners[name]?.(),
  };
}

describe("registerPwaWorker", () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(window.navigator, "serviceWorker");
  const originalLocation = window.location;
  let reload;

  const setContainer = (value) =>
    Object.defineProperty(window.navigator, "serviceWorker", { value, configurable: true });

  beforeEach(() => {
    reload = vi.fn();
    Object.defineProperty(window, "location", {
      value: { ...originalLocation, reload },
      configurable: true,
    });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    Object.defineProperty(window, "location", { value: originalLocation, configurable: true });
    if (originalDescriptor) {
      Object.defineProperty(window.navigator, "serviceWorker", originalDescriptor);
    } else {
      delete window.navigator.serviceWorker;
    }
    vi.restoreAllMocks();
  });

  it("does nothing when the browser has no service worker support", () => {
    delete window.navigator.serviceWorker;
    expect(() => registerPwaWorker()).not.toThrow();
  });

  it("registers /sw.js with scope /", () => {
    const c = fakeContainer();
    setContainer(c);
    registerPwaWorker();
    expect(c.register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  it("warns and does not throw when registration is rejected", async () => {
    const c = fakeContainer({ register: vi.fn().mockRejectedValue(new Error("network")) });
    setContainer(c);
    registerPwaWorker();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(console.warn).toHaveBeenCalled();
  });

  it("warns when register throws synchronously", () => {
    const c = fakeContainer({
      register: vi.fn(() => {
        throw new Error("SecurityError");
      }),
    });
    setContainer(c);
    expect(() => registerPwaWorker()).not.toThrow();
    expect(console.warn).toHaveBeenCalled();
  });

  it("reloads once when a new worker takes control of a controlled page", () => {
    const c = fakeContainer({ controller: {} });
    setContainer(c);
    registerPwaWorker();
    c.fire("controllerchange");
    c.fire("controllerchange");
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("does not reload on a first visit", () => {
    const c = fakeContainer({ controller: null });
    setContainer(c);
    registerPwaWorker();
    c.fire("controllerchange");
    expect(reload).not.toHaveBeenCalled();
  });
});

describe("PWA wiring", () => {
  it("turns off the generated registerSW.js", () => {
    const cfg = readFileSync(path.join(root, "vite.config.ts"), "utf8");
    expect(cfg).toContain("VitePWA({ registerType: 'autoUpdate', injectRegister: false })");
  });

  it("main.js registers the worker only on production web builds", () => {
    const main = readFileSync(path.join(root, "src/main.js"), "utf8");
    expect(main).toContain("if (isWeb && import.meta.env.PROD)");
    expect(main).toContain('import("@/services/pwaUpdate")');
  });
});
