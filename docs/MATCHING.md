# Matching Guide

This document describes how the matchmaking engine is triggered and how to debug runs in development and production.

## Automatic triggers

- **Profile completion** – when a user completes phase 2 of their profile, the backend launches the `MatchingEngine` in the background. This produces matches immediately for the new user and for existing seekers within the same community pool.
- **Periodic cron** – Vercel hits `/api/cron/batch` once per day to generate matches for all pools. The interval (in hours) is configured in `config/deployment/cron.config`.

Both triggers store matches in the database with a compatibility score and a list of reason snippets explaining the score.

## Manual runs

Organizers or developers can trigger a batch manually via the admin API:

```bash
curl -X POST "https://<host>/api/match/generate?pool={id}&round={n}" \
  -H "Cookie: auth_token=..." # organizer/admin token
```

This endpoint invokes the matching service for the specified community pool and round.

## Debugging

- Check server logs for `Starting weekly matching cycle` or `Manual matching run completed` to confirm execution.
- Use Prisma Studio (`npx prisma studio`) to inspect `matches` and `match_explanations` tables.
- During development, the SQLite database is located at `backend/prisma/dev.db`.
- In production, Supabase Postgres is used and the same scripts can be invoked with the appropriate `DATABASE_URL`.

