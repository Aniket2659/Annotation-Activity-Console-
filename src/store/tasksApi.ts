// src/store/tasksApi.ts
//
// RTK Query for the initial/paginated REST fetch. Decision (see
// DECISIONS.md): RTK Query over hand-rolled thunks for this part because
// we get request de-duping, cache invalidation, and loading/error state
// for free — and pagination here is a plain page param, which RTK Query
// handles cleanly. WebSocket events are NOT modeled through RTK Query;
// they're pushed directly into the tasks slice via a plain action,
// because they're server-initiated, not request/response.

import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { normalizeTasks } from '@/lib/normalize';
import type { RawTasksResponse, Task } from '@/types/task';

export interface TasksPage {
  page: number;
  pageSize: number;
  total: number;
  items: Task[];
}

export const tasksApi = createApi({
  reducerPath: 'tasksApi',
  baseQuery: fetchBaseQuery({
    baseUrl: process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000',
  }),
  endpoints: (builder) => ({
    getTasks: builder.query<TasksPage, { page: number; pageSize?: number }>({
      query: ({ page, pageSize = 20 }) => `/api/tasks?page=${page}&pageSize=${pageSize}`,
      transformResponse: (raw: RawTasksResponse): TasksPage => ({
        page: raw.page,
        pageSize: raw.pageSize,
        total: raw.total,
        items: normalizeTasks(raw.items),
      }),
    }),
  }),
});

export const { useGetTasksQuery, useLazyGetTasksQuery } = tasksApi;
