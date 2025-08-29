# Access Flow

```mermaid
digraph {
  code_entry -> verify_api -> collect_contact;
  collect_contact -> contact_api -> dashboard;
}
```

## Steps
1. User enters access code.
2. `/api/access/verify` validates and returns next step.
3. If `collect_contact`, user submits email/phone.
4. `/api/onboarding/contact` saves and redirects to dashboard.

## Error Mapping
See `src/ui/errors.ts` for friendly messages.

## Seeding Codes
Use Supabase to insert into `access_codes` table with lowercased codes.
