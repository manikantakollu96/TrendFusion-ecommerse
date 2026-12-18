const { Notification, User } = require('../../database/models');

async function createUserNotification(userId, notification, session) {
  const record = new Notification({ ...notification, user: userId, audience: null });
  if (session) await record.save({ session });
  else await record.save();
  return record;
}

async function createBroadcastNotification(audience, notification, session) {
  const record = new Notification({ ...notification, user: null, audience });
  if (session) await record.save({ session });
  else await record.save();
  return record;
}

async function createAdminNotifications(notification, session) {
  let query = User.find({ role: 'ADMIN', status: 'active' }).select('_id');
  if (session) query = query.session(session);
  const admins = await query.lean();
  return Promise.all(admins.map((admin) => createUserNotification(admin._id, notification, session)));
}

async function materializeAudienceNotifications(userId) {
  const cutoff = new Date(Date.now() - 365 * 24 * 60 * 60 * 1000);
  const cursor = Notification.find({ audience: 'all_users', createdAt: { $gte: cutoff } })
    .sort({ createdAt: 1 }).lean().cursor({ batchSize: 200 });
  let batch = [];
  const persistBatch = async (sources) => {
    if (!sources.length) return;
    const ids = sources.map((source) => source._id);
    const existing = await Notification.find({ user: userId, sourceBroadcast: { $in: ids } }).select('sourceBroadcast').lean();
    const existingIds = new Set(existing.map((record) => String(record.sourceBroadcast)));
    const operations = sources.filter((source) => !existingIds.has(String(source._id))).map((source) => ({ updateOne: {
      filter: { user: userId, sourceBroadcast: source._id },
      update: { $setOnInsert: {
        user: userId, audience: null, sourceBroadcast: source._id,
        type: source.type, title: source.title, message: source.message, link: source.link,
        data: source.data, readAt: null, createdAt: source.createdAt, updatedAt: source.updatedAt,
      } },
      upsert: true,
    } }));
    if (!operations.length) return;
    try { await Notification.bulkWrite(operations, { ordered: false }); }
    catch (error) { if (error.code !== 11000 && !error.writeErrors?.every((entry) => entry.code === 11000)) throw error; }
  };
  try {
    for await (const source of cursor) {
      batch.push(source);
      if (batch.length >= 200) {
        await persistBatch(batch);
        batch = [];
      }
    }
    await persistBatch(batch);
  } finally { await cursor.close(); }
}

module.exports = { createUserNotification, createBroadcastNotification, createAdminNotifications, materializeAudienceNotifications };
