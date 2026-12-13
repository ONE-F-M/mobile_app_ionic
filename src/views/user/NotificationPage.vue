<script setup>
import {
  IonContent,
  IonInfiniteScroll,
  IonInfiniteScrollContent,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  onIonViewWillEnter,
} from "@ionic/vue";

import BellIcon from "@/components/icon/BellIcon.vue";
import Header from "@/components/Header.vue";
import { useCustomToast } from "@/composable/toast";
import { decrementUnreadCount, refreshUnreadCount } from "@/composable/useUnreadNotifications";
import profile from "@/api/profile";
import { toRouterPath } from "@/utils/notificationUrl";
import { ref } from "vue";
import { useRouter } from "vue-router";
import useDateHelper from "@/composable/useDateHelper";

const PAGE_LENGTH = 20;

const { showErrorToast } = useCustomToast();
const router = useRouter();

const { formatDate } = useDateHelper();

const notifications = ref([]);
const loaded = ref(false);
const infiniteDisabled = ref(false);

const toCard = (row) => ({
  id: row.name,
  title: row.title,
  content: row.subject,
  time: row.creation,
  category: row.category,
  read: row.read ? 1 : 0,
  document_type: row.document_type,
  document_name: row.document_name,
  app_path: row.app_path,
});

// Returns the cards of one page, or null when the request failed (the error toast is already shown).
const fetchPage = async (start) => {
  try {
    const { data } = await profile.getNotificationList({ start, page_length: PAGE_LENGTH });
    return (data?.data || []).map(toCard);
  } catch (error) {
    console.error(error);
    showErrorToast(error?.data?.message, error?.data?.error, error?.data?.status_code);
    return null;
  }
};

// Loads the first page again and turns the infinite scroll back on.
const fetchNotifications = async () => {
  const page = await fetchPage(0);
  if (page === null) {
    return;
  }
  notifications.value = page;
  loaded.value = true;
  infiniteDisabled.value = page.length < PAGE_LENGTH;
};

const handleInfinite = async (event) => {
  try {
    const page = await fetchPage(notifications.value.length);
    if (page !== null) {
      notifications.value = [...notifications.value, ...page];
      infiniteDisabled.value = page.length < PAGE_LENGTH;
    }
  } finally {
    event.target.complete();
  }
};

onIonViewWillEnter(async () => {
  await fetchNotifications();
});

// Pull to refresh: there is no cache here. On failure fetchPage shows the error toast
// and leaves the notifications already on screen.
const handleRefresh = async (event) => {
  try {
    await fetchNotifications();
    await refreshUnreadCount();
  } finally {
    event.target.complete();
  }
};

// Mark read first; a failure leaves the card unread but must not stop the record from opening.
const openNotification = async (notification) => {
  if (!notification.read) {
    try {
      await profile.markNotificationRead(notification.id);
      notification.read = 1;
      decrementUnreadCount();
    } catch (error) {
      console.error(error);
    }
  }

  // No fallback: a notification without a known app screen keeps the user on the list.
  const target = toRouterPath(router, notification.app_path, null);
  if (target) {
    router.push(target);
  }
};
</script>

<template>
  <ion-page>
    <ion-content class="ion-padding content">
      <ion-refresher slot="fixed" @ionRefresh="handleRefresh($event)">
        <ion-refresher-content></ion-refresher-content>
      </ion-refresher>

      <Header>{{ $t("user.notification.title") }}</Header>
      <div class="notifications-wrapper">
        <p v-if="loaded && notifications.length === 0" class="body-medium notification-empty">
          {{ $t("user.notification.empty") }}
        </p>
        <template v-for="notification in notifications" :key="notification.id">
          <div
            class="notification"
            :class="{ unread: !notification.read }"
            role="button"
            tabindex="0"
            @click="openNotification(notification)"
            @keyup.enter="openNotification(notification)"
          >
            <div class="notification-header">
              <div class="notification-title">
                <BellIcon />
                <span class="label-large">{{ notification.title }}</span>
              </div>

              <span class="body-small notification-time">{{
                notification.time ? `${formatDate(notification.time, "D MMM")} at ${formatDate(notification.time, "h:mm A")}` : ""
              }}</span>
            </div>
            <p class="body-medium notification-content">
              {{ notification.content }}
            </p>
          </div>
        </template>
      </div>

      <ion-infinite-scroll :disabled="infiniteDisabled" @ionInfinite="handleInfinite($event)">
        <ion-infinite-scroll-content></ion-infinite-scroll-content>
      </ion-infinite-scroll>
    </ion-content>
  </ion-page>
</template>

<style lang="scss" scoped>
.content {
  --padding-top: 0;
  --padding-bottom: 24px;
  --padding-start: 15px;
  --padding-end: 15px;
}

.notifications-wrapper {
  margin-top: 6px;
}

.notification-empty {
  color: var(--ion-color-medium-contrast);
  margin-top: 32px;
  text-align: center;
}

.notification {
  border: 1px solid var(--ion-color-medium-shade);
  border-radius: 12px;
  box-sizing: border-box;
  cursor: pointer;
  max-width: 100%;
  padding: 10px 12px;
  margin-bottom: 8px;
  overflow-wrap: anywhere;

  .notification-header {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    color: var(--ion-color-secondary);

    .notification-title {
      display: flex;
      font-weight: 400;
      gap: 12px;
      min-width: 0;
    }

    .bell-icon {
      font-size: 20px;
    }
  }

  .notification-time {
    color: var(--ion-color-medium-contrast);
    font-weight: 300;
    text-wrap: nowrap;
  }

  .notification-content {
    color: var(--ion-color-dark-contrast);
    font-weight: 300;
    margin: 6px 0;
  }

  &.unread {
    .notification-title span,
    .notification-content {
      font-weight: 700;
    }
  }
}
</style>
