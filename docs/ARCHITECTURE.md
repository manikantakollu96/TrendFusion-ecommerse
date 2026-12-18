# TrendFusion Marketplace Architecture

**Status:** Current implementation snapshot plus target architecture  
**Audit date:** 2026-12-11  
**Scope:** Multi-vendor fashion marketplace

## Current implementation snapshot

TrendFusion is implemented as a modular Express/Mongoose API and a React/Vite web application. The backend is CommonJS JavaScript (not TypeScript); the frontend is TypeScript. The API has 90 source JavaScript files across identity, customer, seller, product, cart, wishlist, order/payment, review, notification, banner, and admin modules. Twelve Mongoose models cover users, seller profiles, categories, products, carts, wishlists, orders, coupons, reviews, notifications, banners, and refresh sessions.

The web app uses React Router lazy route modules and one Redux Toolkit store containing the auth slice and a shared RTK Query API. Customer, seller, and admin pages are implemented under `apps/web/src/pages`; API endpoint definitions are grouped under `apps/web/src/features`. Access tokens and refresh tokens are managed through HTTP-only cookies, with RTK Query attempting a serialized refresh after a 401 response.

The API is a single Express process and MongoDB deployment. Product images use signed browser-to-Cloudinary uploads; Razorpay supports test-mode order creation and signature verification, plus a non-production local simulation path. MongoDB transactions are used for registration, checkout, inventory reservation/release, and order state transitions and therefore require a replica set.

The current implementation does not include Razorpay webhooks or stale-payment reservation cleanup, live Razorpay mode, checkout idempotency, automated backend integration tests, or historical analytics. Admin order views are read-only; seller fulfillment updates are supported. These are implementation gaps, not completed architecture guarantees.

The remaining sections describe the intended target architecture and coding standards. They should not be read as claims that every proposed package, worker, contract, or domain boundary already exists in the repository.

## 1. Product and system boundaries

TrendFusion is a multi-vendor fashion marketplace. Customers discover fashion products, manage a cart, place orders, pay, and track fulfillment. Vendors manage their own storefront, catalog, inventory, and order fulfillment. Marketplace administrators moderate vendors and catalog content, manage platform-wide policy, and resolve operational issues.

### Initial roles

- **Guest:** Browse public catalog and vendor storefronts.
- **USER:** Register, verify email, maintain profile and addresses, manage cart, place and view orders, request eligible cancellations/returns, and review purchased products.
- **SELLER:** Register and verify email; after admin approval, maintain the seller profile, catalog, stock, and order fulfillment.
- **ADMIN:** A pre-provisioned marketplace administrator who reviews sellers and catalog content, manages marketplace policy, and inspects platform operations.

Authorization is enforced by the server for every protected action. Sellers may access only resources belonging to their approved seller profile. User ownership and seller ownership checks are separate from role checks.

### Architectural decisions

| Concern | Baseline decision |
| --- | --- |
| Application shape | TypeScript monorepo with independently deployable web and API applications |
| Frontend | React, TypeScript, Vite, React Router, Redux Toolkit with RTK Query, Tailwind CSS, and shadcn/ui |
| Backend | Node.js, TypeScript, Express, REST/JSON API, and Mongoose |
| Persistence | MongoDB replica set in production; transactions for multi-document order/payment state transitions where supported |
| API contract | Versioned `/api/v1` routes, OpenAPI contract maintained alongside API documentation |
| Runtime architecture | Modular monolith initially, with explicit module boundaries; split services only when scale or ownership justifies it |
| Assets | Object storage plus CDN for product imagery; MongoDB stores metadata and references, never image binary payloads |
| Payments | Provider adapter boundary; provider-specific secrets and webhook verification stay server-side |
| Asynchronous work | Durable queue/outbox boundary for email, image processing, search indexing, and retryable integrations; do not rely on in-process timers for critical work |

The first release should keep inventory, order, and payment ownership in the API's domain modules. External search, tax, shipping, payment, and email providers are adapters and must not leak provider-specific models into the public API.

## 2. Repository and folder structure

This is the planned structure, not a list of files to generate during Phase 1. `apps/` contains deployable applications; `packages/` contains shared contracts and tooling. Shared packages must not import application internals.

```text
trendfusion-marketplace/
├── apps/
│   ├── web/
│   │   ├── public/                 # Static public assets only
│   │   └── src/
│   │       ├── app/                 # App composition, providers, route registration
│   │       ├── assets/              # Imported, versioned assets
│   │       ├── features/            # Feature-owned UI, state, and API adapters
│   │       │   ├── auth/
│   │       │   ├── catalog/
│   │       │   ├── cart/
│   │       │   ├── checkout/
│   │       │   ├── customer-orders/
│   │       │   ├── vendor-portal/
│   │       │   └── administration/
│   │       ├── components/          # Small cross-feature presentation primitives
│   │       ├── hooks/               # Cross-feature hooks only
│   │       ├── lib/                 # Browser-safe infrastructure adapters/utilities
│   │       ├── routes/              # Route-level composition and access metadata
│   │       ├── styles/              # Design tokens and global styling entry points
│   │       └── types/               # UI-only types; API contracts come from packages
│   └── api/
│       └── src/
│           ├── app/                 # Express app assembly, middleware, route mounting
│           ├── config/              # Validated configuration loading
│           ├── infrastructure/      # Mongo connection, queue, storage, provider clients
│           ├── middleware/          # Auth, validation, rate limits, error mapping
│           ├── modules/
│           │   ├── identity/
│           │   ├── customers/
│           │   ├── vendors/
│           │   ├── catalog/
│           │   ├── inventory/
│           │   ├── carts/
│           │   ├── checkout/
│           │   ├── orders/
│           │   ├── payments/
│           │   ├── fulfillment/
│           │   ├── promotions/
│           │   ├── reviews/
│           │   ├── notifications/
│           │   ├── moderation/
│           │   └── administration/
│           ├── shared/              # Cross-module primitives with no domain ownership
│           └── workers/             # Queue consumers and scheduled maintenance jobs
├── packages/
│   ├── contracts/                   # Public DTOs, enums, schemas, generated API types
│   ├── config/                      # Shared lint, TypeScript, and formatting presets
│   └── observability/               # Shared logging/telemetry interfaces if needed
├── docs/                            # Architecture, API, operations, decisions
├── infra/                            # Deployment and infrastructure definitions
└── scripts/                          # Repository maintenance and local developer utilities
```

### Module internal shape

Backend domain modules follow this conceptual layout when implemented:

```text
modules/<module>/
├── domain/       # Entities/value rules, policies, domain errors
├── application/  # Use cases and transaction orchestration
├── persistence/  # Mongoose schemas and repository implementations
├── http/         # Route definitions, request validation, controllers, DTO mapping
└── index.ts      # Deliberate public exports for other modules
```

Controllers are transport adapters: they parse validated input, call an application use case, and map its result. Business rules belong in domain/application code, not controllers or Mongoose hooks. A module must not reach into another module's persistence layer; use its exported application interface or an event/contract.

## 3. Module breakdown and ownership

| Module | Owns | Key boundaries |
| --- | --- | --- |
| Identity | Credentials, sessions, role grants, account lifecycle | Does not own customer profile or vendor business data |
| Customers | Customer profile, saved addresses, preferences | Addresses are snapshotted onto orders at purchase time |
| Vendors | Vendor organization, membership, onboarding, storefront profile, payout readiness metadata | Approval and payout state changes are auditable |
| Catalog | Products, variants, category/taxonomy references, media metadata, moderation state | Vendor ownership is required for vendor writes; published visibility is public |
| Inventory | Available/reserved quantities and reservation lifecycle | Checkout reserves stock atomically; payment/order failures release reservations idempotently |
| Carts | Customer cart and selected variant quantities | Cart is not an inventory reservation or price authority |
| Checkout | Quote validation, shipping choice, promotion application, order preparation | Recalculates price and eligibility server-side before order creation |
| Orders | Customer order and vendor-specific fulfillment groups/lines, state history | Order snapshots preserve item name, SKU, price, tax, and address at purchase time |
| Payments | Payment intent/reference, capture/refund state, provider events | Never store card PAN/CVV; webhooks are authenticated and idempotent |
| Fulfillment | Shipment packages, tracking, vendor dispatch and delivery updates | Vendor can transition only its own fulfillment group within allowed states |
| Promotions | Coupons and promotion rules | Validation, limits, and redemption recording happen server-side |
| Reviews | Product reviews and moderation state | Purchase eligibility and one-review policy are verified server-side |
| Notifications | Notification preferences and delivery attempts | Delivery is asynchronous and retryable; secrets are provider-managed |
| Moderation | Review queues and decision audit trail | Separates vendor submissions from public catalog visibility |
| Administration | Cross-domain operational use cases and audit views | Uses module interfaces; no unrestricted direct data mutation |

The seller dashboard/profile API is implemented under `apps/api/src/modules/seller`; its routes and approval re-review policy are documented in [SELLER_MODULE.md](SELLER_MODULE.md). Product creation, review, seller management, and public discovery are implemented under `apps/api/src/modules/products` and documented in [PRODUCT_MODULE.md](PRODUCT_MODULE.md).

## 4. Database collection planning

The approved minimal marketplace collection set is `users`, `sellerProfiles`, `categories`, `products`, `carts`, `wishlists`, `orders`, `coupons`, `reviews`, `notifications`, and `banners`. Authentication also uses the previously optional `sessions` collection for refresh-token rotation and revocation. No separate inventory, variant, customer, vendor membership, payment, shipment, or audit collection is planned for this portfolio scope. Addresses and product variants are embedded; order lines preserve seller and product snapshots.

Collections use MongoDB ObjectId identifiers and UTC timestamps. Monetary amounts use integer minor units with ISO currency codes. Detailed schema, relationship, validation, and index decisions are maintained in [DATABASE.md](DATABASE.md) and the Mongoose models under `apps/api/src/database/models/`.

### Data invariants

1. Money is stored as integer minor units plus ISO currency code; never use binary floating point for price arithmetic.
2. A product's public state is derived from explicit moderation/publication status and active vendor status.
3. Variant SKU and stock operations are enforced consistently under concurrent requests; checkout rechecks price and stock.
4. Each marketplace order contains vendor-scoped fulfillment groups so one vendor's shipment or cancellation does not corrupt another vendor's state.
5. Payment webhooks and asynchronous consumers can be delivered more than once. Every state-changing handler must be idempotent.
6. Order lines, totals, tax/shipping results, and shipping addresses are purchase-time snapshots. Later catalog/customer edits do not rewrite history.
7. Use MongoDB transactions for operations spanning documents where the deployment supports replica-set transactions. For cross-system changes, use explicit pending states, outbox events, idempotency, and compensating actions rather than assuming a distributed transaction.

## 5. API route planning

Base path: `/api/v1`. JSON request/response bodies use camelCase. Success responses return a resource or operation result; collection responses use `{ data, page, pageSize, total }` where totals are affordable and appropriate. Errors use a consistent envelope: `{ error: { code, message, details?, requestId } }`. Never expose stack traces or internal provider errors.

| Area | Planned routes | Access and notes |
| --- | --- | --- |
| Health | `GET /health/live`, `GET /health/ready` | Liveness is process-only; readiness checks required dependencies without exposing secrets |
| Auth | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `POST /auth/verify-email`, `POST /auth/forgot-password`, `POST /auth/reset-password` | Rate limited; refresh/logout are session-aware; never reveal account existence through recovery responses |
| Me/customer | `GET /me`, `PATCH /me`, `GET /me/addresses`, `POST /me/addresses`, `PATCH /me/addresses/:addressId`, `DELETE /me/addresses/:addressId` | Authenticated customer; validate ownership |
| Public catalog | `GET /products`, `GET /products/:productId`, `GET /categories`, `GET /vendors/:vendorSlug` | Public sees active and approved listings only; filtering/sorting allowlists prevent expensive arbitrary queries |
| Vendor onboarding | `POST /vendor-applications`, `GET /vendor/me`, `PATCH /vendor/me`, `GET /vendor/members`, `POST /vendor/members`, `PATCH /vendor/members/:membershipId` | Authenticated; sensitive membership actions require vendor owner permission |
| Vendor catalog | `GET /vendor/products`, `POST /vendor/products`, `GET /vendor/products/:productId`, `PATCH /vendor/products/:productId`, `DELETE /vendor/products/:productId`, `POST /vendor/products/:productId/submit` | Vendor-scoped; deletion is archive/unpublish when referenced by orders |
| Vendor inventory | `GET /vendor/variants/:variantId/inventory`, `PATCH /vendor/variants/:variantId/inventory` | Vendor-scoped; adjustments are validated and auditable |
| Cart | `GET /cart`, `PUT /cart/items/:variantId`, `DELETE /cart/items/:variantId`, `DELETE /cart` | Customer-owned; quantity bounds; cart totals are indicative only |
| Checkout | `POST /checkout/quote`, `POST /checkout/orders` | Customer authenticated; quote is revalidated on order creation; idempotency key required for order creation |
| Orders | `GET /orders`, `GET /orders/:orderId`, `POST /orders/:orderId/cancel`, `POST /orders/:orderId/return-requests` | Customer ownership checked; state transitions follow policy and order status |
| Vendor fulfillment | `GET /vendor/orders`, `GET /vendor/orders/:orderId`, `POST /vendor/orders/:orderId/accept`, `POST /vendor/orders/:orderId/shipments`, `PATCH /vendor/shipments/:shipmentId` | Vendor member with fulfillment permission; scope every order line/group to vendor |
| Payments | `POST /payments/:orderId/intent`, `GET /payments/:orderId`, `POST /webhooks/payments/:provider` | Intent/read routes require order ownership; webhook uses raw body/signature verification and event deduplication |
| Promotions | `POST /promotions/validate` | Authenticated or guest policy as decided; never trusts client-reported discount |
| Reviews | `GET /products/:productId/reviews`, `POST /products/:productId/reviews`, `PATCH /reviews/:reviewId` | Create/edit requires verified purchase and ownership; moderation policy applies |
| Administration | `GET /admin/vendors`, `PATCH /admin/vendors/:vendorId/status`, `GET /admin/products/queue`, `PATCH /admin/products/:productId/moderation`, `GET /admin/audit-events` | Explicit admin permissions, reason capture, and audit event for every mutation |

### API rules

- Validate path, query, headers, and body at the HTTP boundary with shared schemas where practical.
- Use cursor pagination for high-volume feeds and deterministic sort keys. Cap page size and filter complexity.
- Use `201` for resource creation, `202` for accepted asynchronous work, `204` only for an empty successful result, and meaningful `4xx` status codes for rejected input/policy.
- Require idempotency keys for checkout/order creation and provider operations that can create financial effects.
- Add request IDs and structured logs to every request. Do not log credentials, session tokens, payment secrets, or full sensitive payloads.
- Publish an OpenAPI document and keep route contracts, validation, and generated frontend types aligned.
- API compatibility changes require a versioning/migration decision; additive optional fields are preferred within a version.

## 6. Naming conventions

| Item | Convention | Example |
| --- | --- | --- |
| Directories and files | `kebab-case` for multiword names; descriptive role suffixes | `order-service.ts`, `vendor-orders/` |
| TypeScript variables/functions | `camelCase` | `createCheckoutOrder` |
| Types/classes/interfaces | `PascalCase`; avoid `I` prefix for interfaces | `OrderSnapshot`, `PaymentGateway` |
| Constants | `UPPER_SNAKE_CASE` only for true module-level constants | `DEFAULT_PAGE_SIZE` |
| React components | `PascalCase` component names; feature-local files | `ProductCard.tsx` |
| Mongo collections | `lowercase_plural_snake_case` | `product_variants`, `audit_events` |
| Mongo fields and JSON | `camelCase` | `vendorId`, `createdAt` |
| REST paths | lowercase plural nouns, kebab-case for compound nouns; action subresources only for commands | `/product-reviews`, `/return-requests` |
| Environment variables | `UPPER_SNAKE_CASE` | `MONGODB_URI` |
| Identifiers | `*_id` in external provider payloads only; `*Id` in application JSON | `orderId` |
| Events | past-tense domain fact plus schema version | `order.placed.v1` |

Do not encode role or database technology into domain names. Prefer `OrderRepository` over `MongoOrderRepository` outside persistence adapters and `VendorMember` over generic `Account` where ownership meaning matters.

## 7. Coding standards

### TypeScript and module boundaries

- Use strict TypeScript in frontend, backend, and shared contracts. Avoid `any`; use `unknown` at untrusted boundaries and narrow it.
- Keep domain/application code independent of Express, React, Mongoose, and provider SDKs where practical.
- Export stable module interfaces intentionally. Avoid cyclic imports and cross-module repository access.
- Use named exports for application modules and components; reserve default exports for framework-required entry points.
- Use explicit return types on exported functions and public interfaces. Keep DTOs distinct from persistence documents and domain models.

### Validation, errors, and security

- Validate all untrusted input on the server. Client validation improves usability but is not a security control.
- Centralize error mapping with stable machine-readable codes. Do not catch and suppress errors silently.
- Apply least privilege, secure password hashing, session rotation/revocation, CSRF protection when cookie-based auth is used, secure cookies, CORS allowlists, and rate limits on sensitive endpoints.
- Use output encoding and sanitization for user-supplied product/review text; parameterize database operations and constrain query shapes.
- Check resource ownership in use cases, not solely in UI or route naming.
- Keep secrets in a managed secret store in deployed environments. Never commit real secrets or place server secrets in frontend-prefixed variables.

### Data, money, and asynchronous work

- Use integer minor currency units and explicit currency throughout calculations. Define rounding and tax behavior with the business policy before checkout implementation.
- Make state transitions explicit and validated. Persist timestamps and actor/source for material transitions.
- Design all queue consumers and webhook handlers for retries and duplicate delivery.
- Keep external provider calls behind adapters with timeouts, bounded retries, and observability. Do not retry non-idempotent operations without an idempotency strategy.
- Use migrations/backfills for material schema evolution; document compatibility and rollback considerations.

### Frontend standards

- Organize by product feature; feature-owned queries, mutations, and state stay near the feature.
- Server state uses a query/cache layer; local UI state remains local. Avoid duplicating server state in global stores.
- Centralize API client behavior (base URL, auth, request ID, error decoding) and use generated/shared contracts.
- Build for keyboard access, semantic markup, responsive layouts, and WCAG 2.2 AA targets. Provide loading, empty, error, and permission-denied states for data workflows.
- Never include secret keys or privileged authorization logic in browser bundles.

### Quality gates and change process

- Before implementation begins, choose and pin supported Node.js/package-manager versions and document the local setup.
- Require formatting, linting, type checking, and automated tests in CI before merge. Add focused unit, integration, and end-to-end coverage as features are implemented.
- Review database indexes against real query patterns and use explain plans for expensive paths before launch.
- Record material architecture changes as dated Architecture Decision Records in `docs/decisions/`.
- Keep operational logs structured and redacted; expose metrics/traces for request latency, failures, queue age, payment/order transitions, and inventory reservation outcomes.

## 8. Environment variable strategy

Maintain committed examples containing placeholder values only and validate configuration at process startup. Separate public frontend configuration from server-only secrets. Production values belong in the deployment platform's secret manager, not `.env` files or source control.

### Server-only API configuration (planned names)

| Variable | Purpose | Secret? |
| --- | --- | --- |
| `NODE_ENV` | Runtime mode (`development`, `test`, `production`) | No |
| `API_PORT` | API listen port | No |
| `API_BASE_URL` | Canonical externally visible API URL | No |
| `WEB_ORIGIN` | Allowed browser origin(s) | No |
| `MONGODB_URI` | MongoDB connection string | Yes |
| `SESSION_SECRET` | Session/signing secret if the selected auth design requires it | Yes |
| `ACCESS_TOKEN_TTL` | Access token lifetime if token auth is selected | No |
| `REFRESH_TOKEN_TTL` | Refresh token/session lifetime | No |
| `REDIS_URL` | Cache/queue connection where deployed | Yes |
| `OBJECT_STORAGE_ENDPOINT` | Storage endpoint | No/sensitive by provider |
| `OBJECT_STORAGE_BUCKET` | Asset bucket | No |
| `OBJECT_STORAGE_REGION` | Asset region | No |
| `OBJECT_STORAGE_ACCESS_KEY_ID` | Storage credential when static credentials are unavoidable | Yes |
| `OBJECT_STORAGE_SECRET_ACCESS_KEY` | Storage credential when static credentials are unavoidable | Yes |
| `PAYMENT_PROVIDER` | Selected payment adapter | No |
| `PAYMENT_API_KEY` | Payment provider credential | Yes |
| `PAYMENT_WEBHOOK_SECRET` | Webhook signature verification secret | Yes |
| `EMAIL_PROVIDER` | Email delivery adapter | No |
| `EMAIL_API_KEY` | Email provider credential | Yes |
| `LOG_LEVEL` | Structured log threshold | No |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | Optional telemetry collector | No/sensitive by infrastructure |
| `OTEL_EXPORTER_OTLP_HEADERS` | Collector authentication headers if required | Yes |

### Frontend-exposed configuration

Only explicitly public values may use the framework's public prefix, for example `VITE_API_BASE_URL` and a public asset/CDN base URL. Treat every variable bundled into the browser as visible to every user. Do not expose payment secret keys, database credentials, signing secrets, or privileged provider credentials.

### Configuration policy

- Fail fast on missing, malformed, or mutually inconsistent required values; never silently substitute production security settings.
- Use separate credentials and resources per local, test, staging, and production environment.
- Prefer workload identity/short-lived credentials for cloud services over long-lived static keys.
- Rotate secrets with a documented overlap/revocation process; redact them from logs, crash reports, and diagnostics.
- Keep `.env` files out of version control; provide `.env.example` only when implementation begins and include no usable credentials.

## 9. Cross-cutting flows and deployment view

### Checkout and payment lifecycle

1. Customer requests a server-calculated checkout quote. API verifies variant status, current price, stock, address, shipping eligibility, and promotion rules.
2. Order creation is idempotent. API reserves stock and creates a pending order with immutable line/address/price snapshots. Reservation expiry/release behavior is explicit.
3. Payment provider intent is created through the payment adapter using the order's authoritative amount and idempotency key.
4. A verified provider webhook is deduplicated by provider event ID. Payment and order state transitions are applied once; an outbox event schedules confirmation and fulfillment work.
5. Failure, timeout, cancellation, or refund paths update state and release or restore inventory according to the transition policy. Reconciliation jobs detect provider/order mismatches.

### Vendor fulfillment lifecycle

The marketplace order groups lines by vendor. Each vendor acts only on its own group, with state transitions recorded independently. A customer-facing order status is derived from group and payment states. Partial shipment, cancellation, and return behavior must be represented explicitly rather than collapsing all groups into one vendor status.

### Deployment topology (target)

- CDN serves the built web client and public product media.
- API runs as a stateless horizontally scalable service behind TLS termination/load balancing.
- Managed MongoDB replica set provides persistence and backups; production access is private and least-privileged.
- Managed queue/cache supports retryable background tasks and rate-limit coordination where needed.
- Object storage holds uploaded assets with signed upload/download flows and image processing controls.
- Central secret management, structured logs, metrics, traces, alerting, and backup/restore procedures are required for production readiness.

## 10. Documentation set and implementation gates

This Phase 1 document is the architecture baseline. Before production implementation or launch, maintain these supporting documents:

- `docs/decisions/`: dated ADRs for auth/session choice, payment/shipping/tax providers, search, queue, and deployment choices.
- `docs/api/`: OpenAPI contract, error catalog, auth model, idempotency rules, webhook setup, and pagination/filter rules.
- `docs/data/`: ERD/collection relationships, index rationale, retention/deletion policy, data classification, and migration procedure.
- `docs/operations/`: local setup, deploy/rollback, secrets rotation, backup/restore, incident runbooks, and monitoring/alerts.
- `docs/security/`: threat model, access-control matrix, privacy/data handling, upload security, and security review record.
- `docs/product/`: order, cancellation, returns, vendor onboarding, moderation, tax/shipping, and currency policy decisions.

### Decisions that remain product/provider-specific

The architecture deliberately leaves payment, tax, shipping, identity provider, search engine, queue vendor, deployment cloud, supported countries/currencies, return policy, and vendor payout schedule open. These choices affect legal and operational obligations and should be resolved in ADRs before the corresponding integration is implemented. The boundaries above keep those choices replaceable.

### Phase 1 completion criteria

- Product roles and module ownership are documented.
- Frontend and backend folder structures are planned.
- Collections, relationships, invariants, and index intent are documented.
- Versioned API route surface and access boundaries are documented.
- Naming, coding, environment, and security standards are documented.
- No application pages, components, markup, styles, server implementation, controllers, or live APIs are part of this phase.
