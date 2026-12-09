import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import VerificationMethodPage from "@/views/authentication/VerificationMethodPage.vue";
import VerifyOtpCodePage from "@/views/authentication/VerifyOtpCodePage.vue";
import auth from "@/api/authentication";

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonRadio: stub("IonRadio"),
    IonRadioGroup: stub("IonRadioGroup"),
    IonRow: stub("IonRow"),
    IonText: stub("IonText"),
    IonButton: { name: "IonButton", props: ["disabled"], template: "<div><slot /></div>" },
    onIonViewDidLeave: vi.fn(),
    useIonRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
  };
});
vi.mock("vue-router", () => ({ useRoute: () => ({ query: {} }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/api/authentication", () => ({
  default: { forgotPassword: vi.fn(), verifyOtp: vi.fn() },
}));
vi.mock("@/composable/toast.js", () => ({
  useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}));

const mountPage = async (page) => {
  const wrapper = mount(page, {
    global: {
      mocks: { $t: (key) => key },
      stubs: {
        Header: true,
        HelloName: true,
        StepIndicator: true,
        InputBox: { template: "<div><slot /></div>" },
      },
    },
  });
  await flushPromises();
  return wrapper;
};

const nextButton = (wrapper) => wrapper.findComponent({ name: "IonButton" });

describe("forgot password code requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    auth.forgotPassword.mockReturnValue(new Promise(() => {}));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  test("Next sends one request while it is running and the button is disabled", async () => {
    const wrapper = await mountPage(VerificationMethodPage);

    for (let i = 0; i < 3; i++) {
      await nextButton(wrapper).trigger("click");
    }
    await flushPromises();

    expect(auth.forgotPassword).toHaveBeenCalledTimes(1);
    expect(nextButton(wrapper).props("disabled")).toBe(true);
  });

  test("Next is enabled again once the request fails", async () => {
    auth.forgotPassword.mockRejectedValue({ data: { message: "failed" } });
    const wrapper = await mountPage(VerificationMethodPage);

    await nextButton(wrapper).trigger("click");
    await flushPromises();

    expect(nextButton(wrapper).props("disabled")).toBe(false);

    await nextButton(wrapper).trigger("click");
    await flushPromises();

    expect(auth.forgotPassword).toHaveBeenCalledTimes(2);
  });

  test("Resend sends one request however many times it is tapped", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    const wrapper = await mountPage(VerifyOtpCodePage);

    vi.advanceTimersByTime(120 * 1000);
    await wrapper.vm.$nextTick();

    const link = wrapper.find(".resend-code-wrapper a");
    expect(link.exists()).toBe(true);

    for (let i = 0; i < 3; i++) {
      await link.trigger("click");
    }
    await flushPromises();

    expect(auth.forgotPassword).toHaveBeenCalledTimes(1);
  });
});
