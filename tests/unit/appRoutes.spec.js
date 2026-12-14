import { describe, expect, it, vi } from "vitest";
import { createMemoryHistory, createRouter as createVueRouter } from "vue-router";

// Only the route table matters here: capture it instead of building the Ionic router.
vi.mock("@ionic/vue-router", () => ({
  createRouter: (options) => ({ routes: options.routes, beforeEach: vi.fn() }),
  createWebHistory: vi.fn(),
}));
vi.mock("@/middleware/loggedIn", () => ({ authGuard: vi.fn() }));
vi.mock("@/utils/authStorage", () => ({ authStorageReady: Promise.resolve() }));
vi.mock("@/store/user", () => ({ useUserStore: () => ({}) }));
vi.mock("@/store/lang", () => ({ useLangStore: () => ({ lang: "en" }) }));
vi.mock("@/views/enrollment/EnrollmentStartPage.vue", () => ({ default: { name: "EnrollmentStartPage" } }));

const { default: appRouter } = await import("@/router");
const routes = appRouter.routes;

const memoryRouter = createVueRouter({ history: createMemoryHistory(), routes });

// Every doctype row of the address map: new address, then the page that opens.
const DOCTYPE_ROWS = [
  ["/app/leave-application", "views/leaves/LeavesListPage.vue"],
  ["/app/leave-application/new", "views/leaves/LeaveCreatePage.vue"],
  ["/app/leave-application/HR-LAP-2026-02034", "views/leaves/LeaveDetailsPage.vue"],
  ["/app/employee-resignation", "views/resignation/ResignationListPage.vue"],
  ["/app/employee-resignation/new", "views/resignation/ResignationCreatePage.vue"],
  ["/app/employee-resignation/HR-RES-1", "views/resignation/ResignationCreatePage.vue"],
  ["/app/employee-resignation-withdrawal/new", "views/resignation/WithdrawalCreatePage.vue"],
  ["/app/employee-resignation-date-adjustment/new", "views/resignation/ExtensionCreatePage.vue"],
  ["/app/employee-checkin", "views/checkin/CheckinListPage.vue"],
  ["/app/employee-checkin/new", "views/checkin/CheckinGeolocation.vue"],
  ["/app/penalty-issuance/new", "views/legal/penalty/Create.vue"],
  ["/app/request-for-material/new", "views/requisition/UniformRequestCreatePage.vue"],
  ["/app/attendance-request", "views/attendance_request/AttendanceRequestListPage.vue"],
  ["/app/attendance-request/new", "views/attendance_request/AttendanceRequestCreatePage.vue"],
  ["/app/attendance-request/HR-AR-1", "views/attendance_request/AttendanceRequestDetailsPage.vue"],
  ["/app/shift-permission", "views/shift_permission/ShiftPermissionListPage.vue"],
  ["/app/shift-permission/new", "views/shift_permission/ShiftPermissionCreatePage.vue"],
  ["/app/shift-permission/HR-SP-1", "views/shift_permission/ShiftPermissionDetailsPage.vue"],
  ["/app/shift-request", "views/shifts/ShiftRequestListPage.vue"],
  ["/app/shift-request/new", "views/shifts/ShiftRequestCreatePage.vue"],
  ["/app/shift-request/SHR-0001", "views/shifts/ShiftRequestDetailsPage.vue"],
];

const OLD_PATHS = [
  "/home",
  "/dashboard",
  "/leaves",
  "/leaves/add",
  "/leaves/HR-LAP-2026-02034",
  "/resignation",
  "/resignation/add",
  "/resignation/withdraw",
  "/resignation/extend",
  "/checkin",
  "/checkin/geolocation",
  "/penalty-issuance",
  "/uniform-request",
  "/login",
];

const collectPaths = (list) =>
  list
    .filter((route) => route.name !== "not-found")
    .flatMap((route) => [route.path, ...collectPaths(route.children || [])]);

describe("app routes", () => {
  it("registers only / and addresses that start with /app", () => {
    for (const path of collectPaths(routes)) {
      expect(path === "/" || path === "/app" || path.startsWith("/app/"), path).toBe(true);
    }
  });

  it("redirects / to /app and /app to the dashboard", () => {
    expect(routes.find((route) => route.path === "/").redirect).toBe("/app");
    expect(routes.find((route) => route.path === "/app").redirect).toBe("/app/dashboard");
  });

  it("opens language selection at /app/select-language as a guest page", () => {
    const route = routes.find((r) => r.path === "/app/select-language");
    expect(route.meta.isGuest).toBe(true);
    expect(String(route.component)).toContain("views/SelectLanguage.vue");
  });

  it.each(DOCTYPE_ROWS)("%s opens %s", (path, page) => {
    const matched = memoryRouter.resolve(path).matched;
    expect(matched.length, path).toBeGreaterThan(0);
    expect(String(matched[matched.length - 1].components.default)).toContain(page);
  });

  it("keeps the route names", () => {
    expect(memoryRouter.hasRoute("leaves-list")).toBe(true);
    expect(memoryRouter.hasRoute("uniform-request")).toBe(true);
    expect(memoryRouter.hasRoute("penalty-issuance")).toBe(true);
    expect(memoryRouter.hasRoute("resignation_extension")).toBe(true);
    expect(memoryRouter.hasRoute("shift-request-list")).toBe(true);
  });

  it("protects the three shift request routes with requiresAuth", () => {
    for (const path of ["/app/shift-request", "/app/shift-request/new", "/app/shift-request/:id"]) {
      expect(routes.find((r) => r.path === path).meta.requiresAuth, path).toBe(true);
    }
  });

  it("no longer registers the old addresses; they fall to the not-found route", () => {
    for (const path of OLD_PATHS) {
      const matched = memoryRouter.resolve(path).matched;
      expect(matched.map((record) => record.name), path).toEqual(["not-found"]);
    }
  });

  it("sends an unregistered address to /app through the last catch-all route", () => {
    const last = routes[routes.length - 1];
    expect(last.path).toBe("/:pathMatch(.*)*");
    expect(last.name).toBe("not-found");
    expect(last.redirect).toBe("/app");
    for (const path of ["/leaves/HR-LAP-2026-02034", "/checkin", "/app/does-not-exist"]) {
      const matched = memoryRouter.resolve(path).matched;
      expect(matched[matched.length - 1].name, path).toBe("not-found");
    }
  });

  it("still resolves registered addresses to their own page, not the catch-all", () => {
    for (const [path] of DOCTYPE_ROWS) {
      const matched = memoryRouter.resolve(path).matched;
      expect(matched.some((record) => record.name === "not-found"), path).toBe(false);
    }
  });

  it("points the enrollment result screens at /app addresses", () => {
    expect(routes.find((r) => r.path === "/app/enroll-success").props.action).toBe("/app");
    expect(routes.find((r) => r.path === "/app/enroll-failure").props.action).toBe("/app/enrollment");
  });
});
