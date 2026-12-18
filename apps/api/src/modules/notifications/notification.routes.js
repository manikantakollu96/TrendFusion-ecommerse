const express = require('express');
const { authenticate } = require('../../middleware/authenticate');
const { requireRole } = require('../../middleware/require-role');
const { validateRequest } = require('../../middleware/validate-request');
const schemas = require('./notification.schemas');
const controller = require('./notification.controller');

const router = express.Router();
router.use(authenticate, requireRole('USER', 'SELLER', 'ADMIN'));
router.get('/', validateRequest({ query: schemas.listQuerySchema }), controller.list);
router.patch('/read-all', controller.markAllRead);
router.patch('/:notificationId/read', validateRequest({ params: schemas.notificationParamsSchema }), controller.markRead);
router.patch('/:notificationId/unread', validateRequest({ params: schemas.notificationParamsSchema }), controller.markUnread);
module.exports = router;
