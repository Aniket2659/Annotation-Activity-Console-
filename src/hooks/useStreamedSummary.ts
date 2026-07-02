// src/hooks/useStreamedSummary.ts
//
// Consumes GET /api/tasks/:id/summary as SSE, appending markdown chunks
// as they arrive so the UI can render incrementally. Uses fetch + a
// ReadableStream reader (not EventSource) because we need an AbortController
// to cancel in-flight streams when the user switches tasks — EventSource
// has no clean cancel API.

import { useEffect, useRef, useState } from 'react';

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'error';

export function useStreamedSummary(taskId: string | null, apiBase: string) {
  const [markdown, setMarkdown] = useState('');
  const [status, setStatus] = useState<StreamStatus>('idle');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    // Switching tasks (or unselecting) cancels whatever was in flight.
    abortRef.current?.abort();
    setMarkdown('');

    if (!taskId) {
      setStatus('idle');
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setStatus('streaming');

    async function run() {
      try {
        const res = await fetch(`${apiBase}/api/tasks/${taskId}/summary`, {
          signal: controller.signal,
        });
        if (!res.ok || !res.body) throw new Error(`stream failed: ${res.status}`);

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          // SSE frames are separated by a blank line; each frame is
          // `data: <json-encoded-string>` or `event: done\ndata: end`.
          const frames = buffer.split('\n\n');
          buffer = frames.pop() ?? ''; // keep the last, possibly-incomplete frame

          for (const frame of frames) {
            if (frame.startsWith('event: done')) {
              setStatus('done');
              continue;
            }
            const line = frame.split('\n').find((l) => l.startsWith('data:'));
            if (!line) continue;
            const jsonStr = line.slice('data:'.length).trim();
            try {
              const chunk = JSON.parse(jsonStr) as string;
              setMarkdown((prev) => prev + chunk);
            } catch {
              // Malformed frame — skip it, don't kill the whole stream.
            }
          }
        }
        setStatus((s) => (s === 'streaming' ? 'done' : s));
      } catch (err) {
        if (controller.signal.aborted) return; // expected on task switch/unmount
        setStatus('error');
      }
    }

    void run();

    return () => controller.abort();
  }, [taskId, apiBase]);

  return { markdown, status };
}
