import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { Filters } from '@/components/Filters';
import { TaskTable } from '@/components/TaskTable';
import type { Task } from '@/types/task';
import type { TaskFilters } from '@/store/selectors';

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

const allTasks = [
  task({ id: 'a', title: 'Label cats', type: 'image', status: 'todo', updatedAt: 3 }),
  task({ id: 'b', title: 'Transcribe podcast', type: 'audio', status: 'done', updatedAt: 2 }),
];

function Harness() {
  const [filters, setFilters] = useState<TaskFilters>({
    type: 'all',
    status: 'all',
    search: '',
    sortBy: 'updatedAt',
    sortDir: 'desc',
    page: 1,
    pageSize: 20,
  });

  const visible = allTasks.filter((t) => {
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.status !== 'all' && t.status !== filters.status) return false;
    if (filters.search && !t.title.toLowerCase().includes(filters.search.toLowerCase())) return false;
    return true;
  });

  return (
    <div>
      <Filters filters={filters} onChange={(next) => setFilters((f) => ({ ...f, ...next }))} />
      <TaskTable
        tasks={visible}
        selectedId={null}
        onSelect={() => {}}
        page={1}
        pageSize={20}
        totalFiltered={visible.length}
        onPageChange={() => {}}
      />
    </div>
  );
}

describe('Filters + TaskTable interaction', () => {
  it('narrows visible rows when the type filter changes', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    expect(screen.getByText('Label cats')).toBeInTheDocument();
    expect(screen.getByText('Transcribe podcast')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Filter by type'), 'audio');

    expect(screen.queryByText('Label cats')).not.toBeInTheDocument();
    expect(screen.getByText('Transcribe podcast')).toBeInTheDocument();
  });

  it('narrows visible rows via search', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    await user.type(screen.getByLabelText('Search tasks'), 'cats');

    expect(screen.getByText('Label cats')).toBeInTheDocument();
    expect(screen.queryByText('Transcribe podcast')).not.toBeInTheDocument();
  });
});
