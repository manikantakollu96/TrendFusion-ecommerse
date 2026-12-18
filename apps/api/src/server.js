const mongoose = require('mongoose');
const { mongooseConnectionOptions } = require('./database/connection-options');
const { connectToMongo: connectMongo } = require('./database/connect');
const { getEnv } = require('./config/env');
const { logger } = require('./utils/logger');
const app = require('./app');

let httpServer;
let stopping = false;

function waitBeforeRetry(delayMs) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, delayMs);
    timer.unref();
  });
}

function getMongoHostname(uri) {
  try {
    return new URL(uri).hostname;
  } catch {
    return 'unavailable';
  }
}

function redactConnectionStrings(value) {
  return value.replace(/(mongodb(?:\+srv)?:\/\/)([^\s/?#]+)@/gi, '$1[REDACTED]@');
}

function sanitizeErrorValue(value, seen = new WeakSet(), depth = 0) {
  if (typeof value === 'string') return redactConnectionStrings(value);
  if (value === null || typeof value !== 'object') return value;
  if (depth >= 6) return '[MAX_DEPTH]';
  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  if (value instanceof Error) {
    const result = {
      name: value.name,
      message: redactConnectionStrings(value.message || ''),
      stack: redactConnectionStrings(value.stack || ''),
    };
    for (const [key, nested] of Object.entries(value)) {
      if (/password|secret|credential|connectionstring|mongodb_uri/i.test(key)) result[key] = '[REDACTED]';
      else result[key] = sanitizeErrorValue(nested, seen, depth + 1);
    }
    if (value.cause) result.cause = sanitizeErrorValue(value.cause, seen, depth + 1);
    return result;
  }

  if (Array.isArray(value)) return value.map((entry) => sanitizeErrorValue(entry, seen, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, nested]) => [
    key,
    /password|secret|credential|connectionstring|mongodb_uri/i.test(key)
      ? '[REDACTED]'
      : sanitizeErrorValue(nested, seen, depth + 1),
  ]));
}

async function connectToMongo(env, mongoHostname) {
  let retryDelayMs = 1000;

  while (!stopping) {
    try {
      await connectMongo(env);
      logger.info({ event: 'database_connected', mongoHostname }, 'MongoDB connection established');
      return;
    } catch (error) {
      logger.error({
        event: 'database_connection_failed',
        mongoHostname,
        exception: sanitizeErrorValue(error),
        retryDelayMs,
      }, 'MongoDB connection failed; retrying');
      if (stopping) return;
      await waitBeforeRetry(retryDelayMs);
      retryDelayMs = Math.min(retryDelayMs * 2, 30000);
    }
  }
}

async function startServer() {
  let env;
  let mongoHostname = 'unavailable';

  try {
    env = getEnv();
    mongoHostname = getMongoHostname(env.mongoUri);
    logger.info({
      event: 'startup_diagnostics',
      nodeVersion: process.version,
      environment: env.nodeEnv,
      port: env.port,
      mongoHostname,
      ...mongooseConnectionOptions,
    }, 'Starting TrendFusion API and initializing MongoDB connection');

    httpServer = app.listen(env.port, () => {
      logger.info({
        event: 'api_started',
        port: env.port,
        environment: env.nodeEnv,
        liveHealthUrl: `http://localhost:${env.port}/health/live`,
        readyHealthUrl: `http://localhost:${env.port}/health/ready`,
      }, 'TrendFusion API is listening');
    });

    httpServer.on('error', (error) => {
      logger.fatal({ event: 'api_start_failed', err: error }, 'HTTP server failed');
      process.exitCode = 1;
    });

    void connectToMongo(env, mongoHostname);
    return httpServer;
  } catch (error) {
    const exception = sanitizeErrorValue(error);
    logger.fatal({ event: 'startup_failed', mongoHostname, exception }, 'TrendFusion API could not start');
    console.error(`[TrendFusion API startup exception] ${exception.message || 'Unknown startup error'}`);
    if (exception.stack) console.error(exception.stack);
    console.error('[TrendFusion API sanitized exception details]');
    console.error(JSON.stringify(exception, null, 2));
    await mongoose.disconnect().catch(() => {});
    process.exitCode = 1;
    return null;
  }
}

async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  logger.info({ event: 'shutdown_started', signal }, 'Stopping TrendFusion API');

  try {
    if (httpServer) {
      await new Promise((resolve, reject) => {
        httpServer.close((error) => (error ? reject(error) : resolve()));
      });
    }
    await mongoose.disconnect();
    logger.info({ event: 'shutdown_complete' }, 'TrendFusion API stopped cleanly');
  } catch (error) {
    logger.error({ event: 'shutdown_failed', err: error }, 'TrendFusion API shutdown failed');
    process.exitCode = 1;
  }
}

process.once('SIGINT', () => void shutdown('SIGINT'));
process.once('SIGTERM', () => void shutdown('SIGTERM'));

if (require.main === module) void startServer();

module.exports = { startServer, shutdown };
