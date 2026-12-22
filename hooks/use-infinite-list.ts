'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { apiRequest } from '@/services/jigsaw-service';

type Row = Record<string, any>;
const identity = (row: Row) => String(row.uid ?? row.id);

/** Fetch one bounded page at a time and discard responses for old filters. */
export function useInfiniteList<T extends Row = Row>(path: string, resultKey = 'results') {
  const [revision, setRevision] = useState(0);
  const [state, setState] = useState({ path, data: {} as Row, items: [] as T[], loading: true, loadingMore: false, error: '', hasMore: false });
  const actions = useRef<{ more: () => void; refresh: () => void }>({ more: () => {}, refresh: () => {} });
  useEffect(() => {
    const controller = new AbortController();
    let active = true, pending = false, next: number | null = null, rows: T[] = [], metadata: Row = {};
    const publish = (values: Partial<typeof state>) => { if (active) setState((current) => ({ ...current, ...values, path })); };
    const load = async (offset: number, preserve = false) => {
      if (!active || pending) return;
      pending = true;
      publish({ loading: offset === 0 && !preserve, loadingMore: offset > 0, error: '' });
      try {
        const page = await apiRequest<Row>(`${path}${path.includes('?') ? '&' : '?'}limit=50&offset=${offset}`, { signal: controller.signal });
        if (!active) return;
        const batch: T[] = Array.isArray(page[resultKey]) ? page[resultKey] : [];
        const pageNext = typeof page.next === 'number' ? page.next : null;
        if (offset > 0) {
          const seen = new Set(rows.map(identity));
          rows = [...rows, ...batch.filter((row) => !seen.has(identity(row)))];
          next = pageNext;
        } else if (preserve && batch.length && pageNext !== null) {
          const overlap = rows.findIndex((row) => identity(row) === identity(batch[batch.length - 1]));
          if (overlap >= 0) {
            const seen = new Set(batch.map(identity));
            rows = [...batch, ...rows.slice(overlap + 1).filter((row) => !seen.has(identity(row)))];
            next = next === null ? null : rows.length;
          } else { rows = batch; next = pageNext; }
        } else { rows = batch; next = pageNext; }
        metadata = { ...page, [resultKey]: rows };
        publish({ items: rows, data: metadata, hasMore: next !== null });
      } catch (error) {
        if (active) publish({ error: error instanceof Error ? error.message : 'Could not load list.' });
      } finally {
        pending = false;
        publish({ loading: false, loadingMore: false });
      }
    };
    setState({ path, data: {}, items: [], loading: true, loadingMore: false, error: '', hasMore: false });
    actions.current = { more: () => { if (next !== null) void load(next); }, refresh: () => { void load(0, true); } };
    void load(0);
    return () => { active = false; controller.abort(); };
  }, [path, resultKey, revision]);
  const reload = useCallback(() => setRevision((value) => value + 1), []);
  const loadMore = useCallback(() => actions.current.more(), []);
  const refresh = useCallback(() => actions.current.refresh(), []);
  const current = state.path === path ? state : { ...state, items: [] as T[], data: {}, loading: true, error: '', hasMore: false };
  return { ...current, reload, loadMore, refresh };
}
