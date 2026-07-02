import { makeStore } from '@/store/store';
import { hydrateFromCache } from '@/store/tasksSlice';
import { selectVisibleTasks, type TaskFilters } from '@/store/selectors';
import type { Task } from '@/types/task';

function task(overrides: Partial<Task>): Task {
  return {
    id: 'x',
    title: 'x',
    type: 'image',
    status: 'todo',
    assignee: null,
    annotationCount: 0,
    updatedAt: 0,
    meta: {},
    hadNormalizationIssue: false,
    raw: { status: 'todo', type: 'image' },
    ...overrides,
  } as Task;
}

const baseFilters: TaskFilters = {
  type: 'all',
  status: 'all',
  search: '',
  sortBy: 'updatedAt',
  sortDir: 'desc',
  page: 1,
  pageSize: 20,
};

describe('selectVisibleTasks', () => {
  it('filters by type and status, and sorts by updatedAt desc', () => {
    const store = makeStore();
    store.dispatch(
      hydrateFromCache([
        task({ id: 'a', type: 'image', status: 'done', updatedAt: 100 }),
        task({ id: 'b', type: 'audio', status: 'done', updatedAt: 300 }),
        task({ id: 'c', type: 'image', status: 'todo', updatedAt: 200 }),
      ])
    );

    const result = selectVisibleTasks(store.getState(), {
      ...baseFilters,
      type: 'image',
      status: 'done',
    });

    expect(result.items.map((t) => t.id)).toEqual(['a']);
  });

  it('search matches title case-insensitively', () => {
    const store = makeStore();
    store.dispatch(
      hydrateFromCache([
        task({ id: 'a', title: 'Cat photo review', updatedAt: 1 }),
        task({ id: 'b', title: 'Dog audio clip', updatedAt: 2 }),
      ])
    );

    const result = selectVisibleTasks(store.getState(), { ...baseFilters, search: 'cat' });
    expect(result.items.map((t) => t.id)).toEqual(['a']);
  });

  it('paginates the filtered+sorted result', () => {
    const store = makeStore();
    store.dispatch(
      hydrateFromCache(
        Array.from({ length: 5 }, (_, i) => task({ id: `t${i}`, updatedAt: i }))
      )
    );

    const result = selectVisibleTasks(store.getState(), { ...baseFilters, pageSize: 2, page: 2 });
    expect(result.items).toHaveLength(2);
    expect(result.totalFiltered).toBe(5);
  });
});
