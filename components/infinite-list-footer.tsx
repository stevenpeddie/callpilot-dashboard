'use client';

import { useEffect, useRef } from 'react';

export function InfiniteListFooter({ hasMore, loading, error, loadMore, count }: { hasMore: boolean; loading: boolean; error?: string; loadMore: () => void; count: number }) {
  const sentinel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = sentinel.current;
    if (!element || !hasMore || loading || error) return;
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) loadMore(); }, { rootMargin: '250px' });
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasMore, loading, error, loadMore, count]);
  return <div ref={sentinel} className="p-4 text-center text-sm text-muted-foreground" role="status" aria-live="polite">{loading ? 'Loading more…' : error ? <><span>{error} </span><button type="button" className="underline" onClick={loadMore}>Retry</button></> : hasMore ? <button type="button" className="underline" onClick={loadMore}>Load more</button> : count > 0 ? 'You’ve reached the end.' : null}</div>;
}
