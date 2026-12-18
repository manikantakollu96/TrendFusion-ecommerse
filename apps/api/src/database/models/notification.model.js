const mongoose = require('mongoose');

const { Schema } = mongoose;

const notificationSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    audience: { type: String, enum: ['all_users'], default: null },
    sourceBroadcast: { type: Schema.Types.ObjectId, ref: 'Notification', default: null },
    type: { type: String, required: true, trim: true, maxlength: 80 },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    link: { type: String, trim: true, maxlength: 500, default: '' },
    data: { type: Schema.Types.Mixed, default: {} },
    readAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'notifications' },
);

notificationSchema.pre('validate', function validateRecipient() {
  if (Boolean(this.user) === Boolean(this.audience)) {
    this.invalidate('user', 'Specify exactly one notification recipient or audience.');
  }
});

notificationSchema.index({ user: 1, readAt: 1, createdAt: -1 });
notificationSchema.index({ audience: 1, createdAt: -1 });
notificationSchema.index({ user: 1, sourceBroadcast: 1 }, { unique: true, partialFilterExpression: { sourceBroadcast: { $type: 'objectId' } }, name: 'unique_user_broadcast_notification' });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 365 });

module.exports = mongoose.models.Notification || mongoose.model('Notification', notificationSchema);
