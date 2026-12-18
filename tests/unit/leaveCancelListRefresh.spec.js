import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LeaveDetailsPage from "@/views/leaves/LeaveDetailsPage.vue";
import { useUserStore } from "@/store/user";

const routerPush = vi.fn();
const routerBack = vi.fn();
const routerReplace = vi.fn();
const alertOptions = [];
let viewWillEnter;

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonPage: stub("IonPage"),
    IonRow: stub("IonRow"),
    IonCol: stub("IonCol"),
    IonModal: stub("IonModal"),
    IonSpinner: stub("IonSpinner"),
    IonButton: { name: "IonButton", emits: ["click"], template: "<button @click=\"$emit('click')\"><slot /></button>" },
    alertController: {
      create: vi.fn(async (options) => {
        alertOptions.push(options);
        return { present: vi.fn() };
      }),
    },
    onIonViewWillEnter: (callback) => {
      viewWillEnter = callback;
    },
    useIonRouter: () => ({ push: routerPush, back: routerBack, canGoBack: () => true, replace: routerReplace }),
  };
});
vi.mock("vue-router", () => ({ useRoute: () => ({ params: { id: "HR-LAP-2026-00001" } }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast", () => ({ useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }));
vi.mock("@/api/leave", () => ({
  default: {
    details: vi.fn(async () => ({ data: { data: { name: "HR-LAP-2026-00001", can_cancel: 1 } } })),
    profDocument: vi.fn(async () => ({ data: { data: { content: "" } } })),
    cancelLeave: vi.fn(async () => ({ data: { data: { status: "Cancelled" } } })),
  },
}));

describe("LeaveDetailsPage.vue cancel", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    routerPush.mockClear();
    routerBack.mockClear();
    routerReplace.mockClear();
    alertOptions.length = 0;
  });

  test("goes back only after the leaves cache holds the cancelled leave", async () => {
    const userStore = useUserStore();
    userStore.user = { employee_id: "EMP-1" };
    let finishPrefetch;
    userStore.prefetchLeaves = vi.fn(() => new Promise((resolve) => { finishPrefetch = resolve; }));

    const wrapper = mount(LeaveDetailsPage, {
      global: { stubs: { PageHeader: true, IconLeave: true }, mocks: { $t: (key) => key, $route: { params: { id: "HR-LAP-2026-00001" } } } },
    });
    await viewWillEnter();
    await flushPromises();

    const cancelButton = wrapper.findAll("button").find((button) => button.text().includes("cancel"));
    await cancelButton.trigger("click");
    await flushPromises();
    const confirm = alertOptions[0].buttons.find((button) => button.handler);
    confirm.handler({ reason: "My plans changed this week." });
    await flushPromises();

    expect(userStore.prefetchLeaves).toHaveBeenCalledWith("EMP-1");
    expect(routerBack).not.toHaveBeenCalled();

    finishPrefetch();
    await flushPromises();
    expect(routerBack).toHaveBeenCalled();
  });
});
