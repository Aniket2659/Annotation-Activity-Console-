import { normalizeTask, normalizeStatus, normalizeTimestamp, normalizeCount } from '@/lib/normalize';
import type { RawTask } from '@/types/task';

function rawTask(overrides: Partial<RawTask> = {}): RawTask {
  return {
    id: 't1',
    title: 'Task 1',
    type: 'image',
    status: 'in_progress',
    assignee: { id: 'u1', name: 'Asha' },
    annotationCount: 3,
    updatedAt: 1719600000000,
    meta: {},
    ...overrides,
  };
}

describe('normalizeStatus', () => {
  it('maps known variants case-insensitively', () => {
    expect(normalizeStatus('InProgress').status).toBe('in_progress');
    expect(normalizeStatus('QA').status).toBe('qa');
    expect(normalizeStatus('BLOCKED').status).toBe('blocked');
    expect(normalizeStatus('todo').status).toBe('todo');
  });

  it('falls back to "unknown" for unrecognized values without throwing', () => {
    const result = normalizeStatus('sitting-in-limbo');
    expect(result.status).toBe('unknown');
    expect(result.ok).toBe(false);
  });
});

describe('normalizeTimestamp', () => {
  it('accepts epoch-ms numbers as-is', () => {
    expect(normalizeTimestamp(1719600000000).value).toBe(1719600000000);
  });

  it('parses ISO strings into epoch-ms', () => {
    const result = normalizeTimestamp('2024-06-28T16:00:00.000Z');
    expect(result.ok).toBe(true);
    expect(result.value).toBe(Date.parse('2024-06-28T16:00:00.000Z'));
  });

  it('falls back gracefully for garbage input', () => {
    const result = normalizeTimestamp('not-a-date');
    expect(result.ok).toBe(false);
    expect(typeof result.value).toBe('number');
  });
});

describe('normalizeCount', () => {
  it('coerces numeric strings', () => {
    expect(normalizeCount('12').value).toBe(12);
  });

  it('passes through numbers', () => {
    expect(normalizeCount(5).value).toBe(5);
  });
});

describe('normalizeTask', () => {
  it('produces a well-typed Task for clean input', () => {
    const task = normalizeTask(rawTask());
    expect(task.type).toBe('image');
    expect(task.status).toBe('in_progress');
    expect(task.hadNormalizationIssue).toBe(false);
  });

  it('maps unknown types to the "unknown" union member instead of dropping the task', () => {
    const task = normalizeTask(rawTask({ type: 'video' }));
    expect(task.type).toBe('unknown');
    expect(task.hadNormalizationIssue).toBe(true);
    expect(task.raw.type).toBe('video');
  });

  it('handles a null assignee', () => {
    const task = normalizeTask(rawTask({ assignee: null }));
    expect(task.assignee).toBeNull();
  });

  it('handles annotationCount arriving as a string', () => {
    const task = normalizeTask(rawTask({ annotationCount: '7' }));
    expect(task.annotationCount).toBe(7);
  });

  it('handles mixed timestamp formats consistently', () => {
    const iso = normalizeTask(rawTask({ updatedAt: '2024-06-28T16:00:00.000Z' }));
    const epoch = normalizeTask(rawTask({ updatedAt: 1719590400000 }));
    expect(typeof iso.updatedAt).toBe('number');
    expect(typeof epoch.updatedAt).toBe('number');
  });
});
