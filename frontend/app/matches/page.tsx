'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';

export default function MatchesPage() {
  const [matches, setMatches] = useState<SeekerMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [seekerId, setSeekerId] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    try {
      const data = await apiClient.getMatches();
      setMatches(data);
      setError(null);
    } catch (err: any) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        setError('You are not authorized to view matches.');
      } else {
        setError('Failed to load matches.');
      }
      setMatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const init = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        setSeekerId(user.id);
        await loadMatches();
      } else {
        setLoading(false);
      }
    };
    init();
  }, [loadMatches]);

  useEffect(() => {
    if (!seekerId) return;
    const channel = supabase
      .channel(`matches-seeker-${seekerId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `seeker_id=eq.${seekerId}` }, () => {
        loadMatches();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [seekerId, loadMatches]);

  if (loading) {
    return <div className="p-4">Loading...</div>;
  }

  if (error) {
    return <div className="p-4">{error}</div>;
  }

  if (matches.length === 0) {
    return <div className="p-4">No matches yet. Check back soon.</div>;
  }

  return (
    <div className="p-4 space-y-4">
      <h2 className="text-lg font-semibold">Your Matches ({matches.length})</h2>
      {matches.map(m => (
        <div key={m.id} className="border rounded p-4">
          <h3 className="font-semibold">
            {m.firstName} {m.lastName}
          </h3>
          <p>
            {m.age} • {m.city}
          </p>
          <p>Score: {m.compatibilityScorePct}%</p>
          <p>Status: {m.status}</p>
        </div>
      ))}
    </div>
  );
}
