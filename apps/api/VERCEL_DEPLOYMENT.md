# Vercel Functions deployment notes

## Project setup

- Set the Vercel project root to `apps/api`. Vercel detects `src/app.js` as the Express application and deploys it as one Node.js Function; it exports the Express app and does not call `listen()` in the Function path.
- Keep local development on `npm run dev` or `npm start`; both still use `src/server.js`.
- Configure the environment variables from `.env.example` in Vercel. Never commit real values. Set `NODE_ENV=production`, `AUTH_COOKIE_SECURE=true`, and `WEB_ORIGIN` to the exact frontend origin(s), comma-separated when needed.
- Configure `MONGODB_URI` for MongoDB Atlas. Atlas replica-set support is required by existing transaction-based checkout flows. Vercel's default outbound IPs are dynamic; if Atlas uses IP allowlisting, use Vercel Static IPs (Pro/Enterprise) or Secure Compute where available and allowlist the assigned addresses. Avoid opening Atlas to all IPs just to make serverless access work.
- Configure `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in every Vercel environment. These back the API, authentication, and media rate limits across isolated Function instances. Requests fail closed if the shared limiter is unavailable.
- Configure the existing SMTP variables using an external SMTP provider. Cloudinary uploads require all three existing Cloudinary credentials; public image proxying requires the cloud name.
- Configure Razorpay test credentials only. The environment schema rejects a non-placeholder key ID unless it starts with `rzp_test_`; the application does not accept Live mode.
- To enable the stateless FAQ/product chatbot, configure `GEMINI_API_KEY` on the backend only. `GEMINI_API_URL` and `GEMINI_MODEL` default to Google's OpenAI-compatible chat completions endpoint and `gemini-3.1-flash-lite`, which Google currently lists with free-tier text input and output. Keep the Google AI Studio project on the Free tier and do not attach billing; free-tier access and quotas remain subject to Google's project eligibility and rate limits. The provider URL must use HTTPS when a key is configured. Without `GEMINI_API_KEY`, `/api/v1/chat` responds with a controlled 503 and the rest of the API remains available.

## Existing feature constraints

- `/health/live`, `/health/ready`, `/api/v1/*`, cookies, exact-origin CORS, and the existing route tree remain in Express. Vercel project routing must send requests to the Express app without changing the `/api/v1` path.
- Auth cookies require HTTPS in production. If frontend and API use cross-site domains, browser cookie policy may require `AUTH_COOKIE_SAME_SITE=none` and a secure cookie; a shared-site custom domain is preferable.
- Payment confirmation currently uses the authenticated checkout-signature endpoint. The project has no Razorpay webhook endpoint, refunds flow, or provider-side payment status reconciliation; those remain unsupported and were not added here.
- Vercel Functions are request-oriented and may cold start. The app caches the Mongoose connection per warm instance and limits each pool to five sockets; Atlas capacity must account for multiple concurrent instances.
- Nodemailer uses the configured third-party SMTP host. Delivery still depends on that provider's network policy, credentials, and sending limits.
