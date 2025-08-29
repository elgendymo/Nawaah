# Supabase Hardening for Nawaah

This directory contains the hardened Supabase schema, RPC functions, and policies for the Nawaah application.

## Overview

The Supabase setup includes:
- **Complete snake_case schema** matching the application's database queries
- **Secure RPC functions** with proper GRANT permissions
- **Row Level Security (RLS)** policies for data isolation
- **Performance-optimized indexes** for efficient queries

## Files

### Core Schema
- `schema.sql` - Complete database schema with snake_case naming
- `functions.sql` - RPC functions including `rpc_verify_claim_code`
- `rls_policies.sql` - Row Level Security policies
- `seed_data.sql` - Development seed data

### Migration
- `migration_001_initial_schema.sql` - Complete migration script

## Deployment Instructions

### Method 1: Via Supabase Dashboard (Recommended)

1. **Open your Supabase project dashboard**
2. **Go to SQL Editor**
3. **Run the complete migration:**
   ```sql
   -- Copy and paste the contents of migration_001_initial_schema.sql
   -- This creates the complete schema with RLS policies
   ```

### Method 2: Via Supabase CLI

1. **Install Supabase CLI:**
   ```bash
   npm install -g supabase
   ```

2. **Initialize and deploy:**
   ```bash
   supabase init
   supabase login
   supabase db reset --with-seed
   ```

3. **Run migration:**
   ```bash
   supabase db push
   ```

### Method 3: Manual Step-by-Step

Run the SQL files in this order:

1. **Create schema:**
   ```bash
   psql -h your-supabase-host -U postgres -d postgres -f schema.sql
   ```

2. **Add RPC functions:**
   ```bash
   psql -h your-supabase-host -U postgres -d postgres -f functions.sql
   ```

3. **Apply RLS policies:**
   ```bash
   psql -h your-supabase-host -U postgres -d postgres -f rls_policies.sql
   ```

4. **Add seed data (optional):**
   ```bash
   psql -h your-supabase-host -U postgres -d postgres -f seed_data.sql
   ```

## Key Features

### 1. Access Code Security
- `rpc_verify_claim_code` function with proper error handling
- Normalized code input (trim + lowercase)
- Service role and authenticated user permissions
- Secure code claiming and verification

### 2. Snake Case Consistency
All tables use snake_case naming to match the application code:
- `community_pools`
- `access_codes`  
- `users`
- `profiles`
- `partner_preferences`
- `matches`
- `match_explanations`
- `match_history`
- `match_rounds`

### 3. Row Level Security
- Users can only access their own data
- Community pool isolation
- Service role bypass for admin operations
- Secure matching data access

### 4. Performance Optimization
- Strategic indexes on frequently queried columns
- Efficient foreign key relationships
- JSONB for flexible preference storage

## Environment Variables

Ensure these are set in your environment:

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co  
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

## Testing the Setup

### 1. Test Access Code Function
```sql
-- Test code verification
SELECT public.rpc_verify_claim_code('dev123', null, false);

-- Test code claiming
SELECT public.rpc_verify_claim_code('dev123', 'some-user-id'::uuid, true);
```

### 2. Test RLS Policies
```sql
-- Should only return user's own data
SELECT * FROM public.profiles WHERE user_id = auth.uid();
```

### 3. Test Application Integration
```bash
# Start your application
npm run dev

# Test access code flow
curl -X POST http://localhost:3000/api/access/verify \
  -H "Content-Type: application/json" \
  -d '{"code": "dev123"}'
```

## Security Notes

1. **Service Role Key**: Never expose in client-side code
2. **RLS Enabled**: All tables have Row Level Security enabled
3. **Input Validation**: All RPC functions validate and sanitize input
4. **Error Handling**: Consistent error codes for client handling

## Troubleshooting

### Common Issues

1. **Function Permission Denied**
   - Ensure service role has EXECUTE permissions
   - Check RLS policies allow the operation

2. **RLS Blocks Queries**
   - Use service role for admin operations
   - Check policy conditions match your use case

3. **Migration Failures**
   - Run schema creation step by step
   - Check for existing table conflicts

### Debug Queries

```sql
-- Check function permissions
SELECT * FROM information_schema.routine_privileges 
WHERE routine_name = 'rpc_verify_claim_code';

-- Check RLS policies
SELECT * FROM pg_policies WHERE tablename = 'users';

-- Verify indexes
SELECT * FROM pg_indexes WHERE tablename IN ('users', 'profiles', 'matches');
```

## Next Steps

After deployment:
1. **Test all RPC functions** with your application
2. **Verify RLS policies** work as expected  
3. **Monitor query performance** and add indexes if needed
4. **Set up monitoring** for failed access attempts
5. **Configure backup strategy** for production data