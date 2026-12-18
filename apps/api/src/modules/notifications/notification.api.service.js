const { Notification } = require('../../database/models');
const { materializeAudienceNotifications } = require('./notification.service');
const { ApiError } = require('../../utils/api-error');

async function list(userId, query) {
  await materializeAudienceNotifications(userId);
  const filter = { user: userId };
  if (query.status === 'read') filter.readAt = { $ne: null };
  if (query.status === 'unread') filter.readAt = null;
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip((query.page - 1) * query.limit).limit(query.limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ user: userId, readAt: null }),
  ]);
  return {
    items: notifications.map((notification) => ({
      id: String(notification._id), type: notification.type, title: notification.title,
      message: notification.message, link: notification.link, data: notification.data,
      readAt: notification.readAt, createdAt: notification.createdAt,
    })),
    unreadCount,
    pagination: { page: query.page, limit: query.limit, total, totalPages: Math.ceil(total / query.limit) },
  };
}

async function setRead(userId, notificationId, read) {
  const notification = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { readAt: read ? new Date() : null } },
    { new: true },
  ).lean();
  if (!notification) throw new ApiError(404, 'Notification not found.', [], 'NOTIFICATION_NOT_FOUND');
  return { id: String(notification._id), readAt: notification.readAt };
}

async function markAllRead(userId) {
  const result = await Notification.updateMany({ user: userId, readAt: null }, { $set: { readAt: new Date() } });
  return { updatedCount: result.modifiedCount };
}

module.exports = { list, setRead, markAllRead };
