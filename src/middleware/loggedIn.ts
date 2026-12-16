import { useUserStore } from "@/store/user";
import { useLangStore } from "@/store/lang";

// The page a signed-out user asked for, opened once they sign in.
let pendingRedirect: string | null = null;

export function takePendingRedirect() {
  const path = pendingRedirect;
  pendingRedirect = null;
  return path;
}

/**
 * Global navigation guard. Export this and use it in router.beforeEach().
 * - Routes with meta.isGuest = true → redirect authenticated users to /app
 * - Routes with meta.requiresAuth = true → redirect unauthenticated users to /app/employee-id, or /app/select-language when no language is saved
 */
export function authGuard(to: any, from: any, next: any) {
  const userStore = useUserStore();
  const isAuthenticated = !!(userStore.user && userStore.token);

  if (to.meta.requiresAuth && !isAuthenticated) {
    pendingRedirect = to.fullPath;
    const path = useLangStore().lang ? "/app/employee-id" : "/app/select-language";
    next({ path, query: { redirect: to.fullPath } });
  } else if (to.meta.isGuest && isAuthenticated) {
    next({ path: "/app" });
  } else {
    next();
  }
}

// Keep legacy named exports for backward compatibility
export const isLoggedInForbidden = (to: any, from: any, next: any) => {
  const userStore = useUserStore();
  if (userStore.user && userStore.token) {
    next({ path: "/app" });
  } else {
    next();
  }
};

export const isAuthenticated = (to: any, from: any, next: any) => {
  const userStore = useUserStore();
  if (!userStore.user || !userStore.token) {
    next({ path: "/app/select-language" });
  } else {
    next();
  }
};
