'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';

export default function MatchesPage() {
  const [matches, setMatches] = useState<SeekerMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [seekerId, setSeekerId] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    if (!seekerId) return;
    const data = await apiClient.getMatches(seekerId);
    setMatches(data);
    setLoading(false);
  }, [seekerId]);

  useEffect(() => {
    const init = async () => {
      const profile = await apiClient.getProfile();
      if (profile) {
        setSeekerId(profile.userId);
      } else {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!seekerId) return;
    loadMatches();
    const channel = supabase
      .channel(`matches-seeker-${seekerId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches', filter: `seeker_id=eq.${seekerId}` }, () => {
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

  if (matches.length === 0) {
    return <div className="p-4">No matches yet, please wait</div>;
  }

  return (
    <div className="p-4 space-y-4">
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
