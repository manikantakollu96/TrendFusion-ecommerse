# TrendFusion Database Layer

This document describes the Mongoose model layer in `apps/api/src/database/models`. The marketplace domain uses the approved collection set: `users`, `sellerProfiles`, `categories`, `products`, `carts`, `wishlists`, `orders`, `coupons`, `reviews`, `notifications`, and `banners`. Authentication uses the explicitly optional `sessions` collection to support revocable refresh-token rotation. MongoDB collection names are explicitly set in each schema.

## Collection relationships

```text
users 1──0..1 sellerProfiles
users 1──0..1 carts
users 1──N wishlist entries
users 1──N orders
users 1──N reviews
users 1──N notifications

categories 1──N categories (parent/child)
categories 1──N products
categories 1──N category banners
sellerProfiles 1──N products
sellerProfiles 1──N order line items
products 1──N reviews
products + embedded variants ── cart items / order line snapshots
orders 1──0..N reviews (purchase reference)
```

`users.addresses` are embedded because they are bounded user-owned values. `orders.shippingAddress` and `orders.items` are immutable purchase-time snapshots; historical orders must not change when a user's address or a product listing changes. Product variants are embedded in the owning product, with a stable subdocument `_id` referenced by cart lines and copied into order lines. A single order can contain items from multiple sellers; each line stores its seller reference and fulfillment status.

### Collection summary

| Collection | Purpose | Important constraints |
| --- | --- | --- |
| `users` | Identity, role/status, multiple addresses | Normalized unique email; one default address at most |
| `sellerProfiles` | Store details, GST/address, seller approval workflow and bounded approval audit history | One profile per user; unique store slug and optional GSTIN; optimistic concurrency |
| `categories` | Audience taxonomy roots and subcategories | Unique slug; optional parent; audience/status/navigation indexes |
| `products` | Seller/category ownership, Cloudinary-ready images, variants, listing/approval state, audit, ratings and soft deletion | Unique slug and variant SKU; approval and availability lifecycle |
| `carts` | One active cart per user | Unique user; bounded, non-duplicate product/variant lines |
| `wishlists` | One saved product per user/document | Unique `(user, product)` pair; one indexed document per saved product |
| `orders` | Purchase, payment state, seller line fulfillment, snapshots | Unique order number; query indexes by user, seller, status, and payment state |
| `coupons` | Discount rules and usage counters | Unique normalized code; bounded percent and time window |
| `reviews` | Rating, review, moderation, seller reply | Unique `(user, product)`; product/status listing index |
| `notifications` | In-app user messages | User/unread/time index; 365-day TTL retention |
| `banners` | Scheduled placements | Placement/active/window/sort index; category placement requires category |
| `sessions` (auth support) | Revocable refresh-token session families | Refresh token digest only; TTL expiry and user/revocation indexes |

## Validation and write invariants

Mongoose schema validation provides type, required, enum, range, length, format, and array-bound checks. It is not a replacement for authorization or transactional business rules. In particular:

- `unique: true` creates a MongoDB unique index; it is not a validator. Handle duplicate key errors (`E11000`) at the eventual application boundary.
- Mongoose validators generally run on document validation/save. Update operations must explicitly enable `runValidators`, and array/conditional checks may require loading and validating the document.
- Cross-document facts (seller approval before publication, product approval before public visibility, stock availability, review purchase eligibility, coupon usage caps, and order totals) must be enforced atomically by application write paths.
- Monetary fields use integer minor units (`*MinorUnits`) and an explicit ISO currency on products and orders. Coupon percentage values use basis points (1% = 100). Keep all authoritative calculations in integer arithmetic and define currency-specific rounding rules before checkout implementation.
- Product `ratingAverage` and `ratingCount` are cached summary fields. Review writes and moderation changes must update these consistently, preferably atomically or through a reliable recomputation path.
- The unique multikey index on `products.variants.sku` prevents duplicate SKUs across product documents. Schema validation also rejects duplicate SKUs within one product document.
- The one-review-per-user/product unique index assumes one review lifecycle per product purchase identity. If policy later permits multiple reviews after separate purchases, change this key to include an order line identity.
- Address default uniqueness is checked in document validation; setting a default through a partial update must also unset any previous default in the same user document.

## Indexing strategy

Indexes are declared with the models and should be created through a controlled deployment/migration step in production (`autoIndex` should normally be disabled in production). Validate query plans with representative data before adding further indexes; each extra index increases storage and write cost.

| Index | Supports |
| --- | --- |
| `users.email` unique | Login and account uniqueness |
| `users(status, createdAt desc)` | Administrative user filtering |
| `sellerProfiles.user` unique | Profile lookup and one-to-one relationship |
| `sellerProfiles.slug` unique | Public storefront lookup |
| `sellerProfiles(approvalStatus, createdAt)` | Seller review queue |
| `sellerProfiles.gstNumber` sparse unique | GSTIN uniqueness when a seller has supplied one |
| `categories.slug` unique | Category lookup |
| `categories(parent, isActive, sortOrder)` | Active child category navigation |
| `categories(audience, parent, isActive, sortOrder)` | Audience root and subcategory navigation |
| `products(seller, deletedAt, createdAt desc)` | Seller catalog excluding soft-deleted records |
| `products(approvalStatus, createdAt)` | Product moderation queue |
| `products(audience, category, subcategory, approvalStatus, isPublished, status, createdAt desc)` | Filtered public catalog listing |
| `products(approvalStatus, isPublished, status, createdAt desc)` | General approved catalog listing |
| `products(name, description, brand)` text | Basic text discovery; replace with dedicated search when needed |
| `products(variants.sku)` unique | SKU lookup/uniqueness |
| `carts.user` unique | One cart per customer |
| `carts(updatedAt desc)` | Cart maintenance/administrative inspection |
| `wishlists(user, product)` unique | Prevents duplicate saved products per customer |
| `wishlists(user, createdAt desc)` | Customer wishlist pagination |
| `orders.orderNumber` unique | Direct order lookup |
| `orders(user, createdAt desc)` | Customer order history |
| `orders(items.seller, createdAt desc)` | Seller's relevant order lines |
| `orders(status, createdAt desc)` | Operations by order state |
| `orders(paymentStatus, createdAt desc)` | Payment reconciliation queues |
| `coupons.code` unique | Coupon resolution |
| `coupons(isActive, startsAt, expiresAt)` | Currently eligible coupon candidates |
| `reviews(user, product)` unique | Duplicate review prevention |
| `reviews(product, status, createdAt desc)` | Published product reviews |
| `reviews(status, createdAt)` | Moderation queue |
| `notifications(user, readAt, createdAt desc)` | User notification inbox/unread view |
| `notifications.createdAt` TTL (365 days) | Bounded notification retention |
| `banners(placement, isActive, startsAt, endsAt, sortOrder)` | Scheduled placement selection |
| `sessions.expiresAt` TTL | Expired auth-session cleanup; expiry is still checked at read time |
| `sessions.familyId` | Refresh token reuse response and family revocation |
| `sessions(user, revokedAt, expiresAt)` | Active sessions by user |

## Model conventions

- CommonJS model files use `mongoose.models.Name || mongoose.model(...)` to avoid model recompilation errors in reload/test environments.
- Schemas use timestamps and explicit collection names. References use ObjectId and Mongoose `ref`; references do not create foreign-key constraints or cascade deletes.
- Deletion and retention behavior should be implemented as explicit policies. Prefer deactivation/archive for users, sellers, products, and categories referenced by orders.
- Product images and banner/logo URLs are references only. Binary assets belong in object storage/CDN, not MongoDB documents.
- Do not store passwords in plaintext. `passwordHash` is excluded from query results by default.
