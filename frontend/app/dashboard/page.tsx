import { getMatchesForCurrentUser } from '@/lib/server/matches.server';

export default async function DashboardPage() {
  const matches = await getMatchesForCurrentUser();
  return (
    <main className="max-w-2xl mx-auto p-6">
      <h1 className="text-xl font-semibold mb-4">Your Matches ({matches.length})</h1>
      {matches.length === 0 ? (
        <p>No matches yet. Check back soon.</p>
      ) : (
        <ul className="space-y-3">
          {matches.map((m: any) => (
            <li key={m.id} className="border rounded p-3">
              <div className="font-medium">
                {m.candidate?.profiles?.first_name} • {m.compatibility_score_pct}%
              </div>
              <div className="text-sm text-gray-600">
                {m.candidate?.profiles?.city} • {m.candidate?.profiles?.education_level}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
