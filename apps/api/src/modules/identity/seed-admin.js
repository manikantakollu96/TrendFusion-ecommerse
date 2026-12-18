const dns = require('node:dns');
const { isIP } = require('node:net');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');
const { mongooseConnectionOptions } = require('../../database/connection-options');
const { getEnv } = require('../../config/env');
const { User } = require('../../database/models');

function configureDns() {
  const servers = (process.env.MONGODB_DNS_SERVERS || '1.1.1.1,8.8.8.8')
    .split(',').map((value) => value.trim()).filter(Boolean);
  if (!servers.length || servers.some((server) => isIP(server) === 0)) {
    throw new Error('MONGODB_DNS_SERVERS must contain comma-separated IPv4 or IPv6 addresses.');
  }
  dns.setServers(servers);
}

async function seedAdmin() {
  const env = getEnv();
  if (env.nodeEnv !== 'development') {
    throw new Error('The development admin seed is disabled unless NODE_ENV=development.');
  }

  const seedEmail = process.env.ADMIN_SEED_EMAIL;
  const password = process.env.ADMIN_SEED_PASSWORD;
  if (!seedEmail || !password) {
    throw new Error('ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD must be set before running the admin seed.');
  }
  const email = seedEmail.trim().toLowerCase();
  const name = (process.env.ADMIN_SEED_NAME || 'TrendFusion Admin').trim();

  if (password.length < 12) throw new Error('ADMIN_SEED_PASSWORD must be at least 12 characters.');

  configureDns();
  await mongoose.connect(env.mongoUri, mongooseConnectionOptions);
  try {
    const existingAdmin = await User.findOne({ role: 'ADMIN' }).select('_id email').lean();
    if (existingAdmin) {
      throw new Error(`Admin seed refused: an ADMIN account already exists (${existingAdmin.email}).`);
    }

    const emailCollision = await User.exists({ email });
    if (emailCollision) {
      throw new Error(`Admin seed refused: ${email} is already used by a non-admin account.`);
    }

    const passwordHash = await bcrypt.hash(password, env.bcryptRounds);
    const admin = await User.create({
      name,
      email,
      passwordHash,
      role: 'ADMIN',
      status: 'active',
      emailVerifiedAt: new Date(),
    });

    console.info(`Development admin created: ${admin.email}`);
    console.info('This seed is one-time and will refuse to run after any ADMIN account exists.');
    return { id: String(admin._id), email: admin.email };
  } finally {
    await mongoose.disconnect();
  }
}

if (require.main === module) {
  seedAdmin().catch((error) => {
    console.error('Unable to seed development admin:', error.message);
    process.exitCode = 1;
  });
}

module.exports = { seedAdmin };
