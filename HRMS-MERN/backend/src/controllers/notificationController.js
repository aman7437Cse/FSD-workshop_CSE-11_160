import { asyncHandler } from '../middleware/asyncHandler.js';
import * as notificationService from '../services/notificationService.js';
import { sendSuccess } from '../utils/ApiResponse.js';

export const listMyNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listMyNotifications(req.user._id, req.query);
  return sendSuccess(res, {
    message: 'Notifications retrieved',
    data: {
      items: result.items,
      unreadCount: result.unreadCount,
    },
    meta: result.meta,
  });
});

export const markRead = asyncHandler(async (req, res) => {
  const updated = await notificationService.markNotificationRead(req.params.id, req.user._id);
  return sendSuccess(res, {
    message: 'Notification marked as read',
    data: updated,
  });
});

export const markAllRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsRead(req.user._id);
  return sendSuccess(res, {
    message: 'All notifications marked as read',
    data: result,
  });
});

export const removeNotification = asyncHandler(async (req, res) => {
  const result = await notificationService.deleteNotification(req.params.id, req.user._id);
  return sendSuccess(res, {
    message: 'Notification deleted',
    data: result,
  });
});

export const postAnnouncement = asyncHandler(async (req, res) => {
  const result = await notificationService.broadcastAnnouncement(req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: `HR announcement sent to ${result.count} active user(s)`,
    data: result,
  });
});

