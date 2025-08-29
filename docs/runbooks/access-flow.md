# Access Flow Runbook

When `/api/access/verify` fails:
1. Check Vercel logs for `traceId` from the client.
2. Confirm Supabase `access_codes` table has the provided code.
3. Ensure feature flag `NEW_ACCESS_FLOW` is true.
4. If rate limited or suspended, respond with proper message from `src/ui/errors.ts`.
5. For server errors, retry or escalate to backend team.
