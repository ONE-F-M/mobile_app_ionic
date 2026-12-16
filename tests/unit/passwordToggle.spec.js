import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LoginPage from "@/views/authentication/LoginPage.vue";
import SetPasswordPage from "@/views/authentication/SetPasswordPage.vue";
import ChangePasswordPage from "@/views/user/ChangePasswordPage.vue";
import en from "@/locale/en/auth.js";
import ar from "@/locale/ar/auth.js";

const { router, leaveCallbacks, IonButton } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn() },
  leaveCallbacks: [],
  // Behaves like Ionic 7's ion-button: aria-label is copied to the inner native
  // button once, when the component first renders, and never again. Only a new
  // component instance (a changed :key) picks up a new label.
  IonButton: {
    name: "IonButton",
    inheritAttrs: false,
    data() {
      return { innerLabel: undefined };
    },
    mounted() {
      this.innerLabel = this.$attrs["aria-label"];
    },
    computed: {
      rest() {
        const { "aria-label": _ignored, ...others } = this.$attrs;
        return others;
      },
    },
    template: '<button v-bind="rest" :aria-label="innerLabel"><slot /></button>',
  },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonSpinner: stub("IonSpinner"),
    IonButton,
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
  default: { updatePassword: vi.fn(), updateOwnPassword: vi.fn(), userLogin: vi.fn() },
}));

// Resolve auth.* keys against the real English file so the label text is checked too.
const $t = (key) =>
  key
    .replace(/^auth\./, "")
    .split(".")
    .reduce((node, part) => node?.[part], en) ?? key;

// The stub copies its label in mounted(), so wait one render before asserting.
const mountPage = async (page) => {
  leaveCallbacks.length = 0;
  const wrapper = mount(page, {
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
  await flushPromises();
  return wrapper;
};

const tap = async (button) => {
  await button.trigger("click");
  await flushPromises();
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
      const wrapper = await mountPage(LoginPage);
      const input = () => wrapper.find("input");
      const button = () => wrapper.find("button.password-toggle");

      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");

      await tap(button());
      expect(input().element.type).toBe("text");
      expect(button().attributes("aria-label")).toBe("Hide password");

      await tap(button());
      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");
    });

    test("the inner button says Hide password after one tap", async () => {
      const wrapper = await mountPage(LoginPage);
      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe(
        "Hide password",
      );
    });

    test("is hidden again after leaving the screen", async () => {
      const wrapper = await mountPage(LoginPage);
      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("input").element.type).toBe("text");

      leave();
      await flushPromises();

      expect(wrapper.find("input").element.type).toBe("password");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");
    });
  });

  describe("SetPasswordPage.vue", () => {
    test("password field toggles on and off", async () => {
      const wrapper = await mountPage(SetPasswordPage);
      const input = () => wrapper.find("input");
      const button = () => wrapper.find("button.password-toggle");

      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");

      await tap(button());
      expect(input().element.type).toBe("text");
      expect(button().attributes("aria-label")).toBe("Hide password");

      await tap(button());
      expect(input().element.type).toBe("password");
      expect(button().attributes("aria-label")).toBe("Show password");
    });

    test("the inner button of the password field says Hide password after one tap", async () => {
      const wrapper = await mountPage(SetPasswordPage);
      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe(
        "Hide password",
      );
    });

    test("the inner button of the confirm field says Hide password after one tap", async () => {
      const wrapper = await mountPage(SetPasswordPage);
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();

      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");
      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe(
        "Hide password",
      );
      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");
    });

    test("confirm field has its own toggle, independent of the first", async () => {
      const wrapper = await mountPage(SetPasswordPage);
      await tap(wrapper.find("button.password-toggle")); // show first field
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();

      // Now on the confirm step: it starts hidden even though the first field was shown.
      expect(wrapper.find("input").element.type).toBe("password");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Show password");

      await tap(wrapper.find("button.password-toggle"));
      expect(wrapper.find("input").element.type).toBe("text");
      expect(wrapper.find("button.password-toggle").attributes("aria-label")).toBe("Hide password");
    });

    test("both fields are hidden again after leaving the screen", async () => {
      const wrapper = await mountPage(SetPasswordPage);
      await tap(wrapper.find("button.password-toggle"));
      await wrapper.find("input").setValue("NewPassw0rd!");
      await wrapper.find("input").trigger("keyup.enter");
      await flushPromises();
      await tap(wrapper.find("button.password-toggle"));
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

  describe("ChangePasswordPage.vue", () => {
    test("each of the three inner buttons says Hide password after one tap, Show password after two", async () => {
      const wrapper = await mountPage(ChangePasswordPage);
      const buttons = () => wrapper.findAll("button.password-toggle");
      const inputs = () => wrapper.findAll("input");

      expect(buttons()).toHaveLength(3);

      for (let index = 0; index < 3; index += 1) {
        expect(buttons()[index].attributes("aria-label")).toBe("Show password");

        await tap(buttons()[index]);
        expect(inputs()[index].element.type).toBe("text");
        expect(buttons()[index].attributes("aria-label")).toBe("Hide password");

        await tap(buttons()[index]);
        expect(inputs()[index].element.type).toBe("password");
        expect(buttons()[index].attributes("aria-label")).toBe("Show password");

        // Tap once more and leave it shown: the other fields must not be affected.
        await tap(buttons()[index]);
        expect(buttons()[index].attributes("aria-label")).toBe("Hide password");
      }

      expect(buttons().map((b) => b.attributes("aria-label"))).toEqual([
        "Hide password",
        "Hide password",
        "Hide password",
      ]);
    });
  });
});
