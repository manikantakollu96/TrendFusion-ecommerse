const express = require('express');
const cookieParser = require('cookie-parser');
const mongoose = require('mongoose');
const { getEnv } = require('./config/env');
const { corsMiddleware, securityHeaders } = require('./config/security');
const { requestId } = require('./middleware/request-id');
const { logger, requestLogger } = require('./utils/logger');
const { connectToMongo } = require('./database/connect');
const { mongoInjectionProtection } = require('./middleware/mongo-injection-protection');
const { xssProtection } = require('./middleware/xss-protection');
const { apiRateLimit } = require('./middleware/api-rate-limit');
const { notFound } = require('./middleware/not-found');
const { errorHandler } = require('./middleware/error-handler');
const { sendSuccess, sendFailure } = require('./utils/api-response');
const authRouter = require('./modules/identity/auth.routes');
const sellerRouter = require('./modules/seller/seller.routes');
const productRouter = require('./modules/products/product.routes');
const sellerProductRouter = require('./modules/products/seller-product.routes');
const adminProductRouter = require('./modules/products/admin-product.routes');
const adminRouter = require('./modules/admin/admin.routes');
const { customerRouter: customerOrderRouter, sellerRouter: sellerOrderRouter, adminRouter: adminOrderRouter } = require('./modules/orders/order.routes');
const wishlistRouter = require('./modules/wishlist/wishlist.routes');
const cartRouter = require('./modules/cart/cart.routes');
const reviewRouter = require('./modules/reviews/review.routes');
const notificationRouter = require('./modules/notifications/notification.routes');
const customerRouter = require('./modules/customer/customer.routes');
const publicBannerRouter = require('./modules/banners/public-banner.routes');
const mediaRouter = require('./modules/media/media.routes');
const chatRouter = require('./modules/chat/chat.routes');

// Validate all runtime configuration before accepting requests.
getEnv();

const app = express();
// Vercel detects this src/app.js export as the Express Function entry point.
app.disable('x-powered-by');
app.set('query parser', 'simple');
// Vercel overwrites X-Forwarded-For with the client address. Trust only its
// immediate proxy hop so express-rate-limit uses the client IP safely.
if (process.env.VERCEL === '1') app.set('trust proxy', 1);

app.use(requestId);
app.use(requestLogger);
app.use(securityHeaders());
app.use(corsMiddleware);
app.use(express.json({ limit: '1mb', strict: true }));
app.use(express.urlencoded({ extended: false, limit: '32kb' }));
app.use(cookieParser());
app.use(mongoInjectionProtection);
app.use(xssProtection);

app.get('/health/live', (req, res) => sendSuccess(res, { status: 'ok' }));
app.get('/health/ready', async (req, res) => {
  if (process.env.VERCEL === '1' && mongoose.connection.readyState !== 1) {
    try {
      await connectToMongo();
    } catch (error) {
      logger.error({ event: 'database_connection_failed', errorName: error.name }, 'MongoDB is unavailable');
      return sendFailure(res, { status: 503, message: 'Service dependencies are not ready.', errors: [{ code: 'DATABASE_UNAVAILABLE' }] });
    }
  }
  if (mongoose.connection.readyState !== 1) {
    return sendFailure(res, { status: 503, message: 'Service dependencies are not ready.', errors: [{ code: 'DATABASE_UNAVAILABLE' }] });
  }
  return sendSuccess(res, { status: 'ready' });
});

app.use('/api/v1/media', mediaRouter);
app.use('/api/v1', apiRateLimit);
app.use('/api/v1', async (req, res, next) => {
  if (process.env.VERCEL === '1' && mongoose.connection.readyState !== 1) {
    try {
      await connectToMongo();
    } catch (error) {
      logger.error({ event: 'database_connection_failed', errorName: error.name }, 'MongoDB is unavailable for this request');
      return sendFailure(res, { status: 503, message: 'Service dependencies are not ready.', errors: [{ code: 'DATABASE_UNAVAILABLE' }] });
    }
  }
  if (mongoose.connection.readyState !== 1) {
    return sendFailure(res, { status: 503, message: 'Service dependencies are not ready.', errors: [{ code: 'DATABASE_UNAVAILABLE' }] });
  }
  return next();
});
app.use('/api/v1/chat', chatRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/products', productRouter);
app.use('/api/v1/banners', publicBannerRouter);
app.use('/api/v1/seller/products', sellerProductRouter);
app.use('/api/v1/admin/products', adminProductRouter);
app.use('/api/v1/orders', customerOrderRouter);
app.use('/api/v1/wishlist', wishlistRouter);
app.use('/api/v1/cart', cartRouter);
app.use('/api/v1/reviews', reviewRouter);
app.use('/api/v1/notifications', notificationRouter);
app.use('/api/v1/customer', customerRouter);
app.use('/api/v1/seller/orders', sellerOrderRouter);
app.use('/api/v1/admin/orders', adminOrderRouter);
app.use('/api/v1/admin', adminRouter);
app.use('/api/v1/seller', sellerRouter);
app.use(notFound);
app.use(errorHandler);

module.exports = app;
