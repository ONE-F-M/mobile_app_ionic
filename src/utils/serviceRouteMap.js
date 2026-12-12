export const serviceRouteMap = {
  "Checkin Checkout": "/app/employee-checkin",
  "Leaves": "/app/leave-application",
  "New Leave Application": "/app/leave-application/new",
  "Pay Slips": "/payslip",
  "Employee Resignation": "/app/employee-resignation",
  "Resignation Withdrawal": "/app/employee-resignation-withdrawal/new",
  "Resignation Extension": "/app/employee-resignation-date-adjustment/new",
  "Advances": "/advance",
  "Letters": "/letter",
  // WI-002301: keyed on the App Service name the backend creates - rename either and
  // the tile silently falls back to /service.
  "Uniform Request": "/app/request-for-material/new",
  // Keyed on the App Service name the backend creates.
  "Penalty Issuance": "/app/penalty-issuance/new",
  // Keyed on the App Service name the backend creates.
  "Attendance Request": "/app/attendance-request",
  // Keyed on the App Service name the backend creates; shown to shift-working employees only.
  "Shift Permission": "/app/shift-permission",
  // Keyed on the App Service name the backend creates.
  "Shift Request": "/app/shift-request",
};

// Paths registered in src/router/index.js; most routes are unnamed, so router.hasRoute cannot be used.
export const REGISTERED_SERVICE_ROUTES = [
  "/app/employee-checkin",
  "/app/leave-application",
  "/app/leave-application/new",
  "/app/employee-resignation",
  "/app/employee-resignation-withdrawal/new",
  "/app/employee-resignation-date-adjustment/new",
  "/app/request-for-material/new",
  "/app/penalty-issuance/new",
  "/app/attendance-request",
  "/app/shift-permission",
  "/app/shift-request",
];

export const getServiceRoute = (service) => {
  const route = serviceRouteMap[service];
  return route && REGISTERED_SERVICE_ROUTES.includes(route) ? route : null;
};

// Withdrawal and Extension are actions reached from inside Employee
// Resignation, not standalone features -- they should never appear as their
// own entry anywhere a user picks/manages services (home screen, Manage
// Services), only "Employee Resignation" should.
export const RESIGNATION_SUB_SERVICES = ["Resignation Withdrawal", "Resignation Extension"];
