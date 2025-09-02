'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { SuspendedScreen } from '@/components/SuspendedScreen';

interface State {
  loading: boolean;
  errorCode?: string;
  traceId?: string;
  items?: any[];
  lastRunAt?: string | null;
}

export default function ClientDashboard() {
  const router = useRouter();
  const [state, setState] = useState<State>({ loading: true });

  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetchClient('/api/matches/me', { method: 'GET' });
        const j = await r.json();
        if (!j?.ok) {
          if (j?.errorCode === 'not_eligible' && j?.next) {
            router.push(`/onboarding/${j.next}`);
            return;
          }
          setState({ loading: false, errorCode: j?.errorCode || 'server_error', traceId: j?.traceId });
          return;
        }
        setState({ loading: false, items: j.matches || [], lastRunAt: j.lastRunAt, traceId: j.traceId });
      } catch (e: any) {
        setState({ loading: false, errorCode: 'server_error', traceId: e?.traceId });
      }
    })();
  }, [router]);

  if (state.loading) return <div style={{ padding: 16 }}>Loading your matches…</div>;
  if (state.errorCode === 'account_suspended') return <SuspendedScreen traceId={state.traceId} />;
  if (state.errorCode) return <div style={{ padding: 16 }}>Could not load matches. {state.traceId && <span>Trace: {state.traceId}</span>}</div>;
  if (!state.items?.length)
    return (
      <div style={{ padding: 16 }} data-testid="empty-state">
        No matches yet, we’ll notify you when new ones are available
        {state.lastRunAt && (
          <div>Last run: {new Date(state.lastRunAt).toLocaleString()}</div>
        )}
        {state.traceId && <div className="text-xs text-gray-500">Trace: {state.traceId}</div>}
      </div>
    );
  return (
    <div style={{ padding: 16 }}>
      <h2>Your Matches ({state.items.length})</h2>
      <ul>
        {state.items.map((m: any) => (
          <li key={m.id} className="match-card">
            {m.firstName} {m.lastName} — {m.compatibilityScorePct}%
          </li>
        ))}
      </ul>
      {state.traceId && <p className="text-xs text-gray-500">Trace: {state.traceId}</p>}
    </div>
  );
}

