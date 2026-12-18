# Seller Dashboard UI

The seller interface uses the existing authenticated seller APIs. Seller-only protected routes live under `/seller`; role and approved-seller enforcement remain on the API. The UI does not implement admin review functionality.

## Routes and API integration

| Route | API |
| --- | --- |
| `/seller/login` | `POST /api/v1/auth/seller/login`; establishes the cookie session and Redux seller state |
| `/seller/dashboard` | `GET /api/v1/seller/dashboard/summary` |
| `/seller/profile` | `GET/PATCH /api/v1/seller/profile`, `PATCH /api/v1/seller/profile/logo` |
| `/seller/products` | `GET /api/v1/seller/products`, soft delete via `DELETE /api/v1/seller/products/:productId` |
| `/seller/products/new` | `POST /api/v1/seller/products` |
| `/seller/products/:productId/edit` | `GET/PATCH /api/v1/seller/products/:productId` |
| `/seller/orders` | `GET /api/v1/seller/orders`, fulfillment via `PATCH /api/v1/seller/orders/:orderId/items/:itemId/status` |
| `/seller/notifications` | `GET /api/v1/notifications`, read state via notification PATCH routes |

All data endpoints use the shared RTK Query base API with HTTP-only cookie credentials, refresh handling, cache tags, loading skeletons, retry states, and empty states.

## Workflow notes

- Seller dashboard metrics map directly to the `products`, `ordersCount`, and `revenue.byCurrency` fields returned by the seller summary service.
- Critical profile edits show the pending-reapproval warning. Shop logo updates use the dedicated logo endpoint.
- Product prices are entered in major currency units in the UI and converted to integer minor units for API requests. Images require HTTPS URLs. Product variants use the API’s supported size values, unique SKU/size-color constraints, stock, and optional discount price.
- Product removal calls the existing seller delete endpoint, which performs a soft delete. New/edited products follow the existing backend approval flow.
- Seller order status controls advance a line item one step at a time: PENDING → CONFIRMED → PROCESSING → PACKED → SHIPPED → OUT_FOR_DELIVERY → DELIVERED. The API enforces seller ownership and transition rules; committed status and tracking changes trigger customer email updates.
- Notifications use the shared authenticated notification API, paginate at 15 items per request, and refresh automatically. New orders and product approval/rejection appear as unread alerts; opening an alert marks it read.
