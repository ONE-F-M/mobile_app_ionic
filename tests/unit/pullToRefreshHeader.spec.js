import { describe, it, expect, vi } from "vitest";
import { mount } from "@vue/test-utils";

// Ionic is replaced by plain elements: <ion-content>, <ion-header>, ... so that the
// rendered tree can be inspected with closest().
vi.mock("@ionic/vue", async () => {
  const { h, defineComponent } = await import("vue");
  const names = [
    "IonButton",
    "IonCheckbox",
    "IonChip",
    "IonCol",
    "IonContent",
    "IonHeader",
    "IonInfiniteScroll",
    "IonInfiniteScrollContent",
    "IonInput",
    "IonLabel",
    "IonModal",
    "IonPage",
    "IonRefresher",
    "IonRefresherContent",
    "IonRow",
    "IonSegment",
    "IonSegmentButton",
    "IonSkeletonText",
    "IonText",
  ];
  const out = {
    useIonRouter: () => ({
      push: () => {},
      replace: () => {},
      back: () => {},
      canGoBack: () => false,
    }),
    onIonViewWillEnter: () => {},
    onIonViewDidEnter: () => {},
  };
  for (const name of names) {
    const tag = name.replace(/([a-z])([A-Z])/g, "$1-$2").toLowerCase();
    out[name] = defineComponent({
      name,
      render() {
        return h(tag, this.$slots.default ? this.$slots.default() : []);
      },
    });
  }
  return out;
});

// The three header components render one marked element each.
vi.mock("@/components/Header.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return {
    default: defineComponent({
      name: "HeaderStub",
      render() {
        return h("div", { "data-test": "page-header" }, this.$slots.default?.());
      },
    }),
  };
});
vi.mock("@/components/checkin/Header.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return {
    default: defineComponent({
      name: "CheckinHeaderStub",
      render() {
        return h("div", { "data-test": "page-header" });
      },
    }),
  };
});
vi.mock("@/components/common/PageHeader.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return {
    default: defineComponent({
      name: "PageHeaderStub",
      render() {
        return h("div", { "data-test": "page-header" });
      },
    }),
  };
});

// Other child components that are not under test.
vi.mock("@/components/base/Datepicker.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return { default: defineComponent({ render: () => h("div") }) };
});
vi.mock("@/components/base/MdiIcon.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return { default: defineComponent({ render: () => h("div") }) };
});
vi.mock("@/components/checkin/CheckinBanner.vue", async () => {
  const { h, defineComponent } = await import("vue");
  return { default: defineComponent({ render: () => h("div") }) };
});

vi.mock("@/store/user", () => ({
  useUserStore: () => ({
    user: { employee_id: "HR-EMP-1" },
    token: "token",
    logout: () => {},
  }),
}));
vi.mock("@/store/lang", () => ({ useLangStore: () => ({ lang: "en" }) }));

vi.mock("@/api/configuration", () => ({ default: { getUserServices: vi.fn() } }));
vi.mock("@/api/checkin", () => ({
  default: { getCheckinList: vi.fn(), getSiteLocation: vi.fn() },
}));
vi.mock("@/api/leave", () => ({
  default: { types: vi.fn(), getLeavesList: vi.fn(), balance: vi.fn() },
}));
vi.mock("@/api/profile", () => ({
  default: { getNotificationList: vi.fn(), markNotificationRead: vi.fn() },
}));

vi.mock("@/composable/toast", () => ({
  useCustomToast: () => ({ showErrorToast: () => {} }),
}));
vi.mock("@/composable/useDateHelper", async () => {
  const dayjs = (await import("dayjs")).default;
  return {
    default: () => ({
      dayjs,
      formatDate: (date, format) => dayjs(date).format(format),
    }),
  };
});
vi.mock("@/composable/useUnreadNotifications", () => ({
  decrementUnreadCount: () => {},
  refreshUnreadCount: async () => {},
}));
vi.mock("@/composable/useDataUseConsent.js", () => ({
  hasDataUseConsent: async () => true,
}));
vi.mock("@/utils/geolocation.js", () => ({
  getCurrentPositionSafe: async () => ({ coords: { latitude: 0, longitude: 0 } }),
  locationErrorKey: () => "user.checkin.location",
}));
vi.mock("@/utils/notificationUrl", () => ({ toRouterPath: () => null }));
vi.mock("@capacitor/app", () => ({
  App: { addListener: async () => ({ remove: () => {} }) },
}));
vi.mock("vue-router", () => ({ useRouter: () => ({ push: () => {} }) }));
vi.mock("vue-i18n", () => ({
  useI18n: () => ({ t: (key) => key, locale: { value: "en" } }),
}));

import HomePage from "@/views/user/HomePage.vue";
import NotificationPage from "@/views/user/NotificationPage.vue";
import CheckinListPage from "@/views/checkin/CheckinListPage.vue";
import LeavesListPage from "@/views/leaves/LeavesListPage.vue";

const mountPage = (page) =>
  mount(page, {
    global: {
      mocks: {
        $t: (key) => key,
        $i18n: { locale: "en" },
      },
    },
  });

// The refresher is slot="fixed" inside ion-content, so a header that is also inside
// ion-content is drawn under the spinner. This checks the DOM only: it does not
// show how the page looks at 390 px.
describe("pull to refresh: page header sits outside ion-content", () => {
  it.each([
    ["Home", HomePage],
    ["Notifications", NotificationPage],
    ["Check-in", CheckinListPage],
    ["Leaves", LeavesListPage],
  ])("%s", (_name, page) => {
    const wrapper = mountPage(page);

    const header = wrapper.find('[data-test="page-header"]');
    expect(header.exists()).toBe(true);
    expect(wrapper.find("ion-content").exists()).toBe(true);
    expect(header.element.closest("ion-content")).toBeNull();
    expect(header.element.closest("ion-header")).not.toBeNull();

    wrapper.unmount();
  });
});
