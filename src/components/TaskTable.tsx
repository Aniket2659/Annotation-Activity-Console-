// src/components/TaskTable.tsx
'use client';

import type { Task } from '@/types/task';

const STATUS_STYLES: Record<string, string> = {
  todo: 'bg-gray-100 text-gray-700',
  in_progress: 'bg-blue-100 text-blue-700',
  qa: 'bg-purple-100 text-purple-700',
  blocked: 'bg-red-100 text-red-700',
  done: 'bg-green-100 text-green-700',
  unknown: 'bg-yellow-100 text-yellow-700',
};

export function TaskTable({
  tasks,
  selectedId,
  onSelect,
  page,
  pageSize,
  totalFiltered,
  onPageChange,
}: {
  tasks: Task[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  page: number;
  pageSize: number;
  totalFiltered: number;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize));

  if (tasks.length === 0) {
    return <p className="text-sm text-gray-500 py-8 text-center">No tasks match the current filters.</p>;
  }

  return (
    <div>
      <table className="w-full text-sm border-collapse" data-testid="task-table">
        <thead>
          <tr className="text-left border-b">
            <th className="py-2 pr-2">Title</th>
            <th className="py-2 pr-2">Type</th>
            <th className="py-2 pr-2">Status</th>
            <th className="py-2 pr-2">Assignee</th>
            <th className="py-2 pr-2">Annotations</th>
            <th className="py-2 pr-2">Updated</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((t) => (
            <tr
              key={t.id}
              onClick={() => onSelect(t.id)}
              className={`border-b cursor-pointer hover:bg-gray-50 ${
                selectedId === t.id ? 'bg-blue-50' : ''
              }`}
              data-testid={`task-row-${t.id}`}
            >
              <td className="py-2 pr-2">
                {t.title}
                {t.hadNormalizationIssue && (
                  <span className="ml-1 text-amber-600" title="Data quality issue detected">
                    ⚠
                  </span>
                )}
              </td>
              <td className="py-2 pr-2">{t.type}</td>
              <td className="py-2 pr-2">
                <span className={`px-2 py-0.5 rounded text-xs ${STATUS_STYLES[t.status]}`}>{t.status}</span>
              </td>
              <td className="py-2 pr-2">{t.assignee?.name ?? '—'}</td>
              <td className="py-2 pr-2">{t.annotationCount}</td>
              <td className="py-2 pr-2">{new Date(t.updatedAt).toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex items-center justify-between mt-3 text-sm">
        <span>
          Page {page} of {totalPages} ({totalFiltered} tasks)
        </span>
        <div className="flex gap-2">
          <button
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            className="px-2 py-1 border rounded disabled:opacity-40"
          >
            Prev
          </button>
          <button
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            className="px-2 py-1 border rounded disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
