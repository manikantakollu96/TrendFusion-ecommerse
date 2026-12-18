import { baseApi } from '@/services/base-api';
import type { CategoryList, Product, ProductQuery, ProductList, ProductReviews } from './catalog.types';

export interface HomeBanner { id: string; title: string; imageUrl: string; redirectUrl: string; displayOrder: number }

function queryString(input: object) {
  const params = new URLSearchParams();
  Object.entries(input).forEach(([key, value]) => { if (value !== undefined && value !== '') params.set(key, String(value)); });
  return params.toString();
}

export const catalogApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getHomeBanners: build.query<{ items: HomeBanner[] }, void>({
      query: () => 'banners',
      transformResponse: (response: { data: { items: HomeBanner[] } }) => response.data,
      providesTags: ['HomeBanners'],
    }),
    getProducts: build.query<ProductList, ProductQuery>({
      query: (args) => `products?${queryString(args)}`,
      transformResponse: (response: { data: ProductList }) => response.data,
      providesTags: ['Products'],
    }),
    getProduct: build.query<Product, string>({
      query: (slug) => `products/${encodeURIComponent(slug)}`,
      transformResponse: (response: { data: { product: Product } }) => response.data.product,
      providesTags: (_result, _error, slug) => [{ type: 'Products', id: slug }],
    }),
    getCategories: build.query<CategoryList, string | undefined>({
      query: (audience) => `products/categories${audience ? `?audience=${encodeURIComponent(audience)}` : ''}`,
      transformResponse: (response: { data: CategoryList }) => response.data,
    }),
    getProductReviews: build.query<ProductReviews, { productId: string; page?: number; limit?: number; sort?: string }>({
      query: ({ productId, ...params }) => `reviews/products/${encodeURIComponent(productId)}?${queryString(params)}`,
      transformResponse: (response: { data: ProductReviews }) => response.data,
      providesTags: (_result, _error, args) => [{ type: 'Reviews', id: args.productId }],
    }),
  }),
});

export const { useGetHomeBannersQuery, useGetProductsQuery, useGetProductQuery, useGetCategoriesQuery, useGetProductReviewsQuery } = catalogApi;
