# Customer Account UI

## Routes

| Route | Purpose |
| --- | --- |
| `/login` | Customer email/password login; establishes Redux session from HTTP-only-cookie login response |
| `/register` | Customer registration using fields accepted by the current auth API |
| `/verify-email?email=...` | OTP verification and resend |
| `/forgot-password` | Request reset OTP and set a new password |
| `/account` | Account summary and links to customer features |
| `/account/profile` | Read current account identity; password reset link |
| `/account/addresses` | Address API availability state |
| `/orders` | Paginated customer order history |
| `/orders/:orderId` | Order snapshots, delivery address, status timeline, tracking reference, pending cancellation |
| `/wishlist` | Paginated wishlist, remove, select a size/color variant, and move an item to cart |
| `/notifications` | Paginated notifications, mark one/all read |

Customer routes use the existing USER protected route and account layout. Seller/admin routes are unchanged. Data comes from the existing RTK Query base API with cookie credentials and refresh-token handling.

## API integrations

- Auth: `POST /auth/user/login`, `/register`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `GET /auth/me`, `POST /auth/logout`.
- Orders: `GET /orders`, `GET /orders/:orderId`, `POST /orders/:orderId/cancel`.
- Wishlist: `GET /wishlist`, `DELETE /wishlist/products/:productId`.
- Cart: `POST /cart/items` for wishlist move-to-cart.
- Notifications: `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all`.

Customer profile and address APIs are now available. Their route contracts, validation, ownership rules, and UI flow are documented in [CUSTOMER_PROFILE.md](CUSTOMER_PROFILE.md). Registration requires and persists a mobile number. Profile edits and address changes are sent to the backend; no client-only persistence is used for account data.

## Verification

Run `npm.cmd run build` from `apps/web` for strict TypeScript and production bundling.
