-- Add lower-case enforcement and rpc_verify_claim_code function

-- Ensure new columns exist
ALTER TABLE public.access_codes
    ADD COLUMN IF NOT EXISTS bind_user_id uuid,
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
RETURNS access_codes
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_code access_codes;
BEGIN
    SELECT * INTO v_code
    FROM access_codes
    WHERE code = lower(_code)
    FOR UPDATE;

    IF NOT FOUND OR v_code.revoked OR (v_code.expires_at IS NOT NULL AND v_code.expires_at < now()) THEN
        RAISE EXCEPTION 'invalid_code';
    END IF;

    IF _claim THEN
        IF v_code.bind_user_id IS NOT NULL AND v_code.bind_user_id <> _bind_user_id THEN
            RAISE EXCEPTION 'code_already_used';
        END IF;
        IF v_code.reusable IS NOT TRUE AND v_code.use_count > 0 THEN
            RAISE EXCEPTION 'code_already_used';
        END IF;

        UPDATE access_codes
        SET
            bind_user_id = COALESCE(v_code.bind_user_id, _bind_user_id),
            use_count = v_code.use_count + 1,
            last_used_at = now()
        WHERE id = v_code.id
        RETURNING * INTO v_code;
    END IF;

    RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public.rpc_verify_claim_code(text, text, boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(text, text, boolean) TO authenticated;
