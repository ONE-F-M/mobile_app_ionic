import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import SetPasswordPage from "@/views/authentication/SetPasswordPage.vue";
import auth from "@/api/authentication";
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

const submitPassword = async (wrapper) => {
  await wrapper.find("input").setValue("password1");
  await wrapper.find("input").trigger("keyup.enter");
  await flushPromises();
  await wrapper.find("input").setValue("password1");
  await wrapper.find("input").trigger("keyup.enter");
  await flushPromises();
};

describe("SetPasswordPage.vue weak password rejection", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    useAuthStore().employeeId = "HR-EMP-TEST";
  });

  test("shows the password strength hint on the password step", () => {
    const wrapper = mountPage();
    expect(wrapper.find('[data-test="password-hint"]').text()).toBe(
      "auth.hint.password_strength",
    );
  });

  test("shows the server warning under the password field and does not sign in", async () => {
    auth.updatePassword.mockRejectedValue({
      status: 400,
      data: {
        error_code: "WEAK_PASSWORD",
        error: "",
        data: { feedback: { warning: "This is a very common password", suggestions: [] } },
      },
    });

    const wrapper = mountPage();
    await submitPassword(wrapper);

    expect(wrapper.find('[data-test="weak-password-error"]').text()).toBe(
      "This is a very common password",
    );
    expect(wrapper.find('[data-test="password-hint"]').exists()).toBe(true);
    expect(auth.userLogin).not.toHaveBeenCalled();
    expect(toast.showErrorToast).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  test("falls back to the translated message when there is no warning", async () => {
    auth.updatePassword.mockRejectedValue({
      status: 400,
      data: {
        error_code: "WEAK_PASSWORD",
        data: { feedback: { warning: "", suggestions: ["Add another word"] } },
      },
    });

    const wrapper = mountPage();
    await submitPassword(wrapper);

    expect(wrapper.find('[data-test="weak-password-error"]').text()).toBe(
      "auth.invalid.weak_password",
    );
    expect(auth.userLogin).not.toHaveBeenCalled();
    expect(toast.showErrorToast).not.toHaveBeenCalled();
  });

  test("other failures still show the error toast", async () => {
    auth.updatePassword.mockRejectedValue({
      status: 417,
      data: { message: "Expired", status_code: 417 },
    });

    const wrapper = mountPage();
    await submitPassword(wrapper);

    expect(toast.showErrorToast).toHaveBeenCalled();
    expect(wrapper.find('[data-test="weak-password-error"]').exists()).toBe(false);
  });
});
