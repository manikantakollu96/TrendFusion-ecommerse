# Seller Dashboard Module

The seller module lives in `apps/api/src/modules/seller` and is mounted at `/api/v1/seller`. Seller dashboard/profile operations are complemented by seller product and order modules, admin approval APIs, and seller UI pages.

## Registration and access lifecycle

1. Seller registers through the existing `/api/v1/auth/seller/register` endpoint.
2. The account verifies its email through the existing OTP endpoint.
3. Its `sellerProfiles.approvalStatus` remains `pending` until an administrator approves it through the admin seller-management workflow.
4. Seller login succeeds only when email is verified and the profile status is `approved`.
5. A critical profile edit moves an approved seller to `pending_reapproval`. Existing sessions remain usable for the seller's own profile and read-only dashboard while reapproval is pending. Seller product and order routes use `requireApprovedSeller` and deny writes until approval is restored.

Seller approval and rejection are implemented by the protected admin seller-management workflow; approval history is retained on the seller profile.

## Routes

All routes require a valid seller access cookie, role `SELLER`, and a seller profile owned by the authenticated user. The ownership middleware returns 404 for missing or foreign profiles.

| Method and path | Purpose |
| --- | --- |
| `GET /dashboard/summary` | Product counts, paid order count, lifetime and trailing-30-day paid item revenue by currency |
| `GET /profile` | View shop name, slug, GSTIN, store address, logo, contact details, approval status and audit history |
| `PATCH /profile` | Update critical shop name/GSTIN/store address and non-critical contact information |
| `PATCH /profile/logo` | Set or clear the HTTPS shop logo URL without triggering reapproval |

## Profile update policy

Critical fields are `shopName`, `gstNumber`, and `storeAddress`. If one of these values actually changes while the seller is approved, the service changes status to `pending_reapproval`, records the actor/time, and appends an audit entry with the previous status, new status, actor, timestamp, and changed field names. Repeated critical edits while already pending reapproval do not create duplicate status transitions.

`contactEmail`, `contactPhone`, and `logoUrl` are non-critical. They update directly and do not change approval state. Logo updates accept an HTTPS URL only. Product images use the seller-scoped signed Cloudinary upload integration.

The `sellerProfiles` model enforces GSTIN format and sparse uniqueness, address subdocument shape, approval status values, a 50-entry bounded audit history, and optimistic concurrency. Validation schemas reject unknown fields and require a complete address when an address is supplied; `storeAddress: null` clears the address and is considered a critical edit.

## Dashboard calculations

- **Total products:** All product records whose `seller` reference is this seller profile.
- **Active products:** Products with `approvalStatus: approved` and `isPublished: true`.
- **Pending products:** Products with `approvalStatus: pending_approval` (legacy `pending` values are also counted).
- **Orders count:** Distinct orders containing this seller's lines with `paymentStatus: paid`, excluding cancelled, fully refunded, and partially refunded orders.
- **Revenue:** Sum of the seller's order-line `lineTotalMinorUnits`, grouped by order currency. Lifetime and trailing 30-day values include only orders with `paymentStatus: paid`; cancelled, refunded, and partially refunded orders are excluded. Values exclude tax, shipping, marketplace fees, and refunds. This is gross paid item sales, not payout/net revenue.

The dashboard runs three independent indexed queries concurrently: a product aggregation, an order count, and a seller-line revenue aggregation. It never loads full product/order documents. The existing indexes on `products.seller` and `orders.items.seller` support these lookups.

## Ownership and authorization

Seller routes compose `authenticate`, `requireRole('SELLER')`, and `requireResourceOwnership`. The resource loader resolves a seller profile from `req.auth.userId`; the client cannot choose an owner ID. Future endpoints for seller-owned child resources must resolve the approved seller profile and compare the child document's seller reference to it. Role membership alone is not proof of resource ownership.

The auth middleware permits `pending_reapproval` sessions so sellers can view and correct their profile. `requireApprovedSeller` gates product and order operations while approval is pending. Login itself remains limited to `approved` sellers.

## Responses and validation

All endpoints use the shared `{ success: true, data }` response shape, and failures use the centralized `{ success: false, message, errors }` format. Profile body schemas are strict Zod schemas. The API foundation sanitizes and validates inputs before controllers run.
