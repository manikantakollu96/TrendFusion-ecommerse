const test = require('node:test');
const assert = require('node:assert/strict');

const modelsPath = require.resolve('../src/database/models');
const notificationServicePath = require.resolve('../src/modules/notifications/notification.service');
const adminUsers = [{ _id: 'admin-1' }, { _id: 'admin-2' }];
const records = [];
const session = { id: 'transaction-session' };

class NotificationDocument {
  constructor(values) {
    Object.assign(this, values);
  }

  async save(options) {
    records.push({ notification: this, options });
  }
}

const userQuery = {
  select(fields) {
    assert.equal(fields, '_id');
    return this;
  },
  session(value) {
    assert.equal(value, session);
    return this;
  },
  async lean() {
    return adminUsers;
  },
};

require.cache[modelsPath] = {
  id: modelsPath,
  filename: modelsPath,
  loaded: true,
  exports: {
    Notification: NotificationDocument,
    User: {
      find(filter) {
        assert.deepEqual(filter, { role: 'ADMIN', status: 'active' });
        return userQuery;
      },
    },
  },
};

const { createAdminNotifications } = require(notificationServicePath);

test('creates an admin notification for each active admin in the provided transaction', async () => {
  records.length = 0;
  await createAdminNotifications({
    type: 'product_pending_approval',
    title: 'Product pending approval',
    message: 'A new product is awaiting approval.',
  }, session);

  assert.deepEqual(records.map(({ notification }) => notification.user), ['admin-1', 'admin-2']);
  assert.ok(records.every(({ notification, options }) => notification.audience === null && options.session === session));
});
