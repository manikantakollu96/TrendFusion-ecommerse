import { baseApi } from '@/services/base-api';
import type { ApiSuccess } from '@/types/auth';

export interface Pagination { page: number; limit: number; total: number; totalPages: number }
export interface OrderItem {
  id: string; productId: string; variantId: string; productName: string; sku: string; size: string; color: string; sellerId: string;
  imageUrl: string; quantity: number; unitPriceMinorUnits: number; regularUnitPriceMinorUnits: number; discountPerUnitMinorUnits: number; lineTotalMinorUnits: number;
  fulfillmentStatus: string; trackingNumber: string;
}
export interface Order {
  id: string; orderNumber: string; status: 'PENDING' | 'CONFIRMED' | 'PROCESSING' | 'PACKED' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED';
  paymentStatus: string; paymentMethod: string; items: OrderItem[]; shippingAddress: Record<string, string>;
  paymentProvider: string; paymentOrderId: string; paymentId: string; currency: string; grandTotalMinorUnits: number;
  subtotalMinorUnits: number; discountTotalMinorUnits: number; couponDiscountMinorUnits: number; couponCode: string;
  createdAt: string; cancelledAt?: string | null; paidAt?: string | null;
}
export interface WishlistProduct {
  id: string; name: string; slug: string; brand: string; images: Array<{ url: string; altText?: string }>;
  currency: string; variants: Array<{ id: string; size: string; color: string; stock: number; priceMinorUnits: number; discountPriceMinorUnits?: number; available: boolean }>;
  ratingAverage: number; ratingCount: number;
}
export interface Notification {
  id: string; type: string; title: string; message: string; link?: string; readAt?: string | null; createdAt: string;
}
export interface Page<T> { items: T[]; pagination: Pagination }
export interface WishlistPage extends Page<WishlistProduct> { count?: number }
export interface NotificationPage extends Page<Notification> { unreadCount: number }
export interface CartItem { productId: string; variantId: string; quantity: number; available: boolean; stockAvailable: number; productName: string; slug: string; sku:string; imageUrl: string; currency: string; unitPriceMinorUnits: number | null; lineTotalMinorUnits: number | null; size: string; color: string }
export interface Cart { items: CartItem[]; itemCount: number; unavailableCount: number; currency: string | null; mixedCurrencies?:boolean; subtotalMinorUnits: number | null }
export interface AvailableCoupon { id: string; code: string; currency: string; discountType: 'percent' | 'fixed'; discountValue: number; minimumOrderMinorUnits: number }
export interface CheckoutQuote { currency: string; items: Array<{productName:string;sku:string;size:string;color:string;quantity:number;unitPriceMinorUnits:number;lineTotalMinorUnits:number}>; subtotalMinorUnits:number; discountTotalMinorUnits:number; shippingTotalMinorUnits:number; taxTotalMinorUnits:number; grandTotalMinorUnits:number; couponCode:string }
export interface CheckoutPayment { provider:'razorpay'; mode:'test'; keyId:string; orderId:string; amount:number; currency:string; simulated:boolean }
export interface CheckoutResult { order:Order; payment: CheckoutPayment | {provider:'cod';collectOnDelivery:boolean} | {provider:'razorpay';amount:number;currency:string;alreadyPaid:true} }
export interface CustomerProfile { id: string; name: string; email: string; phone: string; role: string; emailVerified: boolean }
export interface CustomerAddress { id: string; label: 'Home' | 'Office' | 'Other'; recipientName: string; phone: string; line1: string; line2: string; city: string; state: string; postalCode: string; countryCode: string; isDefault: boolean }
export interface AddressInput extends Omit<CustomerAddress, 'id' | 'isDefault'> { isDefault?: boolean }

export const accountApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    getCustomerProfile: build.query<ApiSuccess<{ profile: CustomerProfile }>, void>({
      query: () => 'customer/profile', providesTags: ['CurrentUser'],
    }),
    updateCustomerProfile: build.mutation<ApiSuccess<{ profile: CustomerProfile }>, { name: string }>({
      query: (body) => ({ url: 'customer/profile', method: 'PATCH', body }), invalidatesTags: ['CurrentUser'],
    }),
    updateCustomerMobile: build.mutation<ApiSuccess<{ profile: CustomerProfile }>, { phone: string }>({
      query: (body) => ({ url: 'customer/profile/mobile', method: 'PATCH', body }), invalidatesTags: ['CurrentUser'],
    }),
    getCustomerAddresses: build.query<ApiSuccess<{ items: CustomerAddress[] }>, void>({
      query: () => 'customer/addresses', providesTags: ['Addresses'],
    }),
    addCustomerAddress: build.mutation<ApiSuccess<{ address: CustomerAddress }>, AddressInput>({
      query: (body) => ({ url: 'customer/addresses', method: 'POST', body }), invalidatesTags: ['Addresses'],
    }),
    updateCustomerAddress: build.mutation<ApiSuccess<{ address: CustomerAddress }>, { addressId: string; changes: Partial<AddressInput> }>({
      query: ({ addressId, changes }) => ({ url: `customer/addresses/${encodeURIComponent(addressId)}`, method: 'PATCH', body: changes }), invalidatesTags: ['Addresses'],
    }),
    deleteCustomerAddress: build.mutation<ApiSuccess<{ deletedId: string; defaultAddressId: string | null }>, string>({
      query: (id) => ({ url: `customer/addresses/${encodeURIComponent(id)}`, method: 'DELETE' }), invalidatesTags: ['Addresses'],
    }),
    setDefaultCustomerAddress: build.mutation<ApiSuccess<{ address: CustomerAddress }>, string>({
      query: (id) => ({ url: `customer/addresses/${encodeURIComponent(id)}/default`, method: 'PATCH' }), invalidatesTags: ['Addresses'],
    }),
    getOrders: build.query<ApiSuccess<Page<Order>>, { page?: number; limit?: number; status?: string }>({
      query: (args) => ({ url: 'orders', params: args }), providesTags: ['Orders'],
    }),
    getOrder: build.query<ApiSuccess<{ order: Order }>, string>({
      query: (id) => `orders/${encodeURIComponent(id)}`, providesTags: (_r, _e, id) => [{ type: 'Orders', id }],
    }),
    reorderOrder: build.mutation<ApiSuccess<{ cart: Cart; addedItemCount: number }>, string>({
      query: (id) => ({ url: `orders/${encodeURIComponent(id)}/reorder`, method: 'POST' }),
      invalidatesTags: ['Cart'],
    }),
    cancelOrder: build.mutation<ApiSuccess<{ order: Order }>, string>({
      query: (id) => ({ url: `orders/${encodeURIComponent(id)}/cancel`, method: 'POST' }), invalidatesTags: ['Orders'],
    }),
    getWishlist: build.query<ApiSuccess<WishlistPage>, { page?: number; limit?: number }>({
      query: (args) => ({ url: 'wishlist', params: args }), providesTags: ['Wishlist'],
    }),
    addWishlistProduct: build.mutation<ApiSuccess<WishlistPage>, string>({
      query: (productId) => ({ url: `wishlist/products/${encodeURIComponent(productId)}`, method: 'POST' }), invalidatesTags: ['Wishlist'],
    }),
    removeWishlistProduct: build.mutation<ApiSuccess<WishlistPage>, string>({
      query: (productId) => ({ url: `wishlist/products/${encodeURIComponent(productId)}`, method: 'DELETE' }), invalidatesTags: ['Wishlist'],
    }),
    addCartItem: build.mutation<ApiSuccess<Cart>, { productId: string; variantId: string; quantity: number }>({
      query: (body) => ({ url: 'cart/items', method: 'POST', body }), invalidatesTags: ['Cart'],
    }),
    getCart: build.query<ApiSuccess<Cart>, void>({ query: () => 'cart', providesTags: ['Cart'] }),
    updateCartItem: build.mutation<ApiSuccess<Cart>, {productId:string;variantId:string;quantity:number}>({
      query: ({productId,variantId,quantity}) => ({url:`cart/items/${encodeURIComponent(productId)}/${encodeURIComponent(variantId)}`,method:'PATCH',body:{quantity}}), invalidatesTags:['Cart'],
    }),
    removeCartItem: build.mutation<ApiSuccess<Cart>, {productId:string;variantId:string}>({
      query: ({productId,variantId}) => ({url:`cart/items/${encodeURIComponent(productId)}/${encodeURIComponent(variantId)}`,method:'DELETE'}), invalidatesTags:['Cart'],
    }),
    clearCart: build.mutation<ApiSuccess<Cart>, void>({ query:()=>({url:'cart',method:'DELETE'}), invalidatesTags:['Cart'] }),
    getAvailableCoupons: build.query<ApiSuccess<{ items: AvailableCoupon[] }>, void>({ query: () => 'orders/available-coupons' }),
    quoteCheckout: build.mutation<ApiSuccess<CheckoutQuote>, {couponCode?:string}>({query:(body)=>({url:'orders/checkout/quote',method:'POST',body}),invalidatesTags:[]}),
    checkout: build.mutation<ApiSuccess<CheckoutResult>, {addressId:string;paymentMethod:'COD'|'RAZORPAY';couponCode?:string}>({query:(body)=>({url:'orders/checkout',method:'POST',body}),invalidatesTags:['Cart','Orders','SellerOrders','SellerSummary']}),
    verifyRazorpayPayment: build.mutation<ApiSuccess<{order:Order}>, ({orderId:string;razorpayOrderId:string;razorpayPaymentId:string;razorpaySignature:string}|{orderId:string;simulationResult:'success'|'failure'})>({
      query:({orderId,...body})=>({url:`orders/${encodeURIComponent(orderId)}/payment/verify`,method:'POST',body}),invalidatesTags:['Orders'],
    }),
    getNotifications: build.query<ApiSuccess<NotificationPage>, { page?: number; limit?: number; status?: string }>({
      query: (args) => ({ url: 'notifications', params: args }), providesTags: ['Notifications'],
    }),
    markNotificationRead: build.mutation<ApiSuccess<{ id: string; readAt: string | null }>, string>({
      query: (id) => ({ url: `notifications/${encodeURIComponent(id)}/read`, method: 'PATCH' }), invalidatesTags: ['Notifications'],
    }),
    markAllNotificationsRead: build.mutation<ApiSuccess<{ updatedCount: number }>, void>({
      query: () => ({ url: 'notifications/read-all', method: 'PATCH' }), invalidatesTags: ['Notifications'],
    }),
  }),
});

export const { useGetCustomerProfileQuery, useUpdateCustomerProfileMutation, useUpdateCustomerMobileMutation, useGetCustomerAddressesQuery, useAddCustomerAddressMutation, useUpdateCustomerAddressMutation, useDeleteCustomerAddressMutation, useSetDefaultCustomerAddressMutation, useGetOrdersQuery, useGetOrderQuery, useReorderOrderMutation, useCancelOrderMutation, useGetWishlistQuery, useAddWishlistProductMutation, useRemoveWishlistProductMutation, useAddCartItemMutation, useGetCartQuery, useUpdateCartItemMutation, useRemoveCartItemMutation, useClearCartMutation, useGetAvailableCouponsQuery, useQuoteCheckoutMutation, useCheckoutMutation, useVerifyRazorpayPaymentMutation, useGetNotificationsQuery, useMarkNotificationReadMutation, useMarkAllNotificationsReadMutation } = accountApi;
