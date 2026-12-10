import { describe, expect, it } from "vitest";
import {
  logTypeKey,
  requestTime,
  statusClass,
  toHourMinute,
} from "@/utils/shiftPermission";
import { getServiceRoute } from "@/utils/serviceRouteMap";

describe("shift permission helpers", () => {
  it("reads hours and minutes from server times and ion-datetime values", () => {
    expect(toHourMinute("10:30:00")).toBe("10:30");
    expect(toHourMinute("9:05:00")).toBe("09:05");
    expect(toHourMinute("2026-12-08T10:30:00")).toBe("10:30");
    expect(toHourMinute("")).toBe("");
    expect(toHourMinute(null)).toBe("");
  });

  it("takes the arrival time for IN and the leaving time for OUT", () => {
    expect(requestTime({ log_type: "IN", arrival_time: "10:30:00", leaving_time: "18:00:00" })).toBe("10:30:00");
    expect(requestTime({ log_type: "OUT", arrival_time: "10:30:00", leaving_time: "16:00:00" })).toBe("16:00:00");
  });

  it("colours the live workflow states like the Leave list", () => {
    expect(statusClass("Pending Approver")).toBe("leaves-status__Pending");
    expect(statusClass("Approved")).toBe("leaves-status__Approved");
    expect(statusClass("Rejected")).toBe("leaves-status__Rejected");
    expect(statusClass("Something else")).toBe("leaves-status__Open");
  });

  it("maps log types to their i18n keys", () => {
    expect(logTypeKey("IN")).toBe("user.shift_permission.log_types.in");
    expect(logTypeKey("OUT")).toBe("user.shift_permission.log_types.out");
  });

  it("opens the Shift Permission tile, keyed on the backend App Service name", () => {
    expect(getServiceRoute("Shift Permission")).toBe("/app/shift-permission");
  });
});
