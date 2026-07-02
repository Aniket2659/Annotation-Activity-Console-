// src/store/selectors.ts
import { createSelector } from '@reduxjs/toolkit';
import { tasksSelectors } from './tasksSlice';
import type { RootState } from './store';
import type { Task, TaskStatus, TaskType } from '@/types/task';

export interface TaskFilters {
  type: TaskType | 'unknown' | 'all';
  status: TaskStatus | 'all';
  search: string;
  sortBy: 'updatedAt' | 'annotationCount';
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export const selectAllTasks = (state: RootState) => tasksSelectors.selectAll(state);
export const selectTaskById = (id: string) => (state: RootState) =>
  tasksSelectors.selectById(state, id);

/** Filtered + searched, NOT yet sorted/paginated — kept separate so the
 * sort step can be memoized independently of pagination changes. */
const selectFiltered = createSelector(
  [selectAllTasks, (_: RootState, filters: TaskFilters) => filters],
  (tasks, filters): Task[] => {
    const q = filters.search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (filters.type !== 'all' && t.type !== filters.type) return false;
      if (filters.status !== 'all' && t.status !== filters.status) return false;
      if (q && !t.title.toLowerCase().includes(q) && !t.id.toLowerCase().includes(q)) return false;
      return true;
    });
  }
);

const selectSorted = createSelector([selectFiltered, (_: RootState, filters: TaskFilters) => filters], (tasks, filters) => {
  const dir = filters.sortDir === 'asc' ? 1 : -1;
  return [...tasks].sort((a, b) => (a[filters.sortBy] - b[filters.sortBy]) * dir);
});

export const selectVisibleTasks = createSelector(
  [selectSorted, (_: RootState, filters: TaskFilters) => filters],
  (sorted, filters) => {
    const start = (filters.page - 1) * filters.pageSize;
    return {
      items: sorted.slice(start, start + filters.pageSize),
      totalFiltered: sorted.length,
    };
  }
);

export const selectMeta = (state: RootState) => state.tasks;
