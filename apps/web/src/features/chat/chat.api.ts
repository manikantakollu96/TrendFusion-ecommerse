import { baseApi } from '@/services/base-api';
import type { ApiSuccess } from '@/types/auth';

export interface ChatProduct {
  id: string;
  name: string;
  priceDisplay: string | null;
  availability: 'In stock' | 'Out of stock';
  imageUrl: string | null;
  imageAlt: string;
  productPath: string;
}

export interface ChatOrderItem {
  productName: string;
  fulfillmentStatus: string;
  trackingNumber?: string;
}

export interface ChatOrder {
  orderNumber: string;
  status: string;
  items: ChatOrderItem[];
}

export interface ChatReply { message: string; products: ChatProduct[]; orders?: ChatOrder[] }
export interface ChatHistoryEntry { role: 'user' | 'assistant'; content: string }

export const chatApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    sendChatMessage: build.mutation<ApiSuccess<ChatReply>, { message: string; history?: ChatHistoryEntry[] }>({
      query: (body) => ({ url: 'chat', method: 'POST', body }),
    }),
  }),
});

export const { useSendChatMessageMutation } = chatApi;
