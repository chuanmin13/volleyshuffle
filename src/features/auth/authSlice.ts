import { createSlice, type PayloadAction } from '@reduxjs/toolkit';

export interface AuthUser {
  id: string;
  name: string;
}

interface AuthState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user: AuthUser | null;
}

const initialState: AuthState = { status: 'loading', user: null };

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    userChanged(state, { payload }: PayloadAction<AuthUser | null>) {
      state.user = payload;
      state.status = payload ? 'signedIn' : 'signedOut';
    },
  },
});

export const { userChanged } = authSlice.actions;
export const authReducer = authSlice.reducer;
