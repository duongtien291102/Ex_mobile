import { useEffect, useMemo, useRef, useState } from 'react';
import { mobileApi as api } from './api/client';
import type { DraftQuoteItem } from './types';

type Result = Awaited<ReturnType<typeof api.recalculate>>;

export function useQuoteTotals(items: DraftQuoteItem[], discount: number, vat: number) {
  const [attempt, retry] = useState(0);
  const request = useMemo(() => ({
    items, discount_percent: discount, vat_percent: vat
  }), [items, discount, vat, attempt]);
  const [state, set] = useState<{ request: typeof request; result?: Result; error?: string }>();
  useEffect(() => {
    if (!items.length) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(async () => {
      try {
        const result = await api.recalculate(request, signal);
        if (result.items.length !== items.length || !Array.isArray(result.summary.tax_groups)) {
          throw new Error('Phiên bản máy chủ chưa tương thích.');
        }
        if (!signal.aborted) set({ request, result });
      } catch (e) {
        if (!signal.aborted) set({ request, error: e instanceof Error ? e.message : 'Lỗi tính tiền' });
      }
    }, 200);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [items, request]);
  // Hide stale totals even before the next effect runs.
  const current = state?.request === request ? state : undefined;
  return { result: current?.result, error: current?.error, retry: () => retry(n => n + 1) };
}

// Same action can be retried after a lost response. A new intent gets a fresh key.
export function useCreateOperation() {
  const pending = useRef<{ payload: string; id: string } | null>(null);
  return {
    key(input: unknown) {
      const payload = JSON.stringify(input);
      if (pending.current?.payload !== payload) {
        pending.current = { payload, id: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) };
      }
      return pending.current.id;
    },
    clear() { pending.current = null; }
  };
}
