import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import LeaveDetailsPage from "@/views/leaves/LeaveDetailsPage.vue";
import { useUserStore } from "@/store/user";

const routerPush = vi.fn();
const routerBack = vi.fn();
const routerReplace = vi.fn();
let canGoBack = true;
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
    alertController: { create: vi.fn(async () => ({ present: vi.fn() })) },
    onIonViewWillEnter: (callback) => {
      viewWillEnter = callback;
    },
    useIonRouter: () => ({ push: routerPush, back: routerBack, canGoBack: () => canGoBack, replace: routerReplace }),
  };
});
vi.mock("vue-router", () => ({ useRoute: () => ({ params: { id: "HR-LAP-2026-00001" } }) }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@/composable/toast", () => ({ useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }) }));
vi.mock("@/api/leave", () => ({
  default: {
    details: vi.fn(async () => ({ data: { data: { name: "HR-LAP-2026-00001" } } })),
    profDocument: vi.fn(async () => ({ data: { data: { content: "" } } })),
  },
}));

const PageHeaderStub = {
  name: "PageHeader",
  emits: ["click-back"],
  template: "<div />",
};

const mountPage = async () => {
  const wrapper = mount(LeaveDetailsPage, {
    global: {
      stubs: { PageHeader: PageHeaderStub, IconLeave: true },
      mocks: { $t: (key) => key, $route: { params: { id: "HR-LAP-2026-00001" } } },
    },
  });
  await viewWillEnter();
  await flushPromises();
  return wrapper;
};

describe("LeaveDetailsPage.vue back arrow", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    useUserStore().user = { employee_id: "EMP-1" };
    routerPush.mockClear();
    routerBack.mockClear();
    routerReplace.mockClear();
  });

  test("goes back in the page stack when there is an earlier screen", async () => {
    canGoBack = true;
    const wrapper = await mountPage();

    wrapper.findComponent({ name: "PageHeader" }).vm.$emit("click-back");
    await flushPromises();

    expect(routerBack).toHaveBeenCalled();
    expect(routerPush).not.toHaveBeenCalled();
    expect(routerReplace).not.toHaveBeenCalled();
  });

  test("replaces with the leaves list when there is no earlier screen", async () => {
    canGoBack = false;
    const wrapper = await mountPage();

    wrapper.findComponent({ name: "PageHeader" }).vm.$emit("click-back");
    await flushPromises();

    expect(routerReplace).toHaveBeenCalledWith("/app/leave-application");
    expect(routerBack).not.toHaveBeenCalled();
    expect(routerPush).not.toHaveBeenCalled();
  });
});
