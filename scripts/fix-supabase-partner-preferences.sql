-- Fix missing partner_preferences table in Supabase
-- This script creates the partner_preferences table that exists in local SQLite but is missing in production

-- Create partner_preferences table
CREATE TABLE IF NOT EXISTS public.partner_preferences (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  user_id TEXT UNIQUE NOT NULL,
  accept_cities TEXT, -- JSON array of acceptable cities
  accept_relocate TEXT, -- JSON array of acceptable relocation preferences
  accept_prayer TEXT, -- JSON array of acceptable prayer frequencies
  accept_education TEXT, -- JSON array of acceptable education levels
  accept_smoking TEXT, -- JSON array of acceptable smoking preferences
  accept_has_children TEXT, -- JSON array of acceptable children preferences
  accept_wants_children TEXT, -- JSON array of acceptable future children preferences
  age_min INTEGER, -- Minimum acceptable age
  age_max INTEGER, -- Maximum acceptable age
  importance_overrides TEXT, -- JSON object for importance weight overrides
  deal_breakers TEXT, -- JSON object for deal-breaker configurations
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_partner_preferences_user FOREIGN KEY (user_id) REFERENCES public.users (id) ON DELETE CASCADE
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_partner_preferences_user_id ON public.partner_preferences(user_id);

-- Enable RLS (Row Level Security) to match other tables
ALTER TABLE public.partner_preferences ENABLE ROW LEVEL SECURITY;

-- Create RLS policies (assuming similar pattern to other tables)
CREATE POLICY "Users can view their own partner preferences" ON public.partner_preferences
  FOR SELECT USING (auth.uid()::text = user_id);

CREATE POLICY "Users can insert their own partner preferences" ON public.partner_preferences
  FOR INSERT WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can update their own partner preferences" ON public.partner_preferences
  FOR UPDATE USING (auth.uid()::text = user_id);

CREATE POLICY "Users can delete their own partner preferences" ON public.partner_preferences
  FOR DELETE USING (auth.uid()::text = user_id);

-- Grant necessary permissions
GRANT ALL ON public.partner_preferences TO authenticated;
GRANT ALL ON public.partner_preferences TO service_role;
