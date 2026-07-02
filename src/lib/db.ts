// src/lib/db.ts
//
// Caches the most recently loaded task list in IndexedDB so a reload
// shows something instantly. We store the already-normalized Task[] (not
// raw payloads) so hydration is a straight setAll with no re-parsing.
//
// Writes are debounced and fired via localforage, which itself is async
// and does not block the main thread on large payloads (unlike
// synchronous localStorage).

import localforage from 'localforage';
import type { Task } from '@/types/task';

const store = localforage.createInstance({
  name: 'annotation-console',
  storeName: 'tasks_cache',
});

const TASKS_KEY = 'tasks:list';
const TIMESTAMP_KEY = 'tasks:cachedAt';

let writeTimer: ReturnType<typeof setTimeout> | null = null;

export function cacheTasksDebounced(tasks: Task[], delayMs = 500): void {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    void store.setItem(TASKS_KEY, tasks);
    void store.setItem(TIMESTAMP_KEY, Date.now());
  }, delayMs);
}

export async function readCachedTasks(): Promise<{ tasks: Task[]; cachedAt: number } | null> {
  const [tasks, cachedAt] = await Promise.all([
    store.getItem<Task[]>(TASKS_KEY),
    store.getItem<number>(TIMESTAMP_KEY),
  ]);
  if (!tasks || !cachedAt) return null;
  return { tasks, cachedAt };
}

export async function clearTaskCache(): Promise<void> {
  await store.removeItem(TASKS_KEY);
  await store.removeItem(TIMESTAMP_KEY);
}
