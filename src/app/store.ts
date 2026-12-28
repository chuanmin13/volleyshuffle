import { configureStore } from '@reduxjs/toolkit';
import { setupListeners } from '@reduxjs/toolkit/query';
import { useDispatch, useSelector } from 'react-redux';
import { authReducer, userChanged } from '../features/auth/authSlice';
import { api } from '../shared/api';
import { supabase } from '../shared/lib/supabase';

export const store = configureStore({
  reducer: { auth: authReducer, [api.reducerPath]: api.reducer },
  middleware: (getDefault) => getDefault().concat(api.middleware),
});

setupListeners(store.dispatch);

export type RootState = ReturnType<typeof store.getState>;
export const useAppDispatch = useDispatch.withTypes<typeof store.dispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

if (supabase) {
  supabase.auth.onAuthStateChange((_event, session) => {
    const previousId = store.getState().auth.user?.id;
    const user = session?.user;
    // 換帳號或登出時，清掉前一個帳號的資料。
    if (previousId && previousId !== user?.id) store.dispatch(api.util.resetApiState());
    store.dispatch(
      userChanged(
        user
          ? { id: user.id, name: String(user.user_metadata.full_name ?? user.email ?? '') }
          : null,
      ),
    );
  });
} else {
  store.dispatch(userChanged(null));
}
