import { httpService } from "./http.service";

const getUserProfile = async (payload: { employee_id: string }) =>
  await httpService.get(`api.get_user_details`, {
    params: payload,
  });

// The Digital Employee ID card shown under Profile. The card, QR code included, is
// built server side from the Employee ID record; the app only renders what comes back.
const getDigitalEmployeeId = async (payload: { employee_id: string }) =>
  await httpService.get(`v2.user.get_digital_employee_id`, {
    params: payload,
  });

const getNotificationList = async (payload: { start: number; page_length: number }) =>
  await httpService.get(`v1.notification.get_notification_list`, {
    params: payload,
  });

const markNotificationRead = async (name: string) =>
  await httpService.post(`v1.notification.mark_notification_read`, {
    data: { name },
  });

const getUnreadNotificationCount = async () =>
  await httpService.get(`v1.notification.get_unread_notification_count`);

interface NotificationDeviceId {
  employee_id: string;
  fcm_token: string;
  device_os: "ios" | "android" | "web";
}
const setDeviceIdNotifications = async (payload: NotificationDeviceId) =>
  await httpService.post(`v1.user.store_fcm_token`, {
    data: payload,
  });

const pushNotification = async () =>
  await httpService.post(`v1.api.push_notification_rest_api_for_checkin`, {
    data: {
      employee_id: "HR-EMP-02756",
      title: "Ionic Test message",
      body: "Test message from app",
      checkout: "False",
      arriveLate: "True",
      checkin: "True",
    },
    headers: {
      Accept: "*/*",
      "Accept-Encoding": "gzip, deflate, br",
      Connection: "keep-alive",
    },
  });

const updateProfileImage = async (payload: {
  employee_id: string;
  image: string;
}) =>
  await httpService.post(`v1.user.change_user_profile_image`, {
    data: payload,
    headers: {
      "Content-Type": "multipart/form-data",
      "Accept": "*/*",
      "Accept-Encoding": "gzip, deflate, br",
      "Connection": "keep-alive",
    },
  });

export default {
  getUserProfile,
  getDigitalEmployeeId,
  getNotificationList,
  markNotificationRead,
  getUnreadNotificationCount,
  updateProfileImage,
  setDeviceIdNotifications,
  pushNotification,
};
