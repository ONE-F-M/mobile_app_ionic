import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { App } from "@capacitor/app";
import CheckinListPage from "@/views/checkin/CheckinListPage.vue";
import checkinApi from "@/api/checkin";
import { useUserStore } from "@/store/user.js";

const { removeListener } = vi.hoisted(() => ({ removeListener: vi.fn() }));

vi.mock("@/composable/useDataUseConsent.js", () => ({ hasDataUseConsent: vi.fn(async () => true) }));
vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonHeader: stub("IonHeader"),
    IonButton: stub("IonButton"),
    IonText: stub("IonText"),
    IonPage: stub("IonPage"),
    IonCol: stub("IonCol"),
    IonRow: stub("IonRow"),
    IonSkeletonText: stub("IonSkeletonText"),
    IonRefresher: stub("IonRefresher"),
    IonRefresherContent: stub("IonRefresherContent"),
    useIonRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn() }),
    onIonViewWillEnter: vi.fn(),
  };
});
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));
vi.mock("@capacitor/app", () => ({
  App: {
    addListener: vi.fn(async () => ({ remove: removeListener })),
    removeAllListeners: vi.fn(),
  },
}));
vi.mock("@/utils/geolocation.js", () => ({
  getCurrentPositionSafe: vi.fn(async () => ({ coords: { latitude: 29.37, longitude: 47.97 } })),
  locationErrorKey: vi.fn(() => "user.checkin.location_error"),
}));
vi.mock("@/api/checkin", () => ({
  default: {
    getSiteLocation: vi.fn(async () => ({ data: { data: { shift: null } } })),
    getCheckinList: vi.fn(async () => ({ data: { data: [] } })),
  },
}));
vi.mock("@/composable/toast.js", () => ({
  useCustomToast: () => ({ showErrorToast: vi.fn(), showSuccessToast: vi.fn() }),
}));

const mountPage = async () => {
  const wrapper = mount(CheckinListPage, {
    global: {
      mocks: { $t: (key) => key },
      stubs: { CheckinHeader: true, CheckinBanner: true, Datepicker: true, IconPlus: true },
    },
  });
  await flushPromises();
  return wrapper;
};

describe("CheckinListPage.vue appStateChange listener", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    useUserStore().user = { employee_id: "TEST-EMP" };
  });

  test("removes only its own listener when the page is closed", async () => {
    const wrapper = await mountPage();

    expect(App.addListener).toHaveBeenCalledWith("appStateChange", expect.any(Function));

    wrapper.unmount();

    expect(removeListener).toHaveBeenCalledTimes(1);
    expect(App.removeAllListeners).not.toHaveBeenCalled();
  });

  test("refreshes the list on foreground while open", async () => {
    await mountPage();
    const callback = App.addListener.mock.calls[0][1];
    checkinApi.getCheckinList.mockClear();

    await callback({ isActive: true });
    await flushPromises();

    expect(checkinApi.getCheckinList).toHaveBeenCalled();
  });
});
