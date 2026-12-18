import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { AuthUser } from '@/types/auth';

export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated' | 'error';

export interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
}

const initialState: AuthState = { status: 'unknown', user: null };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    sessionEstablished(state, action: PayloadAction<AuthUser>) {
      state.status = 'authenticated';
      state.user = action.payload;
    },
    sessionCleared(state) {
      state.status = 'unauthenticated';
      state.user = null;
    },
    sessionCheckFailed(state) {
      state.status = 'error';
      state.user = null;
    },
  },
});

export const { sessionEstablished, sessionCleared, sessionCheckFailed } = authSlice.actions;
export default authSlice.reducer;
