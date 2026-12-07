export const ATTENDANCE_REQUEST_STATUS = {
  DRAFT: "Draft",
  PENDING: "Pending Approval",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};

export const ATTENDANCE_REQUEST_REASONS = ["Work From Home", "On Duty"];

// Reuses the Leave status colours in theme/global.scss, so both features read alike.
const STATUS_CLASS = {
  [ATTENDANCE_REQUEST_STATUS.PENDING]: "leaves-status__Pending",
  [ATTENDANCE_REQUEST_STATUS.APPROVED]: "leaves-status__Approved",
  [ATTENDANCE_REQUEST_STATUS.REJECTED]: "leaves-status__Rejected",
  [ATTENDANCE_REQUEST_STATUS.CANCELLED]: "leaves-status__Cancelled",
  [ATTENDANCE_REQUEST_STATUS.DRAFT]: "leaves-status__Open",
};

export const statusClass = (state) => STATUS_CLASS[state] || "leaves-status__Open";

/** i18n key for a reason, e.g. "Work From Home" -> user.attendance_request.reasons.work_from_home */
export const reasonKey = (reason) =>
  `user.attendance_request.reasons.${(reason || "").toLowerCase().replaceAll(" ", "_")}`;
