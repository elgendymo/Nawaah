-- Add lower-case enforcement and rpc_verify_claim_code function

-- Ensure new columns exist
ALTER TABLE public.access_codes
    ADD COLUMN IF NOT EXISTS owner_user_id uuid,
    ADD COLUMN IF NOT EXISTS is_used boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS used_at timestamptz,
    ADD COLUMN IF NOT EXISTS use_count integer NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS reusable boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS revoked boolean NOT NULL DEFAULT false,
    ADD COLUMN IF NOT EXISTS expires_at timestamptz,
    ADD COLUMN IF NOT EXISTS last_used_at timestamptz;

-- Enforce lowercase codes
ALTER TABLE public.access_codes
    ADD CONSTRAINT access_codes_code_lowercase CHECK (code = lower(code));

-- RPC function for verifying/claiming access codes
CREATE OR REPLACE FUNCTION public.rpc_verify_claim_code(
  _code text,
  _bind_user_id text DEFAULT NULL,
  _claim boolean DEFAULT false
)
RETURNS TABLE (
  id text,
  code text,
  is_used boolean,
  owner_user_id text,
  revoked boolean,
  expires_at timestamptz,
  community_pool_id text,
  used_at timestamptz,
  last_used_at timestamptz,
  use_count int
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_row access_codes%ROWTYPE;
BEGIN
  SELECT * INTO v_row
  FROM public.access_codes
  WHERE code = lower(trim(_code));

  IF NOT FOUND OR v_row.revoked OR (v_row.expires_at IS NOT NULL AND v_row.expires_at < now()) THEN
    RAISE EXCEPTION 'invalid_code' USING ERRCODE = 'P0001';
  END IF;

  IF _claim THEN
    IF v_row.is_used AND (_bind_user_id IS NULL OR v_row.owner_user_id IS DISTINCT FROM _bind_user_id) THEN
      RAISE EXCEPTION 'code_already_used' USING ERRCODE = 'P0001';
    END IF;

    UPDATE public.access_codes
       SET is_used       = true,
           reusable      = true,
           owner_user_id = COALESCE(v_row.owner_user_id, _bind_user_id),
           used_at       = COALESCE(v_row.used_at, now()),
           last_used_at  = now(),
           use_count     = COALESCE(v_row.use_count,0) + 1
     WHERE id = v_row.id;

    SELECT * INTO v_row FROM public.access_codes WHERE id = v_row.id;
  ELSE
    UPDATE public.access_codes
       SET last_used_at = now(),
           use_count    = COALESCE(use_count,0) + 1
     WHERE id = v_row.id;

    SELECT * INTO v_row FROM public.access_codes WHERE id = v_row.id;
  END IF;

  RETURN QUERY SELECT
    v_row.id, v_row.code, v_row.is_used, v_row.owner_user_id, v_row.revoked,
    v_row.expires_at, v_row.community_pool_id, v_row.used_at, v_row.last_used_at, v_row.use_count;
END
$$;

REVOKE ALL ON FUNCTION public.rpc_verify_claim_code(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(text, text, boolean) TO authenticated;
