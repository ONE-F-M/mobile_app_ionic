<template>
  <ion-app :class="appClasses" :dir="rtl ? 'rtl' : 'ltr'">
    <ion-router-outlet />
    <AppUpdateGate />
  </ion-app>
</template>

<script setup>
import { IonApp, IonRouterOutlet } from "@ionic/vue";
import { useLangStore } from "@/store/lang.js";
import { storeToRefs } from "pinia";
import { computed, onMounted, onUnmounted, watch } from 'vue';
import { setUser as setSentryUser } from "@sentry/capacitor";
import { Capacitor } from '@capacitor/core';
import { App as CapacitorApp } from '@capacitor/app';
import { useResignationNotifier } from '@/composable/useResignationNotifier';
import { useExitOnBack } from "@/composable/useExitOnBack.js";
import { consumePendingNotificationUrl, usePushRegistration } from "@/composable/usePushRegistration.js";
import { useAppVersion } from "@/composable/useAppVersion.js";
import { useNetworkStatus } from "@/composable/useNetworkStatus.js";
import AppUpdateGate from "@/components/AppUpdateGate.vue";
import { useUserStore } from "@/store/user";
import router from "@/router";
import { appLinkPath } from "@/utils/notificationUrl";

const langStore = useLangStore();
const { rtl } = storeToRefs(langStore);

const { checkForUpdates } = useResignationNotifier();
useExitOnBack();
const { addListeners, register } = usePushRegistration();
const userStore = useUserStore();
const { checkAppVersion } = useAppVersion();
const { start: startNetworkStatus } = useNetworkStatus();
// Sentry gets the employee id only (no name, email or IP); signed out clears it.
watch(
  () => userStore.user?.employee_id,
  (employeeId) => setSentryUser(employeeId ? { id: employeeId } : null),
  { immediate: true },
);
let appStateListener;
let appUrlListener;

const openAppLink = ({ url }) => router.push(appLinkPath(router, url));

onMounted(async () => {
  startNetworkStatus().catch((err) => console.warn("Network status unavailable: ", err));
  checkAppVersion();
  checkForUpdates();
  // A signed-in launch never reaches the login page, so the tap listener is attached here.
  addListeners()
    .then(consumePendingNotificationUrl)
    .catch((err) => console.error("Failed to open the tapped notification: ", err));
  // Already signed in and already allowed: refresh the web push token once per app start.
  if (
    !Capacitor.isNativePlatform() &&
    typeof Notification !== "undefined" &&
    Notification.permission === "granted" &&
    userStore.token
  ) {
    register().catch((err) => console.warn("Web push token refresh failed: ", err));
  }
  appUrlListener = await CapacitorApp.addListener('appUrlOpen', openAppLink);
  if (Capacitor.isNativePlatform()) {
    CapacitorApp.getLaunchUrl()
      .then((launch) => launch?.url && openAppLink(launch))
      .catch((err) => console.error("Failed to open the app link: ", err));
  }
  appStateListener = await CapacitorApp.addListener('appStateChange', ({ isActive }) => {
    if (isActive) {
      checkAppVersion();
      checkForUpdates();
    }
  });
});

onUnmounted(() => {
  appStateListener?.remove();
  appUrlListener?.remove();
});

const platform = computed(() => Capacitor.getPlatform());
const isIOS = computed(() => platform.value === "ios");

const appClasses = computed(() => {
  const classes = [];

  if (isIOS.value) {
    classes.push('ios', 'ion-page');
  }
  if (rtl.value) {
    classes.push('rtl');
  }

  return classes;
});
</script>
