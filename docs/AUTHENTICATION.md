# TrendFusion Authentication

Authentication is implemented under `apps/api/src/modules/identity`, with customer and seller registration/login pages and an admin login page in the web app. Admin accounts remain pre-provisioned; seller approval is handled by the protected admin module. The router is exported as `authRouter` from the identity module.

## Roles and account lifecycle

The persisted role values are `USER`, `SELLER`, and `ADMIN`.

- User signup creates an active but unverified user. Email verification is required before login.
- Seller signup creates an active, unverified `SELLER` user and a `sellerProfiles` row with `approvalStatus: pending`. Email verification and admin approval are both required before seller login. The model also supports `approved`, `rejected`, `suspended`, and `pending_reapproval` states.
- Admin accounts cannot self-register. Provision the first admin through a controlled database/bootstrap procedure; admin login is available at its own endpoint. Never expose admin credentials in seed files committed to source control.
- Password reset invalidates all existing sessions. Logout revokes the session family represented by the cookie token.

## Route contract

Mount `authRouter` at `/api/v1/auth`.

| Method and path | Purpose | Rate limit |
| --- | --- | --- |
| `POST /user/register` | User signup and verification email | 5/hour/IP |
| `POST /user/verify-email` | Verify user email with six-digit OTP | 5/15 minutes/IP |
| `POST /user/resend-verification` | Resend verification OTP | 5/15 minutes/IP plus 60-second account cooldown |
| `POST /user/login` | User login | 10/15 minutes/IP |
| `POST /user/forgot-password` | Request reset OTP; response does not disclose account existence | 5/hour/IP |
| `POST /user/reset-password` | Verify OTP and set a new password | 5/15 minutes/IP and five attempts/code |
| `POST /seller/register` | Seller signup and pending profile creation | 5/hour/IP |
| `POST /seller/verify-email` | Verify seller email | 5/15 minutes/IP |
| `POST /seller/resend-verification` | Resend seller verification OTP | 5/15 minutes/IP plus 60-second account cooldown |
| `POST /seller/login` | Seller login after verification and approval | 10/15 minutes/IP |
| `POST /admin/login` | Login for pre-provisioned administrators | 10/15 minutes/IP |
| `POST /refresh` | Rotate refresh token and issue a new access token | 60/15 minutes/IP |
| `POST /logout` | Revoke session and clear auth cookies | No dedicated limiter |
| `GET /me` | Return authenticated user identity | Authenticated |

Request validation uses strict Zod schemas. Passwords require 12–128 characters. OTP values are six digits. Authentication cookies are HTTP-only and contain no response-body token values.

## Token and session design

- Access JWT defaults to 15 minutes; refresh JWT defaults to 7 days. Both durations are configurable.
- Access and refresh tokens use different secrets, token-purpose claims, issuer/audience checks, subject, role, session ID, and random JWT ID.
- Refresh token plaintext is returned only to the browser as an HTTP-only cookie. MongoDB stores only a SHA-256 token digest in `sessions.refreshTokenHash`.
- Refresh rotates the digest with a conditional database update. Reuse of an old validly signed token revokes all active sessions in its family. Expired session documents are removed by a TTL index; TTL cleanup is asynchronous, so every auth check also checks expiry.
- Access authentication verifies the JWT, active user, role, seller account state, and current non-revoked session. Approved sellers and sellers in `pending_reapproval` can access identity/profile workflows; seller product and order routes additionally require `requireApprovedSeller`. Password reset and logout invalidate access tokens immediately.
- Passwords are hashed with `bcrypt`; the configurable work factor defaults to 12 and cannot be configured below 10.
- OTPs are generated with a cryptographic random number generator, stored as keyed HMAC digests, expire after the configured interval, and permit at most five validation attempts. OTP fields are hidden from normal Mongoose query results.

Seller signup writes `users` and `sellerProfiles` inside a MongoDB transaction. Production MongoDB must be a replica set (or sharded cluster) for transactions. The supplied local example URI expects a local replica set named `rs0`.

## Integration requirements

`apps/api/src/app.js` now installs the shared security, parsing, request ID, logging, rate-limit, not-found, and error middleware and mounts the auth router at `/api/v1/auth`. The app exports an Express instance but does not listen or connect to MongoDB; the process entry point must connect to the database and then start the listener. See [API_MIDDLEWARE.md](API_MIDDLEWARE.md) for ordering and behavior.

Configure Express proxy trust deliberately in the process entry point before relying on `req.ip` for rate limits. CORS uses the explicit `WEB_ORIGIN` allowlist and `credentials: true`; never use wildcard origins with credentials.

Cookie-authenticated unsafe browser requests are restricted to configured origins. Keep `AUTH_COOKIE_SAME_SITE=lax` where the web/API deployment permits it. If cross-site cookies are required, configure `AUTH_COOKIE_SAME_SITE=none` and `AUTH_COOKIE_SECURE=true`, and retain strict origin/CORS controls. Deploy only over HTTPS.

The current `express-rate-limit` default memory store is suitable for a single process/development. Production deployments with multiple API instances must configure a shared rate-limit store so an attacker cannot multiply limits by targeting different instances.

## Environment configuration

Copy `apps/api/.env.example` to a local ignored `.env` and replace every placeholder. Production secrets belong in a secret manager. The implementation uses generic SMTP settings (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM`); no Gmail credentials or provider-specific account assumption is present.

Required secrets are independent random values for `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, and `OTP_HASH_SECRET`, each at least 32 characters. Cookie secure mode is mandatory in production. Never log OTPs, password values, token values, or SMTP credentials.

## Operational and security notes

- An email provider outage after registration leaves the account in place with an OTP hash; users can retry using the resend-verification endpoint. Password-reset requests intentionally preserve the same public response whether an account exists or not.
- Admin approval changes must update `sellerProfiles.approvalStatus`; login and each authenticated request re-check approval.
- The included rate limiter uses IP-based limits. Configure Express `trust proxy` only for known trusted proxies, or client IPs can be spoofed.
- Do not expose `passwordHash`, OTP digests, refresh token digests, or session records through API responses.
- The auth route module is not a complete HTTP server. Database connection lifecycle, CORS installation, health endpoints, and process-level error handling belong to API application assembly.
