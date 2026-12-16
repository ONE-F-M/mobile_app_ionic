import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import ShiftRequestCreatePage from "@/views/shifts/ShiftRequestCreatePage.vue";
import shiftsApi from "@/api/shifts.ts";
import { useUserStore } from "@/store/user.js";

const { router, toastController } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn() },
  toastController: { create: vi.fn() },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonSelect: stub("IonSelect"),
    IonTextarea: stub("IonTextarea"),
    IonPage: stub("IonPage"),
    IonRow: stub("IonRow"),
    IonSelectOption: stub("IonSelectOption"),
    IonCol: stub("IonCol"),
    IonInput: stub("IonInput"),
    IonSpinner: stub("IonSpinner"),
    IonText: stub("IonText"),
    IonLabel: stub("IonLabel"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    onIonViewWillEnter: vi.fn(),
    useIonRouter: () => router,
    toastController,
  };
});
vi.mock("vue-i18n", async () => {
  const en = (await import("@/locale/en/user/shifts.js")).default;
  const messages = { user: { shifts: en }, utils: { toast: { error: "Error!", success: "Success" } } };
  const t = (key) => key.split(".").reduce((node, part) => node?.[part], messages) ?? key;
  return { useI18n: () => ({ t }) };
});
vi.mock("@/components/common/PageHeader.vue", () => ({ default: { name: "PageHeader", template: "<div />" } }));
vi.mock("@/components/base/Datepicker.vue", () => ({ default: { name: "Datepicker", template: "<div />" } }));
vi.mock("@/composable/useDateHelper", async () => {
  const { default: dayjs } = await import("dayjs");
  return { default: () => ({ formatDate: () => "", dayjs }) };
});
vi.mock("@/api/shifts.ts", () => ({ default: { createShift: vi.fn() } }));

describe("ShiftRequestCreatePage.vue submit", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    toastController.create.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve() });
    const userStore = useUserStore();
    userStore.user = { employee_id: "HR-EMP-TEST" };
  });

  test("a refused shift request shows a translated title and the server reason for 5 seconds", async () => {
    shiftsApi.createShift.mockRejectedValue({ status: 500, data: { message: "error", error: "x" } });
    const wrapper = mount(ShiftRequestCreatePage, { global: { mocks: { $t: (key) => key } } });
    wrapper.vm.form.purpose = "Assign Day Off";
    wrapper.vm.form.from_date = new Date("2030-01-01");
    wrapper.vm.form.to_date = new Date("2030-01-02");

    await wrapper.find("button.submit-button").trigger("click");
    await flushPromises();

    expect(shiftsApi.createShift).toHaveBeenCalledTimes(1);
    expect(toastController.create).toHaveBeenCalledTimes(1);
    const options = toastController.create.mock.calls[0][0];
    expect(options.header).toBe("Could not save the shift request");
    expect(options.header).not.toBe("error");
    expect(options.message).toBe("x");
    expect(options.duration).toBe(5000);
  });
});
