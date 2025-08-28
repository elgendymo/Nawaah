ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS email text,
  ADD COLUMN IF NOT EXISTS phone text,
  ADD COLUMN IF NOT EXISTS contact_opt_in boolean DEFAULT true,
  ADD COLUMN IF NOT EXISTS contact_consent_at timestamptz;

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users((lower(email)));
CREATE INDEX IF NOT EXISTS idx_users_phone ON public.users(phone);
