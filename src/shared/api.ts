import { createApi, fakeBaseQuery } from '@reduxjs/toolkit/query/react';
import type { AppError } from './lib/errors';

/** 所有資料庫資料都從這裡讀寫，各功能用 injectEndpoints 加入自己的端點。 */
export const api = createApi({
  reducerPath: 'api',
  baseQuery: fakeBaseQuery<AppError>(),
  tagTypes: ['Group', 'Member', 'Player', 'Game', 'Round'],
  refetchOnFocus: true,
  refetchOnReconnect: true,
  endpoints: () => ({}),
});
