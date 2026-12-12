import { Capacitor, CapacitorCookies } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";

const SESSION_KEYS = ["auth", "user"];
// Read at start but not wiped on logout: the chosen language and the last employee ID.
const LOADED_KEYS = [...SESSION_KEYS, "lang", "lastEmployeeId"];
const isNative = Capacitor.getPlatform() !== "web";
const snapshot = {};

const loadSnapshot = async () => {
  try {
    for (const key of LOADED_KEYS) {
      const { value } = await Preferences.get({ key });
      if (value !== null) snapshot[key] = value;
    }
  } catch (err) {
    // The app still starts; the worker signs in again.
    console.error("Could not read the saved session:", err);
  }
};

const preferencesStorage = {
  getItem: (key) => snapshot[key] ?? null,
  setItem: (key, value) => {
    snapshot[key] = value;
    Preferences.set({ key, value }).catch((err) => console.error("Could not save the session:", err));
  },
  removeItem: (key) => {
    delete snapshot[key];
    Preferences.remove({ key }).catch((err) => console.error("Could not clear the session:", err));
  },
};

// The API authenticates with the Bearer token; a stored Frappe sid cookie overrides it and fails once that session ends.
export const clearServerCookies = () =>
  isNative
    ? CapacitorCookies.clearAllCookies().catch((err) => console.error("Could not clear server cookies:", err))
    : Promise.resolve();

// Resolves once the native session is in memory; the router waits for it before its first guard.
export const authStorageReady = isNative
  ? Promise.all([loadSnapshot(), clearServerCookies()]).then(() => undefined)
  : Promise.resolve();

// Preferences survives reboots and WebView storage eviction; the web build keeps localStorage.
export const authStorage = isNative ? preferencesStorage : localStorage;

export const clearAuthStorage = () => SESSION_KEYS.forEach((key) => authStorage.removeItem(key));
