import { baseApi } from '@/services/base-api';
import type { Product } from '@/features/catalog/catalog.types';
import type { ApiSuccess } from '@/types/auth';

export const featuredProductsApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    setFeaturedProduct: build.mutation<ApiSuccess<{ product: Product }>, { productId: string; isFeatured: boolean }>({
      query: ({ productId, isFeatured }) => ({
        url: `admin/products/${encodeURIComponent(productId)}/featured`,
        method: 'PATCH',
        body: { isFeatured },
      }),
      invalidatesTags: ['Products', 'AdminModeration'],
    }),
  }),
});

export const { useSetFeaturedProductMutation } = featuredProductsApi;
