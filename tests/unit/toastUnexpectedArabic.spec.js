// @vitest-environment jsdom
import { beforeEach, describe, expect, test, vi } from "vitest";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));

vi.mock("@ionic/vue", () => ({ toastController: { create } }));
vi.mock("vue-i18n", async () => {
  const { createI18n } = await vi.importActual("vue-i18n");
  const { default: en } = await import("@/locale/en/utils.js");
  const { default: ar } = await import("@/locale/ar/utils.js");
  const i18n = createI18n({
    legacy: false,
    locale: "ar",
    fallbackLocale: "en",
    missingWarn: false,
    fallbackWarn: false,
    messages: { en: { utils: en }, ar: { utils: ar } },
  });
  return { useI18n: () => i18n.global };
});

import { useCustomToast } from "@/composable/toast";

const ARABIC_UNEXPECTED = "حدث خطأ غير متوقع. يرجى التحقق من اتصالك.";

describe("showErrorToast generic fallback", () => {
  beforeEach(() => {
    create.mockReset();
    create.mockResolvedValue({ present: vi.fn(), onDidDismiss: () => Promise.resolve() });
  });

  test("with no message and no status in Arabic the body is Arabic", async () => {
    await useCustomToast().showErrorToast();

    expect(create).toHaveBeenCalledWith(expect.objectContaining({ message: ARABIC_UNEXPECTED }));
  });
});
