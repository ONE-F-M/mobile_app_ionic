import * as Sentry from "@sentry/capacitor";
import * as SentryVue from "@sentry/vue";
import { scrub } from "@/utils/sentryScrub.js";

// Errors thrown by scripts other apps inject into our page (Google app, Android browser autofill,
// crawlers) have a top stack frame outside our /assets/ files. Events with no stack trace, and
// native crashes (platform is not "javascript"), are never treated as injected.
export const isFromInjectedScript = (event) => {
  if (event?.platform !== "javascript") return false;
  const values = event.exception?.values;
  const frames = values?.[values.length - 1]?.stacktrace?.frames;
  const top = frames?.[frames.length - 1];
  return Boolean(top) && !(top.filename || "").includes("/assets/");
};

export const initSentry = (app) => {
  const dsn = import.meta.env.VITE_SENTRY_DSN;
  // yarn dev must never send events.
  if (!dsn || import.meta.env.DEV) return;
  Sentry.init(
    {
      app,
      dsn,
      environment: import.meta.env.MODE,
      release: __SENTRY_RELEASE__,
      sendDefaultPii: false,
      beforeSend: (event) => (isFromInjectedScript(event) ? null : scrub(event)),
      beforeBreadcrumb: (breadcrumb) => scrub(breadcrumb),
    },
    SentryVue.init,
  );
  // Android WebView user agents also contain AppleWebKit, so Chrome is checked first.
  const ua = navigator.userAgent;
  const match = /Chrome\/([\d.]+)/.exec(ua) || /AppleWebKit\/([\d.]+)/.exec(ua);
  if (match) Sentry.setTag("webview", `${match[0].split("/")[0]} ${match[1]}`);
};
