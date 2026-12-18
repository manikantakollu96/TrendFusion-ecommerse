# Customer Features

This phase adds authenticated wishlist and cart operations, verified-purchase product reviews, and in-app notification listing/read state. It uses existing collections only: `wishlists`, `carts`, `orders`, `products`, `reviews`, `notifications`, `sellerProfiles`, and `users`.

## API routes

All responses use the shared API envelope. Wishlist, cart, and review write/own-review endpoints require an authenticated `USER`. Product review listing is public. Notifications require an authenticated `USER`, `SELLER`, or `ADMIN`.

### Wishlist

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/wishlist?page=1&limit=20` | List saved published products with pagination |
| POST | `/api/v1/wishlist/products/:productId` | Add a published product; duplicate adds are idempotent |
| DELETE | `/api/v1/wishlist/products/:productId` | Remove a saved product |

Wishlist records are stored one product per document and protected by a unique `{ user, product }` index. This avoids a fixed product limit and avoids growing one user's document as the wishlist grows. MongoDB's normal storage limits still apply. Existing installations that already wrote the former one-document-per-user `products[]` shape must migrate those records into one row per user/product before deploying this schema version.

### Cart

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/cart` | View current stock/prices and server-calculated totals |
| POST | `/api/v1/cart/items` | Add a variant and quantity (adding the same variant increments quantity) |
| PATCH | `/api/v1/cart/items/:productId/:variantId` | Set an exact quantity |
| DELETE | `/api/v1/cart/items/:productId/:variantId` | Remove a variant |
| DELETE | `/api/v1/cart` | Clear items and any stored coupon code |

Add and update check product publication, seller approval, variant activity, and current stock. Cart totals use current variant prices, mark unavailable entries, report currency totals, and do not accept client prices. Checkout repeats all validations and total calculations inside its inventory transaction; the cart view is informational and can become stale between requests.

### Product reviews

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/reviews/products/:productId?page=1&limit=20` | Paginated published reviews and current product rating summary |
| POST | `/api/v1/reviews` | Create a rating/review for a delivered order item |
| GET | `/api/v1/reviews/mine` | List the customer's reviews |
| PATCH | `/api/v1/reviews/:reviewId` | Edit the authenticated customer's own review |

Create requires `productId`, `orderId`, an integer rating from 1–5, and review text of 5–3000 characters. The referenced order must belong to the customer and contain that product with fulfillment status `DELIVERED`. A unique user/product index permits one review per customer per product. Reviews are published after that check. Product `ratingAverage` and `ratingCount` are recalculated from published reviews in the same MongoDB transaction as each create/edit.

### Notifications

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/v1/notifications?page=1&limit=20&status=all|read|unread` | Paginated personal notification list and unread count |
| PATCH | `/api/v1/notifications/:notificationId/read` | Mark one personal notification read |
| PATCH | `/api/v1/notifications/:notificationId/unread` | Mark one personal notification unread |
| PATCH | `/api/v1/notifications/read-all` | Mark all personal notifications read |

The notification types include seller registration, seller approval/rejection, product pending approval/approval/rejection, new seller order received, customer order placed/confirmed/processing/packed/shipped/out-for-delivery/delivered, and coupon created. Order notifications are created transactionally with order placement or fulfillment status transitions. Order confirmation and fulfillment status emails are sent after their database transactions commit using the existing SMTP sender; email failures are logged without failing successful order or shipment updates.

Coupon announcements are stored as audience records. On a user's first notification listing after an announcement, the API lazily creates that user's personal notification copy with the source announcement timestamp. This gives each recipient independent read/unread state without fan-out at coupon creation or a new collection. A unique `(user, sourceBroadcast)` partial index makes materialization idempotent under concurrent reads; normal notification pagination and TTL retention apply to the personal copies.

## Operational notes

- Cart updates, checkout, and review writes use MongoDB transactions. Use a replica set, as configured by the sample MongoDB URI.
- Cart removal/clear and wishlist mutations are scoped by authenticated user ID.
- The wishlist schema changed from a single per-user array to per-product records; migrate existing wishlist documents before deploying where that old shape contains data.
- Notification documents expire after the existing one-year TTL. User copies preserve the source broadcast creation timestamp and therefore the same retention window.
- Customer UI integration is documented in [CUSTOMER_ACCOUNT_UI.md](CUSTOMER_ACCOUNT_UI.md). Profile/address mutations remain unavailable until corresponding backend endpoints are added.
