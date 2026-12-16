import { describe, expect, test } from "vitest";
import { LEAVE_STATUS } from "@/types/enums";
import { getLeaveStatusInfo, leaveStatusClass, LEAVE_ICON } from "@/utils/leaveStatus";
import en from "@/locale/en/user/leaves.js";
import ar from "@/locale/ar/user/leaves.js";

const WAITING_STATES = [
  "Draft",
  "Pending Reliever",
  "Pending Approver",
  "New Dates Proposed",
  "Pending HR",
  "Pending Confirmation",
];

describe("LEAVE_STATUS enum", () => {
  test("keeps the existing values and adds the production states", () => {
    expect(LEAVE_STATUS.OPEN).toBe("Open");
    expect(LEAVE_STATUS.PENDING).toBe("Pending");
    expect(LEAVE_STATUS.DRAFT).toBe("Draft");
    expect(LEAVE_STATUS.PENDING_RELIEVER).toBe("Pending Reliever");
    expect(LEAVE_STATUS.PENDING_APPROVER).toBe("Pending Approver");
    expect(LEAVE_STATUS.NEW_DATES_PROPOSED).toBe("New Dates Proposed");
    expect(LEAVE_STATUS.PENDING_HR).toBe("Pending HR");
    expect(LEAVE_STATUS.PENDING_CONFIRMATION).toBe("Pending Confirmation");
  });
});

describe("getLeaveStatusInfo", () => {
  test.each(WAITING_STATES)("%s shows the pending icon and a label that exists in en and ar", (state) => {
    const info = getLeaveStatusInfo(state);
    expect(info.icon).toBe(LEAVE_ICON.PENDING);
    expect(info.labelKey).toBeTruthy();
    expect(typeof en.state[info.labelKey]).toBe("string");
    expect(typeof ar.state[info.labelKey]).toBe("string");
    expect(ar.state[info.labelKey]).toMatch(/[\u0600-\u06FF]/);
  });

  test("New Dates Proposed also asks the employee to respond", () => {
    const info = getLeaveStatusInfo("New Dates Proposed");
    expect(info.respondKey).toBeTruthy();
    expect(en.state[info.respondKey]).toBeTruthy();
    expect(ar.state[info.respondKey]).toMatch(/[\u0600-\u06FF]/);
  });

  test("other waiting states have no respond prompt", () => {
    for (const state of WAITING_STATES.filter((s) => s !== "New Dates Proposed")) {
      expect(getLeaveStatusInfo(state).respondKey).toBeNull();
    }
  });

  test("Approved and Cancelled keep their icons", () => {
    expect(getLeaveStatusInfo("Approved").icon).toBe(LEAVE_ICON.APPROVED);
    expect(getLeaveStatusInfo("Cancelled").icon).toBe(LEAVE_ICON.CANCELLED);
  });

  test("Rejected keeps the rejected icon", () => {
    expect(getLeaveStatusInfo("Rejected").icon).toBe(LEAVE_ICON.REJECTED);
  });

  test("legacy Open and Pending still map", () => {
    expect(getLeaveStatusInfo("Open").icon).toBe(LEAVE_ICON.OPEN);
    expect(getLeaveStatusInfo("Pending").icon).toBe(LEAVE_ICON.PENDING);
  });

  test("unknown states have no icon", () => {
    expect(getLeaveStatusInfo("Something Else").icon).toBeNull();
    expect(getLeaveStatusInfo(undefined).icon).toBeNull();
  });
});

describe("final and open states are translated", () => {
  test.each(["Approved", "Rejected", "Cancelled", "Open"])("%s has a labelKey present in en and ar", (state) => {
    const { labelKey } = getLeaveStatusInfo(state);
    expect(labelKey).toBeTruthy();
    expect(typeof en.state[labelKey]).toBe("string");
    expect(typeof ar.state[labelKey]).toBe("string");
    expect(ar.state[labelKey]).toMatch(/[\u0600-\u06FF]/);
  });
});

describe("leaveStatusClass", () => {
  test("waiting states use the Pending colour, others keep their own", () => {
    for (const state of WAITING_STATES) {
      expect(leaveStatusClass(state)).toBe("leaves-status__Pending");
    }
    expect(leaveStatusClass("Approved")).toBe("leaves-status__Approved");
    expect(leaveStatusClass("Rejected")).toBe("leaves-status__Rejected");
    expect(leaveStatusClass("Cancelled")).toBe("leaves-status__Cancelled");
  });
});
