-- Nawaah Frontend Supabase RPC Functions
-- These functions handle secure access code verification and claiming

-- RPC function to verify and claim access codes
CREATE OR REPLACE FUNCTION public.rpc_verify_claim_code(
    _code TEXT,
    _bind_user_id UUID DEFAULT NULL,
    _claim BOOLEAN DEFAULT FALSE
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    code_record RECORD;
    result JSONB;
BEGIN
    -- Normalize the code input
    _code := lower(trim(_code));
    
    -- Check if code exists and is valid
    SELECT * INTO code_record
    FROM public.access_codes
    WHERE code = _code
      AND revoked = FALSE
      AND (expires_at IS NULL OR expires_at > NOW());
    
    -- If code doesn't exist or is invalid
    IF code_record IS NULL THEN
        RAISE EXCEPTION 'invalid_code';
    END IF;
    
    -- If code is already used and not reusable
    IF code_record.is_used = TRUE AND code_record.reusable = FALSE THEN
        RAISE EXCEPTION 'code_already_used';
    END IF;
    
    -- If claiming the code
    IF _claim = TRUE THEN
        -- Update the code as used
        UPDATE public.access_codes
        SET 
            is_used = TRUE,
            used_at = NOW(),
            use_count = use_count + 1,
            last_used_at = NOW(),
            owner_user_id = COALESCE(_bind_user_id::TEXT, owner_user_id),
            updated_at = NOW()
        WHERE code = _code;
        
        -- If binding to a user, ensure user record exists
        IF _bind_user_id IS NOT NULL THEN
            -- Check if user exists, if not create minimal record
            IF NOT EXISTS (SELECT 1 FROM public.users WHERE id = _bind_user_id) THEN
                INSERT INTO public.users (id, email, community_pool_id, created_at, updated_at)
                VALUES (
                    _bind_user_id,
                    CONCAT('user-', _bind_user_id::TEXT, '@temp.local'),
                    code_record.community_pool_id,
                    NOW(),
                    NOW()
                )
                ON CONFLICT (id) DO UPDATE SET
                    community_pool_id = COALESCE(EXCLUDED.community_pool_id, users.community_pool_id),
                    updated_at = NOW();
            ELSE
                -- Update existing user with community pool if needed
                UPDATE public.users
                SET 
                    community_pool_id = COALESCE(code_record.community_pool_id, community_pool_id),
                    updated_at = NOW()
                WHERE id = _bind_user_id;
            END IF;
        END IF;
    ELSE
        -- Just viewing the code, update last_used_at without claiming
        UPDATE public.access_codes
        SET 
            last_used_at = NOW(),
            use_count = use_count + 1,
            updated_at = NOW()
        WHERE code = _code;
    END IF;
    
    -- Return the updated code record
    SELECT jsonb_build_object(
        'id', id,
        'code', code,
        'owner_user_id', owner_user_id,
        'is_used', is_used,
        'used_at', used_at,
        'use_count', use_count,
        'reusable', reusable,
        'revoked', revoked,
        'expires_at', expires_at,
        'last_used_at', last_used_at,
        'community_pool_id', community_pool_id,
        'created_at', created_at,
        'updated_at', updated_at
    ) INTO result
    FROM public.access_codes
    WHERE code = _code;
    
    RETURN result;
EXCEPTION
    WHEN OTHERS THEN
        -- Re-raise known exceptions
        IF SQLERRM IN ('invalid_code', 'code_already_used') THEN
            RAISE;
        END IF;
        -- Log and raise generic error for unexpected issues
        RAISE EXCEPTION 'server_error: %', SQLERRM;
END;
$$;

-- Grant execute permissions to service role and authenticated users
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(TEXT, UUID, BOOLEAN) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_verify_claim_code(TEXT, UUID, BOOLEAN) TO authenticated;

-- RPC function to get user's community pool information
CREATE OR REPLACE FUNCTION public.rpc_get_user_community_pool(_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    result JSONB;
BEGIN
    SELECT jsonb_build_object(
        'id', cp.id,
        'name', cp.name,
        'location', cp.location,
        'description', cp.description,
        'user_count', (
            SELECT COUNT(*) FROM public.users 
            WHERE community_pool_id = cp.id AND is_active = TRUE
        )
    ) INTO result
    FROM public.users u
    JOIN public.community_pools cp ON cp.id = u.community_pool_id
    WHERE u.id = _user_id;
    
    RETURN COALESCE(result, '{}'::jsonb);
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.rpc_get_user_community_pool(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_get_user_community_pool(UUID) TO authenticated;

-- RPC function for secure profile completion check
CREATE OR REPLACE FUNCTION public.rpc_check_profile_completion(_user_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    profile_record RECORD;
    result JSONB;
BEGIN
    -- Get profile data
    SELECT * INTO profile_record
    FROM public.profiles
    WHERE user_id = _user_id;
    
    -- If no profile exists
    IF profile_record IS NULL THEN
        RETURN jsonb_build_object(
            'exists', false,
            'is_complete', false,
            'missing_fields', ARRAY['first_name', 'last_name', 'age', 'gender', 'city', 'rankings']
        );
    END IF;
    
    -- Check what's missing
    DECLARE
        missing_fields TEXT[] := '{}';
    BEGIN
        IF profile_record.first_name IS NULL OR profile_record.first_name = '' THEN
            missing_fields := array_append(missing_fields, 'first_name');
        END IF;
        
        IF profile_record.last_name IS NULL OR profile_record.last_name = '' THEN
            missing_fields := array_append(missing_fields, 'last_name');
        END IF;
        
        IF profile_record.age IS NULL THEN
            missing_fields := array_append(missing_fields, 'age');
        END IF;
        
        IF profile_record.gender IS NULL OR profile_record.gender = '' THEN
            missing_fields := array_append(missing_fields, 'gender');
        END IF;
        
        IF profile_record.city IS NULL OR profile_record.city = '' THEN
            missing_fields := array_append(missing_fields, 'city');
        END IF;
        
        IF profile_record.deen_rank IS NULL OR 
           profile_record.family_rank IS NULL OR 
           profile_record.career_rank IS NULL OR 
           profile_record.financial_stability_rank IS NULL OR 
           profile_record.lifestyle_rank IS NULL THEN
            missing_fields := array_append(missing_fields, 'rankings');
        END IF;
        
        RETURN jsonb_build_object(
            'exists', true,
            'is_complete', profile_record.is_complete AND array_length(missing_fields, 1) IS NULL,
            'missing_fields', missing_fields,
            'completed_at', profile_record.completed_at
        );
    END;
END;
$$;

-- Grant execute permissions
GRANT EXECUTE ON FUNCTION public.rpc_check_profile_completion(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.rpc_check_profile_completion(UUID) TO authenticated;