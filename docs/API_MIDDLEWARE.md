# API Security and Middleware Foundation

This document covers the shared API foundation in `apps/api/src`, including authentication, customer account, seller, catalog, cart, wishlist, review, notification, order/payment, banner, and admin routers.

## Application entry

`src/app.js` exports a configured Express application without opening a port or connecting to MongoDB. The runtime entry point should connect to MongoDB, then call `app.listen(...)`. Configuration is validated before the app is exported. The Express middleware order is intentional:

1. `requestId` validates or creates a request ID and returns it as `X-Request-ID`.
2. `requestLogger` records method, path, status, duration, request ID, and authenticated user ID after the response finishes. It does not log query strings, bodies, cookies, or authorization headers.
3. Helmet sets security headers and a restrictive API Content Security Policy. `X-Powered-By` is disabled.
4. CORS allows only configured `WEB_ORIGIN` values, credentials, explicit methods, and explicit headers. Rejected origins become standardized 403 errors. Requests without an `Origin` header (such as server-to-server calls) are allowed; browser cookie requests remain constrained by CORS and cookie SameSite policy.
5. JSON and URL-encoded parsers apply size limits; URL-encoded parsing is non-nested.
6. `cookieParser` makes the HTTP-only auth cookies available to the auth module.
7. Mongo operator/dotted-key protection rejects `$` keys, dotted keys, and prototype-sensitive keys in parsed bodies, query objects, and route params.
8. XSS input handling sanitizes text in request bodies and query values, while leaving password, OTP, token, and secret fields intact. Validated route params are sanitized when validation runs after route matching.
9. Liveness/readiness checks are registered. The readiness route reports whether the Mongoose connection is ready.
10. A global `/api/v1` rate limiter is applied before API routers; auth routes also apply their narrower limits.
11. Versioned routers mount under `/api/v1` for identity, products, banners, customer profile/addresses, cart, wishlist, reviews, notifications, checkout/orders, seller operations, and admin operations.
12. Unknown routes flow to `notFound`; all thrown/rejected errors flow to the centralized `errorHandler`.

Express 5 forwards rejected async handlers to error middleware. `asyncHandler` remains available for explicit wrapping and is used by the auth controller. Application routes should validate requests before controllers and should not write ad hoc response/error formats.

## Validation middleware

`validateRequest({ body, params, query })` accepts Zod schemas for any combination of request locations. It validates sanitized input, aggregates all issues, responds with HTTP 400 when invalid, and stores parsed data on `req.validated.body`, `req.validated.params`, and `req.validated.query`. For compatibility with the existing auth module, body data is also available as `req.validatedBody`. Validation logs contain request metadata, field paths, and issue codes only; raw request values and complete Zod issue objects must not be logged.

Schemas should be strict for write bodies, constrain lengths and numeric ranges, and validate identifiers/formats at the HTTP boundary. Validation is not authorization: handlers must still enforce authenticated identity, role, ownership, approval state, and business invariants.

## Standard response shapes

Success responses use:

```json
{
  "success": true,
  "data": {}
}
```

Errors use:

```json
{
  "success": false,
  "message": "Request validation failed.",
  "errors": [
    { "field": "body.email", "message": "Invalid email" },
    { "code": "VALIDATION_ERROR" },
    { "requestId": "..." }
  ]
}
```

`sendSuccess` and `sendFailure` live in `src/utils/api-response.js`. The central error middleware maps Zod, Mongoose validation/cast, duplicate-key, body-parser, API, and authentication errors to stable HTTP statuses and codes. Unexpected failures are logged with their stack internally and return a generic 500 message. Error responses do not include stacks or provider/database details.

## Security controls

### Headers, CORS, and cookies

- `config/security.js` creates Helmet and CORS middleware. The API CSP defaults to no content sources; it should be reviewed if the API begins serving documentation or assets.
- CORS uses the explicit comma-separated `WEB_ORIGIN` environment allowlist and `credentials: true`. Never use `*` with credentials.
- Auth cookies are HTTP-only, use configured SameSite and Secure settings, and are secure-required in production by `getEnv()`. Use HTTPS in production. If cross-site deployment requires `SameSite=None`, Secure must also be true.
- Keep `AUTH_COOKIE_DOMAIN` unset unless subdomain sharing is needed. Cookie path remains `/` to cover auth endpoints.

### Injection and XSS

- MongoDB protection rejects operator-shaped keys before route logic. Request schemas should still construct explicit query objects from validated values; do not spread user objects into Mongoose filters or updates.
- XSS handling strips HTML from request text inputs. This is defense in depth, not output encoding. Any future UI must encode text for its output context and must not render stored user strings as trusted HTML.
- Avoid accepting arbitrary Mongo filters, sort expressions, aggregation pipelines, or field projections from clients.

### Rate limits and proxy configuration

- Global API limit: 300 requests per IP per 15 minutes. Auth-specific limits remain in `middleware/auth-rate-limit.js`.
- The current `express-rate-limit` default store is process-local. Multi-instance production must configure a shared store before relying on limits across replicas.
- Configure Express `trust proxy` only to match known reverse proxies. Incorrect proxy trust permits client IP spoofing and weakens IP limits and request audit data.

### Authorization and ownership

- `authenticate` verifies access JWT, active user, current session, email verification, and seller approval as applicable.
- `requireRole(...roles)` checks the authenticated role. Current role strings are `ADMIN`, `SELLER`, and `USER`.
- `requireResourceOwnership({ loadResource, getOwnerId, ... })` loads a route resource and compares its owner to `req.auth.userId`. It returns the same 404 for missing and foreign resources and supports a deliberate administrator bypass. Resource-specific APIs should supply repository/model access through the loader; do not make this generic middleware guess collection names or owner fields.

## Logging and request IDs

Pino writes structured JSON logs. `X-Request-ID` is echoed on every response; a caller-provided value is accepted only if it matches a bounded safe character set, otherwise a cryptographic UUID is generated. The same ID appears in request logs and error responses. Do not log request bodies, query values, cookies, bearer tokens, OTPs, passwords, or secret environment values.

Set `LOG_LEVEL` per environment. Centralized log collection should preserve structured fields such as `requestId`, `statusCode`, `durationMs`, and `userId` while applying access controls and retention policy.

## Resource ownership example

The ownership middleware is deliberately a factory so each future API declares its own access path and ownership relationship:

```js
router.get(
  '/resource/:resourceId',
  authenticate,
  requireResourceOwnership({
    loadResource: (req) => Resource.findById(req.validatedParams.resourceId),
    getOwnerId: (resource) => resource.user,
  }),
  controller.read,
);
```

Validate route params before the ownership middleware so `req.validatedParams` is available. For seller-owned records, explicitly resolve the approved seller profile and compare the resource's seller reference to that profile; a `SELLER` role alone is not ownership.

## Dependencies and extension points

The API package declares Helmet, CORS, express-rate-limit, Pino, XSS sanitization, and Zod alongside the existing auth dependencies. Add shared rate-limit storage, distributed tracing, and route-specific authorization policies as deployment scale and API modules require them. The app exports the Express instance; listener lifecycle and Mongo connection lifecycle belong in the eventual process entry point.
