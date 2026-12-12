import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LoginPage from "@/views/authentication/LoginPage.vue";
import SetPasswordPage from "@/views/authentication/SetPasswordPage.vue";
import en from "@/locale/en/auth.js";
import ar from "@/locale/ar/auth.js";

const { router, leaveCallbacks } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn() },
  leaveCallbacks: [],
}));

const IonButton = { name: "IonButton", template: "<button><slot /></button>" };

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
    onIonViewDidLeave: (callback) => {
      leaveCallbacks.push(callback);
    },
    onIonViewDidEnter: vi.fn(),
    toastController: { create: vi.fn() },
    useIonRouter: () => router,
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast.js", () => ({
  useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}));
vi.mock("@/composable/usePushRegistration", () => ({
  usePushRegistration: () => ({ register: vi.fn() }),
}));
vi.mock("@/api/authentication", () => ({
  default: { updatePassword: vi.fn(), userLogin: vi.fn() },
}));

// Resolve auth.* keys against the real English file so the label text is checked too.
const $t = (key) =>
  key
    .replace(/^auth\./, "")
    .split(".")
    .reduce((node, part) => node?.[part], en) ?? key;

const mountPage = (page) => {
  leaveCallbacks.length = 0;
  return mount(page, {
    global: {
      components: { IonButton },
      stubs: {
        Header: true,
        StepIndicator: true,
        HelloName: true,
        AutofillUsername: true,
        InputBox: { template: "<div><slot /></div>" },
      },
      mocks: { $t },
    },
  });
};

const leave = () => leaveCallbacks.forEach((callback) => callback());

describe("password show/hide toggle", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  test("translation keys exist in English and Arabic", () => {
    expect(en.action.show_password).toBe("Show password");
    expect(en.action.hide_password).toBe("Hide password");
    expect(ar.action.show_password).toBeTruthy();
    expect(ar.action.hide_password).toBeTruthy();
  });

  describe("LoginPage.vue", () => {
    test("starts hidden, tapping shows the password and tapping again hides it", async () => {
      const wrapper = mountPage(LoginPage);
      const input = () => wrapper.find("input");
      const button = () => wrapper.find("button.password-toggle");

      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");

      await button().trigger("click");
      expect(input().element.type).toBe("text");
      expect(button().attributes("aria-label")).toBe("Hide password");

      await button().trigger("click");
      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");
    });

    test("is hidden again after leaving the screen", async () => {
      const wrapper = mountPage(LoginPage);
      await wrapper.find("button.password-toggle").trigger("click");
      expect(wrapper.find("input").element.type).toBe("text");

      leave();
      await flushPromises();

      expect(wrapper.find("input").element.type).toBe("password");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");
    });
  });

  describe("SetPasswordPage.vue", () => {
    test("password field toggles on and off", async () => {
      const wrapper = mountPage(SetPasswordPage);
      const input = () => wrapper.find("input");
      const button = () => wrapper.find("button.password-toggle");

      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");

      await button().trigger("click");
      expect(input().element.type).toBe("text");
      expect(button().attributes("aria-label")).toBe("Hide password");

      await button().trigger("click");
      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");
    });

    test("confirm field has its own toggle, independent of the first", async () => {
      const wrapper = mountPage(SetPasswordPage);
      await wrapper.find("button.password-toggle").trigger("click"); // show first field
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();

      // Now on the confirm step: it starts hidden even though the first field was shown.
      expect(wrapper.find("input").element.type).toBe("password");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");

      await wrapper.find("button.password-toggle").trigger("click");
      expect(wrapper.find("input").element.type).toBe("text");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Hide password");
    });

    test("both fields are hidden again after leaving the screen", async () => {
      const wrapper = mountPage(SetPasswordPage);
      await wrapper.find("button.password-toggle").trigger("click");
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();
      await wrapper.find("button.password-toggle").trigger("click");
      expect(wrapper.find("input").element.type).toBe("text");

      leave();
      await flushPromises();

      // Leaving resets to the first step with both toggles off.
      expect(wrapper.find("input").element.type).toBe("password");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();
      expect(wrapper.find("input").element.type).toBe("password");
    });
  });
});
