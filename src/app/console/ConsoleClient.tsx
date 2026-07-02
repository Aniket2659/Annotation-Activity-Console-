// src/app/console/ConsoleClient.tsx
'use client';

import { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { AppDispatch, RootState } from '@/store/store';
import { useGetTasksQuery } from '@/store/tasksApi';
import { hydrateFromCache } from '@/store/tasksSlice';
import { selectAllTasks, selectMeta, selectVisibleTasks, type TaskFilters } from '@/store/selectors';
import { useTaskFeed } from '@/hooks/useTaskFeed';
import { cacheTasksDebounced, readCachedTasks } from '@/lib/db';
import { Filters } from '@/components/Filters';
import { TaskTable } from '@/components/TaskTable';
import { TaskDetail } from '@/components/TaskDetail';
import { CacheStatusBanner } from '@/components/CacheStatusBanner';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'ws://localhost:4000/ws';

const initialFilters: TaskFilters = {
  type: 'all',
  status: 'all',
  search: '',
  sortBy: 'updatedAt',
  sortDir: 'desc',
  page: 1,
  pageSize: 20,
};

export function ConsoleClient() {
  const dispatch = useDispatch<AppDispatch>();
  const [filters, setFilters] = useState<TaskFilters>(initialFilters);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [hydratedFromCache, setHydratedFromCache] = useState(false);

  // 1. Hydrate instantly from IndexedDB cache, before the network request resolves.
  useEffect(() => {
    let cancelled = false;
    void readCachedTasks().then((cached) => {
      if (cached && !cancelled) {
        dispatch(hydrateFromCache(cached.tasks));
      }
      setHydratedFromCache(true);
    });
    return () => {
      cancelled = true;
    };
  }, [dispatch]);

  // 2. Fetch fresh data from REST (this both revalidates the cache view and
  // paginates through the mock server's server-side pagination).
  const { isFetching, isError, refetch } = useGetTasksQuery(
    { page: filters.page, pageSize: filters.pageSize },
    { skip: !hydratedFromCache }
  );

  // 3. Live updates.
  useTaskFeed(WS_URL);

  // 4. Re-cache to IndexedDB whenever the underlying task list changes.
  const allTasks = useSelector(selectAllTasks);
  useEffect(() => {
    if (allTasks.length > 0) cacheTasksDebounced(allTasks);
  }, [allTasks]);

  const meta = useSelector(selectMeta);
  const { items, totalFiltered } = useSelector((state: RootState) => selectVisibleTasks(state, filters));

  function patchFilters(next: Partial<TaskFilters>) {
    setFilters((f) => ({ ...f, ...next }));
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      <h1 className="text-xl font-semibold mb-4">Annotation Activity Console</h1>

      <CacheStatusBanner
        isFromCache={meta.isFromCache}
        isRevalidating={isFetching}
        connectionStatus={meta.connectionStatus}
      />

      {isError && (
        <div className="mb-3 text-sm px-3 py-2 rounded bg-red-50 text-red-700 border border-red-200 flex items-center justify-between">
          <span>Failed to load tasks from the server.</span>
          <button onClick={() => refetch()} className="underline">
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-3 gap-6">
        <div className="col-span-2">
          <Filters filters={filters} onChange={patchFilters} />
          {!hydratedFromCache || (isFetching && allTasks.length === 0) ? (
            <p className="text-sm text-gray-500 py-8 text-center">Loading tasks…</p>
          ) : (
            <TaskTable
              tasks={items}
              selectedId={selectedId}
              onSelect={setSelectedId}
              page={filters.page}
              pageSize={filters.pageSize}
              totalFiltered={totalFiltered}
              onPageChange={(page) => patchFilters({ page })}
            />
          )}
        </div>
        <div className="border-l pl-6">
          <TaskDetail taskId={selectedId} />
        </div>
      </div>
    </div>
  );
}
