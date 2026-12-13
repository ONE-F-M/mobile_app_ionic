import { ref } from "vue";
import profile from "@/api/profile";

// Shared between the Notifications tab badge (Tabs.vue) and the list (NotificationPage.vue).
export const unreadCount = ref(0);

export const refreshUnreadCount = async () => {
  try {
    const { data } = await profile.getUnreadNotificationCount();
    unreadCount.value = Number(data?.data?.count) || 0;
  } catch (error) {
    // The badge is a hint; keep the last known count when the call fails.
    console.error(error);
  }
};

export const decrementUnreadCount = () => {
  unreadCount.value = Math.max(0, unreadCount.value - 1);
};
