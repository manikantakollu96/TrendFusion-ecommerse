const mongoose = require('mongoose');
const { getEnv } = require('../config/env');
const { getMongooseConnectionOptions } = require('./connection-options');

const CACHE_KEY = Symbol.for('trendfusion.mongo.connection');

function getConnectionCache() {
  if (!globalThis[CACHE_KEY]) {
    const cache = { promise: null };
    mongoose.connection.on('disconnected', () => { cache.promise = null; });
    mongoose.connection.on('close', () => { cache.promise = null; });
    globalThis[CACHE_KEY] = cache;
  }
  return globalThis[CACHE_KEY];
}

async function connectToMongo(env = getEnv()) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;

  const cache = getConnectionCache();
  if (!cache.promise) {
    cache.promise = mongoose.connect(env.mongoUri, getMongooseConnectionOptions())
      .then(() => mongoose.connection)
      .catch((error) => {
        cache.promise = null;
        throw error;
      });
  }

  try {
    return await cache.promise;
  } catch (error) {
    if (mongoose.connection.readyState !== 2) cache.promise = null;
    throw error;
  }
}

module.exports = { connectToMongo };
