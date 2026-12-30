import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LeaveCreatePage from "@/views/leaves/LeaveCreatePage.vue";
import leaveApi from "@/api/leave";
import { useUserStore } from "@/store/user.js";

const { router, showErrorToast } = vi.hoisted(() => ({
  router: { back: vi.fn(), push: vi.fn(), replace: vi.fn(), canGoBack: vi.fn() },
  showErrorToast: vi.fn(),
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
    IonItem: stub("IonItem"),
    IonSearchbar: stub("IonSearchbar"),
    IonList: stub("IonList"),
    IonTitle: stub("IonTitle"),
    IonToolbar: stub("IonToolbar"),
    IonModal: stub("IonModal"),
    IonHeader: stub("IonHeader"),
    IonButton: { name: "IonButton", template: "<button><slot /></button>" },
    onIonViewWillEnter: vi.fn(),
    useIonRouter: () => router,
    actionSheetController: { create: vi.fn() },
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/components/common/PageHeader.vue", () => ({ default: { name: "PageHeader", template: "<div />" } }));
vi.mock("@/components/base/Datepicker.vue", () => ({ default: { name: "Datepicker", template: "<div />" } }));
vi.mock("@/composable/useFileAttachment", () => ({ useFileAttachment: () => ({ pickPhoto: vi.fn() }) }));
vi.mock("@/composable/useDateHelper", async () => {
  const { default: dayjs } = await import("dayjs");
  return { default: () => ({ formatDate: () => "", dayjs }) };
});
vi.mock("@/composable/toast", () => ({ useCustomToast: () => ({ showErrorToast }) }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => ({ showErrorToast }) }));
vi.mock("@/api/leave", () => ({
  default: {
    createLeave: vi.fn(),
    balance: vi.fn(),
    types: vi.fn(),
    getEmployee_reliever_permission: vi.fn(),
    getEmployeesList: vi.fn(),
  },
}));

const mountWithFilledForm = async (remainingLeaves) => {
  leaveApi.balance.mockResolvedValue({
    data: { data: { leave_type: "Sick Leave", remaining_leaves: remainingLeaves } },
  });
  const wrapper = mount(LeaveCreatePage, { global: { mocks: { $t: (key) => key } } });
  wrapper.vm.selectedLeaveType = "Sick Leave";
  wrapper.vm.selectedReason = "Medical";
  wrapper.vm.selectedDates.from_date = new Date("2030-01-01");
  wrapper.vm.selectedDates.resumption_date = new Date("2030-01-06");
  await flushPromises();
  return wrapper;
};

describe("LeaveCreatePage.vue submit", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    const userStore = useUserStore();
    userStore.user = { employee_id: "HR-EMP-TEST" };
  });

  test("a balance lower than the days asked shows the toast and the button stops spinning", async () => {
    const wrapper = await mountWithFilledForm(1);

    await wrapper.vm.onSubmit();
    await flushPromises();

    expect(showErrorToast).toHaveBeenCalledWith("utils.toast.not_enough_leaves");
    expect(leaveApi.createLeave).not.toHaveBeenCalled();
    expect(wrapper.vm.isLoading).toBe(false);
  });

  test("a leave refused by the server shows its reason and the button stops spinning", async () => {
    leaveApi.createLeave.mockRejectedValue({
      status: 400,
      data: { message: "Leave Not Allowed", error: "Please ensure that a Reliever is set", status_code: 400 },
    });
    const wrapper = await mountWithFilledForm(30);

    await wrapper.vm.onSubmit();
    await flushPromises();

    expect(leaveApi.createLeave).toHaveBeenCalledTimes(1);
    expect(showErrorToast).toHaveBeenCalledWith("Leave Not Allowed", "Please ensure that a Reliever is set", 400);
    expect(wrapper.vm.isLoading).toBe(false);
  });
});
