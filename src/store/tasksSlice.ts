// src/store/tasksSlice.ts
import { createEntityAdapter, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { FeedEvent, Task } from '@/types/task';
import { normalizeStatus, normalizeTimestamp } from '@/lib/normalize';
import { tasksApi } from './tasksApi';

const tasksAdapter = createEntityAdapter<Task>({
  sortComparer: false, // sorting is a UI/selector concern, not a storage concern
});

export interface TasksMeta {
  total: number;
  loadedPages: number[];
  /** ids the WS referenced before we ever loaded them via REST. We keep a
   * lightweight "ghost" record so the UI can show *something* (and a
   * "partial data" badge) instead of silently ignoring the event. */
  unknownIds: string[];
  lastEventAt: number | null;
  connectionStatus: 'connecting' | 'open' | 'reconnecting' | 'closed';
  isFromCache: boolean; // true immediately after IndexedDB hydration, before revalidation
}

const initialMeta: TasksMeta = {
  total: 0,
  loadedPages: [],
  unknownIds: [],
  lastEventAt: null,
  connectionStatus: 'connecting',
  isFromCache: false,
};

const slice = createSlice({
  name: 'tasks',
  initialState: tasksAdapter.getInitialState<TasksMeta>(initialMeta),
  reducers: {
    hydrateFromCache(state, action: PayloadAction<Task[]>) {
      tasksAdapter.setAll(state, action.payload);
      state.isFromCache = true;
    },
    setConnectionStatus(state, action: PayloadAction<TasksMeta['connectionStatus']>) {
      state.connectionStatus = action.payload;
    },
    /** Applies a single WS event. If the referenced task isn't loaded yet,
     * we create a minimal placeholder rather than dropping the event —
     * dropping it would mean a task silently shows stale data forever if
     * the user later scrolls/searches their way to it. */
    applyFeedEvent(state, action: PayloadAction<FeedEvent>) {
      const event = action.payload;
      state.lastEventAt = Date.now();

      const ensurePlaceholder = (id: string) => {
        if (!state.entities[id]) {
          tasksAdapter.addOne(state, {
            id,
            title: `(loading…) ${id}`,
            type: 'unknown',
            status: 'unknown',
            assignee: null,
            annotationCount: 0,
            updatedAt: Date.now(),
            meta: {},
            hadNormalizationIssue: true,
            raw: { status: 'unknown', type: 'unknown' },
          });
          state.unknownIds.push(id);
        }
      };

      switch (event.kind) {
        case 'task.updated': {
          ensurePlaceholder(event.payload.id);
          const statusResult = normalizeStatus(event.payload.status);
          const tsResult = normalizeTimestamp(event.payload.updatedAt);
          tasksAdapter.updateOne(state, {
            id: event.payload.id,
            changes: { status: statusResult.status, updatedAt: tsResult.value },
          });
          break;
        }
        case 'task.assigned': {
          ensurePlaceholder(event.payload.id);
          tasksAdapter.updateOne(state, {
            id: event.payload.id,
            changes: { assignee: event.payload.assignee },
          });
          break;
        }
        case 'annotation.created': {
          ensurePlaceholder(event.payload.taskId);
          const existing = state.entities[event.payload.taskId];
          tasksAdapter.updateOne(state, {
            id: event.payload.taskId,
            changes: { annotationCount: (existing?.annotationCount ?? 0) + 1 },
          });
          break;
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder.addMatcher(tasksApi.endpoints.getTasks.matchFulfilled, (state, action) => {
      tasksAdapter.upsertMany(state, action.payload.items);
      state.total = action.payload.total;
      state.isFromCache = false;
      if (!state.loadedPages.includes(action.payload.page)) {
        state.loadedPages.push(action.payload.page);
      }
    });
  },
});

export const { hydrateFromCache, setConnectionStatus, applyFeedEvent } = slice.actions;
export const tasksReducer = slice.reducer;
export const tasksSelectors = tasksAdapter.getSelectors<{ tasks: ReturnType<typeof slice.reducer> }>(
  (state) => state.tasks
);
