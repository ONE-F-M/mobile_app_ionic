/**
 * WI-005238 / HD Ticket 18863: the Digital Employee ID card under Profile.
 *
 * The card's job is to show the employee their own identity, so what is worth
 * pinning down is the behaviour that would embarrass us if it regressed: a card
 * still in the request workflow must be shown and marked rather than hidden, a
 * missing card must read as "not issued yet" rather than as a failure, and the
 * civil id must never reach the screen even if the server starts sending it.
 */
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { beforeEach, describe, expect, test, vi } from "vitest";

import DigitalEmployeeIdCard from "@/components/DigitalEmployeeIdCard.vue";
import profile from "@/api/profile";
import { useUserStore } from "@/store/user.js";

vi.mock("@ionic/vue", () => ({
  IonSpinner: { name: "IonSpinner", template: "<div class='spinner' />" },
}));
vi.mock("@/api/profile", () => ({
  default: { getDigitalEmployeeId: vi.fn() },
}));

const CARD = {
  name: "EMPID-2025-00171",
  employee: "HR-EMP-03602",
  employee_id: "2505001KW096",
  employee_name: "Mostafa Yousef Hasan",
  employee_name_in_arabic: "مصطفى يوسف شعبان حسن",
  designation: "Junior HR Generalist",
  designation_in_arabic: "مبتدئ الموارد البشرية",
  date_of_joining: "2025-05-01",
  nationality: "Kuwaiti",
  employee_image_link: "/files/photo.jpg",
  qr_code_image_link: "data:image/png;base64,QRDATA",
  status: "Active",
  is_issued: true,
};

const mountCard = async (card) => {
  profile.getDigitalEmployeeId.mockResolvedValue({ data: { data: card } });

  const wrapper = mount(DigitalEmployeeIdCard, {
    global: { mocks: { $t: (key) => key } },
  });
  await flushPromises();

  return wrapper;
};

beforeEach(() => {
  setActivePinia(createPinia());
  const userStore = useUserStore();
  userStore.user = { employee_id: "2505001KW096" };
  vi.clearAllMocks();
});

describe("the card is fetched when the sheet opens", () => {
  /** IonModal renders its children only once presented, so mounting is opening.
   *  Guarding this: if the fetch ever moves back to the parent's @willPresent, the
   *  template ref is null at that point and the sheet silently renders blank. */
  test("mounting fetches, because Ionic mounts the sheet's children on present", async () => {
    profile.getDigitalEmployeeId.mockResolvedValue({ data: { data: CARD } });

    mount(DigitalEmployeeIdCard, { global: { mocks: { $t: (key) => key } } });
    await flushPromises();

    expect(profile.getDigitalEmployeeId).toHaveBeenCalledWith({
      employee_id: "2505001KW096",
    });
  });

  test("a mounted card renders without anyone calling load by hand", async () => {
    profile.getDigitalEmployeeId.mockResolvedValue({ data: { data: CARD } });

    const wrapper = mount(DigitalEmployeeIdCard, {
      global: { mocks: { $t: (key) => key } },
    });
    await flushPromises();

    expect(wrapper.find(".digital-id-qr img").exists()).toBe(true);
  });
});

describe("an issued card", () => {
  test("shows the QR code the server generated", async () => {
    const wrapper = await mountCard(CARD);

    expect(wrapper.find(".digital-id-qr img").attributes("src")).toBe(
      "data:image/png;base64,QRDATA",
    );
  });

  test("captions the QR with the scan hint, not a warning", async () => {
    const wrapper = await mountCard(CARD);

    expect(wrapper.find("[data-test='scan-hint']").exists()).toBe(true);
    expect(wrapper.find("[data-test='not-issued']").exists()).toBe(false);
  });

  test("leaves the name and designation to the Profile screen above it", async () => {
    const wrapper = await mountCard(CARD);

    expect(wrapper.text()).not.toContain("Mostafa Yousef Hasan");
    expect(wrapper.text()).not.toContain("Junior HR Generalist");
  });

  test("never renders the civil id, even if the server sends one", async () => {
    const wrapper = await mountCard({ ...CARD, civil_id: "299010112345" });

    expect(wrapper.text()).not.toContain("299010112345");
  });
});

describe("a card that has not been issued yet", () => {
  test("the QR is still shown, captioned with the warning in place of the hint", async () => {
    const wrapper = await mountCard({ ...CARD, is_issued: false });

    expect(wrapper.find(".digital-id-qr img").exists()).toBe(true);
    expect(wrapper.find("[data-test='not-issued']").exists()).toBe(true);
    expect(wrapper.find("[data-test='scan-hint']").exists()).toBe(false);
  });

  test("the warning sits below the QR, not above it", async () => {
    const wrapper = await mountCard({ ...CARD, is_issued: false });
    const html = wrapper.html();

    expect(html.indexOf("<img")).toBeLessThan(html.indexOf("not-issued"));
  });
});

describe("when there is no card", () => {
  test("a 404 reads as not issued yet, not as a failure", async () => {
    profile.getDigitalEmployeeId.mockRejectedValue({ data: { status_code: 404 } });

    const wrapper = mount(DigitalEmployeeIdCard, {
      global: { mocks: { $t: (key) => key } },
    });
    await wrapper.vm.load();
    await flushPromises();

    expect(wrapper.text()).toContain("user.profile.digital_id.none");
  });

  test("any other failure asks the employee to try again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    profile.getDigitalEmployeeId.mockRejectedValue({ data: { status_code: 500 } });

    const wrapper = mount(DigitalEmployeeIdCard, {
      global: { mocks: { $t: (key) => key } },
    });
    await wrapper.vm.load();
    await flushPromises();

    expect(wrapper.text()).toContain("user.profile.digital_id.error");
  });
});

describe("the caption is translated", () => {
  test("the scan hint comes from the locale, not hard-coded English", async () => {
    const wrapper = await mountCard(CARD);

    expect(wrapper.find("[data-test='scan-hint']").text()).toBe(
      "user.profile.digital_id.scan_hint",
    );
  });

  test("the warning comes from the locale too", async () => {
    const wrapper = await mountCard({ ...CARD, is_issued: false });

    expect(wrapper.find("[data-test='not-issued']").text()).toBe(
      "user.profile.digital_id.not_issued",
    );
  });
});
