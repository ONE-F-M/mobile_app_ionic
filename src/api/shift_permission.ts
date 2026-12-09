import { httpService as http } from "./http.service";

// The server always acts for the logged-in user, so no employee id is sent.
const BASE = "v2.shift_permission";

/** Read-only employee details and the default date. */
const getFormDefaults = async () => await http.get(`${BASE}.get_form_defaults`);

/** Shift, roster type and approver for a date (YYYY-MM-DD). 404 when there is no shift. */
const getShiftDetails = async (date: string) =>
	await http.get(`${BASE}.get_shift_details`, { params: { date } });

/** Creates the request and sends it for approval in one step. */
const createShiftPermission = async (data: object) =>
	await http.post(`${BASE}.create_shift_permission`, { data });

/**
 * view: "mine" for my requests, "to_approve" for requests waiting on me.
 * from_date / to_date (YYYY-MM-DD) filter on the date posted, as the Leave list does;
 * log_type and status narrow it further (status applies to "mine" only).
 */
const listShiftPermissions = async (params: {
	view: string;
	from_date?: string;
	to_date?: string;
	log_type?: string;
	status?: string;
}) =>
	await http.get(`${BASE}.list_shift_permissions`, { params });

const getShiftPermission = async (name: string) =>
	await http.get(`${BASE}.get_shift_permission`, { params: { name } });

const approveShiftPermission = async (name: string) =>
	await http.post(`${BASE}.approve_shift_permission`, { data: { name } });

const rejectShiftPermission = async (name: string) =>
	await http.post(`${BASE}.reject_shift_permission`, { data: { name } });

export default {
	getFormDefaults,
	getShiftDetails,
	createShiftPermission,
	listShiftPermissions,
	getShiftPermission,
	approveShiftPermission,
	rejectShiftPermission,
};
