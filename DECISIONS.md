# Decisions

## State management: RTK Query (fetch) + plain slice actions (WebSocket)

RTK Query handles the initial/paginated REST fetch (`tasksApi.ts`) because it gives request
dedup, cache tags, and loading/error state for free, and the mock's pagination is a plain
`page`/`pageSize` query param — nothing RTK Query doesn't already handle well.

WebSocket events are **not** modeled as RTK Query anything. They're server-push, not
request/response, so I dispatch a plain `applyFeedEvent` action straight into the `tasks` slice
from `useTaskFeed`. Mixing "cache entries" semantics onto push events would be fighting the tool.

`createEntityAdapter` backs the slice so lookups/updates by id are O(1) and the WS handlers don't
need to scan arrays.

## Normalization approach

`normalize.ts` is the single choke point between "whatever the server sent" and the app's clean
`Task` union. Rules I applied, and why:

- **Never drop a task** for a bad field. A malformed record is still a real task an annotator is
  waiting on; hiding it is worse than showing it with a caveat.
- **Unknown `type` → `'unknown'` union member**, not a crash, not a filtered-out row. It's a
  first-class branch of the discriminated union, so the UI (and TypeScript) has to consciously
  decide how to render it, rather than accidentally falling through.
- **Unknown `status` → `'unknown'`** with the same reasoning.
- **Timestamps normalized to epoch-ms everywhere internally.** The mock alternates between epoch
  numbers and ISO strings; picking one internal representation up front means every downstream
  consumer (sort, "x seconds ago", etc.) never has to branch on shape again.
- **Every coercion records `ok: true/false`**, and the task keeps `hadNormalizationIssue` +
  the original raw `status`/`type` strings. The UI surfaces a small ⚠ on any row with an issue —
  visible data-quality signal instead of silent guessing.
- `annotationCount` as a numeric string is coerced with `Number()`; a non-numeric string falls
  back to `0` and is flagged, same pattern as everything else.

What I deliberately **didn't** handle: fully malformed/missing `id`/`title` (the mock never sends
those broken), or recovering a "best guess" status from something like `"cancel_pending"` via
fuzzy matching — I'd rather show `unknown` honestly than guess wrong silently.

## Real-time merge strategy

Every event goes through `applyFeedEvent` in the tasks slice. If the referenced task id isn't
loaded yet (e.g., the WS references `t120+` while only page 1 is loaded), I create a minimal
placeholder task (`type: 'unknown'`, `hadNormalizationIssue: true`, title `"(loading…) <id>"`)
rather than dropping the event. Reasoning: dropping it means that if the user later
searches/paginates to that task, they'd see stale data forever with no signal anything was
missed. The placeholder is honest about being incomplete and gets overwritten cleanly once/if the
task is ever loaded via REST (`upsertMany` on fetch fulfillment doesn't clobber intentionally,
it just replaces by id).

Reconnects use capped exponential backoff (1s → 2s → 4s … capped at 10s) driven from
`useTaskFeed`, with connection status (`connecting` / `open` / `reconnecting` / `closed`) surfaced
in the slice so the UI can show a banner instead of quietly going stale.

## Rendering the streamed markdown safely

Pipeline: `react-markdown` → `remark-gfm` → **`rehype-raw`** → **`rehype-sanitize`** (with a
schema derived from `rehype-sanitize`'s `defaultSchema`, additionally stripping any attribute
starting with `on*` across all elements as belt-and-suspenders on top of the already-conservative
default allowlist).

Why `rehype-raw` *before* sanitizing, instead of just letting `react-markdown` auto-escape raw
HTML as inert text: auto-escaping technically "works" but it's not actually handling untrusted
HTML, it's just refusing to parse it at all — real markdown content legitimately mixes in small
bits of raw HTML (`<br>`, a wrapping `<div>`, etc.), and the task explicitly says content
"deliberately includes raw HTML," implying it should be parsed and then filtered, not blanket
escaped. `rehype-raw` parses the raw HTML into the hast AST; `rehype-sanitize` then walks that AST
and drops anything off-allowlist. `<script>` isn't on the allowlist at all, so it's removed
entirely — never reaches the DOM, never executes. `<img onerror=...>` keeps the `<img>` tag (it's
allowlisted) but the `onerror` handler attribute is stripped, so it renders as a plain, inert
broken image with no executable payload.

**Where exactly sanitization happens:** entirely inside `StreamedSummary.tsx`, inside the
`rehypePlugins` array passed to `ReactMarkdown`. No `dangerouslySetInnerHTML` appears anywhere in
the codebase — that's the property I'd point to as proof the injection can't execute, independent
of the specific sanitize schema being correct.

## Streaming UX

`useStreamedSummary` reads the SSE response as a raw `ReadableStream` (not `EventSource`)
specifically so an `AbortController` can cancel it — `EventSource` has no clean cancel API, and
task switching mid-stream is an explicit requirement. Chunks are appended to state as they parse
out of the buffer, so `StreamedSummary` re-renders incrementally rather than waiting for `done`.
Selecting a new task (or the effect unmounting) aborts the previous fetch before starting the new
one, so a slow old stream can never "win" and overwrite the new task's partial summary.

## IndexedDB caching

I cache the **normalized** `Task[]` (not raw payloads) via `localforage`, keyed as a single
list snapshot plus a `cachedAt` timestamp. On mount, the cache is read and dispatched into the
store immediately (`hydrateFromCache`), before the REST fetch even resolves, so the first paint
is never a blank loading screen for a returning user. `isFromCache` in slice meta stays `true`
until the first successful REST fetch lands, and `CacheStatusBanner` shows a "Showing cached
data — refreshing…" notice during that window so staleness is visible, not silently papered over.

Writes are **debounced** (500ms) and go through `localforage`'s async API, so large writes never
block the main thread the way synchronous `localStorage` would.

What I didn't build: per-task cache entries with individual TTLs, or caching the streamed
summaries (that's explicitly a bonus item and I prioritized the core over it).

## What I'd do differently with more time

- Move filtering/search server-side once the dataset is large enough that client-side filtering
  of only-loaded-pages stops being representative (right now, filters only apply to pages already
  fetched — documented behavior, not a bug, but worth flagging).
- Add virtualization for the table (bonus item, skipped to keep the core solid within the time
  box).
- Cache streamed summaries per task id in IndexedDB so revisits are instant (bonus item).
- Add an integration test that exercises `useTaskFeed`'s reconnect/backoff against a fake
  WebSocket server — the unit tests cover normalize/selectors/UI interaction as required, but the
  WS reconnect path is currently only manually verified.

