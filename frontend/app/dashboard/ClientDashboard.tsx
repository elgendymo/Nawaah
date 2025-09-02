'use client';
import { useEffect, useState } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';

export default function ClientDashboard() {
  const [state, setState] = useState<{ loading: boolean; error?: string; items?: any[] }>({ loading: true });
  useEffect(() => {
    (async () => {
      try {
        const r = await apiFetchClient('/api/matches/me', { method: 'GET' });
        const j = await r.json();
        if (j?.error || j?.errorCode) throw new Error(j?.errorCode || j?.error);
        setState({ loading: false, items: j.matches || [] });
      } catch (e: any) {
        setState({ loading: false, error: String(e?.message || e) });
      }
    })();
  }, []);
  if (state.loading) return <div style={{ padding: 16 }}>Loading your matches…</div>;
  if (state.error) return <div style={{ padding: 16 }}>Could not load matches. Please retry.</div>;
  if (!state.items?.length) return <div style={{ padding: 16 }}>No matches yet.</div>;
  return (
    <div style={{ padding: 16 }}>
      <h2>Your Matches ({state.items.length})</h2>
      <ul>
        {state.items.map((m: any) => (
          <li key={m.id}>
            {m.firstName} {m.lastName} — {m.compatibilityScorePct}%
          </li>
        ))}
      </ul>
    </div>
  );
}

