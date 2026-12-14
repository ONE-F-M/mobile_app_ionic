// Registers the PWA service worker (vite-plugin-pwa runs with injectRegister: false)
// and reloads the page once when a new worker takes over an already-controlled page.
export function registerPwaWorker() {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

  const container = navigator.serviceWorker;
  // A first visit has no controller; the worker taking control then must not reload.
  const hadController = !!container.controller;
  let reloaded = false;

  container.addEventListener("controllerchange", () => {
    if (!hadController || reloaded) return;
    reloaded = true;
    window.location.reload();
  });

  try {
    Promise.resolve(container.register("/sw.js", { scope: "/" })).catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  } catch (err) {
    console.warn("Service worker registration failed:", err);
  }
}
