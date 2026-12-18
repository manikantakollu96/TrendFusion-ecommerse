# TrendFusion Public Storefront

## Scope

The public storefront includes the home page, product listing, product detail, and shared storefront shell. Customer account, cart, seller, and admin pages are documented in their respective module references. Listing and detail pages use the public catalog/review endpoints through RTK Query; search and supported filters are encoded in the URL.

## Routes

| Route | Page |
| --- | --- |
| `/` | Editorial home page with rotating hero, department links, catalog sections, offer callout, value proposition, and newsletter placeholder |
| `/products` | Search, filters, sorting, paginated product grid |
| `/product/:slug` | Product image gallery, variant/stock selection, rating/reviews, related products |
| `/login`, `/register` | Customer authentication pages |

## Public API integration

The catalog feature is in `apps/web/src/features/catalog` and reuses the shared API base query, cookies, refresh handling, and RTK Query cache.

| UI data | Endpoint |
| --- | --- |
| Product collection and search | `GET /api/v1/products` |
| Audience taxonomy | `GET /api/v1/products/categories?audience=MEN\|WOMEN\|KIDS` |
| Product detail | `GET /api/v1/products/:slug` |
| Published product reviews and rating summary | `GET /api/v1/reviews/products/:productId` |

Filter values use API field formats: category/subcategory IDs, prices in minor currency units, and the API’s supported sort values. The rating filter is applied to the current paginated result set because the public API has no rating filter. “Popular” is the closest available ranking for the home page’s favorites/best-seller sections; the API does not expose sales counts or a true best-seller ranking. The home hero loads scheduled banners from the public banner endpoint and falls back to editorial slides; offer copy remains static. Newsletter signup is a non-submitting placeholder because no subscription endpoint exists.

## UI behavior

- Product listing query state is shareable through URL query parameters; filters reset pagination.
- Product cards, page skeletons, empty states, and retryable API errors are shared UI.
- Product details require both size and color selection before enabling the bag action, and show variant stock when selected.
- Bag and wishlist actions route unauthenticated visitors to customer sign-in. Authenticated users use the account cart, wishlist, and checkout pages.
- Hero photography uses externally hosted Unsplash image URLs; product imagery uses HTTPS URLs returned by the catalog API.

## Structure

```text
apps/web/src/
  components/
    product-card.tsx
    ui/storefront.tsx
  features/catalog/
    catalog.api.ts
    catalog.types.ts
  layouts/public-layout.tsx
  pages/
    home-page.tsx
    product-listing-page.tsx
    product-detail-page.tsx
```

## Verification

`npm.cmd run build` in `apps/web` runs strict TypeScript compilation and the Vite production build.
