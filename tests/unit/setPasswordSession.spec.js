import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import SetPasswordPage from "@/views/authentication/SetPasswordPage.vue";
import auth from "@/api/authentication";
import { useUserStore } from "@/store/user.js";
import { useAuthStore } from "@/store/auth.js";

const { router, toast } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn() },
  toast: { showErrorToast: vi.fn(), showSuccessToast: vi.fn() },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonSpinner: stub("IonSpinner"),
    IonInput: {
      name: "IonInput",
      props: ["modelValue"],
      emits: ["update:modelValue"],
      template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    onIonViewDidLeave: vi.fn(),
    useIonRouter: () => router,
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => toast }));
vi.mock("@/composable/usePushRegistration", () => ({
  usePushRegistration: () => ({ register: vi.fn().mockResolvedValue(undefined) }),
}));
vi.mock("@/api/authentication", () => ({
  default: { updatePassword: vi.fn(), userLogin: vi.fn() },
}));

const mountPage = () =>
  mount(SetPasswordPage, {
    global: {
      stubs: {
        Header: true,
        StepIndicator: true,
        HelloName: true,
        AutofillUsername: true,
        InputBox: { template: "<div><slot /></div>" },
      },
      mocks: { $t: (key) => key },
    },
  });

const setPassword = async (wrapper) => {
  await wrapper.find("input").setValue("NewPassw0rd!");
  await wrapper.find("input").trigger("keyup.enter");
  await flushPromises();
  await wrapper.find("input").setValue("NewPassw0rd!");
  await wrapper.find("input").trigger("keyup.enter");
  await flushPromises();
};

describe("SetPasswordPage.vue session after setting the password", () => {
  let userStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    userStore = useUserStore();
    vi.spyOn(userStore, "prefetchCheckins").mockResolvedValue();
    vi.spyOn(userStore, "prefetchLeaves").mockResolvedValue();
    vi.spyOn(userStore, "prefetchShifts").mockResolvedValue();
    vi.spyOn(userStore, "prefetchGeolocation").mockResolvedValue();
    const authStore = useAuthStore();
    authStore.employeeId = "HR-EMP-TEST";
    auth.updatePassword.mockResolvedValue({});
  });

  test("stores the refresh token returned by the sign-in", async () => {
    auth.userLogin.mockResolvedValue({
      data: {
        data: {
          name: "Test Employee",
          employee_id: "HR-EMP-TEST",
          token: "access-token",
          refresh_token: "refresh-token",
          endpoint_state: "enabled",
          shift_working: 1,
          enrolled: true,
        },
      },
    });

    await setPassword(mountPage());

    expect(userStore.token).toBe("access-token");
    expect(userStore.refreshToken).toBe("refresh-token");
    expect(userStore.prefetchCheckins).toHaveBeenCalledWith("HR-EMP-TEST");
    expect(router.push).toHaveBeenCalledWith("/app");
  });

  test("a failed sign-in shows the error toast and does not navigate", async () => {
    auth.userLogin.mockRejectedValue({ status: 500, data: { message: "Server error", status_code: 500 } });

    await setPassword(mountPage());

    expect(toast.showErrorToast).toHaveBeenCalled();
    expect(userStore.refreshToken).toBeFalsy();
    expect(router.push).not.toHaveBeenCalled();
  });
});
