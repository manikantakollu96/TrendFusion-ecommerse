// Atlas SRV URIs enable TLS automatically. Keep TLS options unset so the
// MongoDB Node driver uses its supported defaults and system CA store.
function getMongooseConnectionOptions({ serverless = process.env.VERCEL === '1' } = {}) {
  return Object.freeze({
    // Fail promptly in a short-lived request when Atlas cannot be reached.
    serverSelectionTimeoutMS: serverless ? 10000 : 30000,
    // Each isolated Function instance owns a pool, so keep its socket budget small.
    maxPoolSize: serverless ? 5 : 20,
    minPoolSize: 0,
  });
}

const mongooseConnectionOptions = getMongooseConnectionOptions();

module.exports = { getMongooseConnectionOptions, mongooseConnectionOptions };
