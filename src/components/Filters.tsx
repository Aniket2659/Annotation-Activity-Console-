// src/components/Filters.tsx
'use client';

import type { TaskFilters } from '@/store/selectors';

const STATUS_OPTIONS: TaskFilters['status'][] = ['all', 'todo', 'in_progress', 'qa', 'blocked', 'done', 'unknown'];
const TYPE_OPTIONS: TaskFilters['type'][] = ['all', 'image', 'audio', 'text', 'unknown'];

export function Filters({
  filters,
  onChange,
}: {
  filters: TaskFilters;
  onChange: (next: Partial<TaskFilters>) => void;
}) {
  return (
    <div className="flex flex-wrap gap-3 items-center mb-4" data-testid="filters">
      <input
        type="text"
        placeholder="Search title or id…"
        value={filters.search}
        onChange={(e) => onChange({ search: e.target.value, page: 1 })}
        className="border rounded px-2 py-1 text-sm"
        aria-label="Search tasks"
      />
      <select
        value={filters.type}
        onChange={(e) => onChange({ type: e.target.value as TaskFilters['type'], page: 1 })}
        className="border rounded px-2 py-1 text-sm"
        aria-label="Filter by type"
      >
        {TYPE_OPTIONS.map((t) => (
          <option key={t} value={t}>
            {t}
          </option>
        ))}
      </select>
      <select
        value={filters.status}
        onChange={(e) => onChange({ status: e.target.value as TaskFilters['status'], page: 1 })}
        className="border rounded px-2 py-1 text-sm"
        aria-label="Filter by status"
      >
        {STATUS_OPTIONS.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <select
        value={`${filters.sortBy}:${filters.sortDir}`}
        onChange={(e) => {
          const [sortBy, sortDir] = e.target.value.split(':') as [TaskFilters['sortBy'], TaskFilters['sortDir']];
          onChange({ sortBy, sortDir });
        }}
        className="border rounded px-2 py-1 text-sm"
        aria-label="Sort"
      >
        <option value="updatedAt:desc">Updated (newest)</option>
        <option value="updatedAt:asc">Updated (oldest)</option>
        <option value="annotationCount:desc">Annotations (most)</option>
        <option value="annotationCount:asc">Annotations (least)</option>
      </select>
    </div>
  );
}
