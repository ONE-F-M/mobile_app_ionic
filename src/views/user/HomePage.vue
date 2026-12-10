<script setup>
import {
  IonContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewDidEnter,
  useIonRouter,
} from "@ionic/vue";
import { useUserStore } from "@/store/user";
import configuration from "@/api/configuration";
import { useCustomToast } from "@/composable/toast";
import { ref, computed } from "vue";
import Header from "@/components/Header.vue";
import MdiIcon from "@/components/base/MdiIcon.vue";
import { getServiceRoute, RESIGNATION_SUB_SERVICES } from "@/utils/serviceRouteMap";

const router = useIonRouter();
const userStore = useUserStore();

const { showErrorToast } = useCustomToast();

const services = ref([]);

const visibleServices = computed(() =>
  services.value.filter(
    s => !RESIGNATION_SUB_SERVICES.includes(s.service) && getServiceRoute(s.service) !== null
  )
);

const logout = () => {
  userStore.logout();
  router.push("/app/select-language");
};

if (!userStore.user || !userStore.token) {
  logout();
}

const goToServicePage = (service) => {
  const route = getServiceRoute(service);
  if (route) {
    router.push(route);
  }
};

const fetchServices = async ({ keepOnError = false } = {}) => {
  try {
    const { data } = await configuration.getUserServices();

    services.value = data.data.service_detail;
  } catch (error) {
    showErrorToast(error?.data?.message, error, error?.status || error?.data?.status_code);
    // A pull to refresh that fails keeps the services already on screen.
    if (!keepOnError) {
      services.value = [];
    }
  }
};

const refreshDataIfNeeded = async () => {
  const employeeId = userStore.user?.employee_id;
  if (!employeeId) return;

  const now = Date.now();
  const cacheTimeout = 2 * 60 * 1000;

  // Check age of checkin fetch
  if (now - userStore.lastCheckinFetch > cacheTimeout) {
    userStore.prefetchCheckins(employeeId);
  }

  // Check age of leaves fetch
  if (now - userStore.lastLeavesFetch > cacheTimeout) {
    userStore.prefetchLeaves(employeeId);
  }

  // Check age of shifts fetch
  if (now - userStore.lastShiftsFetch > cacheTimeout) {
    userStore.prefetchShifts(employeeId);
  }

  // Check age of geolocation fetch
  if (now - userStore.lastGeolocationFetch > cacheTimeout) {
    userStore.prefetchGeolocation(employeeId);
  }

  // Stock Entry Prefetch (Last fetch timestamp is in its own store)
  const stockEntryStore = (await import("@/store/stock_entry")).useStockEntryStore();
  if (!stockEntryStore.lastFetch || now - stockEntryStore.lastFetch > cacheTimeout) {
    userStore.prefetchStockEntries(employeeId);
  }
};

onIonViewDidEnter(() => {
  fetchServices();
  refreshDataIfNeeded();
});

// Pull to refresh: call the fetches directly so the cache timeouts in refreshDataIfNeeded are skipped.
// The store prefetches swallow their own errors, so only the services fetch can raise the toast.
const handleRefresh = async (event) => {
  try {
    const employeeId = userStore.user?.employee_id;
    const tasks = [fetchServices({ keepOnError: true })];
    if (employeeId) {
      tasks.push(
        userStore.prefetchCheckins(employeeId),
        userStore.prefetchLeaves(employeeId),
        userStore.prefetchShifts(employeeId),
        userStore.prefetchStockEntries(employeeId)
      );
    }
    await Promise.all(tasks);
  } catch (error) {
    showErrorToast(error?.data?.message, error, error?.status || error?.data?.status_code);
  } finally {
    event.target.complete();
  }
};
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding user-home-page">
      <ion-refresher slot="fixed" @ionRefresh="handleRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <Header>{{ $t("user.home.title") }}</Header>
      
      <div class="services">
        <div
          v-for="service in visibleServices"
          class="services-item"
          :key="service.service"
          @click="goToServicePage(service.service)"
        >
          <div class="services-item-icon-wrapper">
            <MdiIcon :name="service.service_icon" :size="24" />
          </div>
          <div class="services-item-label">
            {{ $i18n.locale === 'ar' ? service.service_ar : service.service }}
          </div>
        </div>
      </div>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" scoped>
.user-home-page {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 15px;
  --padding-end: 15px;
}

.services {
  display: flex;
  flex-wrap: wrap;
  margin-left: -4px;
  margin-top: 12px;
  width: calc(100% + 8px);

  &-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 25%;
    padding: 0 2.5px;
    margin-bottom: 22px;

    &-icon {
      width: 24px;
      height: 24px;
      object-fit: contain;

      &-wrapper {
        width: 66px;
        height: 62px;
        border-radius: 13px;
        font-size: 24px;
        color: #003549;
        background-color: var(--ion-color-primary);
        display: flex;
        align-items: center;
        justify-content: center;
      }
    }

    &-label {
      color: #e0e3e3;
      max-width: 73px;
      margin-top: 8px;
      text-align: center;
      font-size: 14px;
      line-height: 20px;
      font-weight: 300;
    }
  }
}
</style>
