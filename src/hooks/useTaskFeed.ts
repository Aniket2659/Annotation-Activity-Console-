// src/hooks/useTaskFeed.ts
//
// Subscribes to the mock WS stream and dispatches events into the tasks
// slice. Reconnects with capped exponential backoff on unexpected close.
// Events referencing not-yet-loaded tasks are handled inside the slice
// (applyFeedEvent creates a placeholder) — this hook's only job is
// connection lifecycle + dispatch.

import { useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { applyFeedEvent, setConnectionStatus } from '@/store/tasksSlice';
import type { FeedEvent } from '@/types/task';
import type { AppDispatch } from '@/store/store';

const MAX_BACKOFF_MS = 10_000;

function isFeedEvent(value: unknown): value is FeedEvent {
  if (typeof value !== 'object' || value === null) return false;
  const kind = (value as { kind?: unknown }).kind;
  return kind === 'task.updated' || kind === 'task.assigned' || kind === 'annotation.created';
}

export function useTaskFeed(wsUrl: string) {
  const dispatch = useDispatch<AppDispatch>();
  const attemptRef = useRef(0);
  const closedByUsRef = useRef(false);

  useEffect(() => {
    closedByUsRef.current = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    function connect() {
      dispatch(setConnectionStatus(attemptRef.current === 0 ? 'connecting' : 'reconnecting'));
      socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        attemptRef.current = 0;
        dispatch(setConnectionStatus('open'));
      };

      socket.onmessage = (event: MessageEvent<string>) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(event.data);
        } catch {
          // Malformed frame — ignore rather than crash the socket handler.
          return;
        }
        if (isFeedEvent(parsed)) {
          dispatch(applyFeedEvent(parsed));
        }
      };

      socket.onclose = () => {
        if (closedByUsRef.current) return;
        dispatch(setConnectionStatus('reconnecting'));
        const delay = Math.min(1000 * 2 ** attemptRef.current, MAX_BACKOFF_MS);
        attemptRef.current += 1;
        reconnectTimer = setTimeout(connect, delay);
      };

      socket.onerror = () => {
        // onerror is always followed by onclose in browsers; let onclose
        // own the reconnect logic to avoid double-scheduling.
        socket?.close();
      };
    }

    connect();

    return () => {
      closedByUsRef.current = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socket?.close();
      dispatch(setConnectionStatus('closed'));
    };
  }, [wsUrl, dispatch]);
}
