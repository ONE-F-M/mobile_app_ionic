import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import EmployeeId from "@/views/authentication/EmployeeId.vue";
import { useAuthStore } from "@/store/auth.js";
import enAuth from "@/locale/en/auth.js";
import arAuth from "@/locale/ar/auth.js";

const { enterHooks, leaveHooks } = vi.hoisted(() => ({ enterHooks: [], leaveHooks: [] }));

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
    onIonViewDidLeave: (fn) => leaveHooks.push(fn),
  };
});
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key) => key, locale: { value: "en" } }),
}));
vi.mock("@/api/authentication", () => ({ default: { getUserEnrollment: vi.fn() } }));
vi.mock("@/components/Header.vue", () => ({ default: { template: "<div><slot /></div>" } }));
vi.mock("@/components/InputBox.vue", () => ({ default: { template: "<div><slot /></div>" } }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => ({ showErrorToast: vi.fn() }) }));

const mountPage = () => mount(EmployeeId, { global: { mocks: { $t: (key) => key } } });
const enterPage = async () => {
  enterHooks.forEach((fn) => fn());
  await flushPromises();
};

describe("auth store keeps the last employee ID", () => {
  beforeEach(() => setActivePinia(createPinia()));

  test("reset() on logout keeps lastEmployeeId", () => {
    const authStore = useAuthStore();
    authStore.setEmployeeId("EMP0002");
    authStore.setLastEmployeeId("EMP0001");

    authStore.reset();

    expect(authStore.employeeId).toBeNull();
    expect(authStore.lastEmployeeId).toBe("EMP0001");
  });

  test("clearLastEmployeeId removes it", () => {
    const authStore = useAuthStore();
    authStore.setLastEmployeeId("EMP0001");
    authStore.clearLastEmployeeId();
    expect(authStore.lastEmployeeId).toBeNull();
  });
});

describe("EmployeeId.vue remembers the last ID", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    enterHooks.length = 0;
    leaveHooks.length = 0;
  });

  test("prefills the last ID, Next is enabled and the link shows", async () => {
    useAuthStore().setLastEmployeeId("EMP0001");
    const wrapper = mountPage();
    await enterPage();

    expect(wrapper.find("input").element.value).toBe("EMP0001");
    expect(wrapper.find("button.login-wrapper-next").attributes("disabled")).toBeUndefined();
    expect(wrapper.find("button.use-different-id").text()).toBe("auth.action.use_different_id");
  });

  test("without a stored ID the field is empty and there is no link", async () => {
    const wrapper = mountPage();
    await enterPage();

    expect(wrapper.find("input").element.value).toBe("");
    expect(wrapper.find("button.use-different-id").exists()).toBe(false);
  });

  test("Use a different ID empties the field and the stored ID", async () => {
    const authStore = useAuthStore();
    authStore.setLastEmployeeId("EMP0001");
    const wrapper = mountPage();
    await enterPage();

    await wrapper.find("button.use-different-id").trigger("click");
    await flushPromises();

    expect(wrapper.find("input").element.value).toBe("");
    expect(authStore.lastEmployeeId).toBeNull();
    expect(wrapper.find("button.use-different-id").exists()).toBe(false);
    expect(wrapper.find("button.login-wrapper-next").attributes("disabled")).toBeDefined();
  });

  test("leaving keeps the field when a last ID exists", async () => {
    useAuthStore().setLastEmployeeId("EMP0001");
    const wrapper = mountPage();
    await enterPage();

    leaveHooks.forEach((fn) => fn());
    await flushPromises();

    expect(wrapper.find("input").element.value).toBe("EMP0001");
  });

  test("leaving clears a typed ID when no last ID exists", async () => {
    const wrapper = mountPage();
    await enterPage();
    await wrapper.find("input").setValue("EMP0009");

    leaveHooks.forEach((fn) => fn());
    await flushPromises();

    expect(wrapper.find("input").element.value).toBe("");
  });
});

describe("use_different_id translation", () => {
  test("English and Arabic both define it", () => {
    expect(enAuth.action.use_different_id).toBeTruthy();
    expect(arAuth.action.use_different_id).toMatch(/[\u0600-\u06FF]/);
  });
});
