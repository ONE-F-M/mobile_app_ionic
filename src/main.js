import { createApp } from "vue";
import App from "./App.vue";
import MdiIcon from "@/components/base/MdiIcon.vue";
import router from "./router";
import { setRouter, setTranslator } from "@/api/http.service";
import "dayjs/locale/en";
import "dayjs/locale/ar";

import { Capacitor } from "@capacitor/core";
import { useLangStore } from "@/store/lang.js";
import pinia from "@/plugins/pinia.js";
import initI18n from "@/plugins/i18n.js";
import { isWebViewTooOld, showWebViewGate, webViewMajor } from "@/utils/webViewGate.js";
import { initSentry } from "@/plugins/sentry.js";
import { captureMessage } from "@sentry/capacitor";
import { loadLocaleFonts } from "@/utils/localeFonts.js";

import { createAnimation, IonicVue } from "@ionic/vue";
import { SplashScreen } from "@capacitor/splash-screen";

/* Import components */
// REMOVED: VCalendar global registration — moved to local import in Datepicker.vue
// This removes ~80 KB from the initial bundle.

/* Core CSS required for Ionic components to work properly */
import "@ionic/vue/css/core.css";
// REMOVED: @mdi/font webfont (~240 KB). Replaced by tree-shakeable MdiIcon.vue component using @mdi/js.

/* Basic CSS for apps built with Ionic */
import "@ionic/vue/css/normalize.css";
import "@ionic/vue/css/structure.css";
import "@ionic/vue/css/typography.css";

/* Optional CSS utils that can be commented out */
import "@ionic/vue/css/padding.css";
import "@ionic/vue/css/float-elements.css";
import "@ionic/vue/css/text-alignment.css";
import "@ionic/vue/css/text-transformation.css";
import "@ionic/vue/css/flex-utils.css";
import "@ionic/vue/css/display.css";

/* Theme variables */
import "./theme/variables.css";
import "./theme/fonts.scss";

/* Custom styles */
import "./theme/global.scss";

// http.service is imported before the router exists, so hand it over here.
setRouter(router);

// A page opened before a deploy asks for screen files that no longer exist.
// Reload once (never in a loop) so the user gets the new build.
const CHUNK_LOAD_ERROR =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;
const CHUNK_RELOAD_KEY = "onefm-chunk-reload-at";
const CHUNK_RELOAD_WINDOW_MS = 10000;

const isChunkLoadError = (error) => CHUNK_LOAD_ERROR.test(String((error && error.message) || error || ""));

const reloadOnce = (url) => {
  let last = 0;
  try {
    last = Number(sessionStorage.getItem(CHUNK_RELOAD_KEY)) || 0;
  } catch (e) {
    // sessionStorage unavailable: fall through and reload once per call.
  }
  if (Date.now() - last < CHUNK_RELOAD_WINDOW_MS) return;
  try {
    sessionStorage.setItem(CHUNK_RELOAD_KEY, String(Date.now()));
  } catch (e) {
    // ignore
  }
  window.location.assign(url);
};

router.onError((error, to) => {
  if (isChunkLoadError(error)) reloadOnce(router.resolve(to).href);
});

window.addEventListener("vite:preloadError", (event) => {
  // setTimeout 0 lets the router handler run first for screen changes.
  if (isChunkLoadError(event.payload)) setTimeout(() => reloadOnce(window.location.href), 0);
});

/* Plugins CSS styles */
// REMOVED: v-calendar/style.css — now imported locally in Datepicker.vue
const app = createApp(App);
initSentry(app);
app.use(pinia);
app.component("MdiIcon", MdiIcon);
// VCalendar removed from global registration — see Datepicker.vue for local usage

const animationPage = (baseEl, opts) => {
  const { enteringEl, leavingEl } = opts;

  const enteringPage = createAnimation("entering-page-animation")
    .addElement(enteringEl)
    .fromTo("opacity", 0.2, 1);

  const leavingPage = createAnimation("leaving-page-animation")
    .addElement(leavingEl)
    .fromTo("opacity", 1, 0);

  return createAnimation("root-transition")
    .duration(300)
    .easing("ease-in-out")
    .addAnimation([enteringPage, leavingPage]);
};

const webViewTooOld = isWebViewTooOld(navigator.userAgent, Capacitor.getPlatform());

app
  .use(IonicVue, {
    navAnimation: animationPage,
  })
  .use(router);

const langStore = useLangStore();
const lang = langStore.lang || "en";
loadLocaleFonts([lang]);
const i18n = initI18n(lang);
setTranslator(i18n.global.t);
app.use(i18n);

const isWeb = Capacitor.getPlatform() === "web";

router.isReady().then(() => {
  // Mount first: the first screen never waits for Firebase.
  app.mount("#app");
  SplashScreen.hide().catch((err) => console.warn("Could not hide the splash screen:", err));
  if (webViewTooOld) {
    captureMessage("webview_too_old", { level: "warning", tags: { webview_major: String(webViewMajor(navigator.userAgent)) } });
    showWebViewGate(i18n.global.t, navigator.userAgent);
  }

  // Background web push setup; resolves to null on browsers without web push support.
  if (isWeb) {
    import("@/services/firebase")
      .then(({ getFirebaseMessaging }) => getFirebaseMessaging())
      .catch((err) => console.warn("Firebase messaging setup failed:", err));
  }

  // Production web only: register the PWA worker and reload once when a new one takes over.
  if (isWeb && import.meta.env.PROD) {
    import("@/services/pwaUpdate")
      .then(({ registerPwaWorker }) => registerPwaWorker())
      .catch((err) => console.warn("PWA worker setup failed:", err));
  }
});

