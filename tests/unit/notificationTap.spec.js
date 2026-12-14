import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";
import NotificationPage from "@/views/user/NotificationPage.vue";
import profile from "@/api/profile";
import { refreshUnreadCount, unreadCount } from "@/composable/useUnreadNotifications";

const { toast, viewWillEnter, router } = vi.hoisted(() => ({
  toast: { showErrorToast: vi.fn(), showSuccessToast: vi.fn() },
  viewWillEnter: { handler: null },
  router: { push: vi.fn(), resolve: vi.fn() },
}));

vi.mock("@ionic/vue", () => {
  const stub = (name) => ({ name, template: "<div><slot /></div>" });
  return {
    IonContent: stub("IonContent"),
    IonHeader: stub("IonHeader"),
    IonInfiniteScroll: stub("IonInfiniteScroll"),
    IonInfiniteScrollContent: stub("IonInfiniteScrollContent"),
    IonPage: stub("IonPage"),
    IonRefresher: stub("IonRefresher"),
    IonRefresherContent: stub("IonRefresherContent"),
    onIonViewWillEnter: (handler) => {
      viewWillEnter.handler = handler;
    },
  };
});
vi.mock("vue-router", () => ({ useRouter: () => router }));
vi.mock("@/composable/toast", () => ({ useCustomToast: () => toast }));
vi.mock("@/components/Header.vue", () => ({ default: { name: "Header", template: "<div><slot /></div>" } }));
vi.mock("@/components/icon/BellIcon.vue", () => ({ default: { name: "BellIcon", template: "<i />" } }));
vi.mock("@/api/profile", () => ({
  default: {
    getNotificationList: vi.fn(),
    markNotificationRead: vi.fn(),
    getUnreadNotificationCount: vi.fn(),
  },
}));

const KNOWN = ["/app/leave-application/HR-LAP-1", "/app/employee-checkin"];

const row = (overrides = {}) => ({
  name: "NL-1",
  title: "Leave approved",
  subject: "Your leave was approved",
  creation: "2026-12-01 09:00:00",
  read: 0,
  document_type: "Leave Application",
  document_name: "HR-LAP-1",
  app_path: "/app/leave-application/HR-LAP-1",
  ...overrides,
});

const mountPage = async (rows) => {
  profile.getNotificationList.mockResolvedValue({ data: { data: rows } });
  const wrapper = mount(NotificationPage, { global: { mocks: { $t: (key) => key } } });
  await viewWillEnter.handler();
  await flushPromises();
  return wrapper;
};

describe("NotificationPage.vue tap", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
    unreadCount.value = 3;
    router.resolve.mockImplementation((path) => ({
      matched: KNOWN.includes(path) ? [{ name: "known" }] : [],
      fullPath: path,
    }));
    profile.markNotificationRead.mockResolvedValue({ data: { data: {} } });
  });

  test("marks the card read, drops the count by one and routes to app_path", async () => {
    const wrapper = await mountPage([row()]);
    expect(wrapper.find(".notification").classes()).toContain("unread");

    await wrapper.find(".notification").trigger("click");
    await flushPromises();

    expect(profile.markNotificationRead).toHaveBeenCalledWith("NL-1");
    expect(wrapper.vm.notifications[0].read).toBe(1);
    expect(wrapper.find(".notification").classes()).not.toContain("unread");
    expect(unreadCount.value).toBe(2);
    expect(router.push).toHaveBeenCalledWith("/app/leave-application/HR-LAP-1");
  });

  test("a check-in reminder opens the check-in screen", async () => {
    const wrapper = await mountPage([row({ document_type: null, document_name: null, app_path: "/app/employee-checkin" })]);
    await wrapper.find(".notification").trigger("click");
    await flushPromises();

    expect(profile.markNotificationRead).toHaveBeenCalledWith("NL-1");
    expect(router.push).toHaveBeenCalledWith("/app/employee-checkin");
  });

  test("a failed mark read leaves the card unread and still routes", async () => {
    profile.markNotificationRead.mockRejectedValue({ data: { message: "Network Error" } });
    const wrapper = await mountPage([row()]);

    await wrapper.find(".notification").trigger("click");
    await flushPromises();

    expect(wrapper.vm.notifications[0].read).toBe(0);
    expect(unreadCount.value).toBe(3);
    expect(router.push).toHaveBeenCalledWith("/app/leave-application/HR-LAP-1");
  });

  test("a notification with no app screen is marked read and stays on the list", async () => {
    const wrapper = await mountPage([row({ document_type: null, document_name: null, app_path: "" })]);

    await wrapper.find(".notification").trigger("click");
    await flushPromises();

    expect(profile.markNotificationRead).toHaveBeenCalledWith("NL-1");
    expect(wrapper.vm.notifications[0].read).toBe(1);
    expect(router.push).not.toHaveBeenCalled();
  });

  test("an app_path the router does not know stays on the list", async () => {
    const wrapper = await mountPage([row({ app_path: "/app/unknown-screen" })]);

    await wrapper.find(".notification").trigger("click");
    await flushPromises();

    expect(router.push).not.toHaveBeenCalled();
  });

  test("an empty list shows the translated empty state and no card", async () => {
    const wrapper = await mountPage([]);

    expect(wrapper.find(".notification").exists()).toBe(false);
    expect(wrapper.find(".notification-empty").text()).toBe("user.notification.empty");
  });

  test("loads the next page from the current length and disables scrolling on a short page", async () => {
    const firstPage = Array.from({ length: 20 }, (_, i) => row({ name: `NL-${i}` }));
    const wrapper = await mountPage(firstPage);
    expect(profile.getNotificationList).toHaveBeenLastCalledWith({ start: 0, page_length: 20 });
    expect(wrapper.vm.infiniteDisabled).toBe(false);

    profile.getNotificationList.mockResolvedValue({ data: { data: [row({ name: "NL-20" })] } });
    const event = { target: { complete: vi.fn() } };
    wrapper.findComponent({ name: "IonInfiniteScroll" }).vm.$emit("ionInfinite", event);
    await flushPromises();

    expect(profile.getNotificationList).toHaveBeenLastCalledWith({ start: 20, page_length: 20 });
    expect(wrapper.vm.notifications).toHaveLength(21);
    expect(wrapper.vm.infiniteDisabled).toBe(true);
    expect(event.target.complete).toHaveBeenCalledTimes(1);
  });

  test("pull to refresh reloads the first page and re-enables the infinite scroll", async () => {
    const wrapper = await mountPage([row()]);
    expect(wrapper.vm.infiniteDisabled).toBe(true);

    profile.getNotificationList.mockResolvedValue({
      data: { data: Array.from({ length: 20 }, (_, i) => row({ name: `NL-${i}` })) },
    });
    profile.getUnreadNotificationCount.mockResolvedValue({ data: { data: { count: 7 } } });
    const event = { target: { complete: vi.fn() } };
    wrapper.findComponent({ name: "IonRefresher" }).vm.$emit("ionRefresh", event);
    await flushPromises();

    expect(profile.getNotificationList).toHaveBeenLastCalledWith({ start: 0, page_length: 20 });
    expect(wrapper.vm.infiniteDisabled).toBe(false);
    expect(unreadCount.value).toBe(7);
    expect(event.target.complete).toHaveBeenCalledTimes(1);
  });
});

describe("unread count", () => {
  test("reads data.count from get_unread_notification_count", async () => {
    profile.getUnreadNotificationCount.mockResolvedValue({ data: { data: { count: 5 } } });
    await refreshUnreadCount();
    expect(unreadCount.value).toBe(5);
  });
});
