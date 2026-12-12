import api from "../lib/axios";
import type { NotificationsResponse } from "../types/notification";

export const getNotifications = async (): Promise<NotificationsResponse> => {
  const response = await api.get<NotificationsResponse>("/notifications");
  return response.data;
};

export const markNotificationRead = async (
  notificationId: string,
): Promise<void> => {
  await api.patch(
    `/notifications/${encodeURIComponent(notificationId)}/read`,
  );
};

export const markAllNotificationsRead = async (): Promise<void> => {
  await api.patch("/notifications/read-all");
};

export const deleteNotification = async (
  notificationId: string,
): Promise<void> => {
  await api.delete(`/notifications/${encodeURIComponent(notificationId)}`);
};
