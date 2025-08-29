'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetchClient } from '@/lib/net/apiFetch.client';
import { supabase } from '@/lib/supabase';
import type { SeekerMatch } from '@/types';

export default function MatchesPage() {
  const [matches, setMatches] = useState<SeekerMatch[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMatches = useCallback(async () => {
    try {
      const response = await apiFetchClient('/api/matches/me');
      if (response.ok) {
        const data = await response.json();
        setMatches(data.matches || []);
      }
    } catch (error) {
      console.error('Failed to load matches:', error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadMatches();
    
    // Set up realtime subscription for new matches
    const channel = supabase
      .channel('matches-updates')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'matches' }, () => {
        loadMatches();
      })
      .subscribe();
      
    return () => {
      supabase.removeChannel(channel);
    };
  }, [loadMatches]);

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
