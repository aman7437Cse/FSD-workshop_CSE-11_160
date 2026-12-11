import { Notification } from '../models/Notification.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { emitUserNotification } from '../utils/socketServer.js';

export async function createAndEmitNotification(payload) {
  const doc = await Notification.create(payload);
  emitUserNotification(doc.recipientId, doc.toObject());
  return doc;
}

export async function broadcastAnnouncement({ title, message }) {
  const activeUsers = await User.find({ isActive: true }).select('_id');
  if (activeUsers.length === 0) return { count: 0 };

  const docs = await Notification.insertMany(
    activeUsers.map((u) => ({
      recipientId: u._id,
      type: 'SYSTEM',
      title,
      message,
      relatedEntity: { model: null, id: null },
    }))
  );

  docs.forEach((doc) => {
    emitUserNotification(doc.recipientId, doc.toObject());
  });

  return { count: docs.length };
}

export async function listMyNotifications(userId, query = {}) {
  const page = Math.max(1, Number(query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(query.limit) || 20));

  const filter = { recipientId: userId };
  if (query.unreadOnly === 'true') {
    filter.isRead = false;
  }
  if (query.category === 'LEAVES') {
    filter.type = { $in: ['LEAVE_APPLIED', 'LEAVE_APPROVED', 'LEAVE_REJECTED'] };
  } else if (query.category === 'PAYROLL') {
    filter.type = { $in: ['PAYROLL_PROCESSED', 'PAYROLL_PAID'] };
  } else if (query.category === 'SYSTEM') {
    filter.type = { $in: ['SYSTEM', 'ATTENDANCE_ALERT'] };
  }

  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ recipientId: userId, isRead: false }),
  ]);

  return {
    items,
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function markNotificationRead(id, userId) {
  const notification = await Notification.findOneAndUpdate(
    { _id: id, recipientId: userId },
    { isRead: true, readAt: new Date() },
    { returnDocument: 'after' }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
  }
  return notification;
}

export async function markAllNotificationsRead(userId) {
  await Notification.updateMany(
    { recipientId: userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );
  return { unreadCount: 0 };
}

export async function deleteNotification(id, userId) {
  const deleted = await Notification.findOneAndDelete({ _id: id, recipientId: userId });
  if (!deleted) {
    throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
  }
  return { id };
}

