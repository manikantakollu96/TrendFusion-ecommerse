# Orders and Payments

This module implements customer checkout, saved-address snapshots, server-side coupon application, inventory reservation, COD and Razorpay payment handling, customer history/cancellation, seller fulfillment tracking, and admin order reads. It uses the existing `carts`, `users`, `products`, `sellerProfiles`, `coupons`, and `orders` collections; no collection is added.

## Routes

All routes require authentication and the indicated role. API responses use the shared `{ success, data }` / `{ success, message, errors }` envelope.

| Role | Method | Path | Behavior |
| --- | --- | --- | --- |
| USER | POST | `/api/v1/orders/checkout/quote` | Revalidate current cart/prices and optionally validate a coupon |
| USER | POST | `/api/v1/orders/checkout` | Place COD or Razorpay order and reserve stock |
| USER | GET | `/api/v1/orders` | Paginated order history, status filter, order number search |
| USER | GET | `/api/v1/orders/:orderId` | Read only the authenticated customer's order |
| USER | POST | `/api/v1/orders/:orderId/reorder` | Add all still-purchasable lines from the customer's order to their cart atomically |
| USER | POST | `/api/v1/orders/:orderId/cancel` | Cancel an unpaid `PENDING` order and release stock/coupon usage |
| USER | POST | `/api/v1/orders/:orderId/payment/verify` | Verify Razorpay payment signature and mark paid |
| SELLER | GET | `/api/v1/seller/orders` | List payable/COD orders containing that seller's items only |
| SELLER | PATCH | `/api/v1/seller/orders/:orderId/items/:itemId/status` | Advance owned item fulfillment; optional tracking number on shipment |
| ADMIN | GET | `/api/v1/admin/orders` | Paginated searchable view across all orders |
| ADMIN | GET | `/api/v1/admin/orders/:orderId` | Read any order |

Checkout accepts a user's own `addressId`, `paymentMethod` (`COD` or `RAZORPAY`), and optional coupon code. The quote endpoint uses the customer's default saved address (or first saved address) for eligibility checks; checkout always snapshots the explicitly selected address.

## Checkout and inventory

Checkout reads the user's cart and current product/variant records; client-supplied prices are never accepted. It requires an active customer, a saved address owned by that user, approved/published products, approved sellers, matching currency, and sufficient variant stock. It snapshots product name, SKU, size, color, image, regular price, discounted unit price, per-unit discount, quantity, line total, and the full delivery address.

Order creation, product stock decrements, coupon usage increment, and cart clearing are performed in a MongoDB transaction. Product document saves retain the product model's status normalization and optimistic concurrency checks. Configure MongoDB as a replica set (the sample URI uses `replicaSet=rs0`) for transaction support. If a customer cancels an unpaid pending order, stock and coupon usage are restored in a transaction. Paid Razorpay orders cannot be cancelled through this endpoint because refunds are not implemented in this phase.

After checkout commits, the API sends an order confirmation to the customer's registered email using the existing SMTP configuration. Fulfillment status emails are sent after the corresponding item update commits and include the order, product, status, and available tracking details. Email delivery failures are logged and do not fail a committed order or fulfillment update; rolled-back transactions do not trigger email.

Coupon validation is server-side: active window, currency, minimum amount, usage limit, discount type/value, and maximum discount are checked. Percentage discounts are basis points. Variant sale discounts and coupon discounts are stored separately as order snapshots. Coupon usage is reserved atomically during order creation; a pending payment cancellation releases that usage.

## Payments

COD orders are placed with `paymentStatus=pending`; they become paid when all order items reach `DELIVERED`. Razorpay orders use a provider adapter and retain provider order/payment references on the order. The adapter calls Razorpay's Orders API when non-placeholder test keys are configured. With the shipped placeholder values it creates a local simulated test order; no charge is made. Payment verification checks the HMAC SHA-256 of `razorpay_order_id|razorpay_payment_id` with the configured secret and matches the provider order ID to the user's order.

Environment keys are `RAZORPAY_MODE`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET` in `apps/api/.env.example`. They default to placeholders, so server startup does not require Razorpay credentials. Replace placeholders only with Razorpay **test** credentials to exercise the real hosted checkout. Never use placeholder values or simulated mode for live payments. This phase does not implement payment refunds or provider webhooks; orders that never complete payment remain pending until the customer cancels them.

The external Razorpay order is created before the inventory transaction to avoid holding a database transaction over a network call. If inventory or prices change before checkout commits, checkout rejects and the unused provider order can be ignored.

## Fulfillment and visibility

Each order line has its own `fulfillmentStatus` and tracking number, allowing one multi-seller order to progress independently by seller. A seller only receives and updates their own order lines. Each line advances one step at a time through `PENDING → CONFIRMED → PROCESSING → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED`; no backward move is accepted. The order status summarizes the least-advanced line, while customer emails report the updated line and current order status. Repeating an unchanged status does not send another email; a newly supplied or changed shipment tracking number is emailed once. Razorpay items cannot be fulfilled before payment confirmation. Customer cancellation is allowed only while the overall order status remains `PENDING`, payment is unpaid, and fulfillment has not started. Reorder is scoped to the authenticated customer and revalidates every product, seller, variant, stock quantity, cart limit, and currency. All order lines are added in one transaction; if any line is no longer purchasable, the whole reorder fails without partially changing the cart.

Admin order reads include all line items and payment details. Customer order reads are scoped by `user`; seller reads and updates are scoped by `items.seller` and line item ID. Seller responses contain only that seller's line items and fulfillment details needed to ship them; they omit buyer IDs, provider payment references, coupon codes, and marketplace-wide order totals.

## Module layout

- `apps/api/src/modules/orders/order.routes.js`: customer, seller, and admin route groups with authentication and role gates.
- `apps/api/src/modules/orders/order.controller.js`: HTTP adapters.
- `apps/api/src/modules/orders/order.service.js`: checkout, coupon, inventory, status, visibility, and payment orchestration.
- `apps/api/src/modules/orders/order.schemas.js`: Zod request validation.
- `apps/api/src/modules/orders/razorpay.adapter.js`: Razorpay Orders API and signature verification boundary.
- `apps/api/src/database/models/order.model.js`: order/address/item/payment snapshots and indexes.

The customer cart is managed by the separate cart module and must contain available items before checkout.
