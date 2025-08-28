'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiClient } from '@/lib/api';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';

export default function MatchesPage() {
  const [matches, setMatches] = useState<SeekerMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);

  const loadMatches = useCallback(async () => {
    if (!userId) return;
    const data = await apiClient.getMatches(userId);
    setMatches(data);
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    const init = async () => {
      const profile = await apiClient.getProfile();
      if (profile) {
        setUserId(profile.userId);
      } else {
        setLoading(false);
      }
    };
    init();
  }, []);

  useEffect(() => {
    if (!userId) return;
    loadMatches();
    const channel = supabase
      .channel(`matches-seeker-${userId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches', filter: `seeker_id=eq.${userId}` }, () => {
        loadMatches();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, loadMatches]);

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
