import * as SecureStore from 'expo-secure-store';
const storage = {
  getItem: SecureStore.getItemAsync,
  setItem: SecureStore.setItemAsync,
  removeItem: SecureStore.deleteItemAsync,
};
import { useEffect, useRef, useState } from 'react';
import { requestJson } from '../api/client';
import type { Draft, Start } from './model';
const prefix = '/api/quote-intake';
type Action = { path: string; body: FormData | Record<string, unknown>; method: 'POST' | 'PATCH' };
export function useIntake(initial: Start | null, onSaved: (s: Start) => void, userId: number) {
  const marker = 'quote_pending_' + userId;
  const [unknown, setUnknown] = useState('');
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    async function check() {
      try {
        const stored = await storage.getItem(marker);
        if (active && stored) setUnknown(stored);
      } catch {
        if (active) setUnknown('chưa rõ');
      } finally {
        if (active) setChecking(false);
      }
    }
    void check();
    return () => {
      active = false;
    };
  }, [marker]);
  async function reconcilePending() {
    try {
      const opId = await storage.getItem(marker + '_op');
      if (!opId) return false;
      const res = await requestJson<{ status: string; quote_id?: number; version?: number }>(
        prefix + '/operations/' + encodeURIComponent(opId),
      );
      if (res.status === 'committed' && res.quote_id) {
        await storage.removeItem(marker);
        await storage.removeItem(marker + '_op');
        setUnknown('');
        const d = await requestJson<Draft>(prefix + '/' + res.quote_id);
        if (alive.current) accept(d);
        return true;
      }
      if (res.status === 'not_found') {
        await storage.removeItem(marker);
        await storage.removeItem(marker + '_op');
        setUnknown('');
        return false;
      }
    } catch {
      // Keep marker so user can acknowledge manually.
    }
    return false;
  }
  async function acknowledge() {
    await storage.removeItem(marker);
    await storage.removeItem(marker + '_op');
    setUnknown('');
  }
  const [draft, setDraft] = useState<Draft>();
  const [busy, setBusy] = useState(!!initial),
    [error, setError] = useState(''),
    [retryable, setRetryable] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const pending = useRef<Action | null>(null),
    lock = useRef(false),
    alive = useRef(true);
  const start = useRef(initial);
  const accept = (d: Draft) => {
    setDraft(d);
    setLegacy(false);
    onSaved({ id: d.quote_id, version: d.version });
  };
  async function reload() {
    const id = draft?.quote_id ?? start.current?.id;
    if (!id || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      const d = await requestJson<Draft>(prefix + '/' + id);
      if (alive.current) {
        accept(d);
        pending.current = null;
        setRetryable(false);
      }
    } catch (e) {
      if (alive.current) {
        if (e instanceof Error && 'status' in e && e.status === 404 && !draft) {
          setLegacy(true);
        } else setError(e instanceof Error ? e.message : 'Không tải được nháp.');
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  useEffect(() => {
    alive.current = true;
    void reload();
    return () => {
      alive.current = false;
    };
  }, []); // keyed by the workspace session
  async function send(action: Action | null) {
    if (checking || unknown || lock.current) return;
    const req = pending.current ?? action;
    if (!req) return;
    if (!pending.current) {
      const key = Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
      if (req.body instanceof FormData) req.body.append('operation_id', key);
      else req.body.operation_id = key;
      await storage.setItem(marker + '_op', key);
      pending.current = req;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    try {
      await storage.setItem(marker, String(draft?.quote_id ?? initial?.id ?? 'mới'));
      const d = await requestJson<Draft>(prefix + req.path, {
        method: req.method,
        body: req.body instanceof FormData ? req.body : JSON.stringify(req.body),
      });
      await storage.removeItem(marker);
      await storage.removeItem(marker + '_op');
      if (alive.current) {
        accept(d);
        pending.current = null;
        setRetryable(false);
        return true;
      }
    } catch (e) {
      if (alive.current) {
        const known = e instanceof Error && 'status' in e && typeof e.status === 'number' && e.status < 500;
        if (known) {
          pending.current = null;
          await storage.removeItem(marker);
          await storage.removeItem(marker + '_op');
        }
        setRetryable(!known);
        setError(e instanceof Error ? e.message : 'Không nhận được phản hồi.');
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return { draft, busy: busy || checking, error, legacy, retryable, send, reload, unknown, acknowledge, reconcilePending };
}
