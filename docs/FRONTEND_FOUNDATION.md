# Frontend Foundation

`apps/web` is the React, Vite, TypeScript frontend for TrendFusion Marketplace. It contains shared application infrastructure plus customer, seller, admin, authentication, and storefront pages. Route-level modules are lazy-loaded, and feature API endpoints use the shared RTK Query base API.

## Local setup

Use Node.js 20.19 or later. From `apps/web`:

```sh
npm install
npm run dev
```

Copy `.env.example` to `.env.local` if the API is not available at the default URL. `VITE_API_BASE_URL` must be the public API base URL and must never contain secrets. The API's secure auth cookies require the web/API origins and credentials to be configured consistently by the API CORS policy.

Scripts:

- `npm run dev`: Vite development server on port 5173.
- `npm run build`: TypeScript project build and optimized Vite build.
- `npm run typecheck`: TypeScript build checks.
- `npm run preview`: serve the production build locally.

## Routes and layouts

| Route | Access | Layout |
| --- | --- | --- |
| `/`, `/products`, `/product/:slug` | Public | `PublicLayout` |
| `/login`, `/register` | Public | `PublicLayout` |
| `/account`, `/wishlist`, `/cart`, `/orders` | `USER` | `UserLayout` behind `ProtectedRoute` |
| `/seller/login` | Public | `AuthLayout` |
| `/seller/dashboard` | `SELLER` | `SellerLayout` behind `ProtectedRoute` |
| `/admin/login` | Public | `AuthLayout` |
| `/admin/dashboard` | `ADMIN` | `AdminLayout` behind `ProtectedRoute` |

Route modules are lazy loaded by customer, seller, administrator, and public groups. Each route currently renders a generic placeholder component using route metadata. Router-level error views and a root React error boundary provide error fallbacks; shared loading states are used while lazy routes and session checks resolve.

## State and API foundation

- `app/store.ts` registers Redux Toolkit's auth slice and RTK Query reducer/middleware.
- `services/base-api.ts` defines the RTK Query base API, sends HTTP-only cookies with requests, and serializes refresh attempts through a mutex to avoid simultaneous refresh-token rotations.
- `features/auth/auth.slice.ts` stores only session status and the public user DTO. Access and refresh tokens are not placed in browser storage or Redux.
- `features/auth/auth.api.ts` provides `/auth/me` bootstrap and logout endpoints. Login and registration UI/API feature hooks will be added with the auth pages.
- `app/auth-session-bootstrap.tsx` checks the server session on app startup and feeds the protected-route state.

The auth flow matches the API's cookie contract: requests use `credentials: 'include'`; a 401 from an API request attempts `POST /auth/refresh` once and retries the original request after successful rotation. Invalid-credential and auth-maintenance endpoints are excluded from automatic refresh retries.

## Shared UI and theme

- `components.json` configures the shadcn/ui CLI for Vite, TypeScript, Tailwind v4, CSS variables, and Lucide icons.
- `src/components/ui/` is the shadcn primitive target. It contains a short README only; no feature UI primitives have been generated in this phase.
- `styles/globals.css` defines mobile-first global defaults, semantic light/dark design tokens, focus-visible treatment, and Tailwind v4 theme mappings.
- `ThemeProvider` supports system, light, and dark modes without requiring a UI control yet.
- `AppToaster` mounts Sonner's shared toast host.
- `AppErrorBoundary`, `RouteErrorView`, `LoadingState`, and `PageError` define shared fallback behavior.
- `lib/utils.ts` provides the standard `cn` utility for class composition and Tailwind conflict merging.

## Folder map

```text
apps/web/src/
  app/            Providers, store, typed hooks, auth session bootstrap
  components/     Shared boundaries, loading/error/placeholder components
    ui/           shadcn/ui generation target
  features/auth/  Auth state and RTK Query endpoints
  layouts/        Public, auth, user, seller, and admin shells
  lib/            Browser utilities
  providers/      Theme provider
  routes/         Router, guards, lazy placeholder modules
  services/       RTK Query base API
  styles/         Tailwind and theme tokens
  types/          Frontend DTO types
```

Feature-owned state and API endpoints should be added near each feature. RTK Query owns remote cache state; Redux slices should remain for cross-route client state such as session identity, with temporary UI state kept local where possible.
