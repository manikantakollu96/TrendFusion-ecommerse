import { baseApi } from '@/services/base-api';
import { sessionCleared } from './auth.slice';
import type { ApiSuccess, AuthUser } from '@/types/auth';

interface CurrentUserData { user: AuthUser | null; }
interface LogoutData { message: string; }
interface AuthResult { user: AuthUser; }
interface MessageResult { message: string; }

export const authApi = baseApi.injectEndpoints({
  endpoints: (build) => ({
    loginAny: build.mutation<ApiSuccess<AuthResult>, { email: string; password: string }>({
      query: (body) => ({ url: 'auth/login', method: 'POST', body }),
      invalidatesTags: ['CurrentUser'],
    }),
    loginUser: build.mutation<ApiSuccess<AuthResult>, { email: string; password: string }>({
      query: (body) => ({ url: 'auth/user/login', method: 'POST', body }),
      invalidatesTags: ['CurrentUser'],
    }),
    registerUser: build.mutation<ApiSuccess<MessageResult>, { name: string; email: string; phone: string; password: string }>({
      query: (body) => ({ url: 'auth/user/register', method: 'POST', body }),
    }),
    verifyEmail: build.mutation<ApiSuccess<MessageResult>, { email: string; otp: string }>({
      query: (body) => ({ url: 'auth/user/verify-email', method: 'POST', body }),
    }),
    resendVerification: build.mutation<ApiSuccess<MessageResult>, { email: string }>({
      query: (body) => ({ url: 'auth/user/resend-verification', method: 'POST', body }),
    }),
    requestPasswordReset: build.mutation<ApiSuccess<MessageResult>, { email: string }>({
      query: (body) => ({ url: 'auth/user/forgot-password', method: 'POST', body }),
    }),
    resetPassword: build.mutation<ApiSuccess<MessageResult>, { email: string; otp: string; newPassword: string }>({
      query: (body) => ({ url: 'auth/user/reset-password', method: 'POST', body }),
    }),
    getCurrentUser: build.query<ApiSuccess<CurrentUserData>, void>({
      query: () => 'auth/me',
      providesTags: ['CurrentUser'],
    }),
    logout: build.mutation<ApiSuccess<LogoutData>, void>({
      query: () => ({ url: 'auth/logout', method: 'POST' }),
      invalidatesTags: ['CurrentUser'],
      onQueryStarted: async (_arg, { dispatch, queryFulfilled }) => {
        try {
          await queryFulfilled;
          dispatch(sessionCleared());
          dispatch(baseApi.util.resetApiState());
        } catch {
          // The mutation result retains the error for the caller.
        }
      },
    }),
  }),
});

export const { useLoginAnyMutation, useLoginUserMutation, useRegisterUserMutation, useVerifyEmailMutation, useResendVerificationMutation, useRequestPasswordResetMutation, useResetPasswordMutation, useGetCurrentUserQuery, useLogoutMutation } = authApi;
