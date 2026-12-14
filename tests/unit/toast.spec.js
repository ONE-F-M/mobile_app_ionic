import { beforeEach, describe, expect, test, vi } from "vitest";
import { useCustomToast } from "@/composable/toast.js";

const { toastController } = vi.hoisted(() => ({ toastController: { create: vi.fn() } }));

vi.mock("@ionic/vue", () => ({ toastController }));
vi.mock("vue-i18n", () => ({ useI18n: () => ({ t: (key) => key }) }));

describe("useCustomToast durations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    toastController.create.mockResolvedValue({ present: vi.fn() });
  });

  test("showErrorToast creates the toast with duration 5000 by default", async () => {
    await useCustomToast().showErrorToast("Title", "Reason", 500);

    expect(toastController.create).toHaveBeenCalledWith(expect.objectContaining({ duration: 5000 }));
  });

  test("showErrorToast keeps an explicit duration", async () => {
    await useCustomToast().showErrorToast("Title", "Reason", 500, 3000);

    expect(toastController.create).toHaveBeenCalledWith(expect.objectContaining({ duration: 3000 }));
  });

  test("showSuccessToast stays at 2000", async () => {
    await useCustomToast().showSuccessToast("Done");

    expect(toastController.create).toHaveBeenCalledWith(expect.objectContaining({ duration: 2000 }));
  });
});
