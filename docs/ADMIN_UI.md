# Admin Dashboard UI

The admin UI uses the existing ADMIN login and administration APIs only. All management routes are protected by the existing ADMIN role guard. RTK Query uses the shared cookie-backed base API and invalidates relevant list/analytics tags after mutations.

## Screens and API contracts

| Screen | Existing endpoints |
| --- | --- |
| Admin login | `POST /api/v1/auth/admin/login` |
| Dashboard analytics | `GET /api/v1/admin/dashboard/analytics`; order status counts use `GET /api/v1/admin/orders?status=...&page=1&limit=1` |
| Sellers | `GET /api/v1/admin/sellers`, `GET /api/v1/admin/sellers/:sellerProfileId`, and approve/reject/suspend/reactivate PATCH actions |
| Product moderation | `GET /api/v1/admin/products/pending`, `PATCH /api/v1/admin/products/:productId/review`, `DELETE /api/v1/admin/products/:productId` |
| Users | `GET /api/v1/admin/users`, disable/enable PATCH actions |
| Banners | Existing list/create/update/activate/deactivate/delete endpoints under `/api/v1/admin/banners` |
| Coupons | Existing list/create/update/disable/usage endpoints under `/api/v1/admin/coupons` |

The dashboard displays analytics cards and status distribution bars. The analytics API does not expose time-series chart data. Order overview counts are derived from the existing admin order list endpoint’s pagination totals for each status. These visuals are aggregate status/count charts, not daily trend charts.

Banner and coupon forms follow the current Zod contracts: banner images require HTTPS, redirect targets are HTTPS or internal paths, banner dates must be ordered, and category placement requires a category ObjectId. Coupon percentages are entered as percentages and converted to API basis points; fixed discounts and monetary thresholds are converted to minor currency units. Product rejection/removal and seller rejection/suspension collect a reason as required by the API.

## Notifications

The admin notification center uses the shared authenticated notification API. It displays the unread count, refreshes automatically, and marks linked notifications as read when opened. Seller registrations and products awaiting approval generate admin alerts.

## Routes

- `/admin/login`
- `/admin/dashboard`
- `/admin/sellers`
- `/admin/products`
- `/admin/users`
- `/admin/banners`
- `/admin/coupons`
- `/admin/notifications`
