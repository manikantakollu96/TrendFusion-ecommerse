const mongoose = require('mongoose');
const { mongooseConnectionOptions } = require('../../database/connection-options');
const { getEnv } = require('../../config/env');
const { ensureProductTaxonomy } = require('./product.taxonomy');

async function seedTaxonomy() {
  await mongoose.connect(getEnv().mongoUri, mongooseConnectionOptions);
  try {
    const categories = await ensureProductTaxonomy();
    console.info(`Ensured ${categories.length} product taxonomy categories.`);
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedTaxonomy().catch((error) => {
    console.error('Unable to seed product taxonomy:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedTaxonomy };
