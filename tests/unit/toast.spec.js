// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@ionic/vue", () => ({ toastController: { create } }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));

import { useCustomToast } from "@/composable/toast";

const SESSION_EXPIRED = "Your session has expired. Please log in again.";

// Builds a toast whose dismissal the test controls.
const makeToast = () => {
  let dismiss;
  const dismissed = new Promise((resolve) => {
    dismiss = resolve;
  });
  return {
    toast: {
      present: vi.fn().mockResolvedValue(undefined),
      onDidDismiss: vi.fn(() => dismissed),
    },
    dismiss,
  };
};

describe("showErrorToast de-duplication", () => {
  beforeEach(() => {
    create.mockReset();
  });

  test("two simultaneous identical calls create one toast", async () => {
    const first = makeToast();
    create.mockResolvedValue(first.toast);
    const { showErrorToast } = useCustomToast();

    await Promise.all([
      showErrorToast(SESSION_EXPIRED, null, 401),
      showErrorToast(SESSION_EXPIRED, null, 401),
    ]);

    expect(create).toHaveBeenCalledTimes(1);

    first.dismiss();
    await first.toast.onDidDismiss();
    await Promise.resolve();
  });

  test("a new call creates a toast again after the first is dismissed", async () => {
    const first = makeToast();
    const second = makeToast();
    create.mockResolvedValueOnce(first.toast).mockResolvedValueOnce(second.toast);
    const { showErrorToast } = useCustomToast();

    await showErrorToast(SESSION_EXPIRED, null, 401);
    expect(create).toHaveBeenCalledTimes(1);

    first.dismiss();
    await first.toast.onDidDismiss();
    await Promise.resolve();

    await showErrorToast(SESSION_EXPIRED, null, 401);
    expect(create).toHaveBeenCalledTimes(2);

    second.dismiss();
    await second.toast.onDidDismiss();
    await Promise.resolve();
  });
});

describe("useCustomToast durations", () => {
  beforeEach(() => {
    create.mockReset();
    create.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve() });
  });

  test("showErrorToast creates the toast with duration 5000 by default", async () => {
    await useCustomToast().showErrorToast("Title", "Reason", 500);

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ duration: 5000 }));
  });

  test("showErrorToast keeps an explicit duration", async () => {
    await useCustomToast().showErrorToast("Title", "Reason", 500, 3000);

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ duration: 3000 }));
  });

  test("showSuccessToast stays at 2000", async () => {
    await useCustomToast().showSuccessToast("Done");

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ duration: 2000 }));
  });
});
