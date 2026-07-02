// src/components/TaskDetail.tsx
'use client';

import { useSelector } from 'react-redux';
import type { RootState } from '@/store/store';
import { selectTaskById } from '@/store/selectors';
import { useStreamedSummary } from '@/hooks/useStreamedSummary';
import { StreamedSummary } from './StreamedSummary';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE ?? 'http://localhost:4000';

export function TaskDetail({ taskId }: { taskId: string | null }) {
  const task = useSelector((state: RootState) => (taskId ? selectTaskById(taskId)(state) : undefined));
  const { markdown, status } = useStreamedSummary(taskId, API_BASE);

  if (!taskId || !task) {
    return <p className="text-sm text-gray-500">Select a task to see its details and AI summary.</p>;
  }

  return (
    <div data-testid="task-detail">
      <h2 className="font-semibold text-lg mb-1">{task.title}</h2>
      <dl className="text-sm text-gray-600 mb-4 grid grid-cols-2 gap-x-4 gap-y-1">
        <dt>Type</dt>
        <dd>{task.type}</dd>
        <dt>Status</dt>
        <dd>{task.status}</dd>
        <dt>Assignee</dt>
        <dd>{task.assignee?.name ?? 'Unassigned'}</dd>
        <dt>Annotations</dt>
        <dd>{task.annotationCount}</dd>
      </dl>

      <h3 className="font-medium mb-2">AI Summary</h3>
      <div className="border rounded p-3 min-h-[6rem] bg-gray-50 min-w-0 overflow-x-auto">
        <StreamedSummary markdown={markdown} status={status} />
      </div>
    </div>
  );
}
