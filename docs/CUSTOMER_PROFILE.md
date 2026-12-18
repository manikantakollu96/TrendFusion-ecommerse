# Customer Profile and Address Management

Customer profile and addresses are stored on the authenticated customer's existing `users` document. No new collection is introduced. Customer endpoints are mounted at `/api/v1/customer` and all require a valid authenticated `USER` role. Every service lookup is scoped by the authenticated user ID; address IDs are resolved only within that user's embedded address array.

## Profile APIs

All responses use `{ success: true, data: ... }` and errors use the shared API error envelope.

| Method | Path | Request | Result |
| --- | --- | --- | --- |
| GET | `/api/v1/customer/profile` | — | `{ profile: { id, name, email, phone, role, emailVerified, createdAt, updatedAt } }` |
| PATCH | `/api/v1/customer/profile` | `{ "name": "Asha Rao" }` | Updated profile DTO |
| PATCH | `/api/v1/customer/profile/mobile` | `{ "phone": "+919876543210" }` | Updated profile DTO |

Email and role are read-only through these endpoints. Registration at `POST /api/v1/auth/user/register` now requires `name`, `email`, `phone`, and `password`; mobile is persisted in `users.phone` and returned in the authenticated user DTO.

## Address APIs

| Method | Path | Request | Result |
| --- | --- | --- | --- |
| GET | `/api/v1/customer/addresses` | — | `{ items: Address[] }`, default address first |
| POST | `/api/v1/customer/addresses` | Full address plus optional `isDefault` | `201 { address: Address }` |
| PATCH | `/api/v1/customer/addresses/:addressId` | One or more address fields | `{ address: Address }` |
| DELETE | `/api/v1/customer/addresses/:addressId` | — | Deleted address ID and replacement default ID |
| PATCH | `/api/v1/customer/addresses/:addressId/default` | — | Address marked default |

Address DTO fields are `id`, `label`, `recipientName`, `phone`, `line1`, `line2`, `city`, `state`, `postalCode`, `countryCode`, and `isDefault`. Address labels are `Home`, `Office`, or `Other`. Creating the first address automatically makes it default. Selecting a default clears the flag on every other saved address. Deleting the default promotes the first remaining address. A default flag cannot be unset without selecting a replacement.

## Validation rules

- Profile `name`: trimmed string, 2–120 characters.
- Mobile and address phone: trimmed international number, optional leading `+`, then 8–15 digits with a non-zero first digit (for example `+919876543210`). Registration requires a phone.
- Address label: one of `Home`, `Office`, `Other`.
- `recipientName`: 2–120 characters; `line1`: 3–160; `line2`: up to 160; `city` and `state`: 2–100; postal code: 2–20; country code: exactly two letters, normalized uppercase.
- Update address requests must contain at least one supported field. Unknown properties are rejected by strict Zod object schemas.
- Address IDs must be 24-character MongoDB ObjectId strings. Missing and foreign address IDs both return not found.
- Address validation also runs through Mongoose document validation before saving.

## UI flow

1. Registration requires name, email, mobile, and a 12–128 character password. The browser normalizes phone formatting and validates international format before calling the existing email OTP registration flow.
2. The protected `/account/profile` page loads `GET /customer/profile`; Edit enables name/mobile inputs. Save calls the name endpoint and mobile endpoint only for changed fields, then RTK Query invalidates the customer profile cache. Email remains read-only.
3. The protected `/account/addresses` page loads the address list, offers an inline add/edit form, and has per-address delete and set-default actions. Successful changes invalidate the address cache. Loading, retryable errors, and the no-address empty state are displayed.

## Frontend integration

RTK Query definitions are in `apps/web/src/features/account/account.api.ts`. Customer routes are wired to the account pages in `apps/web/src/routes/router.tsx`. Requests use the shared API base query with `credentials: 'include'` and refresh handling.
