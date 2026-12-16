import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import dayjs from "dayjs";
import LeavesListPage from "@/views/leaves/LeavesListPage.vue";
import leave from "@/api/leave";
import { useUserStore } from "@/store/user.js";

const { toast, viewWillEnter } = vi.hoisted(() => ({
  toast: { showErrorToast: vi.fn(), showSuccessToast: vi.fn() },
  viewWillEnter: { handler: null },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonButton: stub("IonButton"),
    IonContent: stub("IonContent"),
    IonHeader: stub("IonHeader"),
    IonPage: stub("IonPage"),
    IonText: stub("IonText"),
    IonSegment: stub("IonSegment"),
    IonSegmentButton: stub("IonSegmentButton"),
    IonRow: stub("IonRow"),
    IonLabel: stub("IonLabel"),
    IonModal: stub("IonModal"),
    IonInput: stub("IonInput"),
    IonCol: stub("IonCol"),
    IonCheckbox: stub("IonCheckbox"),
    IonRefresher: stub("IonRefresher"),
    IonRefresherContent: stub("IonRefresherContent"),
    useIonRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    onIonViewWillEnter: (handler) => {
      viewWillEnter.handler = handler;
    },
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast.js", () => ({ useCustomToast: () => toast }));
vi.mock("@/api/leave", () => ({
  default: { types: vi.fn(), getLeavesList: vi.fn() },
}));

const LEAVE = {
  name: "HR-LAP-TEST-1",
  leave_type: "Annual Leave",
  workflow_state: "Open",
  from_date: "2026-01-01",
  to_date: "2026-01-02",
  posting_date: "2026-01-01",
};

const mountPage = () =>
  mount(LeavesListPage, {
    global: {
      mocks: { $t: (key) => key },
      stubs: { PageHeader: true, Datepicker: true },
    },
  });

const pull = async (wrapper) => {
  const event = { target: { complete: vi.fn() } };
  wrapper.findComponent({ name: "IonRefresher" }).vm.$emit("ionRefresh", event);
  await flushPromises();
  return event;
};

describe("LeavesListPage.vue pull to refresh", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    const userStore = useUserStore();
    userStore.user = { employee_id: "HR-EMP-TEST" };
    leave.types.mockResolvedValue({ data: { data: {} } });
    leave.getLeavesList.mockResolvedValue({ data: { data: { my_leaves: [LEAVE], reports_to: [] } } });
  });

  test("fetches again even when the cache is fresh, then completes the refresher", async () => {
    const userStore = useUserStore();
    userStore.cachedLeavesList = { my_leaves: [LEAVE], reports_to: [] };
    userStore.cachedLeavesFrom = dayjs().subtract(1, "year").format("YYYY-MM-DD");
    userStore.cachedLeavesTo = dayjs().format("YYYY-MM-DD");
    userStore.cachedLeavesType = "";
    userStore.cachedLeavesStatus = "";
    userStore.lastLeavesFetch = Date.now();

    const wrapper = mountPage();
    const event = await pull(wrapper);

    expect(leave.getLeavesList).toHaveBeenCalledTimes(1);
    expect(event.target.complete).toHaveBeenCalledTimes(1);
  });

  test("completes the refresher, keeps the old list and shows the error toast when the fetch rejects", async () => {
    const wrapper = mountPage();
    await viewWillEnter.handler();
    await flushPromises();
    expect(wrapper.vm.myLeaves).toHaveLength(1);

    leave.getLeavesList.mockRejectedValue({ data: { message: "Network Error" } });
    const event = await pull(wrapper);

    expect(event.target.complete).toHaveBeenCalledTimes(1);
    expect(toast.showErrorToast).toHaveBeenCalled();
    expect(wrapper.vm.myLeaves).toHaveLength(1);
  });
});
