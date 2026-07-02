// buggy/TaskTicker.tsx  (fixed — see DECISIONS.md for bug-by-bug rationale)
import React, { useEffect, useState } from 'react';

type Task = { id: string; title: string; updatedAt: number };

export function TaskTicker({ apiBase }: { apiBase: string }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  // (A) keep a running clock for "x seconds ago"
  useEffect(() => {
    const id = setInterval(() => {
      setTick((t) => t + 1); // functional update — no stale closure over `tick`
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // (B) refetch whenever selection changes
  useEffect(() => {
    if (!selectedId) return; // guard: don't fetch "/api/tasks/null" on mount

    const controller = new AbortController();

    fetch(`${apiBase}/api/tasks/${selectedId}`, { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw new Error(`fetch failed: ${r.status}`);
        return r.json();
      })
      .then((t: Task) => {
        setTasks((prev) => {
          // Upsert instead of blind push: re-selecting an already-loaded
          // task should update it in place, not create a duplicate row.
          const idx = prev.findIndex((p) => p.id === t.id);
          if (idx === -1) return [...prev, t];
          const next = [...prev];
          next[idx] = t;
          return next;
        });
      })
      .catch((err) => {
        if (controller.signal.aborted) return; // expected when selection changes again quickly
        console.error('Failed to load task', err);
      });

    // Cancel the in-flight request if selection changes again before it
    // resolves, so a slow, stale response can't overwrite a newer one.
    return () => controller.abort();
  }, [apiBase, selectedId]);

  // (C) newest first — copy before sorting; Array.prototype.sort mutates
  // in place, and mutating state directly breaks React's change detection
  // and can cause subtly wrong re-renders.
  const sorted = [...tasks].sort((a, b) => b.updatedAt - a.updatedAt);

  return (
    <ul>
      {sorted.map((t) => (
        // (D) key={t.id}, not key={i}: index keys are unstable once the
        // list gets re-sorted (which happens every render here), causing
        // React to misattribute DOM nodes/state across items.
        <li key={t.id} onClick={() => setSelectedId(t.id)}>
          {t.title} (updated {Math.floor((Date.now() - t.updatedAt) / 1000)}s ago)
        </li>
      ))}
    </ul>
  );
}
