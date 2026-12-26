const path = require('node:path');
const dotenv = require('dotenv');
const { z } = require('zod');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const booleanFromEnv = (defaultValue) =>
  z.preprocess((value) => {
    if (value === undefined || value === '') return defaultValue;
    if (typeof value === 'boolean') return value;
    const normalized = String(value).toLowerCase();
    if (normalized === 'true') return true;
    if (normalized === 'false') return false;
    return value;
  }, z.boolean());

let cached;

function getEnv() {
  if (cached) return cached;

  const schema = z.object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    WEB_ORIGIN: z.string().default('http://localhost:5173'),
    MONGODB_URI: z.string().min(1),
    JWT_ACCESS_SECRET: z.string().min(32),
    JWT_REFRESH_SECRET: z.string().min(32),
    OTP_HASH_SECRET: z.string().min(32),
    JWT_ACCESS_TTL: z.string().regex(/^\d+[smhd]$/).default('15m'),
    JWT_REFRESH_TTL: z.string().regex(/^\d+[smhd]$/).default('7d'),
    OTP_TTL_MINUTES: z.coerce.number().int().min(2).max(30).default(10),
    BCRYPT_ROUNDS: z.coerce.number().int().min(10).max(15).default(12),
    SMTP_HOST: z.string().min(1),
    SMTP_PORT: z.coerce.number().int().min(1).max(65535).default(587),
    SMTP_SECURE: booleanFromEnv(false),
    SMTP_USER: z.string().min(1),
    SMTP_PASSWORD: z.string().min(1),
    EMAIL_FROM: z.string().email().or(z.string().regex(/^.+\s<[^<>\s]+@[^<>\s]+>$/)),
    AUTH_COOKIE_SAME_SITE: z.enum(['strict', 'lax', 'none']).default('lax'),
    AUTH_COOKIE_DOMAIN: z.string().default(''),
    AUTH_COOKIE_SECURE: booleanFromEnv(false),
    RAZORPAY_MODE: z.enum(['test']).default('test'),
    RAZORPAY_KEY_ID: z.string().default('rzp_test_placeholder'),
    RAZORPAY_KEY_SECRET: z.string().default('test_secret_placeholder'),
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
    UPSTASH_REDIS_REST_URL: z.string().url().optional().or(z.literal('')),
    UPSTASH_REDIS_REST_TOKEN: z.string().optional().or(z.literal('')),
    GEMINI_API_KEY: z.string().optional().or(z.literal('')),
    GEMINI_API_URL: z.string().url().default('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'),
    GEMINI_MODEL: z.string().trim().min(1).max(120).default('gemini-3.1-flash-lite'),
  });

  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${details}`);
  }

  if (parsed.data.NODE_ENV === 'production' && !parsed.data.AUTH_COOKIE_SECURE) {
    throw new Error('AUTH_COOKIE_SECURE must be true in production');
  }
  if (parsed.data.AUTH_COOKIE_SAME_SITE === 'none' && !parsed.data.AUTH_COOKIE_SECURE) {
    throw new Error('AUTH_COOKIE_SECURE must be true when AUTH_COOKIE_SAME_SITE=none');
  }

  const rateLimitUrl = parsed.data.UPSTASH_REDIS_REST_URL || '';
  const rateLimitToken = parsed.data.UPSTASH_REDIS_REST_TOKEN || '';
  if (Boolean(rateLimitUrl) !== Boolean(rateLimitToken)) {
    throw new Error('UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN must be configured together');
  }
  if (rateLimitUrl && new URL(rateLimitUrl).protocol !== 'https:') {
    throw new Error('UPSTASH_REDIS_REST_URL must use HTTPS');
  }
  if (parsed.data.GEMINI_API_KEY && new URL(parsed.data.GEMINI_API_URL).protocol !== 'https:') {
    throw new Error('GEMINI_API_URL must use HTTPS when GEMINI_API_KEY is configured');
  }
  if (process.env.VERCEL === '1' && (!rateLimitUrl || !rateLimitToken)) {
    throw new Error('Configure UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN for shared Vercel rate limiting');
  }
  const razorpayKeyId = parsed.data.RAZORPAY_KEY_ID;
  if (!/placeholder|replace/i.test(razorpayKeyId) && !razorpayKeyId.startsWith('rzp_test_')) {
    throw new Error('RAZORPAY_KEY_ID must be a Razorpay Test Mode key (rzp_test_...)');
  }

  cached = {
    nodeEnv: parsed.data.NODE_ENV,
    logLevel: parsed.data.LOG_LEVEL,
    port: parsed.data.API_PORT,
    webOrigins: parsed.data.WEB_ORIGIN.split(',').map((origin) => origin.trim()).filter(Boolean),
    mongoUri: parsed.data.MONGODB_URI,
    accessSecret: parsed.data.JWT_ACCESS_SECRET,
    refreshSecret: parsed.data.JWT_REFRESH_SECRET,
    otpHashSecret: parsed.data.OTP_HASH_SECRET,
    accessTtl: parsed.data.JWT_ACCESS_TTL,
    refreshTtl: parsed.data.JWT_REFRESH_TTL,
    otpTtlMinutes: parsed.data.OTP_TTL_MINUTES,
    bcryptRounds: parsed.data.BCRYPT_ROUNDS,
    smtp: {
      host: parsed.data.SMTP_HOST,
      port: parsed.data.SMTP_PORT,
      secure: parsed.data.SMTP_SECURE,
      user: parsed.data.SMTP_USER,
      password: parsed.data.SMTP_PASSWORD,
      from: parsed.data.EMAIL_FROM,
    },
    cookie: {
      sameSite: parsed.data.AUTH_COOKIE_SAME_SITE,
      domain: parsed.data.AUTH_COOKIE_DOMAIN || undefined,
      secure: parsed.data.AUTH_COOKIE_SECURE,
    },
    razorpay: {
      mode: parsed.data.RAZORPAY_MODE,
      keyId: parsed.data.RAZORPAY_KEY_ID,
      keySecret: parsed.data.RAZORPAY_KEY_SECRET,
    },
    cloudinary: {
      cloudName: parsed.data.CLOUDINARY_CLOUD_NAME,
      apiKey: parsed.data.CLOUDINARY_API_KEY,
      apiSecret: parsed.data.CLOUDINARY_API_SECRET,
      configured: Boolean(parsed.data.CLOUDINARY_CLOUD_NAME && parsed.data.CLOUDINARY_API_KEY && parsed.data.CLOUDINARY_API_SECRET),
    },
    rateLimitStore: rateLimitUrl && rateLimitToken
      ? { url: rateLimitUrl, token: rateLimitToken }
      : null,
    ai: {
      apiKey: parsed.data.GEMINI_API_KEY || '',
      apiUrl: parsed.data.GEMINI_API_URL,
      model: parsed.data.GEMINI_MODEL,
      configured: Boolean(parsed.data.GEMINI_API_KEY),
    },
  };

  return cached;
}

module.exports = { getEnv };
