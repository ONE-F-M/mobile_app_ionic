import { Capacitor } from "@capacitor/core";
import { Preferences } from "@capacitor/preferences";
import { alertController } from "@ionic/vue";
import { NativeBiometric, AccessControl } from "@capgo/capacitor-native-biometric";
import { useUserStore } from "@/store/user";
import { translate } from "@/api/http.service";

export const isNative = Capacitor.getPlatform() !== "web";

const TOKEN_KEY = "onefm_refresh_token";
// "on" or "off"; outlives logout so the question is asked only once.
const CHOICE_KEY = "biometricSignIn";
// Plugin codes after which the protected token can never be read: Android reports an enrollment change as 0.
const GONE_CODES = ["0", "1", "3", "14", "21"];

export const getBiometricChoice = async () => (await Preferences.get({ key: CHOICE_KEY })).value;

export const strongBiometryAvailable = async () => {
  if (!isNative) return false;
  const { strongBiometryIsAvailable } = await NativeBiometric.isAvailable();
  return !!strongBiometryIsAvailable;
};

// Keychain on iOS, Keystore on Android; behind Face ID or fingerprint when the user chose it.
export const saveRefreshToken = async (value) => {
  if (!isNative) return;
  if (!value) {
    await NativeBiometric.deleteData({ key: TOKEN_KEY });
    return;
  }
  const accessControl =
    (await getBiometricChoice()) === "on" ? AccessControl.BIOMETRY_CURRENT_SET : AccessControl.NONE;
  await NativeBiometric.setData({ key: TOKEN_KEY, value, accessControl });
};

export const setBiometricChoice = async (choice) => {
  await Preferences.set({ key: CHOICE_KEY, value: choice });
  await NativeBiometric.deleteData({ key: TOKEN_KEY });
  await saveRefreshToken(useUserStore().refreshToken);
};

const forgetBiometrics = async () => {
  await NativeBiometric.deleteData({ key: TOKEN_KEY });
  await Preferences.remove({ key: CHOICE_KEY });
};

// Returns null when nothing is stored or the token is gone; throws when the check is cancelled or fails.
export const readRefreshToken = async () => {
  if (!(await NativeBiometric.isDataSaved({ key: TOKEN_KEY })).isSaved) return null;
  if ((await getBiometricChoice()) !== "on") {
    return (await NativeBiometric.getData({ key: TOKEN_KEY })).value;
  }
  try {
    const { value } = await NativeBiometric.getSecureData({
      key: TOKEN_KEY,
      reason: translate("biometric.reason"),
      title: translate("biometric.title"),
      negativeButtonText: translate("biometric.use_password"),
    });
    return value;
  } catch (err) {
    if (!GONE_CODES.includes(String(err?.code))) throw err;
    await forgetBiometrics();
    return null;
  }
};

// Offered once after a password sign-in, on phones with Face ID, Touch ID or a strong fingerprint sensor.
export const offerBiometrics = async () => {
  if (!isNative || (await getBiometricChoice()) || !(await strongBiometryAvailable())) return;
  const alert = await alertController.create({
    header: translate("biometric.offer_title"),
    message: translate("biometric.offer_message"),
    backdropDismiss: false,
    buttons: [
      { text: translate("biometric.not_now"), role: "cancel" },
      { text: translate("biometric.enable"), role: "confirm" },
    ],
  });
  await alert.present();
  const { role } = await alert.onDidDismiss();
  await setBiometricChoice(role === "confirm" ? "on" : "off");
};

const restoreSession = async () => {
  const userStore = useUserStore();
  if (!isNative || !userStore.user) return null;
  if (userStore.token) {
    // Installs from before secure storage kept the refresh token in Preferences.
    if (userStore.refreshToken) {
      await saveRefreshToken(userStore.refreshToken);
      userStore.$persist();
    }
    return null;
  }
  let refreshToken;
  try {
    refreshToken = await readRefreshToken();
  } catch (err) {
    // Cancelled or closed by itself: keep the user and the saved sign-in so the next start asks again.
    console.error("Biometric unlock did not finish:", err?.code);
    return "/app/employee-id";
  }
  if (refreshToken) {
    const authApi = (await import("@/api/authentication")).default;
    try {
      const { data } = await authApi.refreshToken({ refresh_token: refreshToken });
      userStore.setToken(data.data.token);
      userStore.setRefreshToken(data.data.refresh_token);
      return null;
    } catch (err) {
      console.error("Could not restore the session:", err?.status);
    }
  }
  userStore.logout();
  return "/app/employee-id";
};

let restoring = null;

// Runs once at start: unlocks the stored session, or sends the user to sign in with the ID prefilled.
export const restoreSessionGuard = async (to) => {
  const firstRun = !restoring;
  restoring ??= restoreSession();
  const redirect = await restoring;
  return firstRun && redirect && to.path !== redirect ? redirect : undefined;
};
