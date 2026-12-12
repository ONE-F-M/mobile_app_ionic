import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import ProfilePage from "@/views/user/ProfilePage.vue";
import { useUserStore } from "@/store/user.js";
import enProfile from "@/locale/en/user/profile.js";
import arProfile from "@/locale/ar/user/profile.js";

const { router, showConfirm, unregister } = vi.hoisted(() => ({
  router: { navigate: vi.fn() },
  showConfirm: vi.fn(),
  unregister: vi.fn(),
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonIcon: stub("IonIcon"),
    IonSelect: stub("IonSelect"),
    IonSelectOption: stub("IonSelectOption"),
    IonModal: stub("IonModal"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    createAnimation: vi.fn(),
    onIonViewWillEnter: vi.fn(),
    useIonRouter: () => router,
  };
});
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key) => key, locale: { value: "en" } }),
}));
vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => "web", isNativePlatform: () => false },
}));
vi.mock("@capacitor/app", () => ({ App: { getInfo: vi.fn() } }));
vi.mock("@/components/Header.vue", () => ({ default: { template: "<div><slot /></div>" } }));
vi.mock("@/components/icon/PenIcon.vue", () => ({ default: { template: "<span />" } }));
vi.mock("@/api/profile", () => ({
  default: { getUserProfile: vi.fn(), updateProfileImage: vi.fn() },
}));
vi.mock("@/store/lang.js", () => ({ useLangStore: () => ({ lang: "en", setLang: vi.fn() }) }));
vi.mock("@/composable/toast", () => ({
  useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}));
vi.mock("@/composable/useDisplayImage", () => ({
  default: () => ({ formatImageUrl: (url) => url }),
}));
vi.mock("@/composable/usePushRegistration", () => ({ usePushRegistration: () => ({ unregister }) }));
vi.mock("@/composable/useFileAttachment", () => ({ useFileAttachment: () => ({ pickPhoto: vi.fn() }) }));
vi.mock("@/composable/useDebugMenu", () => ({ useDebugMenu: () => ({ onVersionTap: vi.fn() }) }));
vi.mock("@/utils/resizeImage.js", () => ({ resizeDataUrl: vi.fn() }));
vi.mock("@/composable/useConfirmAlert", () => ({ useConfirmAlert: () => ({ showConfirm }) }));

const tapLogout = async (wrapper) => {
  await wrapper.find("button.logout-button").trigger("click");
  await flushPromises();
};

describe("ProfilePage.vue logout confirm", () => {
  let userStore;
  let logout;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    userStore = useUserStore();
    logout = vi.spyOn(userStore, "logout").mockImplementation(() => {});
  });

  const mountPage = () =>
    mount(ProfilePage, { global: { mocks: { $t: (key) => key } } });

  test("tapping Logout asks first, with the logout_confirm texts", async () => {
    showConfirm.mockResolvedValue(false);
    const wrapper = mountPage();

    await tapLogout(wrapper);

    expect(showConfirm).toHaveBeenCalledWith(
      "user.profile.logout_confirm.header",
      "user.profile.logout_confirm.message",
      "user.profile.logout",
      "user.profile.logout_confirm.cancel"
    );
  });

  test("cancel leaves the user store and navigation untouched", async () => {
    showConfirm.mockResolvedValue(false);
    const wrapper = mountPage();

    await tapLogout(wrapper);

    expect(logout).not.toHaveBeenCalled();
    expect(unregister).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  test("confirm logs out as before", async () => {
    showConfirm.mockResolvedValue(true);
    const wrapper = mountPage();

    await tapLogout(wrapper);

    expect(unregister).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith("/app/select-language", "root");
  });
});

describe("logout_confirm translations", () => {
  test("English and Arabic both define header, message and cancel", () => {
    for (const locale of [enProfile, arProfile]) {
      for (const key of ["header", "message", "cancel"]) {
        expect(locale.logout_confirm[key]).toBeTruthy();
      }
    }
    expect(arProfile.logout_confirm.header).toMatch(/[\u0600-\u06FF]/);
    expect(arProfile.logout_confirm.message).toMatch(/[\u0600-\u06FF]/);
    expect(arProfile.logout_confirm.cancel).toMatch(/[\u0600-\u06FF]/);
  });
});
