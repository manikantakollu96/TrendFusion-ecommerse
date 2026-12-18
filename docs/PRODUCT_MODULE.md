# Product Management Module

Product APIs are implemented under `apps/api/src/modules/products` and mounted by `apps/api/src/app.js`. This phase adds seller product management, public product discovery, category taxonomy reads, and backend admin moderation endpoints. It adds no frontend UI. Seller operations are limited to their own products; admin endpoints support moderation only and do not provide an admin UI.

## Product lifecycle

```text
Seller creates product
        ↓
approvalStatus = pending_approval; isPublished = false
        ↓
Admin reads pending queue and approves or rejects
        ↓
Approved + active/out_of_stock + approved seller + active categories → public visibility
```

New products are never public by default. Only the admin review operation can set `isPublished` true. Rejected products can be edited by their seller; content edits return them to `pending_approval` and clear the previous rejection decision. Editing approved product content also unpublishes it and requires review again. Stock-only changes do not trigger product reapproval.

## Product taxonomy

Categories are stored in the existing `categories` collection as a two-level tree. Root categories are the audience (`MEN`, `WOMEN`, `KIDS`); child categories are subcategories and carry the same audience value. Product documents reference both root category and subcategory and store audience for filtering.

The bootstrap data is defined in `product.taxonomy.js`. Run `npm run seed:product-taxonomy` in `apps/api` after configuring the MongoDB connection. The operation is idempotent and ensures these subcategories:

| Audience | Subcategories |
| --- | --- |
| MEN | Shirts, T-Shirts, Jeans, Trousers, Shorts, Inner Wear, Jackets, Hoodies |
| WOMEN | Sarees, Kurtis, Dresses, Gowns, Tops, Jeans, Leggings, Palazzos, Handbags |
| KIDS | Shirts, T-Shirts, Jeans, Shorts, Frocks, Dresses, School Wear, Ethnic Wear, Jackets |

The script only seeds the requested category hierarchy; it does not add a category administration API.

## Routes

All request/response data follows the shared API validation and response conventions.

### Seller routes

Seller routes require authentication, role `SELLER`, an approved seller profile, and product ownership for product-specific operations.

| Method and path | Purpose |
| --- | --- |
| `POST /api/v1/seller/products` | Create a product and submit it as `pending_approval` |
| `GET /api/v1/seller/products` | Paginated seller product listing with filters/search/sorting |
| `GET /api/v1/seller/products/:productId` | Read an owned, non-deleted product |
| `PATCH /api/v1/seller/products/:productId` | Update product content/variants; changed content requires reapproval |
| `PATCH /api/v1/seller/products/:productId/variants/:variantId/stock` | Adjust one owned variant's stock without product reapproval |
| `DELETE /api/v1/seller/products/:productId` | Soft-delete an owned product |

The ownership query includes both product ID and the authenticated seller profile ID, then the shared ownership middleware confirms the owner. A foreign or missing product returns the same 404 response.

### Public routes

| Method and path | Purpose |
| --- | --- |
| `GET /api/v1/products/categories?audience=MEN` | Read active taxonomy roots and subcategories |
| `GET /api/v1/products` | Search/filter/paginate customer-visible products |
| `GET /api/v1/products/:slug` | Read a visible product by generated slug |

Public product lookup requires approved product status, publication, an approved seller profile, active matching category/subcategory, and product availability state `active` or `out_of_stock`. Inactive/archived products, rejected/pending products, products from non-approved sellers, and products in inactive categories are hidden. Out-of-stock products remain discoverable with variant availability reported as false.

### Admin moderation routes

Admin moderation routes require a valid access session and role `ADMIN`.

| Method and path | Purpose |
| --- | --- |
| `GET /api/v1/admin/products/pending` | Paginated, oldest-first approval queue |
| `PATCH /api/v1/admin/products/:productId/review` | Approve or reject a pending product; rejection requires a reason |
| `PATCH /api/v1/admin/products/:productId/featured` | Feature or unfeature an approved, published product |

The admin products page provides the moderation queue and a searchable featured-product picker. This is not a general product administration API.

## Product and variant fields

Products have a server-generated, globally unique slug; audience; root category and subcategory references; name, description, brand, ISO currency; image metadata; variants; lifecycle and approval statuses; an admin-managed `isFeatured` flag; approval reason/audit history; rating summary; and soft-delete metadata.

Each variant represents one size/color combination and has a unique SKU. Kids products use age sizes (`2Y`, `4Y`, `6Y`, `8Y`, `10Y`, `12Y`, `14Y`); men's and women's products use apparel sizes (`S`, `M`, `L`, `XL`, `XXL`) and may use `ONE_SIZE`. Existing variant values remain valid for compatibility. Variants also include color, optional hex color code, stock, regular price, optional discount price, active flag, and stable subdocument ID. Prices are integer minor currency units. Discount price must be less than the regular price. SKU and active size/color combinations must be unique within the product; a MongoDB unique multikey index enforces SKU uniqueness across products.

Images are Cloudinary-ready records: HTTPS URL, provider `publicId`, alt text, dimensions, format, and display position. This module does not upload assets or store Cloudinary credentials; an uploader/storage flow can populate these fields later.

## Status and inventory rules

- Approval values are `draft`, `pending_approval`, `approved`, `rejected`, and `suspended`.
- Listing status is `active`, `inactive`, `out_of_stock`, or `archived`.
- Product schema validation derives `out_of_stock` when no active variant has positive stock, and returns it to `active` when active stock becomes positive. Seller-selected `inactive` remains inactive until deliberately reactivated. Soft deletion sets `archived` and clears publication.
- `isPublished` is forcibly false unless approval status is `approved`. Public reads also verify the seller and active taxonomy at query time.
- Stock adjustment updates the variant in the parent product and saves the product, so status is recalculated. The endpoint never accepts a variant ID without also scoping the product to its seller.
- Variant IDs are preserved when an update matches an existing variant by SKU or size/color. Removed variants are retained as inactive zero-stock entries so cart/order references do not immediately point to missing subdocuments.

## Search, filters, and pagination

List endpoints accept page (1-based, default 1), limit (default 20, max 100), audience, category, subcategory, size, color, stock state, min/max price (minor units), currency, and text query. Seller listing additionally filters approval/listing status. Public listing accepts `featured=true|false` and supports latest, oldest, effective price ascending/descending, popular, and deals sorting. Deals includes products with active discounted variants and ranks them by greatest discount percentage. Seller text search uses the product text index and ranks relevance first; public storefront search also matches product name, brand, category, and subcategory case-insensitively. Price filters and sorting use the discounted price when set, otherwise regular price. Responses contain `items` and `pagination` (`page`, `limit`, `total`, `totalPages`).

The homepage shows admin-featured products, newest arrivals, current deals, and popular products in separate sections. Each section draws from its corresponding public listing sort/filter and excludes products already shown in an earlier section.

The storefront product listing defaults to oldest-first order so products appear in creation sequence (P1, P2, P3, and so on); shoppers can still choose another sort order.

Query schemas reject unknown filters, malformed IDs, invalid price ranges, and out-of-range page sizes. Sort choices are allowlisted; clients cannot send Mongo filters or sort documents.

## Approval audit and soft deletion

Product decisions persist `reviewedBy`, `reviewedAt`, `rejectionReason`, and a bounded `approvalHistory` of previous/new status, actor, timestamp, and reason. Product and seller profile schemas use optimistic concurrency to reject stale updates with HTTP 409. Soft-deleted records retain all historical data and stay excluded from seller normal listings, public discovery, and moderation queues. Product slugs and SKUs remain reserved after soft deletion.

## Indexes and performance

Product indexes support seller/deleted/date listing, moderation queue, audience/category/status discovery, text search, unique slug, and globally unique variant SKU. Category indexes support audience/root/subcategory navigation. Public discovery applies indexed product filters before seller/category lookups, applies category-text matching after taxonomy lookups, then facets the result into a page and total count. Dashboard/product reads use aggregate queries and pagination rather than returning unbounded collections.

Index creation should be managed during deployment (`autoIndex` normally disabled in production). Validate real query plans and collection growth before adding indexes beyond these query patterns.
