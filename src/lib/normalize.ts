// src/lib/normalize.ts
//
// Converts messy RawTask payloads into the clean Task union.
// Design decision (documented in DECISIONS.md too): we NEVER drop a task
// just because a field is malformed. We coerce what we can, and for
// anything we truly can't map, we fall back to a safe default and set
// `hadNormalizationIssue: true` so the UI can surface it instead of lying
// about data quality.

import type { Assignee, RawTask, Task, TaskStatus, TaskType } from '@/types/task';

const STATUS_MAP: Record<string, TaskStatus> = {
  todo: 'todo',
  in_progress: 'in_progress',
  inprogress: 'in_progress',
  qa: 'qa',
  blocked: 'blocked',
  done: 'done',
};

export function normalizeStatus(raw: string): { status: TaskStatus; ok: boolean } {
  const key = raw.trim().toLowerCase().replace(/[\s-]+/g, '_');
  const mapped = STATUS_MAP[key];
  if (mapped) return { status: mapped, ok: true };
  return { status: 'unknown', ok: false };
}

const KNOWN_TYPES: readonly TaskType[] = ['image', 'audio', 'text'];

export function normalizeType(raw: string): { type: TaskType | 'unknown'; ok: boolean } {
  const key = raw.trim().toLowerCase();
  if ((KNOWN_TYPES as readonly string[]).includes(key)) {
    return { type: key as TaskType, ok: true };
  }
  return { type: 'unknown', ok: false };
}

/** Timestamps arrive as epoch-ms numbers OR ISO strings. We normalize to
 * epoch-ms everywhere internally so sorting/comparison is trivial and we
 * never have to branch on "what shape is this timestamp" again. */
export function normalizeTimestamp(raw: number | string): { value: number; ok: boolean } {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return { value: raw, ok: true };
  }
  if (typeof raw === 'string') {
    const parsed = Date.parse(raw);
    if (!Number.isNaN(parsed)) return { value: parsed, ok: true };
  }
  // Fallback: "now" is a deliberately visible bad value (better than NaN
  // propagating into date math / sort comparisons and corrupting the list).
  return { value: Date.now(), ok: false };
}

/** annotationCount sometimes arrives as a numeric string. */
export function normalizeCount(raw: number | string): { value: number; ok: boolean } {
  if (typeof raw === 'number' && Number.isFinite(raw)) return { value: raw, ok: true };
  const parsed = typeof raw === 'string' ? Number(raw) : NaN;
  if (Number.isFinite(parsed)) return { value: parsed, ok: true };
  return { value: 0, ok: false };
}

function normalizeAssignee(raw: RawTask['assignee']): Assignee | null {
  if (!raw) return null;
  if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  return { id: raw.id, name: raw.name };
}

export function normalizeTask(raw: RawTask): Task {
  const statusResult = normalizeStatus(raw.status);
  const typeResult = normalizeType(raw.type);
  const tsResult = normalizeTimestamp(raw.updatedAt);
  const countResult = normalizeCount(raw.annotationCount);

  const hadNormalizationIssue =
    !statusResult.ok || !typeResult.ok || !tsResult.ok || !countResult.ok;

  const base = {
    id: raw.id,
    title: raw.title,
    status: statusResult.status,
    assignee: normalizeAssignee(raw.assignee),
    annotationCount: countResult.value,
    updatedAt: tsResult.value,
    meta: raw.meta ?? {},
    hadNormalizationIssue,
    raw: { status: raw.status, type: raw.type },
  };

  // Discriminated union assembly — TS narrows correctly per branch.
  switch (typeResult.type) {
    case 'image':
      return { ...base, type: 'image' };
    case 'audio':
      return { ...base, type: 'audio' };
    case 'text':
      return { ...base, type: 'text' };
    default:
      return { ...base, type: 'unknown' };
  }
}

export function normalizeTasks(raw: RawTask[]): Task[] {
  return raw.map(normalizeTask);
}
