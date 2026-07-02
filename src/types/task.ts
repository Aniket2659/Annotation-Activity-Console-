// src/types/task.ts
//
// Clean, internal domain model. Nothing outside normalize.ts should ever
// see the raw API shape. Every field here is a value we've actually
// validated, not just "whatever the server sent".

/** Normalized status. The mock server sends inconsistent casing/spelling
 * (in_progress, InProgress, done, QA, todo, BLOCKED). We collapse those
 * into one canonical set here. */
export type TaskStatus = 'todo' | 'in_progress' | 'qa' | 'blocked' | 'done' | 'unknown';

export type TaskType = 'image' | 'audio' | 'text';

export interface Assignee {
  id: string;
  name: string;
}

/** Fields shared by every task regardless of type. */
interface TaskBase {
  id: string;
  title: string;
  status: TaskStatus;
  assignee: Assignee | null;
  annotationCount: number;
  updatedAt: number; // always epoch-ms internally, never a string
  meta: Record<string, unknown>;
  /** True if the server sent a status/type value we couldn't map cleanly.
   * We keep the task instead of dropping it, but flag it so the UI can
   * show "needs attention" instead of silently pretending it's fine. */
  hadNormalizationIssue: boolean;
  /** What the server actually sent, kept for debugging/audit, never
   * used for logic. */
  raw: { status: string; type: string };
}

export interface ImageTask extends TaskBase {
  type: 'image';
}
export interface AudioTask extends TaskBase {
  type: 'audio';
}
export interface TextTask extends TaskBase {
  type: 'text';
}
/** Type the server sent that we don't recognize (e.g. "video"). We do NOT
 * throw this data away — we keep it as a distinct union member so the UI
 * can render a generic fallback instead of crashing or hiding the task. */
export interface UnknownTypeTask extends TaskBase {
  type: 'unknown';
}

export type Task = ImageTask | AudioTask | TextTask | UnknownTypeTask;

/** Raw shape returned by GET /api/tasks — deliberately loose because the
 * server is deliberately messy. This is the ONLY place `any`-adjacent
 * looseness is allowed, and even here we use `unknown`, not `any`. */
export interface RawTask {
  id: string;
  title: string;
  type: string; // e.g. "image" | "audio" | "text" | "video" (unknown)
  status: string; // inconsistent casing/spelling
  assignee: { id: string; name: string } | null;
  annotationCount: number | string;
  updatedAt: number | string; // epoch-ms OR ISO string
  meta: Record<string, unknown>;
}

export interface RawTasksResponse {
  page: number;
  pageSize: number;
  total: number;
  items: RawTask[];
}

// ---- WebSocket event shapes (Appendix A) ----

export interface TaskUpdatedEvent {
  kind: 'task.updated';
  payload: { id: string; status: string; updatedAt: number };
}
export interface TaskAssignedEvent {
  kind: 'task.assigned';
  payload: { id: string; assignee: { id: string; name: string } | null };
}
export interface AnnotationCreatedEvent {
  kind: 'annotation.created';
  payload: { taskId: string; by: string; at: number };
}

export type FeedEvent = TaskUpdatedEvent | TaskAssignedEvent | AnnotationCreatedEvent;
