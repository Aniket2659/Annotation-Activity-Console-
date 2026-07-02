// src/components/CacheStatusBanner.tsx
'use client';

export function CacheStatusBanner({
  isFromCache,
  isRevalidating,
  connectionStatus,
}: {
  isFromCache: boolean;
  isRevalidating: boolean;
  connectionStatus: 'connecting' | 'open' | 'reconnecting' | 'closed';
}) {
  if (!isFromCache && connectionStatus === 'open') return null;

  return (
    <div className="mb-3 text-xs px-3 py-1.5 rounded bg-amber-50 text-amber-800 border border-amber-200 flex gap-3">
      {isFromCache && <span>Showing cached data{isRevalidating ? ' — refreshing…' : ''}</span>}
      {connectionStatus !== 'open' && (
        <span>
          Live updates: {connectionStatus === 'reconnecting' ? 'reconnecting…' : connectionStatus}
        </span>
      )}
    </div>
  );
}
