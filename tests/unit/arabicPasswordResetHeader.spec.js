import { beforeEach, describe, expect, test, vi } from "vitest";
import arAuth from "@/locale/ar/auth.js";

const lang = { lang: "ar" };
const post = vi.fn(async () => ({ status: 200, data: {} }));

vi.mock("@capacitor/core", () => ({
  Capacitor: { getPlatform: () => "web", isNativePlatform: () => false },
  CapacitorHttp: { post, get: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/store/user.js", () => ({
  useUserStore: () => ({ token: "", refreshToken: "" }),
}));
vi.mock("@/store/lang", () => ({
  useLangStore: () => lang,
}));

const sentHeaders = async () => {
  const { httpService } = await import("@/api/http.service");
  await httpService.post("authentication.change_password", { data: {} });
  return post.mock.calls[0][0].headers;
};

beforeEach(() => {
  vi.clearAllMocks();
  lang.lang = "ar";
});

describe("Arabic wording for the password reset buttons", () => {
  test("Continue reads متابعة and Verify reads تحقق", () => {
    expect(arAuth.action.continue).toBe("متابعة");
    expect(arAuth.action.verify).toBe("تحقق");
  });
});

describe("httpService Accept-Language header", () => {
  test("sends Accept-Language ar when the lang store is ar", async () => {
    const headers = await sentHeaders();
    expect(headers["Accept-Language"]).toBe("ar");
  });

  test("falls back to en when no language is stored", async () => {
    lang.lang = null;
    const headers = await sentHeaders();
    expect(headers["Accept-Language"]).toBe("en");
  });
});
