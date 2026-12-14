import { createApp, nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import piniaPluginPersistedstate from "pinia-plugin-persistedstate";
import { beforeEach, describe, expect, test, vi } from "vitest";

const platform = { native: true };
const saved = {};
const secure = {};
const refreshToken = vi.fn();
const logoutApi = vi.fn(async () => ({}));
const alertRole = { value: "confirm" };

vi.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => platform.native, getPlatform: () => (platform.native ? "ios" : "web") },
  CapacitorCookies: { clearAllCookies: vi.fn(async () => {}) },
  CapacitorHttp: { request: vi.fn() },
}));
vi.mock("@capacitor/preferences", () => ({
  Preferences: {
    get: vi.fn(async ({ key }) => ({ value: key in saved ? saved[key] : null })),
    set: vi.fn(async ({ key, value }) => {
      saved[key] = value;
    }),
    remove: vi.fn(async ({ key }) => {
      delete saved[key];
    }),
  },
}));
vi.mock("@capgo/capacitor-native-biometric", () => ({
  AccessControl: { NONE: 0, BIOMETRY_CURRENT_SET: 1 },
  NativeBiometric: {
    isAvailable: vi.fn(async () => ({ isAvailable: true, strongBiometryIsAvailable: true })),
    setData: vi.fn(async ({ key, value, accessControl }) => {
      secure[key] = { value, accessControl };
    }),
    deleteData: vi.fn(async ({ key }) => {
      delete secure[key];
    }),
    isDataSaved: vi.fn(async ({ key }) => ({ isSaved: key in secure })),
    getData: vi.fn(async ({ key }) => ({ value: secure[key].value })),
    getSecureData: vi.fn(async ({ key }) => ({ value: secure[key].value })),
  },
}));
vi.mock("@ionic/vue", () => ({
  alertController: {
    create: vi.fn(async () => ({
      present: vi.fn(async () => {}),
      onDidDismiss: vi.fn(async () => ({ role: alertRole.value })),
    })),
  },
}));
vi.mock("@/api/authentication", () => ({ default: { refreshToken, logout: logoutApi } }));

const TOKEN_KEY = "onefm_refresh_token";

const load = async () => {
  vi.resetModules();
  const { authStorageReady } = await import("@/utils/authStorage");
  await authStorageReady;
  (await import("@/api/http.service")).setTranslator((key) => key);
  const session = await import("@/utils/biometricSession");
  const { useUserStore } = await import("@/store/user");
  const { NativeBiometric } = await import("@capgo/capacitor-native-biometric");
  const pinia = createPinia();
  pinia.use(piniaPluginPersistedstate);
  createApp({}).use(pinia);
  setActivePinia(pinia);
  return { ...session, userStore: useUserStore(), NativeBiometric };
};

const flush = async () => {
  await nextTick();
  await new Promise((resolve) => setTimeout(resolve, 0));
};

beforeEach(() => {
  vi.clearAllMocks();
  platform.native = true;
  alertRole.value = "confirm";
  for (const store of [saved, secure]) for (const key of Object.keys(store)) delete store[key];
});

describe("token storage on a phone", () => {
  test("the refresh token goes to the Keychain, never to Preferences", async () => {
    const { userStore } = await load();
    userStore.setUser({ name: "EMP-1" });
    userStore.setToken("Bearer access");
    userStore.setRefreshToken("refresh-1");
    await flush();

    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-1", accessControl: 0 });
    const persisted = JSON.parse(saved.user);
    expect(persisted.user).toEqual({ name: "EMP-1" });
    expect(persisted.token).toBeNull();
    expect(persisted.refreshToken).toBeNull();
  });

  test("saying yes after a password sign-in protects the token with biometrics", async () => {
    const { userStore, offerBiometrics } = await load();
    userStore.setRefreshToken("refresh-1");
    await offerBiometrics();

    expect(saved.biometricSignIn).toBe("on");
    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-1", accessControl: 1 });
  });

  test("saying no keeps the token in the Keychain without biometrics and is not asked again", async () => {
    alertRole.value = "cancel";
    const { userStore, offerBiometrics } = await load();
    const { alertController } = await import("@ionic/vue");
    userStore.setRefreshToken("refresh-1");
    await offerBiometrics();
    await offerBiometrics();

    expect(saved.biometricSignIn).toBe("off");
    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-1", accessControl: 0 });
    expect(alertController.create).toHaveBeenCalledTimes(1);
  });

  test("a rotated refresh token is stored behind biometrics again", async () => {
    saved.biometricSignIn = "on";
    const { userStore } = await load();
    userStore.setRefreshToken("refresh-2");
    await flush();

    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-2", accessControl: 1 });
  });

  test("logout deletes the stored token", async () => {
    secure[TOKEN_KEY] = { value: "refresh-1", accessControl: 1 };
    const { userStore } = await load();
    userStore.logout();
    await flush();

    expect(secure[TOKEN_KEY]).toBeUndefined();
  });
});

describe("start of the app", () => {
  const signedInBefore = () => {
    saved.user = JSON.stringify({ user: { name: "EMP-1" }, token: null, refreshToken: null });
    saved.biometricSignIn = "on";
    secure[TOKEN_KEY] = { value: "refresh-1", accessControl: 1 };
  };

  test("a passed biometric check signs the user in with a fresh token", async () => {
    signedInBefore();
    refreshToken.mockResolvedValueOnce({ data: { data: { token: "Bearer new", refresh_token: "refresh-2" } } });
    const { userStore, restoreSessionGuard, NativeBiometric } = await load();

    expect(await restoreSessionGuard({ path: "/app" })).toBeUndefined();
    expect(NativeBiometric.getSecureData).toHaveBeenCalledTimes(1);
    expect(refreshToken).toHaveBeenCalledWith({ refresh_token: "refresh-1" });
    expect(userStore.token).toBe("Bearer new");
    await flush();
    expect(secure[TOKEN_KEY].value).toBe("refresh-2");
  });

  test("a cancelled check goes to sign-in and keeps the biometric choice", async () => {
    signedInBefore();
    const { userStore, restoreSessionGuard, NativeBiometric } = await load();
    NativeBiometric.getSecureData.mockRejectedValueOnce({ code: "16" });

    expect(await restoreSessionGuard({ path: "/app" })).toBe("/app/employee-id");
    expect(refreshToken).not.toHaveBeenCalled();
    expect(userStore.user).toEqual({ name: "EMP-1" });
    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-1", accessControl: 1 });
    expect(saved.biometricSignIn).toBe("on");
  });

  test("after a cancelled check the next start asks for the fingerprint again", async () => {
    signedInBefore();
    const first = await load();
    first.NativeBiometric.getSecureData.mockRejectedValueOnce({ code: "16" });
    expect(await first.restoreSessionGuard({ path: "/app" })).toBe("/app/employee-id");
    await flush();

    refreshToken.mockResolvedValueOnce({ data: { data: { token: "Bearer new", refresh_token: "refresh-2" } } });
    const second = await load();
    expect(await second.restoreSessionGuard({ path: "/app" })).toBeUndefined();
    // The mocked plugin is shared between the two loads, so it has been asked twice in all.
    expect(second.NativeBiometric.getSecureData).toHaveBeenCalledTimes(2);
    expect(refreshToken).toHaveBeenCalledWith({ refresh_token: "refresh-1" });
    expect(second.userStore.token).toBe("Bearer new");
  });

  test("a new fingerprint or face makes the token unreadable: it is deleted and the question comes back", async () => {
    signedInBefore();
    const { restoreSessionGuard, NativeBiometric } = await load();
    NativeBiometric.getSecureData.mockRejectedValueOnce({ code: "21" });

    expect(await restoreSessionGuard({ path: "/app" })).toBe("/app/employee-id");
    await flush();
    expect(secure[TOKEN_KEY]).toBeUndefined();
    expect(saved.biometricSignIn).toBeUndefined();
  });

  test("a refresh token the server rejects is deleted and sign-in is shown", async () => {
    signedInBefore();
    refreshToken.mockRejectedValueOnce({ status: 401 });
    const { userStore, restoreSessionGuard } = await load();

    expect(await restoreSessionGuard({ path: "/app" })).toBe("/app/employee-id");
    await flush();
    expect(userStore.token).toBeNull();
    expect(secure[TOKEN_KEY]).toBeUndefined();
  });

  test("a user who said no is signed in without a prompt", async () => {
    signedInBefore();
    saved.biometricSignIn = "off";
    secure[TOKEN_KEY] = { value: "refresh-1", accessControl: 0 };
    refreshToken.mockResolvedValueOnce({ data: { data: { token: "Bearer new", refresh_token: "refresh-2" } } });
    const { restoreSessionGuard, NativeBiometric } = await load();

    expect(await restoreSessionGuard({ path: "/app" })).toBeUndefined();
    expect(NativeBiometric.getSecureData).not.toHaveBeenCalled();
    expect(NativeBiometric.getData).toHaveBeenCalledTimes(1);
  });

  test("an older install moves its refresh token out of Preferences", async () => {
    saved.user = JSON.stringify({ user: { name: "EMP-1" }, token: "Bearer old", refreshToken: "refresh-old" });
    const { restoreSessionGuard } = await load();

    expect(await restoreSessionGuard({ path: "/app" })).toBeUndefined();
    expect(secure[TOKEN_KEY]).toEqual({ value: "refresh-old", accessControl: 0 });
    expect(JSON.parse(saved.user).refreshToken).toBeNull();
  });
});

describe("web build", () => {
  test("never offers biometrics and keeps tokens as before", async () => {
    platform.native = false;
    const { userStore, offerBiometrics, NativeBiometric } = await load();
    const { alertController } = await import("@ionic/vue");
    userStore.setRefreshToken("refresh-1");
    await offerBiometrics();
    await flush();

    expect(alertController.create).not.toHaveBeenCalled();
    expect(NativeBiometric.setData).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem("user")).refreshToken).toBe("refresh-1");
  });
});
