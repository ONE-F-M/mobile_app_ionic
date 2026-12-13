import { describe, expect, test, vi } from "vitest";

vi.mock("@/api/http.service", () => ({ httpService: { post: vi.fn(), get: vi.fn() } }));

import { httpService } from "@/api/http.service";
import leave from "@/api/leave";
import en from "@/locale/en/user/leaves";
import ar from "@/locale/ar/user/leaves";

describe("cancelLeave", () => {
  test("posts the leave and the reason to the cancel method", async () => {
    await leave.cancelLeave({ leave_id: "HR-LAP-2026-00001", reason: "My plans changed this week." });

    const [url, options] = httpService.post.mock.calls[0];
    expect(url).toBe("v1.leave_application.cancel_leave_application");
    expect(options.data).toEqual({ leave_id: "HR-LAP-2026-00001", reason: "My plans changed this week." });
  });
});

describe("cancel and balance strings", () => {
  test("exist in English and Arabic", () => {
    for (const locale of [en, ar]) {
      expect(Object.keys(locale.cancel_leave)).toEqual(["title", "reason", "reason_too_short"]);
      expect(locale.balance_title).toBeTruthy();
    }
  });
});
