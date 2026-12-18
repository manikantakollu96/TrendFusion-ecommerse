import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { BaseQueryFn, FetchArgs, FetchBaseQueryError } from '@reduxjs/toolkit/query';
import { Mutex } from 'async-mutex';
import { sessionCleared } from '@/features/auth/auth.slice';

const baseUrl = (
  import.meta.env.VITE_API_BASE_URL?.trim()
  || (import.meta.env.DEV ? 'http://localhost:4000/api/v1' : '/api/v1')
).replace(/\/+$/, '');
const rawBaseQuery = fetchBaseQuery({ baseUrl, credentials: 'include' });
const refreshMutex = new Mutex();

function shouldSkipRefresh(args: string | FetchArgs) {
  const url = typeof args === 'string' ? args : args.url;
  return /auth\/(?:refresh|user\/login|user\/register|user\/verify-email|user\/forgot-password|user\/reset-password|seller\/login|seller\/register|seller\/verify-email|admin\/login)/.test(url);
}

const baseQueryWithRefresh: BaseQueryFn<string | FetchArgs, unknown, FetchBaseQueryError> = async (args, api, extraOptions) => {
  await refreshMutex.waitForUnlock();
  let result = await rawBaseQuery(args, api, extraOptions);
  if (result.error?.status !== 401 || shouldSkipRefresh(args)) return result;

  if (!refreshMutex.isLocked()) {
    const release = await refreshMutex.acquire();
    try {
      const refreshResult = await rawBaseQuery({ url: 'auth/refresh', method: 'POST' }, api, extraOptions);
      if (refreshResult.data) result = await rawBaseQuery(args, api, extraOptions);
      else api.dispatch(sessionCleared());
    } finally {
      release();
    }
  } else {
    await refreshMutex.waitForUnlock();
    result = await rawBaseQuery(args, api, extraOptions);
  }
  return result;
};

export const baseApi = createApi({
  reducerPath: 'api',
  baseQuery: baseQueryWithRefresh,
  tagTypes: ['CurrentUser', 'Products', 'HomeBanners', 'Cart', 'Wishlist', 'Orders', 'Reviews', 'Notifications', 'Addresses', 'SellerSummary', 'SellerProfile', 'SellerProducts', 'SellerOrders', 'AdminAnalytics', 'AdminOrders', 'AdminSellers', 'AdminUsers', 'AdminModeration', 'AdminBanners', 'AdminCoupons'],
  endpoints: () => ({}),
});
