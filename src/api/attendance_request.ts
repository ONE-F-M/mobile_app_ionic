import { httpService as http } from "./http.service";

// The server always acts for the logged-in user, so no employee id is sent.
const BASE = "v2.attendance_request";

/** Read-only employee details, shift_working, approver and the default dates. */
const getFormDefaults = async () => await http.get(`${BASE}.get_form_defaults`);

/** Shift Types for the optional Shift field (shift-working employees only). */
const getShiftTypes = async () => await http.get(`${BASE}.get_shift_types`);

/** Creates the request and sends it for approval in one step. */
const createAttendanceRequest = async (data: object) =>
	await http.post(`${BASE}.create_attendance_request`, { data });

/**
 * view: "mine" for my requests, "to_approve" for requests waiting on me.
 * from_date / to_date (YYYY-MM-DD) filter on the date posted, as the Leave list does;
 * reason and status narrow it further (status applies to "mine" only).
 */
const listAttendanceRequests = async (params: {
	view: string;
	from_date?: string;
	to_date?: string;
	reason?: string;
	status?: string;
}) =>
	await http.get(`${BASE}.list_attendance_requests`, { params });

const getAttendanceRequest = async (name: string) =>
	await http.get(`${BASE}.get_attendance_request`, { params: { name } });

const approveAttendanceRequest = async (name: string) =>
	await http.post(`${BASE}.approve_attendance_request`, { data: { name } });

const rejectAttendanceRequest = async (name: string) =>
	await http.post(`${BASE}.reject_attendance_request`, { data: { name } });

export default {
	getFormDefaults,
	getShiftTypes,
	createAttendanceRequest,
	listAttendanceRequests,
	getAttendanceRequest,
	approveAttendanceRequest,
	rejectAttendanceRequest,
};
