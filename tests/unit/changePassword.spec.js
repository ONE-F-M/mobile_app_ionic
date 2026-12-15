import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import ChangePasswordPage from "@/views/user/ChangePasswordPage.vue";
import auth from "@/api/authentication";
import { useUserStore } from "@/store/user.js";

const { router, toast } = vi.hoisted(() => ({
  router: {
    back: vi.fn(),
    push: vi.fn(),
    navigate: vi.fn(),
    replace: vi.fn(),
    canGoBack: vi.fn(),
  },
  toast: { showErrorToast: vi.fn(), showSuccessToast: vi.fn() },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonSpinner: stub("IonSpinner"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    IonInput: {
      name: "IonInput",
      props: ["modelValue", "type"],
      emits: ["update:modelValue"],
      template:
        '<div><input :type="type" :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" /><slot /></div>',
    },
    onIonViewDidLeave: vi.fn(),
    useIonRouter: () => router,
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => toast }));
vi.mock("@/api/authentication", () => ({
  default: { updateOwnPassword: vi.fn(), userLogin: vi.fn() },
}));

const mountPage = () =>
  mount(ChangePasswordPage, {
    global: {
      stubs: { Header: true },
      mocks: { $t: (key) => key },
    },
  });

const fillAndSave = async (wrapper) => {
  const inputs = wrapper.findAll("input");
  await inputs[0].setValue("OldPassw0rd!");
  await inputs[1].setValue("NewPassw0rd!");
  await inputs[2].setValue("NewPassw0rd!");
  await wrapper.find("form").trigger("submit");
  await flushPromises();
};

describe("ChangePasswordPage.vue", () => {
  let userStore;

  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    userStore = useUserStore();
    userStore.user = { employee_id: "HR-EMP-TEST" };
    router.canGoBack.mockReturnValue(true);
  });

  test("success signs in again and stores the new token and refresh token", async () => {
    auth.updateOwnPassword.mockResolvedValue({});
    auth.userLogin.mockResolvedValue({
      data: {
        data: {
          name: "Test Employee",
          employee_id: "HR-EMP-TEST",
          token: "new-access-token",
          refresh_token: "new-refresh-token",
          endpoint_state: "enabled",
          shift_working: 1,
        },
      },
    });

    await fillAndSave(mountPage());

    expect(auth.updateOwnPassword).toHaveBeenCalledWith({
      current_password: "OldPassw0rd!",
      new_password: "NewPassw0rd!",
    });
    expect(auth.userLogin).toHaveBeenCalledWith({
      employee_id: "HR-EMP-TEST",
      password: "NewPassw0rd!",
    });
    expect(userStore.token).toBe("new-access-token");
    expect(userStore.refreshToken).toBe("new-refresh-token");
    expect(toast.showSuccessToast).toHaveBeenCalledWith("user.profile.change_password.success");
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  test("success opens Profile when the page was opened from a link with nothing to go back to", async () => {
    router.canGoBack.mockReturnValue(false);
    auth.updateOwnPassword.mockResolvedValue({});
    auth.userLogin.mockResolvedValue({
      data: { data: { token: "new-access-token", refresh_token: "new-refresh-token" } },
    });

    await fillAndSave(mountPage());

    expect(router.replace).toHaveBeenCalledWith("/app/profile");
    expect(router.back).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  test("WRONG_CURRENT_PASSWORD shows under the current password field and keeps the values", async () => {
    auth.updateOwnPassword.mockRejectedValue({
      status: 400,
      data: {
        message: "Wrong Password",
        status_code: 400,
        error: "Your current password is incorrect.",
        error_code: "WRONG_CURRENT_PASSWORD",
      },
    });

    const wrapper = mountPage();
    await fillAndSave(wrapper);

    const errors = wrapper.findAll(".field-error");
    expect(errors).toHaveLength(1);
    expect(errors[0].text()).toBe("user.profile.change_password.wrong_current");
    // The error sits in the same block as the current password input, the first one.
    expect(wrapper.findAll(".field")[0].find(".field-error").exists()).toBe(true);
    expect(wrapper.findAll("input")[0].element.value).toBe("OldPassw0rd!");
    expect(auth.userLogin).not.toHaveBeenCalled();
    expect(toast.showErrorToast).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
    expect(router.back).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });
});
