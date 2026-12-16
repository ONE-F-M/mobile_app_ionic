import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import EmployeeId from "@/views/authentication/EmployeeId.vue";
import { useAuthStore } from "@/store/auth.js";
import authApi from "@/api/authentication";

const { enterHooks, userStore } = vi.hoisted(() => ({
  enterHooks: [],
  userStore: { user: null, token: null, logout: () => {} },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonRow: stub("IonRow"),
    IonPage: stub("IonPage"),
    IonContent: stub("IonContent"),
    IonText: stub("IonText"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    IonInput: {
      name: "IonInput",
      props: ["modelValue"],
      emits: ["update:modelValue"],
      template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
    },
    createAnimation: vi.fn(),
    useIonRouter: () => ({ push: vi.fn() }),
    onIonViewWillEnter: (fn) => enterHooks.push(fn),
    onIonViewDidLeave: vi.fn(),
  };
});
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key) => key, locale: { value: "en" } }),
}));
vi.mock("@/api/authentication", () => ({ default: { getUserEnrollment: vi.fn() } }));
vi.mock("@/store/user", () => ({ useUserStore: () => userStore }));
vi.mock("@/components/Header.vue", () => ({ default: { template: "<div><slot /></div>" } }));
vi.mock("@/components/InputBox.vue", () => ({ default: { template: "<div><slot /></div>" } }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => ({ showErrorToast: vi.fn() }) }));

const afterCancelledCheck = async () => {
  useAuthStore().setLastEmployeeId("EMP0001");
  const wrapper = mount(EmployeeId, { global: { mocks: { $t: (key) => key } } });
  enterHooks.forEach((fn) => fn());
  await flushPromises();
  return wrapper;
};

const pressNext = async (wrapper, id) => {
  await wrapper.find("input").setValue(id);
  await wrapper.find("button.login-wrapper-next").trigger("click");
  await flushPromises();
};

describe("EmployeeId.vue after a cancelled biometric check", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    enterHooks.length = 0;
    userStore.user = { name: "EMP-1" };
    userStore.token = null;
    userStore.logout = vi.fn();
    authApi.getUserEnrollment.mockResolvedValue({
      data: { data: { registered: true, employee_name: "Name", employee_name_ar: "اسم" } },
    });
  });

  test("a different ID clears the previous user before sign-in", async () => {
    const wrapper = await afterCancelledCheck();
    await pressNext(wrapper, "EMP0002");

    expect(userStore.logout).toHaveBeenCalledTimes(1);
    expect(useAuthStore().employeeId).toBe("EMP0002");
  });

  test("the same ID keeps the saved sign-in", async () => {
    const wrapper = await afterCancelledCheck();
    await pressNext(wrapper, "EMP0001");

    expect(userStore.logout).not.toHaveBeenCalled();
    expect(useAuthStore().employeeId).toBe("EMP0001");
  });

  test("a signed-in user with a token is not logged out", async () => {
    userStore.token = "Bearer access";
    const wrapper = await afterCancelledCheck();
    await pressNext(wrapper, "EMP0002");

    expect(userStore.logout).not.toHaveBeenCalled();
  });
});
