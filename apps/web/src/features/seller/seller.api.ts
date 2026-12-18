import { baseApi } from '@/services/base-api';
import type { ApiSuccess } from '@/types/auth';
import type { OrderItem, Notification, Page } from '@/features/account/account.api';
import type { Product } from '@/features/catalog/catalog.types';

export interface SellerProfile { id: string; shopName: string; slug: string; description: string; gstNumber: string; storeAddress: null | { line1: string; line2?: string; city: string; state: string; postalCode: string; countryCode: string }; shopLogo: string; contactEmail: string; contactPhone: string; approvalStatus: string; updatedAt: string; }
export interface SellerSummary { products: { totalProducts: number; activeProducts: number; pendingProducts: number }; ordersCount: number; revenue: { byCurrency: Array<{ currency: string; lifetimePaidItemSalesMinorUnits: number; last30DaysPaidItemSalesMinorUnits: number }> } }
export interface SellerProductPage extends Page<Product> {}
export interface SellerNotificationPage extends Page<Notification> { unreadCount: number }
export interface SellerOrder { id:string; orderNumber:string; status:string; paymentStatus:string; paymentMethod:string; items:OrderItem[]; shippingAddress:Record<string,string>; currency:string; createdAt:string; updatedAt:string }
export interface ProductInput { name: string; description: string; audience: 'MEN'|'WOMEN'|'KIDS'; category: string; subcategory: string; brand: string; images: Array<{url:string;altText?:string;publicId?:string;position?:number}>; variants: Array<{sku:string;size:string;color:string;stock:number;priceMinorUnits:number;discountPriceMinorUnits:number|null;isActive:boolean}>; currency: string }
export interface SellerProductQuery { page?:number; limit?:number; q?:string; approvalStatus?:string; status?:string; sort?:string }
export interface SellerOrderQuery { page?:number; limit?:number; q?:string; status?:string; sort?:string }
export interface CloudinarySignature {cloudName:string;apiKey:string;timestamp:number;folder:string;signature:string;uploadUrl:string}

export const sellerApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    registerSeller: build.mutation<ApiSuccess<{message:string}>,{name:string;email:string;phone:string;password:string;storeName:string;gstNumber:string;storeAddress:{line1:string;line2:string;city:string;state:string;postalCode:string;countryCode:string}}>({query:(body)=>({url:'auth/seller/register',method:'POST',body})}),
    verifySellerEmail: build.mutation<ApiSuccess<{message:string}>,{email:string;otp:string}>({query:(body)=>({url:'auth/seller/verify-email',method:'POST',body})}),
    resendSellerVerification: build.mutation<ApiSuccess<{message:string}>,{email:string}>({query:(body)=>({url:'auth/seller/resend-verification',method:'POST',body})}),
    sellerLogin: build.mutation<ApiSuccess<{user:{id:string;name:string;email:string;role:'SELLER';emailVerified:boolean}}>, {email:string;password:string}>({ query:(body)=>({url:'auth/seller/login',method:'POST',body}), invalidatesTags:['CurrentUser'] }),
    getSellerSummary: build.query<ApiSuccess<SellerSummary>,void>({ query:()=> 'seller/dashboard/summary', providesTags:['SellerSummary'] }),
    getSellerProfile: build.query<ApiSuccess<SellerProfile>,void>({ query:()=> 'seller/profile', providesTags:['SellerProfile'] }),
    updateSellerProfile: build.mutation<ApiSuccess<{profile:SellerProfile}>,Partial<Pick<SellerProfile,'shopName'|'gstNumber'|'storeAddress'|'contactEmail'|'contactPhone'>>>({query:(body)=>({url:'seller/profile',method:'PATCH',body}),invalidatesTags:['SellerProfile']}),
    updateSellerLogo: build.mutation<ApiSuccess<{profile:SellerProfile}>,{logoUrl:string}>({query:(body)=>({url:'seller/profile/logo',method:'PATCH',body}),invalidatesTags:['SellerProfile']}),
    createCloudinaryUploadSignature: build.mutation<ApiSuccess<CloudinarySignature>,void>({query:()=>({url:'seller/uploads/cloudinary-signature',method:'POST'})}),
    getSellerProducts: build.query<ApiSuccess<SellerProductPage>,SellerProductQuery>({query:(params)=>({url:'seller/products',params}),providesTags:['SellerProducts']}),
    getSellerProduct: build.query<ApiSuccess<{product:Product}>,string>({query:(id)=>`seller/products/${encodeURIComponent(id)}`,providesTags:(_r,_e,id)=>[{type:'SellerProducts',id}]}),
    createSellerProduct: build.mutation<ApiSuccess<{product:Product}>,ProductInput>({query:(body)=>({url:'seller/products',method:'POST',body}),invalidatesTags:['SellerProducts','SellerSummary']}),
    updateSellerProduct: build.mutation<ApiSuccess<{product:Product}>,{productId:string;changes:Partial<ProductInput>&{status?:'active'|'inactive'}}>({query:({productId,changes})=>({url:`seller/products/${encodeURIComponent(productId)}`,method:'PATCH',body:changes}),invalidatesTags:['SellerProducts','SellerSummary']}),
    deleteSellerProduct: build.mutation<ApiSuccess<{message:string}>,string>({query:(id)=>({url:`seller/products/${encodeURIComponent(id)}`,method:'DELETE'}),invalidatesTags:['SellerProducts','SellerSummary']}),
    getSellerOrders: build.query<ApiSuccess<Page<SellerOrder>>,SellerOrderQuery>({query:(params)=>({url:'seller/orders',params}),providesTags:['SellerOrders']}),
    updateSellerOrderStatus: build.mutation<ApiSuccess<{order:SellerOrder}>,{orderId:string;itemId:string;status:'CONFIRMED'|'PROCESSING'|'PACKED'|'SHIPPED'|'OUT_FOR_DELIVERY'|'DELIVERED';trackingNumber?:string}>({query:({orderId,itemId,...body})=>({url:`seller/orders/${encodeURIComponent(orderId)}/items/${encodeURIComponent(itemId)}/status`,method:'PATCH',body}),invalidatesTags:['SellerOrders','SellerSummary']}),
    getSellerNotifications: build.query<ApiSuccess<SellerNotificationPage>,{page?:number;limit?:number;status?:string}>({query:(params)=>({url:'notifications',params}),providesTags:['Notifications']}),
    markSellerNotificationRead: build.mutation<ApiSuccess<{id:string;readAt:string|null}>,string>({query:(id)=>({url:`notifications/${encodeURIComponent(id)}/read`,method:'PATCH'}),invalidatesTags:['Notifications']}),
    markAllSellerNotificationsRead: build.mutation<ApiSuccess<{updatedCount:number}>,void>({query:()=>({url:'notifications/read-all',method:'PATCH'}),invalidatesTags:['Notifications']}),
  }),
});

export const {useRegisterSellerMutation,useVerifySellerEmailMutation,useResendSellerVerificationMutation,useSellerLoginMutation,useGetSellerSummaryQuery,useGetSellerProfileQuery,useUpdateSellerProfileMutation,useUpdateSellerLogoMutation,useCreateCloudinaryUploadSignatureMutation,useGetSellerProductsQuery,useGetSellerProductQuery,useCreateSellerProductMutation,useUpdateSellerProductMutation,useDeleteSellerProductMutation,useGetSellerOrdersQuery,useUpdateSellerOrderStatusMutation,useGetSellerNotificationsQuery,useMarkSellerNotificationReadMutation,useMarkAllSellerNotificationsReadMutation}=sellerApi;
