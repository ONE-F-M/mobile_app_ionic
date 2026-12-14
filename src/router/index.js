import { createRouter, createWebHistory } from "@ionic/vue-router";
import { authGuard } from "@/middleware/loggedIn";
import { authStorageReady } from "@/utils/authStorage";
import { restoreSessionGuard } from "@/utils/biometricSession";
import EnrollmentStartPage from "@/views/enrollment/EnrollmentStartPage.vue";
import { useUserStore } from "@/store/user";

// OPTIMIZATION 1: Removed static import of EnrollmentStartPage to reduce initial bundle size.

const routes = [
  {
    path: "/",
    redirect: "/app",
  },
  {
    path: "/app/select-language",
    component: () => import("@/views/SelectLanguage.vue"),
    meta: { isGuest: true },
  },
  {
    path: "/app/employee-id",
    component: () => import("@/views/authentication/EmployeeId.vue"),
    meta: { isGuest: true },
  },
  {
    path: "/app/login",
    component: () => import("@/views/authentication/LoginPage.vue"),
    meta: { isGuest: true },
  },
  // Auth Flow Group
  {
    path: "/app/register",
    redirect: "/app/register/method",
  },
  {
    path: "/app/register/method",
    component: () => import("@/views/authentication/VerificationMethodPage.vue"),
  },
  {
    path: "/app/register/verify-code",
    component: () => import("@/views/authentication/VerifyOtpCodePage.vue"),
  },
  {
    path: "/app/register/set-password",
    component: () => import("@/views/authentication/SetPasswordPage.vue"),
  },

  // OPTIMIZATION 2: Enrollment Flow
  {
    path: "/app/enrollment",
    component: EnrollmentStartPage,
    meta: { requiresAuth: true },
  },
  {
    path: "/app/data-use",
    component: () => import("@/views/consent/DataUsePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/enroll-success",
    component: () => import("@/views/enrollment/EnrollmentResult.vue"),
    props: { type: "success", action: "/app" },
    meta: { requiresAuth: true },
  },
  {
    path: "/app/enroll-failure",
    component: () => import("@/views/enrollment/EnrollmentResult.vue"),
    props: { type: "failure", action: "/app/enrollment" },
    meta: { requiresAuth: true },
  },

  // Main App Flow
  {
    path: "/app",
    component: () => import("@/views/user/Tabs.vue"),
    redirect: "/app/dashboard",
    meta: { requiresAuth: true },
    children: [
      {
        path: "/app/dashboard",
        component: () => import("@/views/user/HomePage.vue"),
      },
      {
        path: "/app/service",
        component: () => import("@/views/user/ServicePage.vue"),
      },
      {
        path: "/app/notification",
        component: () => import("@/views/user/NotificationPage.vue"),
      },
      {
        path: "/app/profile",
        component: () => import("@/views/user/ProfilePage.vue"),
      },
    ],
  },

  {
    path: "/app/profile/change-password",
    name: "change-password",
    component: () => import("@/views/user/ChangePasswordPage.vue"),
    meta: { requiresAuth: true },
  },

  // Requisition Flow
  {
    path: "/app/request-for-material/new",
    name: "uniform-request",
    component: () =>
      import("@/views/requisition/UniformRequestCreatePage.vue"),
    meta: { requiresAuth: true },
  },

  {
    path: "/app/penalty-issuance/new",
    name: "penalty-issuance",
    component: () => import("@/views/legal/penalty/Create.vue"),
    meta: { requiresAuth: true },
  },

  // Attendance Request Flow
  {
    name: "attendance-request-list",
    path: "/app/attendance-request",
    component: () => import("@/views/attendance_request/AttendanceRequestListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/attendance-request/new",
    component: () => import("@/views/attendance_request/AttendanceRequestCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    // Push notifications open this route (data.url = /app/attendance-request/<name>).
    path: "/app/attendance-request/:id",
    component: () => import("@/views/attendance_request/AttendanceRequestDetailsPage.vue"),
    meta: { requiresAuth: true },
  },

  // Shift Request Flow
  {
    name: "shift-request-list",
    path: "/app/shift-request",
    component: () => import("@/views/shifts/ShiftRequestListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/shift-request/new",
    component: () => import("@/views/shifts/ShiftRequestCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/shift-request/:id",
    component: () => import("@/views/shifts/ShiftRequestDetailsPage.vue"),
    meta: { requiresAuth: true },
  },

  // Shift Permission Flow
  {
    name: "shift-permission-list",
    path: "/app/shift-permission",
    component: () => import("@/views/shift_permission/ShiftPermissionListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/shift-permission/new",
    component: () => import("@/views/shift_permission/ShiftPermissionCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    // Push notifications open this route (data.url = /app/shift-permission/<name>).
    path: "/app/shift-permission/:id",
    component: () => import("@/views/shift_permission/ShiftPermissionDetailsPage.vue"),
    meta: { requiresAuth: true },
  },

  // Checkin Flow
  {
    path: "/app/employee-checkin",
    component: () => import("@/views/checkin/CheckinListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/employee-checkin/new",
    component: () => import("@/views/checkin/CheckinGeolocation.vue"),
    meta: { requiresAuth: true }
  },

  // Leaves Flow 
  // OPTIMIZATION 3: Grouped logical features
  {
    name: "leaves-list",
    path: "/app/leave-application",
    component: () => import("@/views/leaves/LeavesListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/leave-application/new",
    component: () => import("@/views/leaves/LeaveCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/leave-application/:id",
    component: () => import("@/views/leaves/LeaveDetailsPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/employee-resignation",
    component: () => import("@/views/resignation/ResignationListPage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/employee-resignation/new",
    component: () => import("@/views/resignation/ResignationCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/employee-resignation/:id",
    component: () => import("@/views/resignation/ResignationCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: "/app/employee-resignation-withdrawal/new",
    component: () => import("@/views/resignation/WithdrawalCreatePage.vue"),
    meta: { requiresAuth: true },
  },
  {
    path: '/app/employee-resignation-date-adjustment/new',
    name: 'resignation_extension',
    component: () => import('@/views/resignation/ExtensionCreatePage.vue'),
    meta: { requiresAuth: true },
  },

  // Any address that is not registered goes to /app; authGuard then sends a guest to language selection.
  {
    path: "/:pathMatch(.*)*",
    name: "not-found",
    redirect: "/app",
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.VITE_BASE_URL),
  routes,
});

router.beforeEach(() => authStorageReady);
router.beforeEach(restoreSessionGuard);
router.beforeEach(authGuard);

export default router;
