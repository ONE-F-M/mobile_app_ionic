export const SHIFT_PERMISSION_STATUS = {
  DRAFT: "Draft",
  PENDING: "Pending Approver",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

// IN asks to arrive late, OUT to leave early (the desk Log Type).
export const SHIFT_PERMISSION_LOG_TYPES = ["IN", "OUT"];

// Reuses the Leave status colours in theme/global.scss, so both features read alike.
const STATUS_CLASS = {
  [SHIFT_PERMISSION_STATUS.PENDING]: "leaves-status__Pending",
  [SHIFT_PERMISSION_STATUS.APPROVED]: "leaves-status__Approved",
  [SHIFT_PERMISSION_STATUS.REJECTED]: "leaves-status__Rejected",
  [SHIFT_PERMISSION_STATUS.CANCELLED]: "leaves-status__Cancelled",
  [SHIFT_PERMISSION_STATUS.DRAFT]: "leaves-status__Open",
};

export const statusClass = (state) => STATUS_CLASS[state] || "leaves-status__Open";

/** i18n key for a log type, e.g. "IN" -> user.shift_permission.log_types.in */
export const logTypeKey = (logType) =>
  `user.shift_permission.log_types.${(logType || "").toLowerCase()}`;

/** The time that goes with the log type: arrival for IN, leaving for OUT. */
export const requestTime = (request) =>
  (request?.log_type === "OUT" ? request?.leaving_time : request?.arrival_time) || "";

/** "10:30:00" or an ion-datetime value ("2026-12-08T10:30:00") -> "10:30". */
export const toHourMinute = (value) => {
  if (!value) return "";
  const time = String(value).includes("T") ? String(value).split("T")[1] : String(value);
  const [hours = "", minutes = ""] = time.split(":");
  return hours && minutes ? `${hours.padStart(2, "0")}:${minutes.slice(0, 2)}` : "";
};
