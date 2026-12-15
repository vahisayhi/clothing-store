import { api } from './api.js';

export const getNotifications = (params, signal) => api.get('/admin/notifications', { params, signal });
export const getUnreadCount = (signal) => api.get('/admin/notifications/unread-count', { signal }).then(({ data }) => data.count);
export const markNotificationRead = (id) => api.patch(`/admin/notifications/${id}/read`).then(({ data }) => data.notification);
export const markAllNotificationsRead = () => api.patch('/admin/notifications/read-all').then(({ data }) => data.updated);