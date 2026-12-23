// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  addListener: vi.fn(),
  create: vi.fn(),
}));

vi.mock("@capacitor/network", () => ({
  Network: { getStatus: mocks.getStatus, addListener: mocks.addListener },
}));
vi.mock("@ionic/vue", () => ({ toastController: { create: mocks.create } }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));

import { useCustomToast } from "@/composable/toast.js";
import enUtils from "@/locale/en/utils.js";
import arUtils from "@/locale/ar/utils.js";
import { useNetworkStatus } from "@/composable/useNetworkStatus.js";

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const errorToastCalls = () =>
  mocks.create.mock.calls.filter(([options]) => options?.cssClass === "toast-error");

describe("showErrorToast and connectivity", () => {
  let emit;

  beforeEach(async () => {
    vi.clearAllMocks();
    mocks.create.mockResolvedValue({
      present: vi.fn().mockResolvedValue(undefined),
      dismiss: vi.fn().mockResolvedValue(undefined),
      onDidDismiss: () => Promise.resolve(),
    });
    mocks.addListener.mockImplementation(async (_event, handler) => {
      emit = handler;
      return { remove: vi.fn() };
    });
    mocks.getStatus.mockResolvedValue({ connected: true });
    await useNetworkStatus().start();
    await flush();
  });

  test("creates no error toast while offline", async () => {
    emit({ connected: false });
    await flush();

    await useCustomToast().showErrorToast("Title", "Reason", 500);

    expect(errorToastCalls()).toHaveLength(0);
    // only the persistent offline toast was created
    expect(mocks.create).toHaveBeenCalledTimes(1);
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ message: "utils.offline" }),
    );
  });

  test("creates the error toast while online", async () => {
    emit({ connected: false });
    await flush();
    emit({ connected: true });
    await flush();

    await useCustomToast().showErrorToast("Title online", "Reason", 500);

    expect(errorToastCalls()).toHaveLength(1);
  });
});

describe("utils.unexpected_error locale key", () => {
  test("exists in English and Arabic", () => {
    expect(enUtils.unexpected_error).toBe("An unexpected error occurred.");
    expect(arUtils.unexpected_error).toBe("حدث خطأ غير متوقع.");
  });
});
