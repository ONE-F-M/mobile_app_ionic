import { LEAVE_STATUS } from "@/types/enums";

export const LEAVE_ICON = {
  OPEN: "open",
  PENDING: "pending",
  APPROVED: "approved",
  REJECTED: "rejected",
  CANCELLED: "cancelled",
};

// workflow_state -> { icon, labelKey (under user.leaves.state), respondKey? }
const STATE_INFO = {
  [LEAVE_STATUS.OPEN]: { icon: LEAVE_ICON.OPEN, labelKey: "open" },
  [LEAVE_STATUS.PENDING]: { icon: LEAVE_ICON.PENDING, labelKey: "pending" },
  [LEAVE_STATUS.DRAFT]: { icon: LEAVE_ICON.PENDING, labelKey: "draft" },
  [LEAVE_STATUS.PENDING_RELIEVER]: { icon: LEAVE_ICON.PENDING, labelKey: "pending_reliever" },
  [LEAVE_STATUS.PENDING_APPROVER]: { icon: LEAVE_ICON.PENDING, labelKey: "pending_approver" },
  [LEAVE_STATUS.NEW_DATES_PROPOSED]: {
    icon: LEAVE_ICON.PENDING,
    labelKey: "new_dates_proposed",
    respondKey: "respond_new_dates",
  },
  [LEAVE_STATUS.PENDING_HR]: { icon: LEAVE_ICON.PENDING, labelKey: "pending_hr" },
  [LEAVE_STATUS.PENDING_CONFIRMATION]: { icon: LEAVE_ICON.PENDING, labelKey: "pending_confirmation" },
  [LEAVE_STATUS.APPROVED]: { icon: LEAVE_ICON.APPROVED, labelKey: "approved" },
  [LEAVE_STATUS.REJECTED]: { icon: LEAVE_ICON.REJECTED, labelKey: "rejected" },
  [LEAVE_STATUS.CANCELLED]: { icon: LEAVE_ICON.CANCELLED, labelKey: "cancelled" },
};

/**
 * Icon key plus optional i18n keys (relative to user.leaves.state) for a leave
 * workflow state. Unknown states give { icon: null }.
 */
export const getLeaveStatusInfo = (state) => {
  const info = STATE_INFO[state];
  return {
    icon: info?.icon ?? null,
    labelKey: info?.labelKey ?? null,
    respondKey: info?.respondKey ?? null,
  };
};

// Colour class: every waiting state shares the Pending colour.
export const leaveStatusClass = (state) => {
  const { icon } = getLeaveStatusInfo(state);
  return icon === LEAVE_ICON.PENDING
    ? `leaves-status__${LEAVE_STATUS.PENDING}`
    : `leaves-status__${state}`;
};
