# Admin Management Module

The admin module provides operational APIs for marketplace analytics, seller review, product moderation, user access, banner publishing, and coupon administration. The corresponding admin pages live under `apps/web/src/pages/admin`; this document describes the backend contract and data rules.

## Access and response format

Every `/api/v1/admin` route requires a valid access token and the `ADMIN` role. Responses use the shared API envelope:

```json
{ "success": true, "data": {} }
```

Validation errors and business rule conflicts use the common error envelope. List endpoints accept `page` (default 1) and `limit` (default 20, maximum 100) and return `items` plus `pagination` metadata.

## APIs

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/dashboard/analytics` | Counts for users, sellers, products, orders, and revenue by currency |
| GET | `/sellers` | Search and filter sellers by status |
| GET | `/sellers/:sellerProfileId` | Seller profile and approval audit |
| PATCH | `/sellers/:sellerProfileId/approve` | Approve an email-verified pending seller |
| PATCH | `/sellers/:sellerProfileId/reject` | Reject a pending seller; requires a reason |
| PATCH | `/sellers/:sellerProfileId/suspend` | Suspend an approved seller; requires a reason |
| PATCH | `/sellers/:sellerProfileId/reactivate` | Reactivate a suspended seller |
| GET | `/products` | Search and filter active records for moderation |
| GET | `/products/pending` | Pending moderation queue (existing product module endpoint) |
| PATCH | `/products/:productId/review` | Approve or reject a pending product (existing product module endpoint) |
| DELETE | `/products/:productId` | Soft remove a product; requires a reason |
| GET | `/users` | Search and filter customer (`USER`) accounts |
| PATCH | `/users/:userId/disable` | Disable a customer and revoke current refresh sessions |
| PATCH | `/users/:userId/enable` | Re-enable a customer; existing sessions stay revoked |
| GET | `/banners` | Search and filter banners |
| POST | `/banners` | Create an active banner |
| GET | `/banners/:bannerId` | Read a banner |
| PATCH | `/banners/:bannerId` | Update banner content and schedule |
| PATCH | `/banners/:bannerId/activate` | Activate a banner |
| PATCH | `/banners/:bannerId/deactivate` | Deactivate a banner |
| DELETE | `/banners/:bannerId` | Soft delete a banner |
| GET | `/coupons` | Search and filter coupons by status/type |
| POST | `/coupons` | Create a coupon and broadcast an availability notification |
| GET | `/coupons/:couponId` | Read a coupon |
| PATCH | `/coupons/:couponId` | Update coupon terms and schedule |
| PATCH | `/coupons/:couponId/disable` | Permanently disable a coupon |
| GET | `/coupons/:couponId/usage` | Recorded counter and paid-order use grouped by currency |

Seller list filters: `status=pending|pending_reapproval|approved|rejected|suspended`, `q`, `sort=latest|oldest`. User list filters: `status=active|disabled`, `q`, `sort=latest|oldest`. Banner filters: `placement`, `status=active|inactive`, `q`, and `sort=display_order|latest|oldest`. Coupon filters: `status=active|inactive|scheduled|expired`, `discountType`, `q`, and `sort=latest|oldest|expires_soon`.

## State rules and audit

- Seller approval accepts `pending` and `pending_reapproval`; email verification is required before approval. Rejection accepts the same states. Suspension is allowed from `approved`, and reactivation from `suspended`.
- Seller state changes update `approvalStatusChangedBy`/`approvalStatusChangedAt` and append a bounded `approvalHistory` entry. First decisions also update `reviewedBy`/`reviewedAt`.
- Product review remains owned by the existing product moderation service. Admin removal sets `deletedAt`/`deletedBy`, archives the product, hides it from publication, and records the moderation action in approval history. The record is retained for historical order references.
- Admin user actions are limited to `USER` accounts. Status changes update actor/time/history. Disable revokes all active refresh sessions for that user.
- Banner deletion is soft deletion. Banner create/update/activation/deactivation/deletion operations record a bounded `changeHistory`. The public URL field is exposed as `redirectUrl` and maps to the model's `targetUrl`; `displayOrder` maps to `sortOrder`.
- Coupon create/update/disable operations record a bounded `changeHistory`; `usageCount` cannot be supplied by clients. Percentage discounts are basis points (maximum 10000); fixed discounts are minor currency units. Coupon codes are unique and normalized uppercase.

## Analytics semantics

User totals count records with role `USER`; seller totals count seller profiles. Product totals exclude soft-deleted records. Order count includes all order states. Revenue is reported per currency using gross order totals for paid orders, excluding cancelled and fully refunded orders; partial refunds are not deducted, so the figure is gross paid value rather than net accounting revenue. A 30-day gross-paid amount uses `paidAt`. All figures include an `asOf` timestamp.

Coupon usage reports the stored `usageCount` and also computes observed orders whose payment status is paid, excluding cancelled and fully refunded orders. These values may differ until checkout increments the stored counter consistently.

## Notifications

Seller approval/rejection and product approval/rejection create direct seller notifications. Seller registration and product submission for approval notify active admins. Coupon creation creates one `all_users` audience notification record instead of one row per customer; notification listing materializes personal copies for independent read state.

## Module layout

- `apps/api/src/modules/admin/admin.routes.js`: admin auth, role gate, and route/validation wiring.
- `apps/api/src/modules/admin/admin.controller.js`: HTTP adapter and response envelopes.
- `apps/api/src/modules/admin/admin.service.js`: business rules, queries, state transitions, and audit writes.
- `apps/api/src/modules/admin/admin.schemas.js`: Zod request validation.
- `apps/api/src/modules/notifications/notification.service.js`: direct and audience notification writes.
- `apps/api/src/modules/products/admin-product.routes.js` and product service: existing product approval workflow.

## Operational notes

The database must have the declared Mongoose indexes built for uniqueness and search. Dashboard analytics use aggregation pipelines and are suitable for portfolio-scale datasets; for high-volume production, maintain cached/materialized aggregates rather than repeatedly scanning all orders and status documents. Seller registration and order placement create their notifications in the existing transactions; product moderation saves before sending its notification.
